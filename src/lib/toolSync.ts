/**
 * Materialise pushed documents inside the tools they were pushed to.
 *
 * `file_uploads.pushed_to` only records intent. The Communications Logger reads
 * `communications`, Case Management / timelines read `timeline_events`, and the
 * Secure Vault reads `vault`. This module writes the matching rows, idempotently,
 * so a pushed document is actually visible in each tool — including documents
 * pushed before this sync existed.
 *
 * Server-only: pass a service-role Supabase client.
 */

import type { SupabaseClient } from '@supabase/supabase-js';

const COMMS_TARGETS = ['communications_logger'];
const TIMELINE_TARGETS = ['case_management', 'chronology'];
const VAULT_TARGETS = ['secure_vault'];

export interface SyncableDocument {
  id: string;
  file_name: string;
  case_id: string | null;
  created_at: string;
  pushed_to: string[] | null;
  ai_summary?: string | null;
  ai_dates?: unknown;
  ai_document_type?: string | null;
  category?: string | null;
  description?: string | null;
}

export interface ToolSyncResult {
  communicationsCreated: number;
  timelineCreated: number;
  vaultRegistered: number;
  casesLinked: number;
  errors: string[];
}

/** Marker stored on generated rows so each document is only materialised once. */
export function sourceMarker(fileUploadId: string): string {
  return `[src:${fileUploadId}]`;
}

function toList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.map(String) : [value];
    } catch {
      return [value];
    }
  }
  return [];
}

/**
 * Best guess at the date the document itself was written: the latest DD/MM/YYYY
 * date the AI found that is not after the upload date (dates of birth and old
 * orders are earlier; hearing dates in the future are excluded).
 */
export function documentDate(doc: SyncableDocument): string {
  const uploaded = (doc.created_at || new Date().toISOString()).slice(0, 10);
  let best: string | null = null;
  for (const entry of toList(doc.ai_dates)) {
    const m = entry.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (!m) continue;
    const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    if (Number.isNaN(Date.parse(iso)) || iso > uploaded) continue;
    if (!best || iso > best) best = iso;
  }
  return best || uploaded;
}

function commsChannel(doc: SyncableDocument): 'Email' | 'Letter' {
  const hint = `${doc.file_name} ${doc.ai_document_type || ''} ${doc.category || ''}`;
  return /e-?mail|gmail|outlook/i.test(hint) ? 'Email' : 'Letter';
}

function summaryOf(doc: SyncableDocument): string {
  return (doc.ai_summary || doc.description || '').trim();
}

function hasTarget(doc: SyncableDocument, targets: string[]): boolean {
  return (doc.pushed_to || []).some((t) => targets.includes(t));
}

async function activeCaseFor(supabase: SupabaseClient, userId: string): Promise<string | null> {
  const { data: active } = await supabase
    .from('cases')
    .select('id')
    .eq('user_id', userId)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (active?.id) return active.id;
  const { data: latest } = await supabase
    .from('cases')
    .select('id')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  return latest?.id || null;
}

/**
 * Write the tool rows for the given documents. Documents with no case are linked
 * to the user's active case (tools are case-scoped, so an unlinked document can
 * never appear in them).
 */
