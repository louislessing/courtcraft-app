/**
 * PROMPT BLOCK 5.6 — TOOL 12: CHRONOLOGICAL TIMELINE BUILDER
 * API Route — Full court-ready chronology generation from Secure Vault
 * RAG-assisted date/event extraction. Every entry sourced. Session Continuity Protocol.
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { runServerChatCompletion } from '@/lib/ai/serverChatCompletion';

// ─── System Prompt ────────────────────────────────────────────────────────────
const CHRONOLOGY_SYSTEM_PROMPT = `You are CourtCraftAdvocate Chronological Timeline Builder — a specialist UK family law AI trained on all UK family law and procedure up to April 2026.

═══════════════════════════════════════════════════════════════════════════════
TOOL 12 — CHRONOLOGICAL TIMELINE BUILDER — GOVERNING RULES
═══════════════════════════════════════════════════════════════════════════════

RULE 1 — VERBATIM EVENTS:
Event descriptions must accurately reflect source documents. No embellishment, inference, or interpretation beyond factual extraction. Quote what the document says — do not add to it.

RULE 2 — EVERY ENTRY SOURCED:
No entry without a supporting evidence reference. Every row must have a doc_id or source reference and page/paragraph number where available.

RULE 3 — COMPLETION GUARANTEE:
Full chronology generated. If data is large, continue until every event is extracted. Do not truncate.

RULE 4 — FROZEN SOURCE RULE:
If an event is extracted from an uploaded document, the description reflects what the document says — it does not interpret or add to the document content.

RULE 5 — CIRCA / BEFORE HANDLING:
For unknown exact dates: use "Circa [Month YYYY]" or "Before [DD/MM/YYYY]" format.

RULE 6 — CONTESTED EVENTS:
Mark contested events with asterisk (*) in the event description. Add footnote: "* Date/event disputed — see [doc_id]"

═══════════════════════════════════════════════════════════════════════════════
OUTPUT FORMAT — STRICT JSON ARRAY
═══════════════════════════════════════════════════════════════════════════════

Respond with ONLY a valid JSON array. No text before or after. Format:
[
  {
    "date": "DD/MM/YYYY",
    "dateSortKey": "YYYY-MM-DD",
    "event": "Factual verbatim description from source document",
    "evidenceRef": "doc_id or source name + page/paragraph reference",
    "isContested": false,
    "contestedNote": "",
    "isCirca": false,
    "source": "Source type (e.g. Vault: filename.pdf, Timeline Events, Court Dates)"
  }
]

DATE RULES:
- Known exact date: "DD/MM/YYYY" — dateSortKey: "YYYY-MM-DD" - Circa:"Circa Month YYYY" — dateSortKey: "YYYY-MM-01" (use first of month)
- Before: "Before DD/MM/YYYY"— dateSortKey: use the referenced date minus 1 day - Date ranges:"DD/MM/YYYY to DD/MM/YYYY" — dateSortKey: use start date

ORDERING: Strictly chronological — earliest date first (sort by dateSortKey ascending).`;

// ─── POST — Generate chronology ───────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      userId,
      caseId,
      caseContext,
      vaultContents,       // Array of { fileId, fileName, extractedText, folder }
      structuredData,      // Pre-built structured data summary string
      sessionChunk,        // For Session Continuity Protocol — chunk index
      previousEntries,     // Already-extracted entries for continuation
    } = body;

    if (!userId) {
      return NextResponse.json({ error: 'Missing userId' }, { status: 400 });
    }

    const supabase = createSupabaseAdmin(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // ── Pull all data sources from Supabase ───────────────────────────────────
    const [
      caseResult,
      timelineResult,
      courtDatesResult,
      communicationsResult,
      courtFilingsResult,
      documentsResult,
      vaultResult,
      uploadedDocsResult,
      childContactsResult,
      financeResult,
    ] = await Promise.all([
      caseId
        ? supabase.from('cases').select('*').eq('id', caseId).single()
        : Promise.resolve({ data: null }),
      caseId
        ? supabase.from('timeline_events').select('*').eq('case_id', caseId).order('event_date', { ascending: true })
        : Promise.resolve({ data: [] }),
      caseId
        ? supabase.from('hearings').select('*').eq('case_id', caseId).order('hearing_date', { ascending: true })
        : Promise.resolve({ data: [] }),
      caseId
        ? supabase.from('communications').select('*').eq('case_id', caseId).order('comm_date', { ascending: true })
        : Promise.resolve({ data: [] }),
      caseId
        ? supabase.from('filings').select('*').eq('case_id', caseId).order('filing_date', { ascending: true })
        : Promise.resolve({ data: [] }),
      caseId
        ? supabase.from('documents').select('*').eq('case_id', caseId).order('created_at', { ascending: true })
        : Promise.resolve({ data: [] }),
      caseId
        ? supabase.from('vault').select('*, documents(*)').eq('case_id', caseId)
        : Promise.resolve({ data: [] }),
      userId
        ? supabase.from('file_uploads').select('*').eq('user_id', userId).in('context', ['vault', 'document-uploader']).order('created_at', { ascending: true })
        : Promise.resolve({ data: [] }),
      caseId
        ? supabase.from('child_contacts').select('*').eq('case_id', caseId).order('contact_date', { ascending: true })
        : Promise.resolve({ data: [] }),
      caseId
        ? supabase.from('costs').select('id:cost_id, case_id, entry_date:date, description:notes, amount, entry_type:paid_status, category').eq('case_id', caseId).order('date', { ascending: true })
        : Promise.resolve({ data: [] }),
    ]);

    const caseData = caseResult.data;
    const timelineEvents = (timelineResult.data || []) as any[];
    const hearings = (courtDatesResult.data || []) as any[];
    const communications = (communicationsResult.data || []) as any[];
    const courtFilings = (courtFilingsResult.data || []) as any[];
    const documents = (documentsResult.data || []) as any[];
    const vaultDocs = (vaultResult.data || []) as any[];
    const uploadedDocs = (uploadedDocsResult.data || []) as any[];
    const childContacts = (childContactsResult.data || []) as any[];
    const financeEntries = (financeResult.data || []) as any[];

    // ── Build structured data context ─────────────────────────────────────────
    const resolvedCase = caseData || caseContext;
    const applicantName = resolvedCase?.applicant_name || resolvedCase?.applicantName || 'Applicant';
    const respondentName = resolvedCase?.respondent_name || resolvedCase?.respondentName || 'Respondent';
    const caseNumber = resolvedCase?.case_number || resolvedCase?.caseNumber || '';
    const courtName = resolvedCase?.court_name || resolvedCase?.courtName || '';

    const lines: string[] = [];
    lines.push(`CASE: ${applicantName} v ${respondentName}`);
    if (caseNumber) lines.push(`Case Number: ${caseNumber}`);
    if (courtName) lines.push(`Court: ${courtName}`);

    if (timelineEvents.length > 0) {
      lines.push(`\n=== TIMELINE EVENTS (${timelineEvents.length}) ===`);
      timelineEvents.forEach(e => {
        lines.push(`DATE: ${e.event_date} | EVENT: ${e.event_title}${e.description ? ` — ${e.description}` : ''} | SOURCE: timeline_events/${e.id}`);
      });
    }

    if (hearings.length > 0) {
      lines.push(`\n=== COURT HEARINGS (${hearings.length}) ===`);
      hearings.forEach(h => {
        lines.push(`DATE: ${h.hearing_date} | EVENT: ${h.hearing_type || 'Hearing'} — ${h.court_name || courtName}${h.judge_name ? ` before ${h.judge_name}` : ''}${h.outcome ? ` — Outcome: ${h.outcome}` : ''}${h.notes ? ` — ${h.notes}` : ''} | SOURCE: hearings/${h.id}`);
      });
    }

    if (childContacts.length > 0) {
      lines.push(`\n=== CHILD CONTACT RECORDS (${childContacts.length}) ===`);
      childContacts.forEach(cc => {
        lines.push(`DATE: ${cc.contact_date} | EVENT: Child contact — ${cc.child_name}, ${(cc.contact_type || '').replace(/_/g, ' ')} [${(cc.status || '').toUpperCase()}]${cc.location ? ` at ${cc.location}` : ''}${cc.notes ? ` — ${cc.notes}` : ''} | SOURCE: child_contacts/${cc.id}`);
      });
    }

    if (communications.length > 0) {
      lines.push(`\n=== COMMUNICATIONS (${communications.length}) ===`);
      communications.forEach(c => {
        lines.push(`DATE: ${c.comm_date} | EVENT: ${c.comm_type} communication${c.subject ? ` — "${c.subject}"` : ''}${c.summary ? `: ${c.summary.slice(0, 300)}` : ''} | SOURCE: communications/${c.id}`);
      });
    }

    if (courtFilings.length > 0) {
      lines.push(`\n=== COURT FILINGS (${courtFilings.length}) ===`);
      courtFilings.forEach(f => {
        lines.push(`DATE: ${f.filing_date || f.submission_date} | EVENT: Court filing — ${f.document_name || f.document_title} (${f.filing_method || f.document_type || ''})${f.confirmation_ref ? ` Ref: ${f.confirmation_ref}` : ''}${f.status ? ` — Status: ${f.status}` : ''} | SOURCE: filings/${f.id}`);
      });
    }

    if (financeEntries.length > 0) {
      lines.push(`\n=== FINANCE ENTRIES (${financeEntries.length}) ===`);
      financeEntries.forEach(f => {
        lines.push(`DATE: ${f.entry_date} | EVENT: Financial — ${f.entry_type === 'income' ? 'Income' : 'Expense'} £${Number(f.amount || 0).toFixed(2)}: ${f.description}${f.category ? ` [${f.category}]` : ''} | SOURCE: finance_entries/${f.id}`);
      });
    }

    if (documents.length > 0) {
      lines.push(`\n=== CASE DOCUMENTS (${documents.length}) ===`);
      documents.forEach(d => {
        lines.push(`DATE: ${d.created_at?.slice(0, 10)} | DOCUMENT: "${d.title || d.file_name}" [${d.doc_type || d.document_type || 'document'}]${d.description ? ` — ${d.description}` : ''} | SOURCE: documents/${d.id}`);
      });
    }

    if (uploadedDocs.length > 0) {
      lines.push(`\n=== AI-ANALYSED UPLOADED DOCUMENTS (${uploadedDocs.length}) ===`);
      uploadedDocs.forEach(d => {
        lines.push(`DOCUMENT: "${d.file_name}" [${d.ai_document_type || d.context || 'uploaded'}]`);
        if (d.ai_summary) lines.push(`  Summary: ${d.ai_summary}`);
        if (d.ai_key_facts?.length) lines.push(`  Key Facts: ${(d.ai_key_facts as string[]).join('; ')}`);
        if (d.ai_dates?.length) lines.push(`  Dates mentioned: ${(d.ai_dates as string[]).join(', ')}`);
        lines.push(`  SOURCE: file_uploads/${d.id}`);
      });
    }

    // ── Vault file contents (passed from client after extraction) ─────────────
    // Keep the whole prompt inside the model window: share a fixed text budget
    // across however many files the user has.
    const VAULT_TEXT_BUDGET = 280_000;
    const vaultFiles: any[] = Array.isArray(vaultContents) ? vaultContents : [];
    const perFileCap = Math.max(2_000, Math.floor(VAULT_TEXT_BUDGET / Math.max(1, vaultFiles.length)));
    const vaultSection = vaultFiles.length > 0
      ? vaultFiles.map((f: any) =>
          `\n--- VAULT FILE: "${f.fileName}" (ID: ${f.fileId}) ---\n${String(f.extractedText || '').slice(0, perFileCap)}\n--- END FILE ---`
        ).join('\n')
      : '\n[No vault file content provided — using structured data only]';

    // ── Session Continuity Protocol ───────────────────────────────────────────
    const continuationNote = previousEntries && previousEntries.length > 0
      ? `\nSESSION CONTINUITY: ${previousEntries.length} events already extracted. Continue from where extraction left off — do not repeat already-extracted events. Add only NEW events not yet in the list.\n`
      : '';

    const now = new Date();
    const nowStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });

    const userPrompt = `Today is ${nowStr}. You are preparing a formal CHRONOLOGY for: ${applicantName} v ${respondentName}${caseNumber ? ` | Case Number: ${caseNumber}` : ''}${courtName ? ` | Court: ${courtName}` : ''}.
${continuationNote}
Extract EVERY datable event from ALL data sources below. Apply all governing rules:
- VERBATIM events only — reflect what the source says, do not interpret
- EVERY entry must have an evidenceRef (doc_id + page/paragraph where available)
- Circa [Month YYYY] for unknown exact dates
- Before [DD/MM/YYYY] for events known to precede a date
- Mark contested events with isContested: true and provide contestedNote
- Strict chronological order (earliest first)

=== STRUCTURED CASE DATA ===
${lines.join('\n')}

=== VAULT FILE CONTENTS ===
${vaultSection}
=== END OF ALL DATA ===

Output ONLY the JSON array:`;

    // ── Call the LLM in-process ───────────────────────────────────────────────
    // Avoids a self-fetch through NEXT_PUBLIC_SITE_URL, which can be intercepted
    // by Cloudflare/proxies in deployed environments.
    let rawContent = '';
    try {
      const aiData = await runServerChatCompletion({
        provider: 'ANTHROPIC',
        model: 'claude-sonnet-4-6',
        messages: [
          { role: 'system', content: CHRONOLOGY_SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
        parameters: {
          max_tokens: 8000,
          temperature: 0.1,
        },
      });
      rawContent = aiData.content;
    } catch (aiErr: any) {
      return NextResponse.json({ error: `AI call failed: ${aiErr?.message || String(aiErr)}` }, { status: 500 });
    }

    return NextResponse.json({
      rawContent,
      caseInfo: {
        applicantName,
        respondentName,
        caseNumber,
        courtName,
        caseId,
      },
      dataStats: {
        timelineEvents: timelineEvents.length,
        hearings: hearings.length,
        communications: communications.length,
        courtFilings: courtFilings.length,
        documents: documents.length,
        uploadedDocs: uploadedDocs.length,
        childContacts: childContacts.length,
        financeEntries: financeEntries.length,
      },
    });
  } catch (err: any) {
    console.error('[chronological-timeline-builder] POST error:', err);
    return NextResponse.json({ error: err?.message || 'Internal server error' }, { status: 500 });
  }
}

// ─── PUT — Save chronology to documents table + vault ────────────────────────
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      userId,
      caseId,
      entries,
      caseInfo,
      generatedAt,
    } = body;

    if (!userId || !entries || !Array.isArray(entries)) {
      return NextResponse.json({ error: 'Missing userId or entries' }, { status: 400 });
    }

    const supabase = createSupabaseAdmin(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const now = new Date();
    const nowStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });

    // Build the chronology content as structured text
    const heading = `CHRONOLOGY\n${caseInfo?.applicantName || 'Applicant'} v ${caseInfo?.respondentName || 'Respondent'}\nCase Number: ${caseInfo?.caseNumber || 'N/A'} | Court: ${caseInfo?.courtName || 'N/A'}\nPrepared by: CourtCraftAdvocate AI Platform | Date: ${nowStr}\nNote: This chronology is prepared for court purposes. All entries are referenced to source documents.\n\n`;

    const tableHeader = `Date (DD/MM/YYYY) | Event / Description | Supporting Evidence Reference\n${'─'.repeat(100)}\n`;

    const tableRows = entries
      .sort((a: any, b: any) => (a.dateSortKey || '').localeCompare(b.dateSortKey || ''))
      .map((e: any, idx: number) => {
        const dateStr = e.date || '';
        const eventStr = e.isContested ? `${e.event} *` : e.event;
        const refStr = e.evidenceRef || '—';
        return `${String(idx + 1).padStart(3)}. ${dateStr.padEnd(18)} | ${eventStr.slice(0, 120).padEnd(120)} | ${refStr}`;
      })
      .join('\n');

    // Collect contested footnotes
    const contestedEntries = entries.filter((e: any) => e.isContested && e.contestedNote);
    const footnotesSection = contestedEntries.length > 0
      ? `\n\nFOOTNOTES:\n${contestedEntries.map((e: any) => `* ${e.contestedNote}`).join('\n')}`
      : '';

    const fullContent = heading + tableHeader + tableRows + footnotesSection;

    const title = `Chronology — ${caseInfo?.applicantName || 'Case'} v ${caseInfo?.respondentName || ''} — ${nowStr}`;

    // ── Write to documents table as doc_type='chronology' ────────────────────
    const docInsert: any = {
      user_id: userId,
      title,
      doc_type: 'chronology',
      content: fullContent,
      status: 'final',
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    };
    if (caseId) docInsert.case_id = caseId;

    const { data: savedDoc, error: docError } = await supabase
      .from('documents')
      .insert(docInsert)
      .select('id')
      .single();

    if (docError) {
      console.error('[chronological-timeline-builder] documents insert error:', docError);
    }

    // ── Push to vault table ───────────────────────────────────────────────────
    let vaultId: string | null = null;
    if (savedDoc?.id && caseId) {
      const { data: vaultEntry, error: vaultError } = await supabase
        .from('vault')
        .insert({
          case_id: caseId,
          doc_id: savedDoc.id,
          user_id: userId,
          vault_type: 'chronology',
          description: title,
          created_at: now.toISOString(),
        })
        .select('id')
        .single();

      if (vaultError) {
        console.error('[chronological-timeline-builder] vault insert error:', vaultError);
      } else {
        vaultId = vaultEntry?.id || null;
      }
    }

    // ── Write to audit_log ────────────────────────────────────────────────────
    await supabase.from('audit_log').insert({
      user_id: userId,
      action: 'chronology_generated',
      tool: 'chronological-timeline-builder',
      details: {
        case_id: caseId,
        document_id: savedDoc?.id,
        vault_id: vaultId,
        entry_count: entries.length,
        generated_at: generatedAt || now.toISOString(),
      },
      created_at: now.toISOString(),
    });

    return NextResponse.json({
      success: true,
      documentId: savedDoc?.id || null,
      vaultId,
      title,
      entryCount: entries.length,
    });
  } catch (err: any) {
    console.error('[chronological-timeline-builder] PUT error:', err);
    return NextResponse.json({ error: err?.message || 'Internal server error' }, { status: 500 });
  }
}
