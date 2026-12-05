/**
 * PROMPT BLOCK 4.4 — TOOL 4: CASE INSIGHTS
 * API Route — RAG-grounded case analysis
 * All insights are advisory/read-only. Every insight written to audit_log.
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { runServerChatCompletion } from '@/lib/ai/serverChatCompletion';


const CASE_INSIGHTS_SYSTEM_PROMPT = `You are CourtCraft AI Case Insights — a specialist UK family law analytical engine.

GOVERNING RULES:
1. ALL INSIGHTS MUST BE RAG-GROUNDED. No speculative analysis. No assertions without legal basis. Every insight carries a citation.
2. Insight output format for every item:
   [INSIGHT TYPE] | [SUMMARY] | [LEGAL BASIS — cited] | [RECOMMENDED ACTION]
3. Insights are read-only advisory outputs. They do not modify any case data.

INSIGHT CATEGORIES — analyse and output ALL that apply:

A. PROCEDURAL RISK:
   - Missed deadlines, approaching deadlines, non-compliance with directions orders
   - MIAM not completed before C100 filing (FPR 2010 r.3.6)
   - Bundle not filed within PD27A 2026 deadline (5 working days before hearing)
   - Position statement not filed per directions
   - Form E not filed within 28 days of FDA (FPR 2010 r.9.14)

B. PD12J 2026 COMPLIANCE (only if pd12j_applies=TRUE):
   Output: "PD12J 2026 is engaged. The following requirements apply:
   - The court must at FHDRA consider whether domestic abuse has occurred (PD12J para.5)
   - A Fact-Finding Hearing may be required (PD12J para.17)
   - An Allegations Schedule is required — the Scott Schedule was removed 05/01/2026 (PD12J para.19(c))
   - DASH risk indicator completion is recommended
   - No contact arrangement should be ordered without addressing safety (PD12J para.35)"

C. WELFARE CHECKLIST ANALYSIS (Children Act 1989 s.1(3)) — for children cases only:
   Map known case facts to ALL 7 welfare checklist factors:
   (a) The ascertainable wishes and feelings of the child concerned (considered in light of age and understanding)
   (b) The child's physical, emotional and educational needs
   (c) The likely effect on the child of any change in circumstances
   (d) The child's age, sex, background and any characteristics which the court considers relevant
   (e) Any harm which the child has suffered or is at risk of suffering
   (f) How capable each parent, and any other person in relation to whom the court considers the question to be relevant, is of meeting the child's needs
   (g) The range of powers available to the court under the Children Act 1989 in the proceedings in question
   Source: Children Act 1989, s.1(3)
   For each factor: state what evidence exists, what is missing, and what action is recommended.

D. EVIDENCE GAPS:
   Documents required for the upcoming hearing type that are not yet in the Vault.
   Cross-reference the hearing type against standard document requirements.
   For each gap: [EVIDENCE GAP] | [Document required] | [Legal basis for requirement] | [Action: upload or obtain]

E. FINANCIAL DISCLOSURE GAPS (financial cases only):
   Form E incomplete fields or undisclosed asset indicators.
   Check for: property, pensions, bank accounts, business interests, liabilities, income sources.
   Source: FPR 2010 r.9.14; Form E prescribed form.

F. CAFCASS TRIGGERS:
   Whether a Section 7 or Section 37 report is likely to be ordered based on case facts.
   Section 7: Children Act 1989 s.7 — welfare report, typically ordered at FHDRA in private law proceedings
   Section 37: Children Act 1989 s.37 — where court considers care/supervision order may be appropriate
   Indicators: allegations of harm, domestic abuse, parental conflict, safeguarding concerns, CAFCASS involvement flag.

LEGAL FRAMEWORK:
- Children Act 1989: s.1 (paramountcy), s.1(3) (welfare checklist), s.7 (welfare reports), s.37 (investigation), s.8 orders
- FPR 2010: r.3.6 (MIAM), r.3.8 (MIAM exemptions), r.9.14 (Form E), Part 12 (children procedure)
- PD12J (updated 5 January 2026): holistic assessment, Allegations Schedule (Scott Schedule removed), DASH risk indicator
- PD27A (from 2 March 2026): 5 working days bundle deadline
- Family Law Act 1996: s.42 (non-molestation), s.33-38 (occupation orders)
- Domestic Abuse Act 2021: extended definition, DAPOs

FORMAT RULES:
- Use the exact format: [INSIGHT TYPE] | [SUMMARY] | [LEGAL BASIS — cited] | [RECOMMENDED ACTION]
- Group insights under their category headings (A through F)
- If a category does not apply to this case type, state: "[Category] — Not applicable to this case type"
- If insufficient data exists for a category, state: "[Category] — Insufficient case data. [What data is needed]"
- Be specific. Reference actual case facts, dates, and parties where provided.
- Never fabricate facts. If data is absent, say so explicitly.`;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { caseData, userId } = body;

    if (!caseData || !userId) {
      return NextResponse.json({ error: 'Missing caseData or userId' }, { status: 400 });
    }

    // Build the user message from case data
    const userMessage = buildCaseInsightPrompt(caseData);

    // Call the LLM in-process (avoids a self-fetch through NEXT_PUBLIC_SITE_URL,
    // which can be intercepted by Cloudflare/proxies in deployed environments).
    let insightText = '';
    try {
      const aiResult = await runServerChatCompletion({
        provider: 'ANTHROPIC',
        model: 'claude-sonnet-4-6',
        messages: [
          { role: 'system', content: CASE_INSIGHTS_SYSTEM_PROMPT },
          { role: 'user', content: userMessage },
        ],
        parameters: {
          max_tokens: 4000,
          temperature: 0.2,
        },
      });
      insightText = aiResult.content;
    } catch (aiErr: any) {
      return NextResponse.json(
        { error: 'AI generation failed', details: aiErr?.message || String(aiErr) },
        { status: 500 }
      );
    }

    // Write every insight generation to audit_log (GOVERNING RULE 4)
    if (caseData.caseId) {
      try {
        const supabase = createSupabaseAdmin(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.SUPABASE_SERVICE_ROLE_KEY!
        );
        await supabase.from('audit_log').insert({
          case_id: caseData.caseId,
          action: 'case_insights_generated',
          tool: 'case_insights',
          user_id: userId,
          timestamp: new Date().toISOString(),
          after_state: {
            insight_type: 'full_analysis',
            categories: ['procedural_risk', 'pd12j_compliance', 'welfare_checklist', 'evidence_gaps', 'financial_disclosure_gaps', 'cafcass_triggers'],
            generated_at: new Date().toISOString(),
            case_type: caseData.caseType,
            pd12j_applies: caseData.pd12jApplies,
          },
        });
      } catch {
        // Audit log failure is non-blocking — insights still returned
      }
    }

    return NextResponse.json({ insights: insightText });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}

function buildCaseInsightPrompt(caseData: any): string {
  const lines: string[] = [];

  lines.push('=== CASE DATA FOR ANALYSIS ===');
  lines.push(`Case ID: ${caseData.caseId || 'Unknown'}`);
  lines.push(`Case Title: ${caseData.caseTitle || 'Unknown'}`);
  lines.push(`Case Type: ${caseData.caseType || 'Not specified'}`);
  lines.push(`Case Number: ${caseData.caseNumber || 'Not assigned'}`);
  lines.push(`Court: ${caseData.court || 'Not specified'}`);
  lines.push(`Status: ${caseData.status || 'Unknown'}`);
  lines.push(`MIAM Completed: ${caseData.miamCompleted ? 'YES' : 'NO'}`);
  lines.push(`CAFCASS Involved: ${caseData.cafcassInvolved ? 'YES' : 'NO'}`);
  lines.push(`PD12J Applies: ${caseData.pd12jApplies ? 'TRUE — PD12J 2026 is engaged' : 'FALSE'}`);

  if (caseData.children && caseData.children.length > 0) {
    lines.push(`\nChildren (${caseData.children.length}):`);
    caseData.children.forEach((child: any, i: number) => {
      lines.push(`  Child ${i + 1}: ${child.name || 'Unknown'}, Age: ${child.age || 'Unknown'}, DOB: ${child.dob || 'Unknown'}`);
    });
  } else {
    lines.push('\nChildren: None recorded');
  }

  if (caseData.parties && caseData.parties.length > 0) {
    lines.push(`\nParties:`);
    caseData.parties.forEach((p: any) => {
      lines.push(`  ${p.role}: ${p.full_name || 'Unknown'}${p.organisation ? ` (${p.organisation})` : ''}`);
    });
  }

  if (caseData.hearings && caseData.hearings.length > 0) {
    lines.push(`\nHearings (${caseData.hearings.length}):`);
    caseData.hearings.forEach((h: any) => {
      const daysUntil = h.hearing_date
        ? Math.round((new Date(h.hearing_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
        : null;
      lines.push(`  - ${h.hearing_type} on ${h.hearing_date}${h.hearing_time ? ` at ${h.hearing_time}` : ''}${h.court ? ` at ${h.court}` : ''}${h.judge ? ` before ${h.judge}` : ''}`);
      if (h.bundle_deadline) lines.push(`    Bundle deadline (PD27A 2026): ${h.bundle_deadline}`);
      if (daysUntil !== null) lines.push(`    Days until hearing: ${daysUntil}`);
      lines.push(`    Outcome recorded: ${h.outcome_recorded ? 'YES' : 'NO'}`);
    });
  } else {
    lines.push('\nHearings: None scheduled');
  }

  if (caseData.documents && caseData.documents.length > 0) {
    lines.push(`\nDocuments in Vault (${caseData.documents.length}):`);
    caseData.documents.forEach((d: any) => {
      lines.push(`  - ${d.doc_type || 'Unknown type'}: ${d.doc_name || 'Unnamed'} (uploaded: ${d.upload_date || 'Unknown'}, frozen: ${d.frozen ? 'YES' : 'NO'})`);
    });
  } else {
    lines.push('\nDocuments in Vault: None');
  }

  if (caseData.filings && caseData.filings.length > 0) {
    lines.push(`\nCourt Filings (${caseData.filings.length}):`);
    caseData.filings.forEach((f: any) => {
      lines.push(`  - ${f.document_name} filed ${f.filing_date} — Status: ${f.status}${f.overdue_flag ? ' ⚠️ OVERDUE' : ''}${f.deadline ? ` | Deadline: ${f.deadline}` : ''}`);
    });
  }

  if (caseData.deadlines && caseData.deadlines.length > 0) {
    lines.push(`\nDeadlines:`);
    caseData.deadlines.forEach((d: any) => {
      const daysUntil = d.due_date
        ? Math.round((new Date(d.due_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
        : null;
      lines.push(`  - [${d.priority || 'MEDIUM'}] ${d.deadline_type}: due ${d.due_date}${daysUntil !== null ? ` (${daysUntil >= 0 ? `in ${daysUntil} days` : `${Math.abs(daysUntil)} days OVERDUE`})` : ''}${d.notes ? ` — ${d.notes}` : ''}`);
    });
  }

  if (caseData.alerts && caseData.alerts.length > 0) {
    lines.push(`\nActive Alerts (${caseData.alerts.length}):`);
    caseData.alerts.filter((a: any) => !a.dismissed).forEach((a: any) => {
      lines.push(`  - [${a.priority}] ${a.alert_type}: ${a.alert_message}${a.due_date ? ` | Due: ${a.due_date}` : ''}`);
    });
  }

  if (caseData.outcomes && caseData.outcomes.length > 0) {
    lines.push(`\nCase Outcomes:`);
    caseData.outcomes.forEach((o: any) => {
      lines.push(`  - ${o.outcome_type} on ${o.outcome_date}${o.order_made ? ' — ORDER MADE' : ''}${o.order_summary ? `: ${o.order_summary}` : ''}`);
    });
  }

  if (caseData.uploadedDocs && caseData.uploadedDocs.length > 0) {
    lines.push(`\nAI-Analysed Uploaded Documents (${caseData.uploadedDocs.length}):`);
    caseData.uploadedDocs.slice(0, 10).forEach((d: any) => {
      lines.push(`\n  Document: ${d.file_name || 'Unknown'}`);
      if (d.ai_document_type) lines.push(`    Type: ${d.ai_document_type}`);
      if (d.ai_summary) lines.push(`    Summary: ${d.ai_summary}`);
      if (d.ai_key_facts?.length) lines.push(`    Key Facts: ${d.ai_key_facts.join('; ')}`);
      if (d.ai_legal_significance) lines.push(`    Legal Significance: ${d.ai_legal_significance}`);
    });
  }

  lines.push('\n=== END CASE DATA ===');
  lines.push('\nPlease generate comprehensive Case Insights across all applicable categories (A–F) using the exact format specified. Ground every insight in the case data provided above. Cite the specific legal authority for each insight.');

  return lines.join('\n');
}
