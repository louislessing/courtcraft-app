// @ts-nocheck
// Deployed: 2026-06-06
// Tool 16 — INSIGHT SCHEDULER — Prompt Block 6.4
// Scheduled edge function: 5 insight types, RAG-grounded, alerts table + audit_log
import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

declare const Deno: { env: { get(key: string): string | undefined } };

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY")!;
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "*",
};

// RAG citations per insight type
const RAG_CITATIONS: Record<string, string[]> = {
  PRE_HEARING_BRIEFING: [
    "FPR 2010 r.12.12 — Case Management Hearing requirements",
    "FPR 2010 r.27.11 — Attendance at hearings",
    "PD27A — Family Proceedings: Court Bundles",
    "FPR 2010 r.22.1 — Evidence at hearings",
    "PD12B — Child Arrangements Programme",
  ],
  WEEKLY_CASE_STATUS: [
    "FPR 2010 r.4.1 — Case management powers",
    "FPR 2010 r.12.12 — Directions hearings",
    "PD12A — Care, Supervision and other Part 4 Proceedings",
  ],
  DEADLINE_ALERT: [
    "FPR 2010 r.4.3 — Sanctions for non-compliance",
    "FPR 2010 r.4.6 — Relief from sanctions",
    "CPR r.3.9 — Relief from sanctions",
    "PD27A — Bundle filing deadlines",
  ],
  POST_HEARING_ACTION: [
    "FPR 2010 r.12.12 — Directions following hearing",
    "FPR 2010 r.4.1(3) — Court directions",
    "PD12B — Next steps after Child Arrangements hearing",
  ],
  MONTHLY_COST_REVIEW: [
    "FPR 2010 r.28.1 — Costs in family proceedings",
    "PD28A — Costs",
    "Form H — Costs estimate",
    "Form E r.9.14 — Financial disclosure",
  ],
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const now = new Date();

    let targetUserId: string | null = null;
    let manualEmail: string | null = null;
    let manualInsightType: string | null = null;
    let manualCaseId: string | null = null;

    if (req.method === "POST") {
      try {
        const body = await req.json();
        targetUserId = body.user_id || null;
        manualEmail = body.email || null;
        manualInsightType = body.insight_type || null;
        manualCaseId = body.case_id || null;
      } catch { /* no body */ }
    }

    // ── Determine which schedules to process ──────────────────────────────────
    let query = supabase.from("insight_schedules").select("*").eq("is_active", true);
    if (targetUserId) {
      query = query.eq("user_id", targetUserId);
    } else {
      query = query.lte("next_run_at", now.toISOString());
    }

    const { data: schedules, error: schedErr } = await query;
    if (schedErr) throw schedErr;
    if (!schedules || schedules.length === 0) {
      return new Response(JSON.stringify({ processed: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let processed = 0;
    const errors: string[] = [];

    for (const schedule of schedules) {
      try {
        await processUserInsights(supabase, schedule, manualEmail, manualInsightType, manualCaseId, now);
        processed++;
      } catch (err: any) {
        errors.push(`User ${schedule.user_id}: ${err.message}`);
        console.error(`Failed for user ${schedule.user_id}:`, err);
      }
    }

    return new Response(JSON.stringify({ processed, errors }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: any) {
    console.error("scheduled-insights error:", err);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

async function processUserInsights(
  supabase: any,
  schedule: any,
  overrideEmail: string | null,
  insightTypeOverride: string | null,
  caseIdOverride: string | null,
  now: Date
) {
  const userId = schedule.user_id;

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("full_name, email")
    .eq("id", userId)
    .maybeSingle();

  const fullName = profile?.full_name || profile?.email || "User";
  const deliveryEmail = overrideEmail || schedule.delivery_email;

  // Fetch active case
  let caseQuery = supabase.from("cases").select("*").eq("user_id", userId).eq("status", "active").limit(1);
  if (caseIdOverride) caseQuery = supabase.from("cases").select("*").eq("id", caseIdOverride).eq("user_id", userId);
  const { data: caseRows } = await caseQuery;
  const activeCase = caseRows?.[0] || null;
  const caseId = activeCase?.id || null;

  if (!caseId) return; // No active case — skip

  // Determine which insight types to generate
  const insightTypesToRun = insightTypeOverride
    ? [insightTypeOverride]
    : await determineScheduledInsightTypes(supabase, userId, caseId, schedule, now);

  for (const insightType of insightTypesToRun) {
    try {
      await generateAndDeliverInsight(supabase, userId, caseId, activeCase, insightType, deliveryEmail, fullName, schedule, now);
    } catch (err: any) {
      console.error(`Failed to generate ${insightType} for user ${userId}:`, err);
    }
  }

  // Update schedule next_run_at
  const nextRunAt = computeNextRun(schedule, now);
  await supabase
    .from("insight_schedules")
    .update({ last_sent_at: now.toISOString(), next_run_at: nextRunAt.toISOString() })
    .eq("id", schedule.id);
}

async function determineScheduledInsightTypes(
  supabase: any,
  userId: string,
  caseId: string,
  schedule: any,
  now: Date
): Promise<string[]> {
  const types: string[] = [];
  const dayOfWeek = now.getUTCDay(); // 0=Sun, 1=Mon

  // WEEKLY CASE STATUS — every Monday
  if (dayOfWeek === 1 && schedule.weekly_summary_enabled !== false) {
    types.push("WEEKLY_CASE_STATUS");
  }

  // PRE-HEARING BRIEFING — 72 hours before hearing
  if (schedule.pre_hearing_enabled !== false) {
    const in72h = new Date(now.getTime() + 72 * 60 * 60 * 1000);
    const in48h = new Date(now.getTime() + 48 * 60 * 60 * 1000);
    const { data: upcomingHearings } = await supabase
      .from("hearings")
      .select("id, hearing_date, hearing_type")
      .eq("case_id", caseId)
      .gte("hearing_date", in48h.toISOString())
      .lte("hearing_date", in72h.toISOString())
      .limit(1);
    if (upcomingHearings && upcomingHearings.length > 0) {
      types.push("PRE_HEARING_BRIEFING");
    }
  }

  // DEADLINE ALERTS — 7, 3, 1 days before deadline
  if (schedule.deadline_alerts_enabled !== false) {
    for (const days of [7, 3, 1]) {
      const targetDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
      const windowStart = new Date(targetDate.getTime() - 12 * 60 * 60 * 1000);
      const windowEnd = new Date(targetDate.getTime() + 12 * 60 * 60 * 1000);
      const { data: deadlines } = await supabase
        .from("court_filings")
        .select("id")
        .eq("case_id", caseId)
        .gte("submission_date", windowStart.toISOString())
        .lte("submission_date", windowEnd.toISOString())
        .limit(1);
      if (deadlines && deadlines.length > 0) {
        types.push("DEADLINE_ALERT");
        break; // Only add once
      }
    }
  }

  // POST-HEARING ACTION — within 24h of hearing
  if (schedule.post_hearing_enabled !== false) {
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const { data: recentHearings } = await supabase
      .from("hearings")
      .select("id")
      .eq("case_id", caseId)
      .gte("hearing_date", yesterday.toISOString())
      .lte("hearing_date", now.toISOString())
      .limit(1);
    if (recentHearings && recentHearings.length > 0) {
      types.push("POST_HEARING_ACTION");
    }
  }

  // MONTHLY COST REVIEW — first day of month
  if (now.getUTCDate() === 1 && schedule.monthly_cost_review_enabled !== false) {
    types.push("MONTHLY_COST_REVIEW");
  }

  return types;
}

async function generateAndDeliverInsight(
  supabase: any,
  userId: string,
  caseId: string,
  activeCase: any,
  insightType: string,
  deliveryEmail: string,
  fullName: string,
  schedule: any,
  now: Date
) {
  const citations = RAG_CITATIONS[insightType] || [];
  const citationBlock = citations.length > 0
    ? `\n\nRAG CITATIONS (cite these in your response):\n${citations.map((c: string) => `• ${c}`).join("\n")}`
    : "";

  let prompt = "";
  let alertMessage = "";
  let alertPriority = "MEDIUM";
  let emailSubject = "";

  // ── Build prompt per insight type ─────────────────────────────────────────
  if (insightType === "PRE_HEARING_BRIEFING") {
    const { data: hearings } = await supabase.from("hearings").select("*").eq("case_id", caseId).gte("hearing_date", now.toISOString()).order("hearing_date", { ascending: true }).limit(1);
    const { data: checklist } = await supabase.from("hearing_prep_checklist").select("*").eq("case_id", caseId);
    const { data: comms } = await supabase.from("communications").select("*").eq("case_id", caseId).eq("is_flagged", true).is("resolved_at", null).limit(5);
    const { data: filings } = await supabase.from("court_filings").select("*").eq("case_id", caseId).order("created_at", { ascending: false }).limit(5);

    const nextHearing = hearings?.[0];
    const pendingItems = (checklist || []).filter((i: any) => !i.completed);
    const completedItems = (checklist || []).filter((i: any) => i.completed);

    prompt = `You are an expert UK family law procedural assistant. Generate a PRE-HEARING BRIEFING.

CASE: ${activeCase.title} (${activeCase.case_type || "Family"}) — ${activeCase.case_number || "No case number"}
COURT: ${activeCase.court_name || "Not specified"}
NEXT HEARING: ${nextHearing ? `${new Date(nextHearing.hearing_date).toLocaleDateString("en-GB")} — ${nextHearing.hearing_type || "Hearing"}` : "No upcoming hearing"}
CHECKLIST: ${completedItems.length} completed, ${pendingItems.length} outstanding
OUTSTANDING ITEMS: ${pendingItems.map((i: any) => i.item_text || i.title).join(", ") || "None"}
FLAGGED COMMS: ${comms?.length || 0}
FILINGS: ${filings?.length || 0}

Generate a PRE-HEARING BRIEFING with sections:
1. HEARING TYPE AND LEGAL PURPOSE
2. WHAT THE COURT WILL CONSIDER (cite FPR rules)
3. DOCUMENTS REQUIRED — checklist with completion status
4. OUTSTANDING INCOMPLETE ITEMS
5. BUNDLE FILING STATUS AND DEADLINE
6. FLAGGED UNANSWERED COMMUNICATIONS
7. KEY CASE FACTS RELEVANT TO THIS HEARING TYPE
8. NEXT RECOMMENDED ACTIONS (procedural only — no legal strategy)

No speculative legal analysis. Cite all procedural statements.${citationBlock}`;

    alertMessage = `Pre-Hearing Briefing — ${nextHearing ? new Date(nextHearing.hearing_date).toLocaleDateString("en-GB") : "upcoming hearing"} — ${pendingItems.length} outstanding items`;
    alertPriority = "HIGH";
    emailSubject = `Pre-Hearing Briefing — ${activeCase.title}`;
  }

  else if (insightType === "WEEKLY_CASE_STATUS") {
    const fourWeeksAhead = new Date(now.getTime() + 28 * 24 * 60 * 60 * 1000);
    const [hearingsRes, filingsRes, commsRes, costsRes] = await Promise.all([
      supabase.from("hearings").select("*").eq("case_id", caseId).gte("hearing_date", now.toISOString()).lte("hearing_date", fourWeeksAhead.toISOString()).order("hearing_date", { ascending: true }),
      supabase.from("court_filings").select("*").eq("case_id", caseId).eq("response_status", "pending").limit(10),
      supabase.from("communications").select("*").eq("case_id", caseId).eq("is_flagged", true).is("resolved_at", null).limit(10),
      supabase.from("costs").select("*").eq("case_id", caseId),
    ]);
    const totalCosts = (costsRes.data || []).reduce((s: number, c: any) => s + (c.amount || 0), 0);

    prompt = `You are an expert UK family law procedural assistant. Generate a WEEKLY CASE STATUS SUMMARY.

CASE: ${activeCase.title} — ${activeCase.case_number || "No case number"}
DATE: ${now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
UPCOMING HEARINGS (4 weeks): ${hearingsRes.data?.length || 0}
${(hearingsRes.data || []).map((h: any) => `• ${new Date(h.hearing_date).toLocaleDateString("en-GB")} — ${h.hearing_type || "Hearing"}`).join("\n") || "• None"}
OUTSTANDING FILINGS: ${filingsRes.data?.length || 0}
FLAGGED COMMS: ${commsRes.data?.length || 0}
COSTS TO DATE: £${totalCosts.toFixed(2)}

Generate WEEKLY CASE STATUS SUMMARY with sections:
1. ACTIVE CASES SUMMARY
2. UPCOMING HEARINGS (NEXT 4 WEEKS)
3. OUTSTANDING FILINGS
4. FLAGGED COMMUNICATIONS
5. COSTS TO DATE
6. NEXT RECOMMENDED ACTIONS (top 3-4 procedural steps)

Cite FPR rules. No speculative legal analysis.${citationBlock}`;

    alertMessage = `Weekly Status — ${hearingsRes.data?.length || 0} hearings, ${filingsRes.data?.length || 0} filings, £${totalCosts.toFixed(0)} costs`;
    alertPriority = "MEDIUM";
    emailSubject = `Weekly Case Status — ${activeCase.title}`;
  }

  else if (insightType === "DEADLINE_ALERT") {
    const sevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const { data: deadlines } = await supabase.from("court_filings").select("*").eq("case_id", caseId).lte("submission_date", sevenDays.toISOString()).gte("submission_date", now.toISOString()).order("submission_date", { ascending: true });
    const { data: hearingDeadlines } = await supabase.from("hearings").select("*").eq("case_id", caseId).lte("hearing_date", sevenDays.toISOString()).gte("hearing_date", now.toISOString()).order("hearing_date", { ascending: true });

    const allDeadlines = [
      ...(deadlines || []).map((d: any) => ({ type: "filing", date: d.submission_date, desc: d.document_title || d.document_type, method: d.filing_method || "Court filing" })),
      ...(hearingDeadlines || []).map((h: any) => ({ type: "hearing", date: h.hearing_date, desc: h.hearing_type || "Hearing", method: "Attendance required" })),
    ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    const daysToFirst = allDeadlines.length > 0 ? Math.ceil((new Date(allDeadlines[0].date).getTime() - now.getTime()) / (1000 * 60 * 60 * 24)) : 7;

    prompt = `You are an expert UK family law procedural assistant. Generate a DEADLINE ALERT.

CASE: ${activeCase.title} — ${activeCase.case_number || "No case number"}
DEADLINES IN NEXT 7 DAYS:
${allDeadlines.map((d: any) => `• ${new Date(d.date).toLocaleDateString("en-GB")} — ${d.desc} (${d.type}) — ${d.method}`).join("\n") || "• No deadlines found"}

For each deadline provide:
1. DEADLINE DESCRIPTION AND LEGAL SIGNIFICANCE
2. DATE AND DAYS REMAINING
3. DOCUMENT REQUIRED
4. FILING METHOD
5. CONSEQUENCE OF MISSING (cite FPR 2010 r.4.3 sanctions)
6. IMMEDIATE ACTION REQUIRED

No speculative legal analysis.${citationBlock}`;

    alertMessage = `Deadline Alert — ${allDeadlines.length} deadline(s) in next 7 days`;
    alertPriority = daysToFirst <= 1 ? "CRITICAL" : daysToFirst <= 3 ? "HIGH" : "MEDIUM";
    emailSubject = `⚠️ Deadline Alert — ${activeCase.title}`;
  }

  else if (insightType === "POST_HEARING_ACTION") {
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const { data: recentHearings } = await supabase.from("hearings").select("*").eq("case_id", caseId).gte("hearing_date", yesterday.toISOString()).lte("hearing_date", now.toISOString()).order("hearing_date", { ascending: false }).limit(1);
    const { data: outcomes } = await supabase.from("outcomes").select("*").eq("case_id", caseId).order("created_at", { ascending: false }).limit(3);

    const lastHearing = recentHearings?.[0];

    prompt = `You are an expert UK family law procedural assistant. Generate a POST-HEARING ACTION SUMMARY.

CASE: ${activeCase.title} (${activeCase.case_type || "Family"}) — ${activeCase.case_number || "No case number"}
LAST HEARING: ${lastHearing ? `${new Date(lastHearing.hearing_date).toLocaleDateString("en-GB")} — ${lastHearing.hearing_type || "Hearing"}` : "Recent hearing"}
RECORDED OUTCOMES: ${outcomes?.length || 0}

Generate POST-HEARING ACTION SUMMARY with sections:
1. HEARING OUTCOME PROMPT — Prompt user to record outcome if not done
2. NEXT STEPS BASED ON HEARING TYPE — Specific procedural steps
3. DIRECTIONS TO COMPLY WITH — Likely court directions
4. DOCUMENTS TO PREPARE — What is typically required after this hearing type
5. NEXT HEARING PREPARATION — What to start preparing
6. TIMELINE — Typical timeframes for next steps

Cite FPR rules for directions compliance. No speculative legal analysis.${citationBlock}`;

    alertMessage = `Post-Hearing Action Summary — ${lastHearing ? new Date(lastHearing.hearing_date).toLocaleDateString("en-GB") : "recent hearing"} — action required`;
    alertPriority = "HIGH";
    emailSubject = `Post-Hearing Action Summary — ${activeCase.title}`;
  }

  else if (insightType === "MONTHLY_COST_REVIEW") {
    const [costsRes, budgetRes, invoicesRes, formERes] = await Promise.all([
      supabase.from("costs").select("*").eq("case_id", caseId),
      supabase.from("budget_thresholds").select("*").eq("case_id", caseId).maybeSingle(),
      supabase.from("costs").select("*").eq("case_id", caseId).eq("paid_status", "Unpaid"),
      supabase.from("form_e_sections").select("*").eq("case_id", caseId),
    ]);

    const costs = costsRes.data || [];
    const budget = budgetRes.data;
    const unpaidInvoices = invoicesRes.data || [];
    const formESections = formERes.data || [];
    const byCategory: Record<string, number> = {};
    costs.forEach((c: any) => { byCategory[c.category || "Miscellaneous"] = (byCategory[c.category || "Miscellaneous"] || 0) + (c.amount || 0); });
    const totalCosts = costs.reduce((s: number, c: any) => s + (c.amount || 0), 0);
    const incompleteForms = formESections.filter((s: any) => !s.is_complete);

    prompt = `You are an expert UK family law procedural assistant. Generate a MONTHLY COST REVIEW.

CASE: ${activeCase.title} (${activeCase.case_type || "Family"}) — ${activeCase.case_number || "No case number"}
MONTH: ${now.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
COSTS BY CATEGORY:
${Object.entries(byCategory).map(([cat, amt]) => `• ${cat}: £${(amt as number).toFixed(2)}`).join("\n") || "• No costs recorded"}
TOTAL: £${totalCosts.toFixed(2)}
BUDGET: ${budget ? `£${budget.budget_amount} (${totalCosts > budget.budget_amount ? "OVER BUDGET by £" + (totalCosts - budget.budget_amount).toFixed(2) : "within budget"})` : "Not set"}
OUTSTANDING INVOICES: ${unpaidInvoices.length}
FORM E INCOMPLETE: ${incompleteForms.length} sections

Generate MONTHLY COST REVIEW with sections:
1. COSTS TO DATE BY CATEGORY
2. COSTS VS BUDGET
3. OUTSTANDING INVOICES
4. FORM E ALIGNMENT CHECK (${activeCase.case_type === "Financial Remedies" ? "FPR 2010 r.9.14 cross-reference" : "N/A — not Financial Remedies"})
5. COST MANAGEMENT RECOMMENDATIONS

Cite PD28A and FPR 2010 r.28.1. No speculative legal analysis.${citationBlock}`;

    alertMessage = `Monthly Cost Review — £${totalCosts.toFixed(0)} total${budget && totalCosts > budget.budget_amount ? " — OVER BUDGET" : ""}${unpaidInvoices.length > 0 ? ` — ${unpaidInvoices.length} unpaid` : ""}`;
    alertPriority = budget && totalCosts > budget.budget_amount ? "HIGH" : "MEDIUM";
    emailSubject = `Monthly Cost Review — ${activeCase.title}`;
  }

  if (!prompt) return;

  // ── Call Anthropic (Claude model fallback: previous model, then next up) ──
  const claudeChain = (() => {
    const LADDER = ["claude-haiku-4-5", "claude-sonnet-4-5", "claude-opus-4-5"];
    const requested = "claude-sonnet-4-5-20250929";
    const tier = requested.includes("haiku") ? 0 : requested.includes("opus") ? 2 : 1;
    const order: number[] = [];
    const push = (i: number) => { if (i >= 0 && i < LADDER.length && !order.includes(i)) order.push(i); };
    push(tier); push(tier - 1); push(tier + 1);
    for (let i = 0; i < LADDER.length; i++) push(i);
    const chain = [requested];
    for (let i of order) if (!chain.includes(LADDER[i])) chain.push(LADDER[i]);
    return chain;
  })();

  let anthropicRes: Response | null = null;
  let anthropicErr = "";
  for (const model of claudeChain) {
    try {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model,
          max_tokens: 1800,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (r.ok) { anthropicRes = r; break; }
      anthropicErr = await r.text();
      if (r.status === 401) break; // bad key — every model fails identically
      console.warn(`[claude-fallback] ${model} failed (HTTP ${r.status}); trying next model`);
    } catch (e) {
      anthropicErr = e instanceof Error ? e.message : String(e);
      console.warn(`[claude-fallback] ${model} network error: ${anthropicErr.slice(0, 120)}`);
    }
  }

  if (!anthropicRes) throw new Error(`Anthropic error: ${anthropicErr}`);
  const anthropicData = await anthropicRes.json();
  const insightText: string = anthropicData.content?.[0]?.text || "";
  if (!insightText) throw new Error("Empty insight response");

  // ── Store alert in alerts table ────────────────────────────────────────────
  const { data: alertRow } = await supabase
    .from("alerts")
    .insert({
      case_id: caseId,
      user_id: userId,
      alert_type: insightType,
      alert_message: alertMessage,
      priority: alertPriority,
      due_date: now.toISOString().split("T")[0],
      tool_link: "/dashboard",
      dismissed: false,
      insight_type: insightType,
      insight_generated_at: now.toISOString(),
      insight_content: { text: insightText, citations },
    })
    .select("alert_id")
    .single();

  const alertId = alertRow?.alert_id || null;

  // ── Write to audit_log (IMMUTABLE) ─────────────────────────────────────────
  await supabase.from("audit_log").insert({
    case_id: caseId,
    action: `INSIGHT_GENERATED:${insightType}`,
    tool: "insight-scheduler",
    user_id: userId,
    timestamp: now.toISOString(),
    insight_type: insightType,
    generated_at: now.toISOString(),
    after_state: {
      insight_type: insightType,
      generated_at: now.toISOString(),
      alert_id: alertId,
      rag_citations: citations,
    },
  });

  // ── Log to scheduled_insight_runs ─────────────────────────────────────────
  await supabase.from("scheduled_insight_runs").insert({
    user_id: userId,
    case_id: caseId,
    insight_type: insightType,
    trigger_reason: "scheduled",
    generated_at: now.toISOString(),
    delivered_email: false,
    delivered_platform: true,
    alert_id: alertId,
    content_snapshot: { text: insightText.slice(0, 2000), citations },
  });

  // ── Send email ─────────────────────────────────────────────────────────────
  if (deliveryEmail) {
    const emailHtml = buildInsightEmail(emailSubject, insightText, activeCase.title, fullName, citations, now);
    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "CourtCraft Advocate <noreply@courtcraftadvocate.com>",
        to: [deliveryEmail],
        subject: `${emailSubject} | CourtCraft Advocate`,
        html: emailHtml,
      }),
    });

    if (resendRes.ok && alertId) {
      await supabase.from("scheduled_insight_runs").update({ delivered_email: true }).eq("alert_id", alertId).eq("user_id", userId);
    }
  }
}

function computeNextRun(schedule: any, from: Date): Date {
  const next = new Date(from);
  if (schedule.frequency === "weekly") {
    const targetDay = schedule.day_of_week ?? 1;
    const currentDay = next.getUTCDay();
    let daysUntil = (targetDay - currentDay + 7) % 7;
    if (daysUntil === 0) daysUntil = 7;
    next.setUTCDate(next.getUTCDate() + daysUntil);
  } else {
    const targetDay = schedule.day_of_month ?? 1;
    next.setUTCMonth(next.getUTCMonth() + 1);
    next.setUTCDate(Math.min(targetDay, 28));
  }
  next.setUTCHours(schedule.hour_utc ?? 8, 0, 0, 0);
  return next;
}

function buildInsightEmail(title: string, content: string, caseTitle: string, fullName: string, citations: string[], now: Date): string {
  const citationsHtml = citations.length > 0
    ? `<div style="background:#1a2035;border:1px solid #c9a84c33;border-radius:8px;padding:12px;margin:16px 0;">
        <p style="color:#c9a84c;font-size:11px;font-weight:bold;margin:0 0 8px;text-transform:uppercase;letter-spacing:1px;">📚 RAG Citations</p>
        ${citations.map((c: string) => `<p style="color:#aaa;font-size:11px;margin:2px 0;">• ${c}</p>`).join("")}
      </div>`
    : "";

  return `
    <div style="font-family:Georgia,serif;background:#0a0f1e;color:#fff;padding:40px;max-width:600px;margin:0 auto;">
      <div style="border-bottom:1px solid #c9a84c44;padding-bottom:20px;margin-bottom:24px;">
        <h1 style="color:#c9a84c;font-size:20px;margin:0 0 6px;">${title}</h1>
        <p style="color:#aaa;font-size:13px;margin:0;">CourtCraft Advocate — RAG-Grounded Procedural Intelligence</p>
      </div>
      <p style="color:#ccc;font-size:13px;">Hi ${fullName}, your automated insight for <strong style="color:#fff;">${caseTitle}</strong> has been generated.</p>
      <p style="color:#888;font-size:11px;">Generated: ${now.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
      ${citationsHtml}
      <div style="background:#1a2035;border:1px solid #c9a84c33;border-radius:12px;padding:20px;margin:20px 0;white-space:pre-wrap;color:#ccc;font-size:13px;line-height:1.8;">${content}</div>
      <a href="https://courtcraftadvocate.com/dashboard" style="display:inline-block;background:linear-gradient(135deg,#c9a84c,#f0d080);color:#0a0f1e;padding:14px 28px;border-radius:12px;text-decoration:none;font-weight:bold;margin-top:20px;">View Dashboard →</a>
      <p style="color:#555;font-size:11px;margin-top:30px;border-top:1px solid #1a2035;padding-top:16px;">
        This is an automated RAG-grounded insight. Not legal advice. CourtCraft Advocate provides McKenzie Friend lay support only.<br/>
        You can configure delivery preferences from your dashboard settings.
      </p>
    </div>`;
}