export async function materialiseDocuments(
  supabase: SupabaseClient,
  userId: string,
  docs: SyncableDocument[],
  opts: { activeCaseId?: string | null } = {}
): Promise<ToolSyncResult> {
  const result: ToolSyncResult = {
    communicationsCreated: 0,
    timelineCreated: 0,
    vaultRegistered: 0,
    casesLinked: 0,
    errors: [],
  };
  const relevant = docs.filter((d) => (d.pushed_to || []).length > 0);
  if (relevant.length === 0) return result;

  const fallbackCaseId = opts.activeCaseId || (await activeCaseFor(supabase, userId));

  const [{ data: comms }, { data: events }, { data: vaultRows }] = await Promise.all([
    supabase.from('communications').select('message, verbatim_extract').eq('user_id', userId),
    supabase.from('timeline_events').select('title, description').eq('user_id', userId),
    supabase.from('vault').select('file_upload_id, doc_name').eq('user_id', userId).eq('gdpr_erased', false),
  ]);

  const commsText = (comms || []).map((c: any) => `${c.message || ''}\n${c.verbatim_extract || ''}`);
  const eventText = (events || []).map((e: any) => `${e.title || ''}\n${e.description || ''}`);
  const vaulted = new Set((vaultRows || []).map((v: any) => v.file_upload_id).filter(Boolean));
  // The vault may already hold the same file via its separate "vault" upload copy.
  const vaultedNames = new Set(
    (vaultRows || []).map((v: any) => String(v.doc_name || '').trim().toLowerCase()).filter(Boolean)
  );

  // Rows created by earlier pushes carry the file name rather than the marker.
  const alreadyIn = (haystack: string[], doc: SyncableDocument) => {
    const marker = sourceMarker(doc.id);
    const name = doc.file_name.toLowerCase();
    return haystack.some((h) => h.includes(marker) || h.toLowerCase().includes(name));
  };

  for (const doc of relevant) {
    let caseId = doc.case_id;
    if (!caseId && fallbackCaseId) {
      const { error } = await supabase
        .from('file_uploads')
        .update({ case_id: fallbackCaseId })
        .eq('id', doc.id)
        .eq('user_id', userId);
      if (error) {
        result.errors.push(`Link case for ${doc.file_name}: ${error.message}`);
      } else {
        caseId = fallbackCaseId;
        result.casesLinked++;
      }
    }
    if (!caseId) continue;

    const marker = sourceMarker(doc.id);
    const summary = summaryOf(doc);
    const date = documentDate(doc);

    if (hasTarget(doc, COMMS_TARGETS) && !alreadyIn(commsText, doc)) {
      const channel = commsChannel(doc);
      const { error } = await supabase.from('communications').insert({
        user_id: userId,
        case_id: caseId,
        comm_date: date,
        channel,
        comm_type: channel,
        message: `[Document] ${doc.file_name}${summary ? ` — ${summary.slice(0, 400)}` : ''}`,
        summary: summary || null,
        verbatim_extract: `USER SUMMARY — Original content not provided — verify with source.\n\nSourced from uploaded document "${doc.file_name}". ${marker}`,
        content_type: 'user_summary',
        flagged: false,
        is_flagged: false,
        responded: false,
        response_required: false,
        sentiment: 'neutral',
      });
      if (error) result.errors.push(`Communications Logger (${doc.file_name}): ${error.message}`);
      else {
        result.communicationsCreated++;
        commsText.push(marker);
      }
    }

    if (hasTarget(doc, TIMELINE_TARGETS) && !alreadyIn(eventText, doc)) {
      const { error } = await supabase.from('timeline_events').insert({
        user_id: userId,
        case_id: caseId,
        title: `Document: ${doc.file_name}`,
        description: `${summary || doc.ai_document_type || 'Uploaded document'} ${marker}`,
        event_date: date,
        importance: 'medium',
        has_evidence: true,
      });
      if (error) result.errors.push(`Timeline (${doc.file_name}): ${error.message}`);
      else {
        result.timelineCreated++;
        eventText.push(marker);
      }
    }

    if (
      hasTarget(doc, VAULT_TARGETS) &&
      !vaulted.has(doc.id) &&
      !vaultedNames.has(doc.file_name.trim().toLowerCase())
    ) {
      const { error } = await supabase.from('vault').insert({
        user_id: userId,
        case_id: caseId,
        file_upload_id: doc.id,
        doc_name: doc.file_name,
        doc_type: doc.ai_document_type || doc.category || 'document',
        source_tool: 'document-uploader',
        description: summary ? summary.slice(0, 400) : null,
        encryption_status: 'encrypted',
        special_category: false,
        frozen: true,
        version: 1,
        access_log: [],
        stored_at: new Date().toISOString(),
      });
      if (error) result.errors.push(`Secure Vault (${doc.file_name}): ${error.message}`);
      else {
        result.vaultRegistered++;
        vaulted.add(doc.id);
        vaultedNames.add(doc.file_name.trim().toLowerCase());
      }
    }
  }

  return result;
}

/** Backfill every pushed document the user has — safe to call on every tool load. */
export async function syncPushedDocumentsToTools(
  supabase: SupabaseClient,
  userId: string,
  opts: { activeCaseId?: string | null } = {}
): Promise<ToolSyncResult> {
  const { data, error } = await supabase
    .from('file_uploads')
    .select('id, file_name, case_id, created_at, pushed_to, ai_summary, ai_dates, ai_document_type, category, description')
    .eq('user_id', userId)
    .eq('context', 'document-uploader')
    .not('pushed_to', 'is', null);
  if (error) {
    return { communicationsCreated: 0, timelineCreated: 0, vaultRegistered: 0, casesLinked: 0, errors: [error.message] };
  }
  return materialiseDocuments(supabase, userId, (data || []) as SyncableDocument[], opts);
}
