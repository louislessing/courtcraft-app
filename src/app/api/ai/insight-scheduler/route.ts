import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { anthropicFetch } from '@/lib/ai/claudeFallback';

const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || '';
const RESEND_API_KEY = process.env.RESEND_API_KEY || '';

// RAG knowledge base citations for procedural statements
const RAG_CITATIONS: Record<string, string[]> = {
  PRE_HEARING_BRIEFING: [
    'FPR 2010 r.12.12 — Case Management Hearing requirements',
    'FPR 2010 r.27.11 — Attendance at hearings',
    'PD27A — Family Proceedings: Court Bundles',
    'FPR 2010 r.22.1 — Evidence at hearings',
    'PD12B — Child Arrangements Programme',
  ],
  WEEKLY_CASE_STATUS: [
    'FPR 2010 r.4.1 — Case management powers',
    'FPR 2010 r.12.12 — Directions hearings',
    'PD12A — Care, Supervision and other Part 4 Proceedings',
  ],
  DEADLINE_ALERT: [
    'FPR 2010 r.4.3 — Sanctions for non-compliance',
    'FPR 2010 r.4.6 — Relief from sanctions',
    'CPR r.3.9 — Relief from sanctions (applied in family proceedings)',
    'PD27A — Bundle filing deadlines',
  ],
  POST_HEARING_ACTION: [
    'FPR 2010 r.12.12 — Directions following hearing',
    'FPR 2010 r.4.1(3) — Court directions',
    'PD12B — Next steps after Child Arrangements hearing',
  ],
  MONTHLY_COST_REVIEW: [
    'FPR 2010 r.28.1 — Costs in family proceedings',
    'PD28A — Costs',
    'Form H — Costs estimate',
    'Form E r.9.14 — Financial disclosure',
  ],
};

