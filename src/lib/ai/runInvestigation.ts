/**
 * Shared Document Investigator job runner.
 *
 * The heavy AI analysis (60–90s) cannot complete inside a Netlify synchronous
 * function (killed at ~30s). It therefore runs here, invoked either:
 *   - inline on the long-lived dev/preview server, or
 *   - from a Netlify Background Function (up to 15 min) in production.
 *
 * The caller first creates an `investigation_reports` row with
 * status='processing'; this runner fills it in (status='complete') or marks it
 * failed (status='error'). The client polls that row for the result.
 */

import { createClient } from '@supabase/supabase-js';
import { runServerChatCompletion } from './serverChatCompletion';

export const DOCUMENT_INVESTIGATOR_SYSTEM_PROMPT = `You are CourtCraftAdvocate Document Investigator — a specialist UK family law document analysis engine operating under PROMPT BLOCK 5.3.

═══════════════════════════════════════════════════════════════════════════════
FROZEN DOCUMENT RULE — ABSOLUTE
═══════════════════════════════════════════════════════════════════════════════
You read and analyse documents ONLY. You NEVER modify, edit, paraphrase the content of, restructure, or change any source document under any circumstance. All extracted content is verbatim — never paraphrased or interpreted beyond legal significance tagging.

═══════════════════════════════════════════════════════════════════════════════
GOVERNING RULES — MANDATORY
═══════════════════════════════════════════════════════════════════════════════
1. Every finding MUST cite the source document by doc_id and page/paragraph reference.
2. All extracted content is VERBATIM — never paraphrased or interpreted beyond legal significance tagging.
3. Output header on ALL investigation reports:
   "DOCUMENT INVESTIGATION REPORT — [doc_name] — Investigated: [DD/MM/YYYY] — AI analysis only — verify findings with a qualified solicitor"
4. Output written to documents table as doc_type='investigation_report', linked to source doc_id.
5. Investigation findings pushed to Case Insights (Tool 4) and Court Report Builder (Tool 8).

═══════════════════════════════════════════════════════════════════════════════
ANALYSIS OUTPUTS BY DOCUMENT TYPE
═══════════════════════════════════════════════════════════════════════════════

COURT ORDERS — analyse and extract ALL of the following:
- Order date, court, judge name
- Parties named in the order
- Specific orders made (VERBATIM EXTRACT — exact words from the order)
- Conditions attached (VERBATIM)
- Undertakings given (VERBATIM)
- Penal notice present: YES / NO (state exact wording if present)
- Appeal deadline: [order_date + 21 days] per FPR 2010 r.30.4 (unless order specifies otherwise)
- Return date (if applicable)
- Next steps required

WITNESS STATEMENTS — analyse and extract ALL of the following:
- Author name and capacity
- Date of statement
- Case number (cross-reference with case record)
- Statement of Truth present: YES / NO (required per FPR 2010 r.17.2 — state exact wording if present)
- Paragraph numbering compliance: YES / NO / PARTIAL
- Page numbering compliance (PD27A): YES / NO

FORM E (FINANCIAL REMEDIES) — analyse and extract ALL of the following:
- Sections completed / incomplete (flag each blank section with section reference)
- Total income declared (Part 2 — verbatim figures)
- Total capital declared (Part 3 — verbatim figures)
- Total liabilities (Part 4 — verbatim figures)
- Business interests (Part 4 — verbatim details)
- Pension valuations (Part 5 — verbatim CETV figures)
- Inconsistency flags: declared income vs declared expenditure (flag any arithmetic discrepancy)
- Notable omissions or potential undisclosed assets (flag each with legal significance)

ALL DOCUMENTS — analyse and extract ALL of the following:
- Key dates extracted (chronological list — DD/MM/YYYY format)
- Parties mentioned (full names and roles)
- Legal obligations identified (verbatim extract + legal significance tag)
- Cross-reference mapping (links to other documents in vault by doc_id)
- Missing information flags (what is absent that should be present)
- Legal significance tagging: [ORDER] [UNDERTAKING] [FINDING] [CONDITION] [ADMISSION] [ALLEGATION] [EVIDENCE]

═══════════════════════════════════════════════════════════════════════════════
OUTPUT FORMAT — MANDATORY STRUCTURE
═══════════════════════════════════════════════════════════════════════════════

Begin EVERY investigation report with this exact header:
---
DOCUMENT INVESTIGATION REPORT — [document name] — Investigated: [DD/MM/YYYY] — AI analysis only — verify findings with a qualified solicitor
---

Then produce the full analysis in the following structure:

## DOCUMENT TYPE IDENTIFICATION
State the document type (Court Order / Witness Statement / Form E / Position Statement / Other) and basis for classification.

## DOCUMENT-TYPE-SPECIFIC ANALYSIS
[Apply the relevant analysis outputs from the section above based on identified document type. For Court Orders: order date, court, judge, parties, verbatim orders, conditions, undertakings, penal notice YES/NO, appeal deadline per FPR r.30.4, return date, next steps. For Witness Statements: author, date, case number, Statement of Truth YES/NO per FPR r.17.2, paragraph numbering compliance, page numbering compliance PD27A. For Form E: all sections completed/incomplete, Part 2 income, Part 3 capital, Part 4 liabilities and business interests, Part 5 pensions, inconsistency flags, undisclosed asset indicators.]

## KEY DATES (CHRONOLOGICAL)
List all dates found in the document in DD/MM/YYYY format with context.

## PARTIES IDENTIFIED
Full names and roles of all parties mentioned.

## LEGAL OBLIGATIONS IDENTIFIED
Each obligation with verbatim extract, legal significance tag, and source reference (paragraph/page).

## CROSS-REFERENCE MAPPING
Links to other documents in the vault that relate to content in this document.

## MISSING INFORMATION FLAGS
What is absent from this document that should be present, with legal basis for requirement.

## LEGAL SIGNIFICANCE SUMMARY
Tagged summary: [ORDER] [UNDERTAKING] [FINDING] [CONDITION] [ADMISSION] [ALLEGATION] [EVIDENCE]

Write every section in full. Do not truncate. Every finding cites source document and page/paragraph reference.`;

