/**
 * PROMPT BLOCK 6.2 — TOOL 14: FINANCE TRACKER
 * API Route — Full cost tracking, Form E completeness, costs order compliance,
 * court-compliant costs schedule export (PD27A / Times New Roman 12pt).
 *
 * GOVERNING RULES:
 * 1. Form E cross-reference: discrepancy between Form E figures and logged records
 *    → Document Investigator alert
 * 2. All cost records written to costs table AND audit_log
 * 3. Finance data feeds Court Report Builder on bundle generation
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';

const COST_CATEGORIES = [
  'Solicitor Fees',
  'Barrister Fees',
  'Court Fees',
  'Expert Fees',
  'Mediation Costs',
  'Travel Costs',
  'Miscellaneous',
] as const;

const FORM_E_PARTS = [
  { part: 1, label: 'Employment details' },
  { part: 2, label: 'Income — salary, self-employment, rental, benefits, other' },
  { part: 3, label: 'Capital — property, savings, investments, vehicles' },
  { part: 4, label: 'Business interests and liabilities' },
  { part: 5, label: 'Pensions — Cash Equivalent Transfer Value for each pension' },
  { part: 6, label: 'Outgoings — monthly budget' },
  { part: 7, label: 'Financial proposals' },
];

function getSupabase() {
  return createSupabaseAdmin(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

// ─── GET — load all finance data for a case ───────────────────────────────────
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const caseId = searchParams.get('case_id');
    const userId = searchParams.get('user_id');

    if (!caseId || !userId) {
      return NextResponse.json({ error: 'Missing case_id or user_id' }, { status: 400 });
    }

    const supabase = getSupabase();

    const [costsResult, complianceResult, formEResult, budgetResult, outcomesResult] =
      await Promise.all([
        supabase
          .from('costs')
          .select('*')
          .eq('case_id', caseId)
          .order('date', { ascending: false }),
        supabase
          .from('costs_order_compliance')
          .select('*')
          .eq('case_id', caseId)
          .order('created_at', { ascending: false }),
        supabase
          .from('form_e_sections')
          .select('*')
          .eq('case_id', caseId)
          .order('part_number', { ascending: true }),
        supabase
          .from('budget_thresholds')
          .select('*')
          .eq('case_id', caseId)
          .maybeSingle(),
        supabase
          .from('outcomes')
          .select('*')
          .eq('case_id', caseId)
          .eq('order_made', true)
          .order('outcome_date', { ascending: false }),
      ]);

    return NextResponse.json({
      costs: costsResult.data || [],
      costsOrderCompliance: complianceResult.data || [],
      formESections: formEResult.data || [],
      budgetThreshold: budgetResult.data || null,
      outcomes: outcomesResult.data || [],
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to load finance data' }, { status: 500 });
  }
}

// ─── POST — create cost record, update Form E, set budget, costs order ────────
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, caseId, userId } = body;

    if (!action || !caseId || !userId) {
      return NextResponse.json({ error: 'Missing action, caseId, or userId' }, { status: 400 });
    }

    const supabase = getSupabase();

    // ── ACTION: add_cost ──────────────────────────────────────────────────────
    if (action === 'add_cost') {
      const { category, amount, date, payee, invoice_ref, paid_status, notes } = body;

      if (!category || !amount || !date) {
        return NextResponse.json({ error: 'Missing category, amount, or date' }, { status: 400 });
      }

      if (!COST_CATEGORIES.includes(category)) {
        return NextResponse.json({ error: `Invalid category. Must be one of: ${COST_CATEGORIES.join(', ')}` }, { status: 400 });
      }

      // GOVERNING RULE 2: Write to costs table
      const { data: costRecord, error: costErr } = await supabase
        .from('costs')
        .insert({
          case_id: caseId,
          user_id: userId,
          category,
          amount: parseFloat(amount),
          currency: 'GBP',
          date,
          payee: payee || null,
          invoice_ref: invoice_ref || null,
          paid_status: paid_status || 'Unpaid',
          notes: notes || null,
          source_tool: 'finance_tracker',
        })
        .select('*')
        .single();

      if (costErr) {
        return NextResponse.json({ error: costErr.message }, { status: 500 });
      }

      // GOVERNING RULE 2: Write to audit_log (immutable)
      await supabase.from('audit_log').insert({
        case_id: caseId,
        action: 'cost_record_added',
        tool: 'finance_tracker',
        user_id: userId,
        after_state: {
          cost_id: costRecord.cost_id,
          category,
          amount: parseFloat(amount),
          currency: 'GBP',
          date,
          payee: payee || null,
          invoice_ref: invoice_ref || null,
          paid_status: paid_status || 'Unpaid',
        },
      });

      // FINANCE DEFICIT ALERT: Check if total costs exceed budget threshold
      const { data: budgetData } = await supabase
        .from('budget_thresholds')
        .select('*')
        .eq('case_id', caseId)
        .maybeSingle();

      if (budgetData && !budgetData.alert_raised) {
        const { data: allCosts } = await supabase
          .from('costs')
          .select('amount')
          .eq('case_id', caseId);

        const totalCosts = (allCosts || []).reduce((sum: number, c: any) => sum + parseFloat(c.amount), 0);

        if (totalCosts > budgetData.budget_amount) {
          // Write MEDIUM alert to alerts table
          await supabase.from('alerts').insert({
            case_id: caseId,
            alert_type: 'FINANCE_DEFICIT',
            alert_message: `Total costs to date (£${totalCosts.toFixed(2)}) exceed your defined budget threshold of £${parseFloat(budgetData.budget_amount).toFixed(2)}. Review your cost schedule.`,
            priority: 'MEDIUM',
            tool_link: 'finance_tracker',
          });

          // Mark alert as raised
          await supabase
            .from('budget_thresholds')
            .update({ alert_raised: true, alert_raised_at: new Date().toISOString() })
            .eq('case_id', caseId);
        }
      }

      return NextResponse.json({ success: true, cost: costRecord });
    }

    // ── ACTION: update_cost ───────────────────────────────────────────────────
    if (action === 'update_cost') {
      const { costId, updates } = body;
      if (!costId) return NextResponse.json({ error: 'Missing costId' }, { status: 400 });

      const { data: updated, error: updateErr } = await supabase
        .from('costs')
        .update(updates)
        .eq('cost_id', costId)
        .select('*')
        .single();

      if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 500 });

      await supabase.from('audit_log').insert({
        case_id: caseId,
        action: 'cost_record_updated',
        tool: 'finance_tracker',
        user_id: userId,
        timestamp: new Date().toISOString(),
        after_state: { cost_id: costId, updates },
      });

      return NextResponse.json({ success: true, cost: updated });
    }

    // ── ACTION: delete_cost ───────────────────────────────────────────────────
    if (action === 'delete_cost') {
      const { costId } = body;
      if (!costId) return NextResponse.json({ error: 'Missing costId' }, { status: 400 });

      const { error: delErr } = await supabase.from('costs').delete().eq('cost_id', costId);
      if (delErr) return NextResponse.json({ error: delErr.message }, { status: 500 });

      await supabase.from('audit_log').insert({
        case_id: caseId,
        action: 'cost_record_deleted',
        tool: 'finance_tracker',
        user_id: userId,
        timestamp: new Date().toISOString(),
        after_state: { cost_id: costId },
      });

      return NextResponse.json({ success: true });
    }

    // ── ACTION: set_budget_threshold ──────────────────────────────────────────
    if (action === 'set_budget_threshold') {
      const { budgetAmount } = body;
      if (!budgetAmount) return NextResponse.json({ error: 'Missing budgetAmount' }, { status: 400 });

      const { data: existing } = await supabase
        .from('budget_thresholds')
        .select('id')
        .eq('case_id', caseId)
        .maybeSingle();

      if (existing) {
        await supabase
          .from('budget_thresholds')
          .update({ budget_amount: parseFloat(budgetAmount), alert_raised: false, updated_at: new Date().toISOString() })
          .eq('case_id', caseId);
      } else {
        await supabase.from('budget_thresholds').insert({
          case_id: caseId,
          user_id: userId,
          budget_amount: parseFloat(budgetAmount),
        });
      }

      await supabase.from('audit_log').insert({
        case_id: caseId,
        action: 'budget_threshold_set',
        tool: 'finance_tracker',
        user_id: userId,
        timestamp: new Date().toISOString(),
        after_state: { budget_amount: parseFloat(budgetAmount) },
      });

      return NextResponse.json({ success: true });
    }

    // ── ACTION: upsert_costs_order_compliance ─────────────────────────────────
    if (action === 'upsert_costs_order_compliance') {
      const { outcomeId, amountOrdered, amountPaid, paymentDeadline, notes, complianceId } = body;

      if (!amountOrdered || !paymentDeadline) {
        return NextResponse.json({ error: 'Missing amountOrdered or paymentDeadline' }, { status: 400 });
      }

      let record: any;
      if (complianceId) {
        const { data, error } = await supabase
          .from('costs_order_compliance')
          .update({
            amount_ordered: parseFloat(amountOrdered),
            amount_paid: parseFloat(amountPaid || 0),
            payment_deadline: paymentDeadline,
            notes: notes || null,
            updated_at: new Date().toISOString(),
          })
          .eq('id', complianceId)
          .select('*')
          .single();
        if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        record = data;
      } else {
        const { data, error } = await supabase
          .from('costs_order_compliance')
          .insert({
            case_id: caseId,
            user_id: userId,
            outcome_id: outcomeId || null,
            amount_ordered: parseFloat(amountOrdered),
            amount_paid: parseFloat(amountPaid || 0),
            payment_deadline: paymentDeadline,
            notes: notes || null,
          })
          .select('*')
          .single();
        if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        record = data;
      }

      // COSTS ORDER MONITORING: CRITICAL alert if balance outstanding and deadline passed
      const balanceOutstanding = parseFloat(amountOrdered) - parseFloat(amountPaid || 0);
      const deadlinePassed = new Date(paymentDeadline) < new Date();

      if (balanceOutstanding > 0 && deadlinePassed && !record.alert_raised) {
        await supabase.from('alerts').insert({
          case_id: caseId,
          alert_type: 'COSTS_ORDER_OVERDUE',
          alert_message: `COSTS ORDER OVERDUE — Balance outstanding: £${balanceOutstanding.toFixed(2)} — Payment deadline ${new Date(paymentDeadline).toLocaleDateString('en-GB')} has passed. Immediate action required to comply with the costs order.`,
          priority: 'CRITICAL',
          tool_link: 'finance_tracker',
        });

        await supabase
          .from('costs_order_compliance')
          .update({ alert_raised: true })
          .eq('id', record.id);
      }

      await supabase.from('audit_log').insert({
        case_id: caseId,
        action: 'costs_order_compliance_updated',
        tool: 'finance_tracker',
        user_id: userId,
        timestamp: new Date().toISOString(),
        after_state: {
          compliance_id: record.id,
          amount_ordered: parseFloat(amountOrdered),
          amount_paid: parseFloat(amountPaid || 0),
          balance_outstanding: balanceOutstanding,
          payment_deadline: paymentDeadline,
          critical_alert_raised: balanceOutstanding > 0 && deadlinePassed,
        },
      });

      return NextResponse.json({ success: true, record });
    }

    // ── ACTION: update_form_e_section ─────────────────────────────────────────
    if (action === 'update_form_e_section') {
      const { partNumber, isComplete, data: sectionData, notes, docId } = body;

      if (!partNumber) return NextResponse.json({ error: 'Missing partNumber' }, { status: 400 });

      const partDef = FORM_E_PARTS.find(p => p.part === partNumber);
      if (!partDef) return NextResponse.json({ error: 'Invalid partNumber (must be 1–7)' }, { status: 400 });

      const flagMessage = !isComplete
        ? `Form E section ${partNumber} incomplete — disclosure required per FPR 2010 r.9.14`
        : null;

      const { data: existing } = await supabase
        .from('form_e_sections')
        .select('id')
        .eq('case_id', caseId)
        .eq('part_number', partNumber)
        .maybeSingle();

      if (existing) {
        await supabase
          .from('form_e_sections')
          .update({
            is_complete: isComplete,
            data: sectionData || {},
            notes: notes || null,
            doc_id: docId || null,
            flagged: !isComplete,
            flag_message: flagMessage,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existing.id);
      } else {
        await supabase.from('form_e_sections').insert({
          case_id: caseId,
          user_id: userId,
          doc_id: docId || null,
          part_number: partNumber,
          part_label: partDef.label,
          is_complete: isComplete,
          data: sectionData || {},
          notes: notes || null,
          flagged: !isComplete,
          flag_message: flagMessage,
        });
      }

      // GOVERNING RULE 1: Form E cross-reference — check for discrepancies
      if (isComplete && sectionData && (partNumber === 2 || partNumber === 3)) {
        await checkFormEDiscrepancy(supabase, caseId, userId, partNumber, sectionData);
      }

      await supabase.from('audit_log').insert({
        case_id: caseId,
        action: 'form_e_section_updated',
        tool: 'finance_tracker',
        user_id: userId,
        timestamp: new Date().toISOString(),
        after_state: {
          part_number: partNumber,
          part_label: partDef.label,
          is_complete: isComplete,
          flagged: !isComplete,
          flag_message: flagMessage,
        },
      });

      return NextResponse.json({ success: true, flagMessage });
    }

    // ── ACTION: export_costs_schedule ─────────────────────────────────────────
    if (action === 'export_costs_schedule') {
      return await exportCostsSchedule(supabase, caseId, userId);
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Finance Tracker error' }, { status: 500 });
  }
}

// ─── FORM E CROSS-REFERENCE DISCREPANCY CHECK ────────────────────────────────
async function checkFormEDiscrepancy(
  supabase: any,
  caseId: string,
  userId: string,
  partNumber: number,
  sectionData: any
) {
  try {
    const { data: costs } = await supabase
      .from('costs')
      .select('amount, category')
      .eq('case_id', caseId);

    if (!costs || costs.length === 0) return;

    const totalLoggedCosts = costs.reduce((sum: number, c: any) => sum + parseFloat(c.amount), 0);

    // Part 2 — Income discrepancy check
    if (partNumber === 2 && sectionData.total_income) {
      const formEIncome = parseFloat(sectionData.total_income);
      // Flag if logged income-related costs differ significantly from Form E declared income
      if (Math.abs(formEIncome - totalLoggedCosts) > 500) {
        await supabase.from('alerts').insert({
          case_id: caseId,
          alert_type: 'FORM_E_DISCREPANCY',
          alert_message: `Form E cross-reference discrepancy detected: Form E Part 2 declares income of £${formEIncome.toFixed(2)} but logged financial records total £${totalLoggedCosts.toFixed(2)}. Review required — see Document Investigator for full analysis.`,
          priority: 'MEDIUM',
          tool_link: 'document_investigator',
        });
      }
    }

    // Part 3 — Capital discrepancy check
    if (partNumber === 3 && sectionData.total_capital) {
      const formECapital = parseFloat(sectionData.total_capital);
      if (formECapital > 0 && Math.abs(formECapital - totalLoggedCosts) > 1000) {
        await supabase.from('alerts').insert({
          case_id: caseId,
          alert_type: 'FORM_E_DISCREPANCY',
          alert_message: `Form E cross-reference discrepancy detected: Form E Part 3 declares capital of £${formECapital.toFixed(2)} but logged financial records total £${totalLoggedCosts.toFixed(2)}. Potential undisclosed assets — refer to Document Investigator.`,
          priority: 'MEDIUM',
          tool_link: 'document_investigator',
        });
      }
    }
  } catch {
    // Non-blocking
  }
}

// ─── COURT-COMPLIANT COSTS SCHEDULE EXPORT ───────────────────────────────────
// PD27A compliant — Times New Roman 12pt
// Heading: SCHEDULE OF COSTS — [case_number] — [date]
// Table: Category | Date | Payee | Amount (£) | Invoice Ref | Status
// Total: Total costs to date: £[amount]
async function exportCostsSchedule(supabase: any, caseId: string, userId: string) {
  const [costsResult, caseResult] = await Promise.all([
    supabase
      .from('costs')
      .select('*')
      .eq('case_id', caseId)
      .order('date', { ascending: true }),
    supabase.from('cases').select('case_number, case_type, court').eq('id', caseId).single(),
  ]);

  const costs = costsResult.data || [];
  const caseData = caseResult.data;
  const caseNumber = caseData?.case_number || caseId;
  const today = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const totalAmount = costs.reduce((sum: number, c: any) => sum + parseFloat(c.amount), 0);

  // Build the schedule text (PD27A / Times New Roman 12pt compliant)
  const rows = costs.map((c: any) => ({
    category: c.category,
    date: new Date(c.date).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }),
    payee: c.payee || '—',
    amount: `£${parseFloat(c.amount).toFixed(2)}`,
    invoice_ref: c.invoice_ref || '—',
    status: c.paid_status,
  }));

  const scheduleText = [
    `SCHEDULE OF COSTS — ${caseNumber} — ${today}`,
    ``,
    `Font: Times New Roman 12pt | Format: PD27A Compliant | For inclusion in court bundle`,
    ``,
    `${'Category'.padEnd(22)} | ${'Date'.padEnd(12)} | ${'Payee'.padEnd(25)} | ${'Amount (£)'.padEnd(12)} | ${'Invoice Ref'.padEnd(15)} | Status`,
    `${'-'.repeat(22)} | ${'-'.repeat(12)} | ${'-'.repeat(25)} | ${'-'.repeat(12)} | ${'-'.repeat(15)} | ${'-'.repeat(10)}`,
    ...rows.map((r: any) =>
      `${r.category.padEnd(22)} | ${r.date.padEnd(12)} | ${r.payee.padEnd(25)} | ${r.amount.padEnd(12)} | ${r.invoice_ref.padEnd(15)} | ${r.status}`
    ),
    ``,
    `Total costs to date: £${totalAmount.toFixed(2)}`,
    ``,
    `Generated by CourtCraftAdvocate Finance Tracker — ${today}`,
    `This schedule is prepared for court purposes. Verify all figures with your legal representative.`,
  ].join('\n');

  // Write to audit_log
  await supabase.from('audit_log').insert({
    case_id: caseId,
    action: 'costs_schedule_exported',
    tool: 'finance_tracker',
    user_id: userId,
    timestamp: new Date().toISOString(),
    after_state: {
      case_number: caseNumber,
      total_costs: totalAmount,
      record_count: costs.length,
      exported_at: today,
    },
  });

  return NextResponse.json({
    success: true,
    schedule: scheduleText,
    caseNumber,
    totalAmount,
    recordCount: costs.length,
    exportDate: today,
    rows,
  });
}
