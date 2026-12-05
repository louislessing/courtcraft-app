'use client';

import { useCallback, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export interface DashboardToolsContext {
  // Case Management
  cases: Array<{
    id: string;
    title: string;
    case_number?: string;
    case_type?: string;
    court_name?: string;
    applicant_name?: string;
    respondent_name?: string;
    status?: string;
    notes?: string;
  }>;
  // Timeline Events
  timelineEvents: Array<{
    id: string;
    event_date: string;
    event_title: string;
    event_type?: string;
    description?: string;
    has_evidence?: boolean;
  }>;
  // Finance Entries
  financeEntries: Array<{
    id: string;
    entry_date: string;
    description: string;
    amount: number;
    entry_type: 'income' | 'expense';
    category?: string;
  }>;
  // Court Dates
  courtDates: Array<{
    id: string;
    event_date: string;
    event_title: string;
    event_type?: string;
    is_urgent?: boolean;
    notes?: string;
  }>;
  // Child Contacts
  childContacts: Array<{
    id: string;
    child_name: string;
    contact_date: string;
    contact_type: string;
    status: string;
    notes?: string;
    location?: string;
  }>;
  // Communications
  communications: Array<{
    id: string;
    comm_date: string;
    comm_type: string;
    subject?: string;
    summary?: string;
    direction?: string;
  }>;
  // Secure Vault Files (from SecureVaultDrawer — context='vault')
  vaultFiles: Array<{
    id: string;
    file_name: string;
    context?: string;
    created_at: string;
    storage_path?: string;
    mime_type?: string;
    file_size?: number;
  }>;
  // Documents (from DocumentBuilderDrawer — saved to 'documents' table)
  documents: Array<{
    id: string;
    title?: string;
    document_type?: string;
    created_at: string;
  }>;
  // Court Filings
  courtFilings: Array<{
    id: string;
    document_title: string;
    document_type: string;
    submission_date: string;
    court_reference_number?: string;
    court_name?: string;
    hearing_date?: string | null;
    response_status: string;
    case_number?: string;
    notes?: string;
  }>;
  // AI-processed uploaded documents (from DocumentUploaderDrawer — context='document-uploader')
  uploadedDocuments: Array<{
    id: string;
    file_name: string;
    ai_summary?: string | null;
    ai_document_type?: string | null;
    ai_key_facts?: string[] | null;
    ai_parties?: string[] | null;
    ai_dates?: string[] | null;
    ai_legal_significance?: string | null;
    created_at: string;
  }>;
}

export function useDashboardToolsContext(userId: string | undefined, activeCaseId: string | null) {
  const supabase = createClient();
  const [isLoading, setIsLoading] = useState(false);

  const fetchAllToolsContext = useCallback(async (): Promise<DashboardToolsContext> => {
    if (!userId) {
      return {
        cases: [], timelineEvents: [], financeEntries: [], courtDates: [],
        childContacts: [], communications: [], vaultFiles: [], documents: [],
        courtFilings: [], uploadedDocuments: [],
      };
    }

    setIsLoading(true);
    try {
      const [
        casesResult,
        timelineResult,
        financeResult,
        courtDatesResult,
        childContactsResult,
        communicationsResult,
        vaultFilesResult,
        documentsResult,
        courtFilingsResult,
        uploadedDocsResult,
      ] = await Promise.all([
        // All cases
        supabase
          .from('cases')
          .select('id, title, case_number, case_type, court_name, applicant_name, respondent_name, status, notes')
          .eq('user_id', userId),

        // Timeline events for active case
        activeCaseId
          ? supabase
              .from('timeline_events')
              .select('id, event_date, title, description, importance, has_evidence')
              .eq('case_id', activeCaseId)
              .order('event_date', { ascending: false })
          : Promise.resolve({ data: [] }),

        // Finance entries for active case — reads from costs table (finance_tracker tool)
        activeCaseId
          ? supabase
              .from('costs')
              .select('id:cost_id, entry_date:date, description:notes, amount, paid_status, category')
              .eq('case_id', activeCaseId)
              .order('date', { ascending: false })
          : Promise.resolve({ data: [] }),

        // Court dates for active case
        activeCaseId
          ? supabase
              .from('court_dates')
              .select('id, event_date, event_title, event_type, is_urgent, notes')
              .eq('case_id', activeCaseId)
              .order('event_date', { ascending: true })
          : Promise.resolve({ data: [] }),

        // Child contacts
        supabase
          .from('child_contacts')
          .select('id, child_name, contact_date, contact_type, status, notes, location')
          .eq('user_id', userId)
          .order('contact_date', { ascending: false }),

        // Communications for active case
        activeCaseId
          ? supabase
              .from('communications')
              .select('id, comm_date, channel, message, sentiment, is_flagged')
              .eq('case_id', activeCaseId)
              .order('comm_date', { ascending: false })
          : Promise.resolve({ data: [] }),

        // Secure Vault files — context='vault' (written by SecureVaultDrawer)
        supabase
          .from('file_uploads')
          .select('id, file_name, context, created_at, storage_path, mime_type, file_size')
          .eq('user_id', userId)
          .eq('context', 'vault')
          .order('created_at', { ascending: false }),

        // Documents built by DocumentBuilderDrawer — stored in 'documents' table
        supabase
          .from('documents')
          .select('id, title, template_name, created_at')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(20),

        // Court filings
        supabase
          .from('court_filings')
          .select('id, document_title, document_type, submission_date, court_reference_number, court_name, hearing_date, response_status, case_number, notes')
          .eq('user_id', userId)
          .order('submission_date', { ascending: false }),

        // AI-processed uploaded documents — context='document-uploader' (written by DocumentUploaderDrawer)
        supabase
          .from('file_uploads')
          .select('id, file_name, ai_summary, ai_document_type, ai_key_facts, ai_parties, ai_dates, ai_legal_significance, created_at')
          .eq('user_id', userId)
          .eq('context', 'document-uploader')
          .not('ai_processed_at', 'is', null)
          .order('created_at', { ascending: false })
          .limit(15),
      ]);

      return {
        cases: casesResult.data || [],
        timelineEvents: (timelineResult.data || []).map((e: any) => ({
          id: e.id,
          event_date: e.event_date,
          event_title: e.title || e.event_title || '',
          event_type: e.importance || e.event_type,
          description: e.description,
          has_evidence: e.has_evidence,
        })),
        financeEntries: financeResult.data || [],
        courtDates: courtDatesResult.data || [],
        childContacts: childContactsResult.data || [],
        communications: (communicationsResult.data || []).map((c: any) => ({
          id: c.id,
          comm_date: c.comm_date,
          comm_type: c.channel || 'Communication',
          subject: c.is_flagged ? '⚠️ Flagged' : undefined,
          summary: c.message,
          direction: c.sentiment,
        })),
        vaultFiles: vaultFilesResult.data || [],
        documents: (documentsResult.data || []).map((d: any) => ({
          id: d.id,
          title: d.title,
          document_type: d.template_name,
          created_at: d.created_at,
        })),
        courtFilings: courtFilingsResult.data || [],
        uploadedDocuments: (uploadedDocsResult.data || []).map((d: any) => ({
          id: d.id,
          file_name: d.file_name,
          ai_summary: d.ai_summary,
          ai_document_type: d.ai_document_type,
          ai_key_facts: d.ai_key_facts,
          ai_parties: d.ai_parties,
          ai_dates: d.ai_dates,
          ai_legal_significance: d.ai_legal_significance,
          created_at: d.created_at,
        })),
      };
    } catch (err) {
      console.error('Failed to fetch tools context:', err);
      return {
        cases: [], timelineEvents: [], financeEntries: [], courtDates: [],
        childContacts: [], communications: [], vaultFiles: [], documents: [],
        courtFilings: [], uploadedDocuments: [],
      };
    } finally {
      setIsLoading(false);
    }
  }, [userId, activeCaseId, supabase]);

  return { fetchAllToolsContext, isLoading };
}

export function buildToolsContextSection(ctx: DashboardToolsContext): string {
  const lines: string[] = [];

  lines.push('\n\n--- LIVE DASHBOARD DATA (cross-reference this when answering) ---');

  // Cases
  if (ctx.cases.length > 0) {
    lines.push('\n## CASES');
    ctx.cases.forEach((c) => {
      lines.push(`- [${c.status?.toUpperCase() || 'UNKNOWN'}] "${c.title}"${c.case_number ? ` (Ref: ${c.case_number})` : ''}${c.case_type ? ` | Type: ${c.case_type}` : ''}${c.court_name ? ` | Court: ${c.court_name}` : ''}${c.applicant_name ? ` | Applicant: ${c.applicant_name}` : ''}${c.respondent_name ? ` | Respondent: ${c.respondent_name}` : ''}`);
      if (c.notes) lines.push(`  Notes: ${c.notes}`);
    });
  }

  // Timeline Events
  if (ctx.timelineEvents.length > 0) {
    lines.push('\n## TIMELINE EVENTS');
    ctx.timelineEvents.forEach((e) => {
      lines.push(`- [${e.event_date}] ${e.event_title}${e.event_type ? ` (${e.event_type})` : ''}${e.description ? `: ${e.description}` : ''}${e.has_evidence ? ' [HAS EVIDENCE]' : ''}`);
    });
  }

  // Finance
  if (ctx.financeEntries.length > 0) {
    lines.push('\n## FINANCE ENTRIES');
    const totalExpenses = ctx.financeEntries.reduce((s, e) => s + Number(e.amount || 0), 0);
    lines.push(`Total Costs to Date: £${totalExpenses.toFixed(2)}`);
    ctx.financeEntries.slice(0, 10).forEach((e: any) => {
      lines.push(`- [${e.entry_date || e.date}] ${e.description || e.notes || 'Cost'} — £${Number(e.amount).toFixed(2)}${e.category ? ` (${e.category})` : ''}${e.paid_status ? ` [${e.paid_status}]` : ''}`);
    });
  }

  // Court Dates
  if (ctx.courtDates.length > 0) {
    lines.push('\n## COURT DATES');
    ctx.courtDates.forEach((d) => {
      lines.push(`- [${d.event_date}] ${d.event_title}${d.event_type ? ` [${d.event_type}]` : ''}${d.is_urgent ? ' ⚠️ URGENT' : ''}${d.notes ? ` — ${d.notes}` : ''}`);
    });
  }

  // Communications
  if (ctx.communications.length > 0) {
    lines.push('\n## COMMUNICATIONS');
    ctx.communications.slice(0, 10).forEach((c) => {
      lines.push(`- [${c.comm_date}] ${c.comm_type}${c.subject ? ` | ${c.subject}` : ''}${c.summary ? `: ${c.summary.slice(0, 150)}` : ''}${c.direction ? ` (${c.direction})` : ''}`);
    });
  }

  // Vault Files
  if (ctx.vaultFiles.length > 0) {
    lines.push('\n## SECURE VAULT FILES');
    ctx.vaultFiles.forEach((f) => {
      lines.push(`- ${f.file_name}${f.mime_type ? ` [${f.mime_type}]` : ''}${f.file_size ? ` (${Math.round(f.file_size / 1024)}KB)` : ''}`);
    });
  }

  // AI-Processed Uploaded Documents
  if (ctx.uploadedDocuments && ctx.uploadedDocuments.length > 0) {
    lines.push('\n## AI-ANALYSED UPLOADED DOCUMENTS');
    ctx.uploadedDocuments.forEach((d, idx) => {
      lines.push(`\nDocument ${idx + 1}: ${d.file_name}`);
      if (d.ai_document_type) lines.push(`  Type: ${d.ai_document_type}`);
      if (d.ai_summary) lines.push(`  Summary: ${d.ai_summary}`);
      if (d.ai_key_facts?.length) lines.push(`  Key Facts: ${(d.ai_key_facts as string[]).join('; ')}`);
      if (d.ai_parties?.length) lines.push(`  Parties: ${(d.ai_parties as string[]).join(', ')}`);
      if (d.ai_dates?.length) lines.push(`  Dates: ${(d.ai_dates as string[]).join('; ')}`);
      if (d.ai_legal_significance) lines.push(`  Legal Significance: ${d.ai_legal_significance}`);
    });
  }

  // Documents (built)
  if (ctx.documents.length > 0) {
    lines.push('\n## BUILT DOCUMENTS');
    ctx.documents.forEach((d) => {
      lines.push(`- ${d.title || 'Untitled'}${d.document_type ? ` [${d.document_type}]` : ''}`);
    });
  }

  // Court Filings
  if (ctx.courtFilings.length > 0) {
    lines.push('\n## COURT FILINGS');
    ctx.courtFilings.forEach((f) => {
      lines.push(`- [${f.submission_date}] ${f.document_title} (${f.document_type}) — Status: ${f.response_status}${f.court_name ? ` | Court: ${f.court_name}` : ''}${f.case_number ? ` | Case: ${f.case_number}` : ''}`);
    });
  }

  lines.push('\n--- END LIVE DASHBOARD DATA ---');
  return lines.join('\n');
}