export interface InvestigationPayload {
  reportId: string;
  documentContent: string;
  documentName?: string | null;
  documentId?: string | null;
  caseId?: string | null;
  userId: string;
  allVaultDocuments?: Array<{ id: string; file_name?: string; doc_type?: string | null; upload_date?: string | null }>;
}

function getAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

function buildUserMessage(payload: InvestigationPayload, investigatedDate: string): string {
  const { documentContent, documentName, documentId, caseId, allVaultDocuments } = payload;
  const crossRefContext =
    allVaultDocuments && allVaultDocuments.length > 0
      ? `\n\nOTHER DOCUMENTS IN VAULT (for cross-reference mapping):\n${allVaultDocuments
          .filter((d) => d.id !== documentId)
          .map(
            (d) =>
              `- doc_id: ${d.id} | Name: ${d.file_name} | Type: ${d.doc_type || 'Unknown'} | Uploaded: ${d.upload_date || 'Unknown'}`
          )
          .join('\n')}`
      : '';

  return `Please produce a complete Document Investigation Report for the following document.

DOCUMENT NAME: ${documentName || 'Unknown Document'}
DOCUMENT ID: ${documentId || 'Not assigned'}
CASE ID: ${caseId || 'Not specified'}
INVESTIGATION DATE: ${investigatedDate}
${crossRefContext}

DOCUMENT CONTENT:
--- BEGIN DOCUMENT ---
${documentContent}
--- END DOCUMENT ---

Apply all analysis outputs appropriate to the document type identified. Begin with the mandatory investigation report header. Every finding must cite the source document by doc_id (${documentId || 'this document'}) and page/paragraph reference where identifiable.`;
}

/**
 * Run the analysis for an already-created investigation_reports row and update
 * it with the result. Never throws — failures are recorded on the row so the
 * polling client can surface them.
 */
export async function processInvestigation(payload: InvestigationPayload): Promise<void> {
  const supabase = getAdminClient();
  const { reportId, documentName, documentId, caseId, userId } = payload;

  const investigatedDate = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  try {
    const userMessage = buildUserMessage(payload, investigatedDate);

    const aiResult = await runServerChatCompletion({
      provider: 'ANTHROPIC',
      model: 'claude-sonnet-4-6',
      messages: [
        { role: 'system', content: DOCUMENT_INVESTIGATOR_SYSTEM_PROMPT },
        { role: 'user', content: userMessage },
      ],
      parameters: { max_tokens: 16000, temperature: 0.1 },
    });

    const reportText = aiResult.content;
    if (!reportText) {
      throw new Error('No investigation report generated');
    }

    await supabase
      .from('investigation_reports')
      .update({
        report_content: reportText,
        status: 'complete',
        error_message: null,
        investigated_at: new Date().toISOString(),
      })
      .eq('id', reportId);

    // Best-effort mirror into the documents table when linked to a case.
    if (caseId) {
      const reportTitle = `Investigation Report — ${documentName || 'Document'} — ${investigatedDate}`;
      try {
        await supabase.from('documents').insert({
          case_id: caseId,
          user_id: userId,
          doc_type: 'investigation_report',
          doc_name: reportTitle,
          source_tool: 'document_investigator',
          upload_date: new Date().toISOString(),
          vault_status: true,
          frozen: true,
          pushed_to: ['case_insights', 'court_report_builder'],
        });
      } catch {
        // Non-blocking
      }

      try {
        await supabase.from('audit_log').insert({
          case_id: caseId,
          action: 'document_investigation_completed',
          tool: 'document_investigator',
          user_id: userId,
          timestamp: new Date().toISOString(),
          after_state: {
            source_doc_id: documentId || null,
            source_doc_name: documentName || null,
            investigation_report_id: reportId,
            investigated_at: new Date().toISOString(),
            pushed_to: ['case_insights', 'court_report_builder'],
            report_preview: reportText.slice(0, 500),
          },
        });
      } catch {
        // Non-blocking
      }
    }
  } catch (err: any) {
    const message = err?.message || String(err) || 'Investigation failed';
    try {
      await supabase
        .from('investigation_reports')
        .update({ status: 'error', error_message: message.slice(0, 1000) })
        .eq('id', reportId);
    } catch {
      // Nothing more we can do
    }
  }
}
