import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// ── Helpers ──────────────────────────────────────────────────────────────────

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

function formatDate(dateStr: string): string {
  try {
    return new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch {
    return dateStr;
  }
}

// ── GET — load outcomes, compliance requirements, alerts ──────────────────────

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const userId = searchParams.get('user_id');
  const caseId = searchParams.get('case_id');

  if (!userId) return NextResponse.json({ error: 'user_id required' }, { status: 400 });

  try {
    const [outcomesRes, complianceRes, alertsRes, casesRes, hearingsRes] = await Promise.all([
      caseId
        ? supabase.from('outcomes').select('*').eq('user_id', userId).eq('case_id', caseId).order('outcome_date', { ascending: false })
        : supabase.from('outcomes').select('*').eq('user_id', userId).order('outcome_date', { ascending: false }),
      caseId
        ? supabase.from('compliance_requirements').select('*').eq('user_id', userId).eq('case_id', caseId).order('deadline', { ascending: true })
        : supabase.from('compliance_requirements').select('*').eq('user_id', userId).order('deadline', { ascending: true }),
      supabase.from('alerts').select('*').eq('user_id', userId).in('alert_type', ['appeal_deadline', 'compliance_deadline']).eq('dismissed', false).order('created_at', { ascending: false }),
      supabase.from('cases').select('id, title, case_number, case_type').eq('user_id', userId).order('created_at', { ascending: false }),
      supabase.from('hearings').select('hearing_id, case_id, hearing_date, hearing_type, court').eq('user_id', userId).order('hearing_date', { ascending: false }),
    ]);

    return NextResponse.json({
      outcomes: outcomesRes.data || [],
      complianceRequirements: complianceRes.data || [],
      alerts: alertsRes.data || [],
      cases: casesRes.data || [],
      hearings: hearingsRes.data || [],
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed to load data' }, { status: 500 });
  }
}

// ── POST — handle all outcome tracker actions ─────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, user_id, case_id } = body;

    if (!user_id) return NextResponse.json({ error: 'user_id required' }, { status: 400 });

    // ── record_outcome ────────────────────────────────────────────────────────
    if (action === 'record_outcome') {
      const {
        hearing_id,
        outcome_date,
        hearing_type,
        outcome_type,
        order_made,
        order_summary,
        specific_orders,
        conditions,
        undertakings,
        penal_notice,
        next_steps,
        compliance_items,
        custom_appeal_deadline,
      } = body;

      if (!case_id || !outcome_date || !outcome_type) {
        return NextResponse.json({ error: 'case_id, outcome_date, outcome_type required' }, { status: 400 });
      }

      // MANDATORY: appeal_deadline = outcome_date + 21 days per FPR 2010 r.30.4
      // Exception: use custom_appeal_deadline if court order specifies different deadline
      const appeal_deadline = custom_appeal_deadline || addDays(outcome_date, 21);

      // Insert outcome record
      const { data: outcome, error: outcomeErr } = await supabase
        .from('outcomes')
        .insert({
          case_id,
          user_id,
          hearing_id: hearing_id || null,
          outcome_date,
          hearing_type: hearing_type || null,
          outcome_type,
          order_made: order_made ?? false,
          order_summary: order_summary || null, // VERBATIM — FROZEN
          specific_orders: specific_orders || [],
          conditions: conditions || null,
          undertakings: undertakings || null,
          penal_notice: penal_notice ?? false,
          next_steps: next_steps || null,
          appeal_deadline,
          compliance_items: compliance_items || {},
          source_tool: 'outcome_tracker',
          pushed_to_case_management: false,
          pushed_to_court_filing: false,
        })
        .select()
        .single();

      if (outcomeErr) throw outcomeErr;

      const outcomeId = outcome.outcome_id;

      // GOVERNING RULE 3: Appeal deadline alert created IMMEDIATELY — HIGH priority
      // Legal basis: FPR 2010 r.30.4
      const appealAlertMsg = `Appeal deadline: ${formatDate(appeal_deadline)} — 21 days from ${formatDate(outcome_date)} per FPR 2010 r.30.4`;
      await supabase.from('alerts').insert({
        case_id,
        user_id,
        alert_type: 'appeal_deadline',
        alert_message: appealAlertMsg,
        message: appealAlertMsg,
        priority: 'HIGH',
        type: 'urgent',
        tool: 'outcome_tracker',
        tool_link: 'outcome-tracker',
        due_date: appeal_deadline,
        record_id: outcomeId,
        dismissed: false,
      });

      // GOVERNING RULE 4: Compliance items feed Dashboard Intelligence Bar as individual alerts
      // Parse compliance_items JSONB and create individual compliance_requirements
      if (compliance_items && typeof compliance_items === 'object') {
        const items = Array.isArray(compliance_items) ? compliance_items : Object.values(compliance_items);
        for (const item of items as Array<{ requirement_description: string; deadline: string }>) {
          if (item.requirement_description && item.deadline) {
            await supabase.from('compliance_requirements').insert({
              outcome_id: outcomeId,
              case_id,
              user_id,
              requirement_description: item.requirement_description,
              deadline: item.deadline,
              status: 'Pending',
            });
          }
        }
      }

      // GOVERNING RULE 1: Push to Case Management — update case with latest outcome
      await supabase.from('cases').update({
        notes: `Latest outcome (${outcome_date}): ${outcome_type}${order_summary ? ` — ${order_summary.substring(0, 200)}` : ''}`,
      }).eq('id', case_id).eq('user_id', user_id);

      // Mark pushed to case management
      await supabase.from('outcomes').update({ pushed_to_case_management: true }).eq('outcome_id', outcomeId);

      // GOVERNING RULE 1: Push to Court Filing Tracker — create filing record for the outcome
      if (order_made) {
        await supabase.from('court_filings').insert({
          user_id,
          case_id,
          document_title: `Court Order — ${outcome_type} (${outcome_date})`,
          document_type: 'Court Order',
          submission_date: outcome_date,
          court_name: 'Family Court',
          response_status: 'Received',
          case_number: '',
          notes: order_summary ? `VERBATIM ORDER: ${order_summary.substring(0, 500)}` : null,
        }).select().maybeSingle();

        await supabase.from('outcomes').update({ pushed_to_court_filing: true }).eq('outcome_id', outcomeId);
      }

      // GOVERNING RULE 2: Write to audit_log — immutable
      await supabase.from('audit_log').insert({
        case_id,
        user_id: user_id.toString(),
        action: 'outcome_recorded',
        tool: 'outcome_tracker',
        record_id: outcomeId,
        after_state: {
          outcome_id: outcomeId,
          outcome_type,
          outcome_date,
          appeal_deadline,
          penal_notice: penal_notice ?? false,
          order_made: order_made ?? false,
          fpr_basis: 'FPR 2010 r.30.4',
        },
      });

      return NextResponse.json({
        success: true,
        outcome,
        appeal_deadline,
        appeal_alert_created: true,
        message: `Outcome recorded. Appeal deadline: ${formatDate(appeal_deadline)} (FPR 2010 r.30.4).`,
      });
    }

    // ── add_compliance_requirement ────────────────────────────────────────────
    if (action === 'add_compliance_requirement') {
      const { outcome_id, requirement_description, deadline } = body;

      if (!outcome_id || !requirement_description || !deadline) {
        return NextResponse.json({ error: 'outcome_id, requirement_description, deadline required' }, { status: 400 });
      }

      const { data: req_data, error: reqErr } = await supabase
        .from('compliance_requirements')
        .insert({
          outcome_id,
          case_id,
          user_id,
          requirement_description,
          deadline,
          status: 'Pending',
        })
        .select()
        .single();

      if (reqErr) throw reqErr;

      // Create 7-day, 3-day, and on-day alerts
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const deadlineDate = new Date(deadline);
      deadlineDate.setHours(0, 0, 0, 0);
      const daysUntil = Math.round((deadlineDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

      const alertsToCreate = [];
      if (daysUntil >= 7) {
        alertsToCreate.push({ days: 7, due: addDays(deadline, -7) });
      }
      if (daysUntil >= 3) {
        alertsToCreate.push({ days: 3, due: addDays(deadline, -3) });
      }
      alertsToCreate.push({ days: 0, due: deadline });

      for (const a of alertsToCreate) {
        const msg = a.days === 0
          ? `COMPLIANCE DUE TODAY: ${requirement_description}`
          : `Compliance deadline in ${a.days} days: ${requirement_description} — due ${formatDate(deadline)}`;
        await supabase.from('alerts').insert({
          case_id,
          user_id,
          alert_type: 'compliance_deadline',
          alert_message: msg,
          message: msg,
          priority: a.days === 0 ? 'CRITICAL' : a.days === 3 ? 'HIGH' : 'MEDIUM',
          type: a.days === 0 ? 'urgent' : 'warning',
          tool: 'outcome_tracker',
          tool_link: 'outcome-tracker',
          due_date: a.due,
          record_id: req_data.requirement_id,
          dismissed: false,
        });
      }

      await supabase.from('audit_log').insert({
        case_id,
        user_id: user_id.toString(),
        action: 'compliance_requirement_added',
        tool: 'outcome_tracker',
        record_id: req_data.requirement_id,
        after_state: { requirement_description, deadline, outcome_id },
      });

      return NextResponse.json({ success: true, requirement: req_data });
    }

    // ── update_compliance_status ──────────────────────────────────────────────
    if (action === 'update_compliance_status') {
      const { requirement_id, status } = body;

      if (!requirement_id || !status) {
        return NextResponse.json({ error: 'requirement_id and status required' }, { status: 400 });
      }

      const { error } = await supabase
        .from('compliance_requirements')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('requirement_id', requirement_id)
        .eq('user_id', user_id);

      if (error) throw error;

      await supabase.from('audit_log').insert({
        case_id,
        user_id: user_id.toString(),
        action: 'compliance_status_updated',
        tool: 'outcome_tracker',
        record_id: requirement_id,
        after_state: { status },
      });

      return NextResponse.json({ success: true });
    }

    // ── delete_outcome ────────────────────────────────────────────────────────
    if (action === 'delete_outcome') {
      const { outcome_id } = body;
      if (!outcome_id) return NextResponse.json({ error: 'outcome_id required' }, { status: 400 });

      await supabase.from('audit_log').insert({
        case_id,
        user_id: user_id.toString(),
        action: 'outcome_deleted',
        tool: 'outcome_tracker',
        record_id: outcome_id,
      });

      const { error } = await supabase
        .from('outcomes')
        .delete()
        .eq('outcome_id', outcome_id)
        .eq('user_id', user_id);

      if (error) throw error;

      return NextResponse.json({ success: true });
    }

    // ── check_compliance_alerts ───────────────────────────────────────────────
    // Called to generate alerts for upcoming compliance deadlines
    if (action === 'check_compliance_alerts') {
      const { data: requirements } = await supabase
        .from('compliance_requirements')
        .select('*')
        .eq('user_id', user_id)
        .eq('status', 'Pending');

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      let alertsCreated = 0;

      for (const req of (requirements || [])) {
        const deadlineDate = new Date(req.deadline);
        deadlineDate.setHours(0, 0, 0, 0);
        const daysUntil = Math.round((deadlineDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

        if (daysUntil === 7 && !req.alert_7day_created) {
          await supabase.from('alerts').insert({
            case_id: req.case_id,
            user_id,
            alert_type: 'compliance_deadline',
            alert_message: `Compliance deadline in 7 days: ${req.requirement_description} — due ${formatDate(req.deadline)}`,
            message: `Compliance deadline in 7 days: ${req.requirement_description} — due ${formatDate(req.deadline)}`,
            priority: 'MEDIUM',
            type: 'warning',
            tool: 'outcome_tracker',
            due_date: req.deadline,
            record_id: req.requirement_id,
            dismissed: false,
          });
          await supabase.from('compliance_requirements').update({ alert_7day_created: true }).eq('requirement_id', req.requirement_id);
          alertsCreated++;
        }

        if (daysUntil === 3 && !req.alert_3day_created) {
          await supabase.from('alerts').insert({
            case_id: req.case_id,
            user_id,
            alert_type: 'compliance_deadline',
            alert_message: `Compliance deadline in 3 days: ${req.requirement_description} — due ${formatDate(req.deadline)}`,
            message: `Compliance deadline in 3 days: ${req.requirement_description} — due ${formatDate(req.deadline)}`,
            priority: 'HIGH',
            type: 'urgent',
            tool: 'outcome_tracker',
            due_date: req.deadline,
            record_id: req.requirement_id,
            dismissed: false,
          });
          await supabase.from('compliance_requirements').update({ alert_3day_created: true }).eq('requirement_id', req.requirement_id);
          alertsCreated++;
        }

        if (daysUntil === 0 && !req.alert_day_created) {
          await supabase.from('alerts').insert({
            case_id: req.case_id,
            user_id,
            alert_type: 'compliance_deadline',
            alert_message: `COMPLIANCE DUE TODAY: ${req.requirement_description}`,
            message: `COMPLIANCE DUE TODAY: ${req.requirement_description}`,
            priority: 'CRITICAL',
            type: 'urgent',
            tool: 'outcome_tracker',
            due_date: req.deadline,
            record_id: req.requirement_id,
            dismissed: false,
          });
          await supabase.from('compliance_requirements').update({ alert_day_created: true }).eq('requirement_id', req.requirement_id);
          alertsCreated++;
        }
      }

      return NextResponse.json({ success: true, alerts_created: alertsCreated });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Server error' }, { status: 500 });
  }
}
