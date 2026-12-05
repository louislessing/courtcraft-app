/**
 * PROMPT BLOCK 5.2 — TOOL 8: COURT REPORT BUILDER
 * API Route — Full court bundle generation with PD27A 2026 compliance
 * Zero truncation. Session Continuity Protocol. All 5 data sources.
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { UK_FAMILY_LAW_COMPLIANCE_LAYER_JUNE_2026 } from '@/lib/ai/familyCourtKnowledge';
import { COURT_FORMATTING_STANDARDS_9_2 } from '@/lib/ai/familyCourtKnowledge';
import { runServerChatCompletion } from '@/lib/ai/serverChatCompletion';

// ─── PD27A 2026 SYSTEM PROMPT ─────────────────────────────────────────────────
const COURT_REPORT_SYSTEM_PROMPT = `You are CourtCraftAdvocate Court Report Builder — a specialist UK family law AI trained on all UK family law and procedure up to April 2026 (justice.gov.uk, legislation.gov.uk, Family Procedure Rules 2010, all Practice Directions).

${COURT_FORMATTING_STANDARDS_9_2}

═══════════════════════════════════════════════════════════════════════════════
PD27A 2026 FULL BUNDLE STRUCTURE — MANDATORY ORDER
═══════════════════════════════════════════════════════════════════════════════
[INDEX — front of bundle, page-referenced, auto-generated]
Part 1:  Case Summary and Background (maximum 4 pages)
Part 2:  Chronology (full, DD/MM/YYYY, court-compliant)
Part 3:  Statements and Evidence (in date order)
Part 4:  Expert Reports (in date order)
Part 5:  Relevant Previous Orders (chronological)
Part 6:  Financial Documents (if applicable)
Part 7:  Relevant Correspondence (significant correspondence only)
[END OF BUNDLE FLAG]

═══════════════════════════════════════════════════════════════════════════════
GOVERNING RULES — MANDATORY
═══════════════════════════════════════════════════════════════════════════════

RULE 1 — ZERO TRUNCATION (ABSOLUTE):
Every section must be generated in full. Never truncate mid-section or mid-sentence. If a section is long, continue until it is complete.

RULE 2 — DOCUMENT INTEGRITY (FROZEN DOCUMENTS):
All quoted content from uploaded documents must be reproduced verbatim. FROZEN documents (frozen=TRUE) cannot be modified. Quote frozen document content exactly as provided.
AI-classified summaries / key facts are UNVERIFIED paraphrases — never invent quotation marks or "the witness stated…" from them. If exact source wording is not in the prompt, use [INSERT QUOTE FROM SOURCE].

RULE 3 — PAGE NUMBERING:
Sequential and continuous across all sections. Bundle format: "[Case Ref] — Page [X] of [Y]"

RULE 4 — INDEX:
Auto-generate index at front of bundle with exact page numbers. Format: Document Title | Part | Page(s)

RULE 5 — END OF BUNDLE FLAG:
Final page must state exactly:
"END OF BUNDLE — [document count] documents included — Bundle reference: [case_id] — Generated: [DD/MM/YYYY HH:MM] — CourtCraftAdvocate"

RULE 6 — LEGAL FRAMEWORK:
- Children Act 1989: s.1 (paramountcy), s.1(3) (welfare checklist), s.7, s.37, s.8 orders
- Family Procedure Rules 2010: r.3.6 (MIAM), r.9.14 (Form E), Part 12
- PD12J (updated 05/01/2026): Allegations Schedule (Scott Schedule removed)
- PD27A (from 02/03/2026): 5 working days bundle deadline
- Family Law Act 1996: s.42, s.33-38
- Matrimonial Causes Act 1973: s.25

${UK_FAMILY_LAW_COMPLIANCE_LAYER_JUNE_2026}`;

// ─── Report type definitions ──────────────────────────────────────────────────
export const BUNDLE_TYPES = [
  { id: 'full_court_bundle', label: 'Full Court Bundle', parts: [1,2,3,4,5,6,7] },
  { id: 'position_statement_bundle', label: 'Position Statement Bundle', parts: [1,2,3] },
  { id: 'evidence_bundle', label: 'Evidence Bundle', parts: [1,3,4] },
  { id: 'financial_schedule_bundle', label: 'Financial Schedule Bundle', parts: [1,6] },
  { id: 'final_hearing_bundle', label: 'Final Hearing Bundle', parts: [1,2,3,4,5,6,7] },
  { id: 'fact_finding_bundle', label: 'Fact-Finding Bundle', parts: [1,2,3,4,5] },
  { id: 'without_notice_bundle', label: 'Without Notice Application Bundle', parts: [1,3] },
];

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      bundleType,
      bundleTypeId,
      hearingId,
      caseContext,
      userId,
      caseId,
      sectionIndex,        // For session continuity — which section to generate
      sessionId,           // For session continuity — resume token
      completedContent,    // Already-generated content for resume
    } = body;

    if (!bundleType || !userId) {
      return NextResponse.json(
        { error: 'Missing required fields: bundleType, userId' },
        { status: 400 }
      );
    }

    const supabase = createSupabaseAdmin(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // ── SIMULTANEOUS DATA PULL FROM ALL 5 CONNECTED TOOLS ────────────────────
    const [
      caseResult,
      hearingResult,
      financeResult,
      communicationsResult,
      documentsResult,
      vaultResult,
      uploadedDocsResult,
      courtFilingsResult,
      timelineResult,
      costsResult,
      outcomesResult,
    ] = await Promise.all([
      // Tool 1: Case Management — case summary, parties, case history, status
      caseId
        ? supabase.from('cases').select('*').eq('id', caseId).single()
        : Promise.resolve({ data: null }),

      // Tool 3: Scheduler — hearings, bundle deadline
      caseId
        ? supabase.from('hearings').select('*').eq('case_id', caseId).order('hearing_date', { ascending: true })
        : Promise.resolve({ data: [] }),

      // Tool 2: Finance Tracker — costs schedule, Form E data, outstanding costs
      caseId
        ? supabase.from('finance_entries').select('*').eq('case_id', caseId).order('entry_date', { ascending: true })
        : Promise.resolve({ data: [] }),

      // Tool 6: Communications Logger — flagged communications, communication log
      caseId
        ? supabase.from('communications').select('*').eq('case_id', caseId).order('comm_date', { ascending: true })
        : Promise.resolve({ data: [] }),

      // Tool 7: Document Builder — all classified documents for case_id
      caseId
        ? supabase.from('documents').select('*').eq('case_id', caseId).order('created_at', { ascending: true })
        : Promise.resolve({ data: [] }),

      // Tool 9: Secure Vault — all stored documents with vault references
      caseId
        ? supabase.from('vault').select('*, documents(*)').eq('case_id', caseId)
        : Promise.resolve({ data: [] }),

      // Document Uploader — AI-classified uploaded documents
      userId
        ? supabase.from('file_uploads').select('*').eq('user_id', userId).eq('context', 'document-uploader').not('ai_processed_at', 'is', null).order('created_at', { ascending: true })
        : Promise.resolve({ data: [] }),

      // Court Filings Tracker
      caseId
        ? supabase.from('filings').select('*').eq('case_id', caseId).order('filing_date', { ascending: true })
        : Promise.resolve({ data: [] }),

      // Timeline Events
      caseId
        ? supabase.from('timeline_events').select('*').eq('case_id', caseId).order('event_date', { ascending: true })
        : Promise.resolve({ data: [] }),

      // Costs
      caseId
        ? supabase.from('costs').select('*').eq('case_id', caseId).order('created_at', { ascending: true })
        : Promise.resolve({ data: [] }),

      // Outcomes
      caseId
        ? supabase.from('outcomes').select('*').eq('case_id', caseId).order('created_at', { ascending: true })
        : Promise.resolve({ data: [] }),
    ]);

    const caseData = caseResult.data;
    const hearings = (hearingResult.data || []) as any[];
    const financeEntries = (financeResult.data || []) as any[];
    const communications = (communicationsResult.data || []) as any[];
    const documents = (documentsResult.data || []) as any[];
    const vaultDocs = (vaultResult.data || []) as any[];
    const uploadedDocs = (uploadedDocsResult.data || []) as any[];
    const courtFilings = (courtFilingsResult.data || []) as any[];
    const timelineEvents = (timelineResult.data || []) as any[];
    const costs = (costsResult.data || []) as any[];
    const outcomes = (outcomesResult.data || []) as any[];

    // ── Calculate bundle deadline (5 working days before next hearing) ────────
    const today = new Date();
    const nextHearing = hearings.find(h => new Date(h.hearing_date) >= today);
    let bundleDeadline: string | null = null;
    let daysUntilDeadline: number | null = null;

    if (nextHearing?.bundle_deadline) {
      bundleDeadline = nextHearing.bundle_deadline;
      daysUntilDeadline = Math.ceil(
        (new Date(nextHearing.bundle_deadline).getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
      );
    }

    // ── Build the generation prompt ───────────────────────────────────────────
    const bundleTypeDef = BUNDLE_TYPES.find(b => b.id === bundleTypeId) || BUNDLE_TYPES[0];
    const partsToGenerate = bundleTypeDef.parts;

    const now = new Date();
    const nowStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }) +
      ' ' + now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

    // Count total documents for END OF BUNDLE FLAG
    const totalDocCount = documents.length + vaultDocs.length + uploadedDocs.length + courtFilings.length;

    // Build data context string
    const dataContext = buildDataContext({
      caseData,
      caseContext,
      hearings,
      financeEntries,
      communications,
      documents,
      vaultDocs,
      uploadedDocs,
      courtFilings,
      timelineEvents,
      costs,
      outcomes,
      bundleType,
      bundleTypeId,
      partsToGenerate,
      nowStr,
      totalDocCount,
      sectionIndex: sectionIndex ?? 0,
      completedContent: completedContent || '',
    });

    // Call the LLM in-process (avoids a self-fetch through NEXT_PUBLIC_SITE_URL,
    // which can be intercepted by Cloudflare/proxies in deployed environments).
    let bundleContent = '';
    try {
      const aiResult = await runServerChatCompletion({
        provider: 'ANTHROPIC',
        model: 'claude-sonnet-4-6',
        messages: [
          { role: 'system', content: COURT_REPORT_SYSTEM_PROMPT },
          { role: 'user', content: dataContext },
        ],
        parameters: {
          max_tokens: 8000,
          temperature: 0.05,
        },
      });
      bundleContent = aiResult.content;
    } catch (aiErr: any) {
      return NextResponse.json(
        { error: 'AI generation failed', details: aiErr?.message || String(aiErr) },
        { status: 500 }
      );
    }

    if (!bundleContent) {
      return NextResponse.json({ error: 'No content returned from AI' }, { status: 500 });
    }

    // ── On completion: write to documents table as doc_type='court_bundle' ────
    let savedDocId: string | null = null;
    let savedToVault = false;

    const isComplete = sectionIndex === undefined || sectionIndex === (partsToGenerate.length - 1);
    const fullContent = completedContent
      ? completedContent + '\n\n' + bundleContent
      : bundleContent;

    if (isComplete && caseId) {
      const { data: savedDoc, error: saveError } = await supabase
        .from('documents')
        .insert({
          user_id: userId,
          case_id: caseId,
          title: `${bundleType} — ${nowStr}`,
          doc_type: 'court_bundle',
          doc_name: bundleType,
          source_tool: 'court_report_builder',
          content: { text: fullContent },
          status: 'final',
          frozen: true,
          vault_status: false,
        })
        .select('id')
        .single();

      if (!saveError && savedDoc) {
        savedDocId = savedDoc.id;

        // Push to Vault
        const { error: vaultError } = await supabase.from('vault').insert({
          case_id: caseId,
          doc_id: savedDoc.id,
          encryption_status: 'encrypted',
          special_category: false,
        });
        if (!vaultError) savedToVault = true;

        // Create filing alert in filings table (non-blocking — Supabase queries
        // resolve with an { error } object rather than throwing, so we ignore it)
        await supabase.from('filings').insert({
          case_id: caseId,
          document_id: savedDoc.id,
          document_name: `${bundleType} — Generated ${nowStr}`,
          filing_date: now.toISOString().split('T')[0],
          filing_method: 'court_bundle_generated',
          status: 'Pending',
          deadline: bundleDeadline || null,
        });

        // Write to audit_log (non-blocking)
        await supabase.from('audit_log').insert({
          case_id: caseId,
          action: 'court_bundle_generated',
          tool: 'court_report_builder',
          user_id: userId,
          timestamp: now.toISOString(),
          after_state: {
            bundle_type: bundleTypeId,
            document_id: savedDoc.id,
            document_count: totalDocCount,
            generated_at: nowStr,
            saved_to_vault: savedToVault,
          },
        });
      }
    }

    // ── Session Continuity: save checkpoint if not complete ───────────────────
    let checkpointSessionId = sessionId || null;
    if (!isComplete && caseId) {
      const checkpointData = {
        user_id: userId,
        case_id: caseId,
        tool: 'court_report_builder',
        bundle_type: bundleTypeId,
        section_index: (sectionIndex ?? 0) + 1,
        total_sections: partsToGenerate.length,
        completed_content: fullContent,
        created_at: now.toISOString(),
        expires_at: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
      };

      if (checkpointSessionId) {
        await supabase.from('sessions').update(checkpointData).eq('id', checkpointSessionId);
      } else {
        const { data: sess } = await supabase.from('sessions').insert(checkpointData).select('id').single();
        checkpointSessionId = sess?.id || null;
      }
    }

    return NextResponse.json({
      content: bundleContent,
      fullContent: isComplete ? fullContent : null,
      documentId: savedDocId,
      savedToVault,
      isComplete,
      sectionIndex: sectionIndex ?? 0,
      totalSections: partsToGenerate.length,
      sessionId: checkpointSessionId,
      bundleDeadline,
      daysUntilDeadline,
      totalDocCount,
      nextHearing: nextHearing ? {
        hearingType: nextHearing.hearing_type,
        hearingDate: nextHearing.hearing_date,
        bundleDeadline: nextHearing.bundle_deadline,
      } : null,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const caseId = searchParams.get('caseId');
    const userId = searchParams.get('userId');

    if (!caseId && !userId) {
      return NextResponse.json({ bundles: [] });
    }

    const supabase = createSupabaseAdmin(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    let query = supabase
      .from('documents')
      .select('id, title, doc_name, doc_type, created_at, frozen, vault_status, status')
      .eq('doc_type', 'court_bundle')
      .order('created_at', { ascending: false })
      .limit(20);

    if (caseId) query = query.eq('case_id', caseId);

    const { data, error } = await query;

    if (error) {
      return NextResponse.json({ bundles: [] });
    }

    return NextResponse.json({ bundles: data || [] });
  } catch {
    return NextResponse.json({ bundles: [] });
  }
}

// ─── Build data context for AI prompt ────────────────────────────────────────
function buildDataContext(params: {
  caseData: any;
  caseContext: any;
  hearings: any[];
  financeEntries: any[];
  communications: any[];
  documents: any[];
  vaultDocs: any[];
  uploadedDocs: any[];
  courtFilings: any[];
  timelineEvents: any[];
  costs: any[];
  outcomes: any[];
  bundleType: string;
  bundleTypeId: string;
  partsToGenerate: number[];
  nowStr: string;
  totalDocCount: number;
  sectionIndex: number;
  completedContent: string;
}): string {
  const {
    caseData, caseContext, hearings, financeEntries, communications,
    documents, vaultDocs, uploadedDocs, courtFilings, timelineEvents,
    costs, outcomes, bundleType, partsToGenerate, nowStr, totalDocCount,
    sectionIndex, completedContent,
  } = params;

  const lines: string[] = [];

  // Determine which parts to generate in this call
  const allParts = partsToGenerate;
  const partsThisCall = allParts.slice(sectionIndex, sectionIndex + 2); // Generate 2 parts per call

  lines.push(`BUNDLE TYPE: ${bundleType}`);
  lines.push(`PARTS TO GENERATE IN THIS CALL: ${partsThisCall.map(p => `Part ${p}`).join(', ')}`);
  lines.push(`TOTAL PARTS IN BUNDLE: ${allParts.length}`);
  lines.push(`GENERATED: ${nowStr}`);
  lines.push(`TOTAL DOCUMENT COUNT: ${totalDocCount}`);
  lines.push('');

  // Case details
  const c = caseData || caseContext;
  if (c) {
    lines.push('═══════════════════════════════════════════════════════════════════════════════');
    lines.push('CASE DETAILS (from Case Management)');
    lines.push('═══════════════════════════════════════════════════════════════════════════════');
    lines.push(`Case Title: ${c.title || c.caseTitle || 'Not specified'}`);
    lines.push(`Case Reference: ${c.case_number || c.caseNumber || 'Not specified'}`);
    lines.push(`Case Type: ${c.case_type || c.caseType || 'Not specified'}`);
    lines.push(`Court: ${c.court_name || c.court || c.courtName || 'Not specified'}`);
    lines.push(`Applicant: ${c.applicant_name || c.applicantName || 'Not specified'}`);
    lines.push(`Respondent: ${c.respondent_name || c.respondentName || 'Not specified'}`);
    lines.push(`Status: ${c.status || c.caseStatus || 'Not specified'}`);
    if (c.pd12j_applies) lines.push('PD12J 2026: ENGAGED');
    if (c.miam_completed !== undefined) lines.push(`MIAM Completed: ${c.miam_completed ? 'YES' : 'NO'}`);
    if (c.cafcass_involved) lines.push('CAFCASS: Involved');
    if (c.notes) lines.push(`Notes: ${c.notes}`);
    lines.push('');
  }

  // Hearings (from Scheduler)
  if (hearings.length > 0) {
    lines.push('═══════════════════════════════════════════════════════════════════════════════');
    lines.push(`HEARINGS (from Scheduler — ${hearings.length} total)`);
    lines.push('═══════════════════════════════════════════════════════════════════════════════');
    hearings.forEach(h => {
      const dateStr = new Date(h.hearing_date).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
      lines.push(`- ${dateStr}: ${h.hearing_type}${h.court ? ` | Court: ${h.court}` : ''}${h.judge ? ` | Judge: ${h.judge}` : ''}${h.bundle_deadline ? ` | Bundle Deadline: ${new Date(h.bundle_deadline).toLocaleDateString('en-GB')}` : ''}${h.outcome_recorded ? ' | OUTCOME RECORDED' : ''}`);
    });
    lines.push('');
  }

  // Timeline Events
  if (timelineEvents.length > 0) {
    lines.push('═══════════════════════════════════════════════════════════════════════════════');
    lines.push(`TIMELINE EVENTS (${timelineEvents.length} total)`);
    lines.push('═══════════════════════════════════════════════════════════════════════════════');
    timelineEvents.forEach(e => {
      const dateStr = new Date(e.event_date).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
      lines.push(`- ${dateStr}: ${e.title || e.event_title}${e.importance ? ` [${e.importance}]` : ''}${e.has_evidence ? ' [EVIDENCE EXISTS]' : ' [NO EVIDENCE]'}${e.description ? ` — ${e.description}` : ''}`);
    });
    lines.push('');
  }

  // Finance (from Finance Tracker)
  if (financeEntries.length > 0 || costs.length > 0) {
    lines.push('═══════════════════════════════════════════════════════════════════════════════');
    lines.push('FINANCIAL DATA (from Finance Tracker)');
    lines.push('═══════════════════════════════════════════════════════════════════════════════');
    const income = financeEntries.filter((f: any) => f.entry_type === 'income').reduce((s: number, f: any) => s + (Number(f.amount) || 0), 0);
    const expenses = financeEntries.filter((f: any) => f.entry_type === 'expense').reduce((s: number, f: any) => s + (Number(f.amount) || 0), 0);
    if (financeEntries.length > 0) {
      lines.push(`Total Income: £${income.toFixed(2)} | Total Expenses: £${expenses.toFixed(2)} | Net: £${(income - expenses).toFixed(2)}`);
      financeEntries.forEach((f: any) => {
        const dateStr = new Date(f.entry_date).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
        lines.push(`- ${dateStr}: ${f.entry_type === 'income' ? 'INCOME' : 'EXPENSE'} £${Number(f.amount).toFixed(2)} — ${f.description}${f.category ? ` [${f.category}]` : ''}`);
      });
    }
    if (costs.length > 0) {
      lines.push(`\nCOSTS SCHEDULE (${costs.length} entries):`);
      costs.forEach((c: any) => {
        lines.push(`- ${c.category}: £${Number(c.amount || 0).toFixed(2)}${c.description ? ` — ${c.description}` : ''}${c.status ? ` [${c.status}]` : ''}`);
      });
    }
    lines.push('');
  }

  // Communications (from Communications Logger)
  if (communications.length > 0) {
    lines.push('═══════════════════════════════════════════════════════════════════════════════');
    lines.push(`COMMUNICATIONS LOG (from Communications Logger — ${communications.length} entries)`);
    lines.push('═══════════════════════════════════════════════════════════════════════════════');
    const flagged = communications.filter((c: any) => c.flagged || c.is_flagged);
    if (flagged.length > 0) lines.push(`⚠️ FLAGGED COMMUNICATIONS: ${flagged.length}`);
    communications.forEach((c: any) => {
      const dateStr = new Date(c.comm_date).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
      lines.push(`- ${dateStr}: [${(c.channel || c.comm_type || 'COMM').toUpperCase()}]${c.flagged || c.is_flagged ? ' ⚠️ FLAGGED' : ''}${c.subject ? ` Subject: "${c.subject}"` : ''}${c.summary || c.message ? ` — ${(c.summary || c.message || '').slice(0, 300)}` : ''}${c.verbatim_extract ? `\n  VERBATIM: "${c.verbatim_extract}"` : ''}`);
    });
    lines.push('');
  }

  // Documents (from Document Builder)
  if (documents.length > 0) {
    lines.push('═══════════════════════════════════════════════════════════════════════════════');
    lines.push(`CLASSIFIED DOCUMENTS (from Document Builder — ${documents.length} documents)`);
    lines.push('═══════════════════════════════════════════════════════════════════════════════');
    documents.forEach((d: any) => {
      const dateStr = new Date(d.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
      lines.push(`- [${dateStr}] "${d.title || d.doc_name || 'Untitled'}" [${d.doc_type || d.document_type || 'document'}]${d.frozen ? ' [FROZEN — verbatim only]' : ''}${d.status ? ` | Status: ${d.status}` : ''}`);
      if (d.content?.text) {
        lines.push(`  Content preview: ${String(d.content.text).slice(0, 200)}...`);
      }
    });
    lines.push('');
  }

  // Vault (from Secure Vault)
  if (vaultDocs.length > 0) {
    lines.push('═══════════════════════════════════════════════════════════════════════════════');
    lines.push(`SECURE VAULT (${vaultDocs.length} stored documents with vault references)`);
    lines.push('═══════════════════════════════════════════════════════════════════════════════');
    vaultDocs.forEach((v: any) => {
      const docName = v.documents?.title || v.documents?.doc_name || v.doc_id || 'Vault document';
      lines.push(`- Vault Ref: ${v.id} | Document: "${docName}"${v.encryption_status ? ` | Encryption: ${v.encryption_status}` : ''}${v.special_category ? ' | SPECIAL CATEGORY DATA' : ''}`);
    });
    lines.push('');
  }

  // AI-Uploaded Documents (from Document Uploader)
  if (uploadedDocs.length > 0) {
    lines.push('═══════════════════════════════════════════════════════════════════════════════');
    lines.push(`AI-CLASSIFIED UPLOADED DOCUMENTS (from Document Uploader — ${uploadedDocs.length} documents)`);
    lines.push('⚠️ UNVERIFIED_AI_SUMMARY — paraphrases for navigation ONLY. Do NOT invent quotation marks or "the witness stated…" from these fields. Quote only from verbatim extracts or attached source text.');
    lines.push('═══════════════════════════════════════════════════════════════════════════════');
    uploadedDocs.forEach((d: any) => {
      lines.push(`- "${d.file_name}"${d.ai_document_type ? ` [${d.ai_document_type}]` : ''}`);
      if (d.ai_summary) lines.push(`  Summary (paraphrase, not evidence): ${d.ai_summary}`);
      if (d.ai_key_facts?.length) lines.push(`  Key Facts (paraphrase, not evidence): ${(d.ai_key_facts as string[]).join('; ')}`);
      if (d.ai_parties?.length) lines.push(`  Parties: ${(d.ai_parties as string[]).join(', ')}`);
      if (d.ai_dates?.length) lines.push(`  Dates: ${(d.ai_dates as string[]).join('; ')}`);
      if (d.ai_legal_significance) lines.push(`  Legal Significance (paraphrase): ${d.ai_legal_significance}`);
    });
    lines.push('');
  }

  // Court Filings
  if (courtFilings.length > 0) {
    lines.push('═══════════════════════════════════════════════════════════════════════════════');
    lines.push(`COURT FILINGS (${courtFilings.length} filed)`);
    lines.push('═══════════════════════════════════════════════════════════════════════════════');
    courtFilings.forEach((f: any) => {
      const dateStr = new Date(f.filing_date).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
      lines.push(`- [${dateStr}] ${f.document_name} | Method: ${f.filing_method} | Status: ${f.status}${f.confirmation_ref ? ` | Ref: ${f.confirmation_ref}` : ''}`);
    });
    lines.push('');
  }

  // Outcomes
  if (outcomes.length > 0) {
    lines.push('═══════════════════════════════════════════════════════════════════════════════');
    lines.push(`CASE OUTCOMES (${outcomes.length} recorded)`);
    lines.push('═══════════════════════════════════════════════════════════════════════════════');
    outcomes.forEach((o: any) => {
      lines.push(`- ${o.outcome_type || 'Outcome'}: ${o.description || ''}${o.order_made ? ` | Order: ${o.order_made}` : ''}`);
    });
    lines.push('');
  }

  // Already-completed content for resume
  if (completedContent) {
    lines.push('═══════════════════════════════════════════════════════════════════════════════');
    lines.push('ALREADY GENERATED (do not repeat these sections — continue from where indicated)');
    lines.push('═══════════════════════════════════════════════════════════════════════════════');
    lines.push(completedContent.slice(-2000)); // Last 2000 chars for context
    lines.push('--- CONTINUE GENERATION FROM HERE ---');
    lines.push('');
  }

  // Generation instructions
  lines.push('═══════════════════════════════════════════════════════════════════════════════');
  lines.push('GENERATION INSTRUCTIONS');
  lines.push('═══════════════════════════════════════════════════════════════════════════════');

  if (sectionIndex === 0 && !completedContent) {
    lines.push('1. Begin with the INDEX section listing all parts with page references.');
    lines.push('2. Then generate the following parts in order:');
  } else {
    lines.push('1. Continue generating the following parts (do NOT repeat already-generated content):');
  }

  partsThisCall.forEach(partNum => {
    switch (partNum) {
      case 1:
        lines.push(`   PART 1: CASE SUMMARY AND BACKGROUND (maximum 4 pages)`);
        lines.push(`   - Full case summary: parties, case reference, court, case type, current status`);
        lines.push(`   - Background narrative: how proceedings commenced, key history`);
        lines.push(`   - Current status and stage of proceedings`);
        break;
      case 2:
        lines.push(`   PART 2: CHRONOLOGY (full, DD/MM/YYYY, court-compliant)`);
        lines.push(`   - All events in strict chronological order`);
        lines.push(`   - Format: Date (DD/MM/YYYY) | Event | Source/Reference`);
        lines.push(`   - Include all timeline events, hearing dates, filing dates`);
        break;
      case 3:
        lines.push(`   PART 3: STATEMENTS AND EVIDENCE (in date order)`);
        lines.push(`   - All statements and evidence documents listed in date order`);
        lines.push(`   - Include AI-classified uploaded documents`);
        lines.push(`   - FROZEN documents: reproduce content verbatim`);
        break;
      case 4:
        lines.push(`   PART 4: EXPERT REPORTS (in date order)`);
        lines.push(`   - All expert reports, CAFCASS reports, Section 7/37 reports`);
        lines.push(`   - In date order`);
        break;
      case 5:
        lines.push(`   PART 5: RELEVANT PREVIOUS ORDERS (chronological)`);
        lines.push(`   - All previous court orders in chronological order`);
        lines.push(`   - Include interim orders, directions orders, final orders`);
        break;
      case 6:
        lines.push(`   PART 6: FINANCIAL DOCUMENTS (if applicable)`);
        lines.push(`   - Costs schedule, Form E data, outstanding costs`);
        lines.push(`   - Income/expense summary, net financial position`);
        lines.push(`   - All financial entries from Finance Tracker`);
        break;
      case 7:
        lines.push(`   PART 7: RELEVANT CORRESPONDENCE (significant correspondence only)`);
        lines.push(`   - Flagged communications first`);
        lines.push(`   - Significant correspondence only — not routine`);
        break;
    }
  });

  const isLastCall = partsThisCall[partsThisCall.length - 1] === allParts[allParts.length - 1];
  if (isLastCall) {
    lines.push('');
    lines.push(`3. End with the mandatory END OF BUNDLE FLAG:`);
    lines.push(`   "END OF BUNDLE — ${totalDocCount} documents included — Bundle reference: ${caseData?.id || caseData?.case_number || '[case_id]'} — Generated: ${nowStr} — CourtCraftAdvocate"`);
  }

  lines.push('');
  lines.push('CRITICAL: Generate every section completely. Do not truncate. Do not stop mid-section.');

  return lines.join('\n');
}