async function callAnthropic(prompt: string, maxTokens = 1500): Promise<string> {
  const res = await anthropicFetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: maxTokens,
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Anthropic error: ${err}`);
  }
  const data = await res.json();
  return data.content?.[0]?.text || '';
}

async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  if (!RESEND_API_KEY || !to) return;
  await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: 'CourtCraft Advocate <noreply@courtcraftadvocate.com>',
      to: [to],
      subject,
      html,
    }),
  });
}

function buildEmailHtml(title: string, subtitle: string, content: string, caseTitle: string): string {
  return `
    <div style="font-family:Georgia,serif;background:#0a0f1e;color:#fff;padding:40px;max-width:600px;margin:0 auto;">
      <div style="border-bottom:1px solid #c9a84c44;padding-bottom:20px;margin-bottom:24px;">
        <h1 style="color:#c9a84c;font-size:20px;margin:0 0 6px;">${title}</h1>
        <p style="color:#aaa;font-size:13px;margin:0;">${subtitle}</p>
      </div>
      <p style="color:#ccc;font-size:13px;">Case: <strong style="color:#fff;">${caseTitle}</strong></p>
      <div style="background:#1a2035;border:1px solid #c9a84c33;border-radius:12px;padding:20px;margin:20px 0;white-space:pre-wrap;color:#ccc;font-size:13px;line-height:1.8;">${content}</div>
      <a href="https://courtcraftadvocate.com/dashboard" style="display:inline-block;background:linear-gradient(135deg,#c9a84c,#f0d080);color:#0a0f1e;padding:14px 28px;border-radius:12px;text-decoration:none;font-weight:bold;margin-top:20px;">View Dashboard →</a>
      <p style="color:#555;font-size:11px;margin-top:30px;border-top:1px solid #1a2035;padding-top:16px;">This is an automated insight. Not legal advice. CourtCraft Advocate provides McKenzie Friend lay support only.</p>
    </div>`;
}

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const url = new URL(req.url);
    const action = url.searchParams.get('action') || 'list_insights';
    const caseId = url.searchParams.get('case_id');

    if (action === 'list_insights') {
      // Load recent insight runs for this user
      const { data: runs } = await supabase
        .from('scheduled_insight_runs')
        .select('*')
        .eq('user_id', user.id)
        .order('generated_at', { ascending: false })
        .limit(50);

      // Load unread alerts for this user
      const { data: alerts } = await supabase
        .from('alerts')
        .select('*')
        .eq('user_id', user.id)
        .eq('dismissed', false)
        .not('insight_type', 'is', null)
        .order('created_at', { ascending: false })
        .limit(20);

      // Load delivery preferences
      const { data: prefs } = await supabase
        .from('insight_delivery_preferences')
        .select('*')
        .eq('user_id', user.id);

      // Load schedule
      const { data: schedule } = await supabase
        .from('insight_schedules')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      return NextResponse.json({ runs: runs || [], alerts: alerts || [], prefs: prefs || [], schedule });
    }

    if (action === 'get_checklist' && caseId) {
      // Load hearing prep checklist items for pre-hearing briefing
      const { data: checklist } = await supabase
        .from('hearing_prep_checklists')
        .select('*')
        .eq('case_id', caseId)
        .order('created_at', { ascending: true });

      const { data: hearings } = await supabase
        .from('hearings')
        .select('*')
        .eq('case_id', caseId)
        .gte('hearing_date', new Date().toISOString())
        .order('hearing_date', { ascending: true })
        .limit(5);

      return NextResponse.json({ checklist: checklist || [], hearings: hearings || [] });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { action, case_id, insight_type, hearing_id, deadline_id } = body;

    // ─── SAVE DELIVERY PREFERENCES ────────────────────────────────────────────
    if (action === 'save_preferences') {
      const { preferences } = body; // Array of { insight_type, enabled, in_platform, email }
      for (const pref of preferences) {
        await supabase
          .from('insight_delivery_preferences')
          .upsert({
            user_id: user.id,
            insight_type: pref.insight_type,
            enabled: pref.enabled,
            in_platform: pref.in_platform,
            email: pref.email,
          }, { onConflict: 'user_id,insight_type' });
      }
      return NextResponse.json({ success: true });
    }

    // ─── DISMISS ALERT ────────────────────────────────────────────────────────
    if (action === 'dismiss_alert') {
      const { alert_id } = body;
      await supabase.from('alerts').update({ dismissed: true, read_at: new Date().toISOString() }).eq('alert_id', alert_id).eq('user_id', user.id);
      return NextResponse.json({ success: true });
    }

    // ─── GENERATE INSIGHT ─────────────────────────────────────────────────────
    if (action === 'generate_insight') {
      if (!case_id || !insight_type) {
        return NextResponse.json({ error: 'case_id and insight_type required' }, { status: 400 });
      }

      // Fetch case data
      const { data: caseData } = await supabase
        .from('cases')
        .select('*')
        .eq('id', case_id)
        .eq('user_id', user.id)
        .maybeSingle();

      if (!caseData) return NextResponse.json({ error: 'Case not found' }, { status: 404 });

      // Fetch delivery preferences
      const { data: pref } = await supabase
        .from('insight_delivery_preferences')
        .select('*')
        .eq('user_id', user.id)
        .eq('insight_type', insight_type)
        .maybeSingle();

      const emailEnabled = pref?.email !== false;
      const platformEnabled = pref?.in_platform !== false;

      // Fetch schedule for delivery email
      const { data: schedule } = await supabase
        .from('insight_schedules')
        .select('delivery_email')
        .eq('user_id', user.id)
        .maybeSingle();

      const { data: profile } = await supabase
        .from('user_profiles')
        .select('full_name, email')
        .eq('id', user.id)
        .maybeSingle();

      const deliveryEmail = schedule?.delivery_email || profile?.email || user.email || '';
      const fullName = profile?.full_name || 'User';

      let insightContent = '';
      let alertMessage = '';
      let alertPriority = 'MEDIUM';
      let emailSubject = '';

      const citations = RAG_CITATIONS[insight_type] || [];
      const citationBlock = citations.length > 0
        ? `\n\nRAG CITATIONS (cite these in your response where applicable):\n${citations.map(c => `• ${c}`).join('\n')}`
        : '';

      // ── PRE-HEARING BRIEFING ──────────────────────────────────────────────
      if (insight_type === 'PRE_HEARING_BRIEFING') {
        const { data: hearings } = await supabase
          .from('hearings')
          .select('*')
          .eq('case_id', case_id)
          .gte('hearing_date', new Date().toISOString())
          .order('hearing_date', { ascending: true })
          .limit(1);

        const { data: checklist } = await supabase
          .from('hearing_prep_checklist')
          .select('*')
          .eq('case_id', case_id);

        const { data: comms } = await supabase
          .from('communications')
          .select('*')
          .eq('case_id', case_id)
          .eq('is_flagged', true)
          .is('resolved_at', null)
          .limit(10);

        const { data: filings } = await supabase
          .from('court_filings')
          .select('*')
          .eq('case_id', case_id)
          .order('created_at', { ascending: false })
          .limit(10);

        const nextHearing = hearings?.[0];
        const completedItems = checklist?.filter(i => i.completed) || [];
        const pendingItems = checklist?.filter(i => !i.completed) || [];

        const prompt = `You are an expert UK family law procedural assistant. Generate a PRE-HEARING BRIEFING for the following case.

CASE: ${caseData.title} (${caseData.case_type || 'Family'}) — ${caseData.case_number || 'No case number'}
COURT: ${caseData.court_name || 'Not specified'}
NEXT HEARING: ${nextHearing ? `${new Date(nextHearing.hearing_date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} — ${nextHearing.hearing_type || 'Hearing'}` : 'No upcoming hearing found'}

CHECKLIST STATUS:
- Completed items (${completedItems.length}): ${completedItems.map(i => i.item_text || i.title).join(', ') || 'None'}
- Outstanding items (${pendingItems.length}): ${pendingItems.map(i => i.item_text || i.title).join(', ') || 'None'}

FLAGGED UNANSWERED COMMUNICATIONS: ${comms?.length || 0} flagged
COURT FILINGS: ${filings?.length || 0} filed

Generate a structured PRE-HEARING BRIEFING with these exact sections:
1. HEARING TYPE AND LEGAL PURPOSE — What type of hearing this is and its legal purpose
2. WHAT THE COURT WILL CONSIDER — What the court will examine at this hearing type (cite FPR rules)
3. DOCUMENTS REQUIRED — Checklist with completion status from the data above
4. OUTSTANDING ITEMS — Incomplete checklist items requiring urgent attention
5. BUNDLE FILING STATUS — Filing status and any deadline
6. FLAGGED COMMUNICATIONS — Any unanswered flagged communications
7. KEY CASE FACTS — Relevant facts for this hearing type
8. NEXT RECOMMENDED ACTIONS — Procedural steps only (no legal strategy)

Be specific, cite FPR rules and Practice Directions. No speculative legal analysis.${citationBlock}`;

        insightContent = await callAnthropic(prompt, 1800);
        alertMessage = `Pre-Hearing Briefing generated — ${nextHearing ? new Date(nextHearing.hearing_date).toLocaleDateString('en-GB') : 'upcoming hearing'} — ${pendingItems.length} outstanding checklist items`;
        alertPriority = 'HIGH';
        emailSubject = `Pre-Hearing Briefing — ${caseData.title} | CourtCraft Advocate`;
      }

      // ── WEEKLY CASE STATUS SUMMARY ────────────────────────────────────────
      else if (insight_type === 'WEEKLY_CASE_STATUS') {
        const fourWeeksAhead = new Date();
        fourWeeksAhead.setDate(fourWeeksAhead.getDate() + 28);

        const [hearingsRes, filingsRes, commsRes, costsRes] = await Promise.all([
          supabase.from('hearings').select('*').eq('case_id', case_id).gte('hearing_date', new Date().toISOString()).lte('hearing_date', fourWeeksAhead.toISOString()).order('hearing_date', { ascending: true }),
          supabase.from('court_filings').select('*').eq('case_id', case_id).eq('response_status', 'pending').limit(10),
          supabase.from('communications').select('*').eq('case_id', case_id).eq('is_flagged', true).is('resolved_at', null).limit(10),
          supabase.from('costs').select('*').eq('case_id', case_id).order('date', { ascending: false }).limit(20),
        ]);

        const totalCosts = (costsRes.data || []).reduce((sum: number, c: any) => sum + (c.amount || 0), 0);

        const prompt = `You are an expert UK family law procedural assistant. Generate a WEEKLY CASE STATUS SUMMARY.

CASE: ${caseData.title} (${caseData.case_type || 'Family'}) — ${caseData.case_number || 'No case number'}
DATE: ${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}

UPCOMING HEARINGS (next 4 weeks): ${hearingsRes.data?.length || 0}
${(hearingsRes.data || []).map((h: any) => `• ${new Date(h.hearing_date).toLocaleDateString('en-GB')} — ${h.hearing_type || 'Hearing'} at ${h.court_name || caseData.court_name || 'court'}`).join('\n') || '• None scheduled'}

OUTSTANDING FILINGS: ${filingsRes.data?.length || 0}
${(filingsRes.data || []).map((f: any) => `• ${f.document_title || f.document_type} — due ${f.submission_date ? new Date(f.submission_date).toLocaleDateString('en-GB') : 'TBC'}`).join('\n') || '• None outstanding'}

FLAGGED COMMUNICATIONS: ${commsRes.data?.length || 0} unresolved
COSTS TO DATE: £${totalCosts.toFixed(2)}

Generate a WEEKLY CASE STATUS SUMMARY with these sections:
1. ACTIVE CASES SUMMARY — Current status and key developments
2. UPCOMING HEARINGS (NEXT 4 WEEKS) — All hearings with dates and preparation notes
3. OUTSTANDING FILINGS — Documents not yet filed with deadlines
4. FLAGGED COMMUNICATIONS — Unresolved flagged items requiring attention
5. COSTS TO DATE — Summary of costs incurred
6. NEXT RECOMMENDED ACTIONS — Top 3-4 procedural steps for this week

Cite applicable FPR rules. No speculative legal analysis.${citationBlock}`;

        insightContent = await callAnthropic(prompt, 1500);
        alertMessage = `Weekly Case Status — ${hearingsRes.data?.length || 0} upcoming hearings, ${filingsRes.data?.length || 0} outstanding filings, £${totalCosts.toFixed(0)} costs to date`;
        alertPriority = 'MEDIUM';
        emailSubject = `Weekly Case Status — ${caseData.title} | CourtCraft Advocate`;
      }

      // ── DEADLINE ALERT ────────────────────────────────────────────────────
      else if (insight_type === 'DEADLINE_ALERT') {
        const daysAhead = body.days_ahead || 7;
        const targetDate = new Date();
        targetDate.setDate(targetDate.getDate() + daysAhead);

        const { data: deadlines } = await supabase
          .from('court_filings')
          .select('*')
          .eq('case_id', case_id)
          .lte('submission_date', targetDate.toISOString())
          .gte('submission_date', new Date().toISOString())
          .order('submission_date', { ascending: true });

        const { data: hearingDeadlines } = await supabase
          .from('hearings')
          .select('*')
          .eq('case_id', case_id)
          .lte('hearing_date', targetDate.toISOString())
          .gte('hearing_date', new Date().toISOString())
          .order('hearing_date', { ascending: true });

        const allDeadlines = [
          ...(deadlines || []).map((d: any) => ({ type: 'filing', date: d.submission_date, description: d.document_title || d.document_type, method: d.filing_method || 'Court filing', doc: d.document_title })),
          ...(hearingDeadlines || []).map((h: any) => ({ type: 'hearing', date: h.hearing_date, description: h.hearing_type || 'Hearing', method: 'Attendance required', doc: 'Court bundle' })),
        ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

        const prompt = `You are an expert UK family law procedural assistant. Generate a DEADLINE ALERT for the following upcoming deadlines.

CASE: ${caseData.title} — ${caseData.case_number || 'No case number'}
ALERT WINDOW: Next ${daysAhead} days

UPCOMING DEADLINES:
${allDeadlines.map(d => `• ${new Date(d.date).toLocaleDateString('en-GB')} — ${d.description} (${d.type}) — Filing method: ${d.method}`).join('\n') || '• No deadlines found in this window'}

For each deadline, provide:
1. DEADLINE DESCRIPTION — What this deadline is and its legal significance
2. DATE — Exact date and days remaining
3. DOCUMENT REQUIRED — What must be filed or prepared
4. FILING METHOD — How to file (e-filing, court counter, post)
5. CONSEQUENCE OF MISSING — What happens if this deadline is missed (cite FPR sanctions rules)
6. IMMEDIATE ACTION REQUIRED — What to do right now

Cite FPR 2010 r.4.3 (sanctions) and r.4.6 (relief from sanctions) where relevant. No speculative legal analysis.${citationBlock}`;

        insightContent = await callAnthropic(prompt, 1200);
        alertMessage = `Deadline Alert — ${allDeadlines.length} deadline(s) in next ${daysAhead} days for ${caseData.title}`;
        alertPriority = daysAhead <= 1 ? 'CRITICAL' : daysAhead <= 3 ? 'HIGH' : 'MEDIUM';
        emailSubject = `⚠️ Deadline Alert (${daysAhead} days) — ${caseData.title} | CourtCraft Advocate`;
      }

      // ── POST-HEARING ACTION SUMMARY ───────────────────────────────────────
      else if (insight_type === 'POST_HEARING_ACTION') {
        const { data: recentHearings } = await supabase
          .from('hearings')
          .select('*')
          .eq('case_id', case_id)
          .lte('hearing_date', new Date().toISOString())
          .order('hearing_date', { ascending: false })
          .limit(1);

        const { data: outcomes } = await supabase
          .from('outcomes')
          .select('*')
          .eq('case_id', case_id)
          .order('created_at', { ascending: false })
          .limit(5);

        const lastHearing = recentHearings?.[0];

        const prompt = `You are an expert UK family law procedural assistant. Generate a POST-HEARING ACTION SUMMARY.

CASE: ${caseData.title} (${caseData.case_type || 'Family'}) — ${caseData.case_number || 'No case number'}
LAST HEARING: ${lastHearing ? `${new Date(lastHearing.hearing_date).toLocaleDateString('en-GB')} — ${lastHearing.hearing_type || 'Hearing'}` : 'Recent hearing'}
RECORDED OUTCOMES: ${outcomes?.length || 0}
${(outcomes || []).slice(0, 3).map((o: any) => `• ${o.outcome_type || 'Outcome'}: ${o.description || o.notes || 'No description'}`).join('\n') || '• No outcomes recorded yet'}

Generate a POST-HEARING ACTION SUMMARY with these sections:
1. HEARING OUTCOME PROMPT — Ask user to record the hearing outcome if not yet done
2. NEXT STEPS BASED ON HEARING TYPE — Specific procedural steps following this type of hearing
3. DIRECTIONS TO COMPLY WITH — Any likely court directions that need actioning
4. DOCUMENTS TO PREPARE — What documents are typically required after this hearing type
5. NEXT HEARING PREPARATION — What to start preparing for the next stage
6. TIMELINE — Typical timeframes for next steps in this case type

Base next steps on the hearing type and case type. Cite FPR rules for directions compliance. No speculative legal analysis.${citationBlock}`;

        insightContent = await callAnthropic(prompt, 1500);
        alertMessage = `Post-Hearing Action Summary — ${lastHearing ? new Date(lastHearing.hearing_date).toLocaleDateString('en-GB') : 'recent hearing'} — action required`;
        alertPriority = 'HIGH';
        emailSubject = `Post-Hearing Action Summary — ${caseData.title} | CourtCraft Advocate`;
      }

      // ── MONTHLY COST REVIEW ───────────────────────────────────────────────
      else if (insight_type === 'MONTHLY_COST_REVIEW') {
        const [costsRes, budgetRes, invoicesRes, formERes] = await Promise.all([
          supabase.from('costs').select('*').eq('case_id', case_id).order('date', { ascending: false }),
          supabase.from('budget_thresholds').select('*').eq('case_id', case_id).maybeSingle(),
          supabase.from('costs').select('*').eq('case_id', case_id).eq('paid_status', 'Unpaid').limit(20),
          supabase.from('form_e_sections').select('*').eq('case_id', case_id),
        ]);

        const costs = costsRes.data || [];
        const budget = budgetRes.data;
        const unpaidInvoices = invoicesRes.data || [];
        const formESections = formERes.data || [];

        const byCategory: Record<string, number> = {};
        costs.forEach((c: any) => {
          byCategory[c.category || 'Miscellaneous'] = (byCategory[c.category || 'Miscellaneous'] || 0) + (c.amount || 0);
        });
        const totalCosts = costs.reduce((sum: number, c: any) => sum + (c.amount || 0), 0);
        const incompleteForms = formESections.filter((s: any) => !s.is_complete);

        const prompt = `You are an expert UK family law procedural assistant. Generate a MONTHLY COST REVIEW.

CASE: ${caseData.title} (${caseData.case_type || 'Family'}) — ${caseData.case_number || 'No case number'}
MONTH: ${new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}

COSTS BY CATEGORY:
${Object.entries(byCategory).map(([cat, amt]) => `• ${cat}: £${(amt as number).toFixed(2)}`).join('\n') || '• No costs recorded'}

TOTAL COSTS TO DATE: £${totalCosts.toFixed(2)}
BUDGET: ${budget ? `£${budget.budget_amount} (${totalCosts > budget.budget_amount ? '⚠️ OVER BUDGET by £' + (totalCosts - budget.budget_amount).toFixed(2) : 'within budget'})` : 'No budget set'}
OUTSTANDING INVOICES: ${unpaidInvoices.length} unpaid (£${unpaidInvoices.reduce((s: number, i: any) => s + (i.amount || 0), 0).toFixed(2)})
FORM E INCOMPLETE SECTIONS: ${incompleteForms.length} (${incompleteForms.map((s: any) => `Part ${s.part_number}`).join(', ') || 'None'})

Generate a MONTHLY COST REVIEW with these sections:
1. COSTS TO DATE BY CATEGORY — Breakdown with amounts
2. COSTS VS BUDGET — Budget comparison and variance analysis
3. OUTSTANDING INVOICES — Unpaid invoices requiring attention
4. FORM E ALIGNMENT CHECK — ${caseData.case_type === 'Financial Remedies' ? 'Cross-reference costs against Form E financial disclosure (FPR 2010 r.9.14)' : 'Not applicable (not a Financial Remedies case)'}
5. COST MANAGEMENT RECOMMENDATIONS — Procedural steps to manage costs

Cite PD28A and FPR 2010 r.28.1 for costs rules. No speculative legal analysis.${citationBlock}`;

        insightContent = await callAnthropic(prompt, 1500);
        alertMessage = `Monthly Cost Review — £${totalCosts.toFixed(0)} total costs${budget && totalCosts > budget.budget_amount ? ' — OVER BUDGET' : ''}${unpaidInvoices.length > 0 ? ` — ${unpaidInvoices.length} unpaid invoices` : ''}`;
        alertPriority = budget && totalCosts > budget.budget_amount ? 'HIGH' : 'MEDIUM';
        emailSubject = `Monthly Cost Review — ${caseData.title} | CourtCraft Advocate`;
      }

      if (!insightContent) {
        return NextResponse.json({ error: 'Unknown insight_type' }, { status: 400 });
      }

      // ── STORE ALERT IN alerts TABLE ───────────────────────────────────────
      let alertId: string | null = null;
      if (platformEnabled) {
        const { data: alertRow } = await supabase
          .from('alerts')
          .insert({
            case_id,
            user_id: user.id,
            alert_type: insight_type,
            alert_message: alertMessage,
            priority: alertPriority,
            due_date: new Date().toISOString().split('T')[0],
            tool_link: '/dashboard',
            dismissed: false,
            insight_type,
            insight_generated_at: new Date().toISOString(),
            insight_content: { text: insightContent, citations: RAG_CITATIONS[insight_type] || [] },
          })
          .select('alert_id')
          .single();
        alertId = alertRow?.alert_id || null;
      }

      // ── WRITE TO audit_log (IMMUTABLE) ────────────────────────────────────
      await supabase.from('audit_log').insert({
        case_id,
        action: `INSIGHT_GENERATED:${insight_type}`,
        tool: 'insight-scheduler',
        user_id: user.id,
        timestamp: new Date().toISOString(),
        insight_type,
        generated_at: new Date().toISOString(),
        after_state: {
          insight_type,
          generated_at: new Date().toISOString(),
          alert_id: alertId,
          rag_citations: RAG_CITATIONS[insight_type] || [],
        },
      });

      // ── LOG TO scheduled_insight_runs ─────────────────────────────────────
      await supabase.from('scheduled_insight_runs').insert({
        user_id: user.id,
        case_id,
        insight_type,
        trigger_reason: body.trigger_reason || 'manual',
        generated_at: new Date().toISOString(),
        delivered_email: false,
        delivered_platform: platformEnabled,
        alert_id: alertId,
        content_snapshot: { text: insightContent.slice(0, 2000), citations: RAG_CITATIONS[insight_type] || [] },
      });

      // ── SEND EMAIL ────────────────────────────────────────────────────────
      if (emailEnabled && deliveryEmail) {
        const emailHtml = buildEmailHtml(
          emailSubject.replace(' | CourtCraft Advocate', ''),
          `Generated ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} — RAG-grounded procedural insight`,
          insightContent,
          caseData.title
        );
        await sendEmail(deliveryEmail, emailSubject, emailHtml);

        // Update delivered_email flag
        if (alertId) {
          await supabase
            .from('scheduled_insight_runs')
            .update({ delivered_email: true })
            .eq('alert_id', alertId)
            .eq('user_id', user.id);
        }
      }

      return NextResponse.json({
        success: true,
        insight_type,
        content: insightContent,
        alert_id: alertId,
        citations: RAG_CITATIONS[insight_type] || [],
        alert_message: alertMessage,
      });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err: any) {
    console.error('insight-scheduler error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
