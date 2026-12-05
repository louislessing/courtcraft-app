/**
 * Persistent case library — the AI Agent's long-term document memory.
 *
 * Every uploaded document keeps its AI analysis (summary, key facts, dates,
 * parties) and, once read, its extracted text on `file_uploads`. This module
 * turns that stored material into a context block that is sent with EVERY
 * prompt, so the agent never "forgets" documents between sessions and does not
 * need the user to re-select them from the vault.
 *
 * Server-only: pass a service-role Supabase client already scoped by user id.
 */

import type { SupabaseClient } from '@supabase/supabase-js';

export const CASE_LIBRARY_START = '--- CASE LIBRARY';
export const CASE_LIBRARY_END = '--- END CASE LIBRARY ---';

const INDEX_BUDGET_CHARS = 22_000;
const TEXT_BUDGET_CHARS = 22_000;
const PER_DOC_TEXT_CHARS = 9_000;
const DETAILED_DOC_COUNT = 25;
const TEXT_DOC_COUNT = 4;
const CHUNK_CHARS = 1_500;

interface LibraryRow {
  id: string;
  file_name: string;
  context: string | null;
  case_id: string | null;
  created_at: string;
  category: string | null;
  ai_document_type: string | null;
  ai_summary: string | null;
  ai_key_facts: unknown;
  ai_dates: unknown;
  ai_parties: unknown;
  ai_legal_significance: string | null;
  has_text?: boolean;
}

interface LibraryDoc extends LibraryRow {
  ref: string;
  caseLabel: string;
  score: number;
}

export interface CaseLibraryResult {
  context: string;
  docCount: number;
  docsWithText: number;
  /** Files whose text has never been extracted — the client warms these in the background. */
  missingTextIds: string[];
}

const STOPWORDS = new Set([
  'about', 'after', 'again', 'also', 'been', 'before', 'being', 'could', 'does', 'doing',
  'draft', 'from', 'have', 'into', 'just', 'like', 'make', 'more', 'most', 'much', 'need',
  'please', 'should', 'some', 'than', 'that', 'their', 'them', 'then', 'there', 'these',
  'they', 'this', 'what', 'when', 'where', 'which', 'while', 'will', 'with', 'would',
  'your', 'yours', 'document', 'documents', 'court', 'case', 'give', 'tell', 'show',
  'write', 'produce', 'statement', 'letter',
]);

function toList(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.map((v) => String(v)).filter(Boolean);
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.map((v) => String(v)).filter(Boolean);
    } catch {
      // plain string
    }
    return [value];
  }
  return [];
}

function clip(text: string, max: number): string {
  const t = (text || '').replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

function queryTerms(query: string): string[] {
  const words = (query || '')
    .toLowerCase()
    .replace(/[^a-z0-9/\-\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => (w.length >= 4 || /^\d{1,4}$/.test(w)) && !STOPWORDS.has(w));
  return Array.from(new Set(words)).slice(0, 30);
}

function countHits(haystack: string, terms: string[]): number {
  if (!haystack || terms.length === 0) return 0;
  const h = haystack.toLowerCase();
  let hits = 0;
  for (const term of terms) if (h.includes(term)) hits++;
  return hits;
}

function metaText(d: LibraryRow): string {
  return [
    d.file_name,
    d.ai_document_type,
    d.category,
    d.ai_summary,
    d.ai_legal_significance,
    ...toList(d.ai_key_facts),
    ...toList(d.ai_dates),
    ...toList(d.ai_parties),
  ]
    .filter(Boolean)
    .join(' ');
}

/** Pick the chunks of a long document that best match the question, kept in document order. */
function relevantExcerpt(text: string, terms: string[], maxChars: number): string {
  if (text.length <= maxChars) return text;
  const chunks: { idx: number; text: string; score: number }[] = [];
  for (let i = 0; i < text.length; i += CHUNK_CHARS) {
    const slice = text.slice(i, i + CHUNK_CHARS);
    chunks.push({ idx: i, text: slice, score: countHits(slice, terms) });
  }
  // Always keep the opening (caption, parties, dates usually live there)
  const picked = new Set<number>([0]);
  let used = chunks[0].text.length;
  const ranked = [...chunks].slice(1).sort((a, b) => b.score - a.score);
  for (const c of ranked) {
    if (c.score === 0 && picked.size > 1) break;
    if (used + c.text.length > maxChars) break;
    picked.add(c.idx);
    used += c.text.length;
  }
  return chunks
    .filter((c) => picked.has(c.idx))
    .map((c) => c.text)
    .join('\n[…]\n');
}

export async function buildCaseLibrary(
  supabase: SupabaseClient,
  params: { userId: string; activeCaseId?: string | null; query?: string }
): Promise<CaseLibraryResult> {
  const { userId, activeCaseId = null, query = '' } = params;

  const [{ data: rows }, { data: cases }, { data: withTextRows }] = await Promise.all([
    supabase
      .from('file_uploads')
      .select(
        'id, file_name, context, case_id, created_at, category, ai_document_type, ai_summary, ai_key_facts, ai_dates, ai_parties, ai_legal_significance'
      )
      .eq('user_id', userId)
      .or('context.in.(document-uploader,vault),context.like.dashboard-secure/*')
      .not('storage_path', 'is', null)
      .order('created_at', { ascending: false })
      .limit(400),
    supabase.from('cases').select('id, title, case_number').eq('user_id', userId),
    supabase
      .from('file_uploads')
      .select('id')
      .eq('user_id', userId)
      .not('extracted_text', 'is', null)
      .limit(1000),
  ]);

  const all = (rows || []) as LibraryRow[];
  if (all.length === 0) {
    return { context: '', docCount: 0, docsWithText: 0, missingTextIds: [] };
  }

  const textIds = new Set((withTextRows || []).map((r: { id: string }) => r.id));
  const caseTitles = new Map<string, string>();
  for (const c of (cases || []) as { id: string; title: string | null; case_number: string | null }[]) {
    caseTitles.set(c.id, c.case_number || c.title || 'Case');
  }

  // The same file is often stored twice (uploader + vault copy). Keep one entry,
  // preferring the copy that carries the AI analysis / extracted text.
  const byName = new Map<string, LibraryRow>();
  for (const row of all) {
    row.has_text = textIds.has(row.id);
    const key = (row.file_name || '').trim().toLowerCase();
    const existing = byName.get(key);
    if (!existing) {
      byName.set(key, row);
      continue;
    }
    const rank = (r: LibraryRow) => (r.ai_summary ? 2 : 0) + (r.has_text ? 1 : 0);
    if (rank(row) > rank(existing)) {
      byName.set(key, { ...row, case_id: row.case_id || existing.case_id });
    } else if (!existing.case_id && row.case_id) {
      existing.case_id = row.case_id;
    }
  }

  const terms = queryTerms(query);
  const now = Date.now();
  const docs: LibraryDoc[] = Array.from(byName.values()).map((d) => {
    const ageDays = (now - new Date(d.created_at).getTime()) / 86_400_000;
    let score = countHits(metaText(d), terms) * 3 + countHits(d.file_name, terms) * 4;
    if (activeCaseId && d.case_id === activeCaseId) score += 2;
    if (d.ai_summary) score += 1;
    score += Math.max(0, 1 - ageDays / 90);
    return {
      ...d,
      ref: '',
      caseLabel: d.case_id ? caseTitles.get(d.case_id) || 'Linked case' : 'No case linked',
      score,
    };
  });

  docs.sort((a, b) => b.score - a.score);
  docs.forEach((d, i) => {
    d.ref = `D${i + 1}`;
  });

  // ── Index: every document, detailed for the most relevant ones ─────────────
  const indexLines: string[] = [];
  let indexUsed = 0;
  docs.forEach((d, i) => {
    const date = new Date(d.created_at).toISOString().slice(0, 10);
    const type = d.ai_document_type || d.category || 'Document';
    const lines: string[] = [`[${d.ref}] ${d.file_name} | ${type} | uploaded ${date} | ${d.caseLabel}`];
    if (i < DETAILED_DOC_COUNT) {
      if (d.ai_summary) lines.push(`  Summary: ${clip(d.ai_summary, 450)}`);
      const dates = toList(d.ai_dates).slice(0, 8);
      if (dates.length) lines.push(`  Dates in document: ${dates.map((x) => clip(x, 140)).join(' ; ')}`);
      const facts = toList(d.ai_key_facts).slice(0, 5);
      if (facts.length) lines.push(`  Key facts: ${facts.map((x) => clip(x, 180)).join(' ; ')}`);
      const parties = toList(d.ai_parties).slice(0, 6);
      if (parties.length) lines.push(`  Parties: ${parties.map((x) => clip(x, 80)).join(' ; ')}`);
      if (!d.ai_summary && !d.has_text) lines.push('  (Not yet analysed — contents unknown.)');
    } else if (d.ai_summary) {
      lines.push(`  Summary: ${clip(d.ai_summary, 160)}`);
    }
    const block = lines.join('\n');
    if (indexUsed + block.length > INDEX_BUDGET_CHARS) return;
    indexLines.push(block);
    indexUsed += block.length;
  });

  // ── Verbatim text for the documents most relevant to this question ────────
  const textCandidates = docs.filter((d) => d.has_text).slice(0, TEXT_DOC_COUNT);
  const textBlocks: string[] = [];
  if (textCandidates.length > 0) {
    const { data: textRows } = await supabase
      .from('file_uploads')
      .select('id, extracted_text')
      .in(
        'id',
        textCandidates.map((d) => d.id)
      );
    const textById = new Map(
      ((textRows || []) as { id: string; extracted_text: string | null }[]).map((r) => [r.id, r.extracted_text || ''])
    );
    let textUsed = 0;
    for (const d of textCandidates) {
      const raw = textById.get(d.id) || '';
      if (!raw.trim()) continue;
      const room = Math.min(PER_DOC_TEXT_CHARS, TEXT_BUDGET_CHARS - textUsed);
      if (room < 800) break;
      const excerpt = relevantExcerpt(raw, terms, room);
      textBlocks.push(`\n[${d.ref}] Document: ${d.file_name}\nContent:\n${excerpt}`);
      textUsed += excerpt.length;
    }
  }

  const docsWithText = docs.filter((d) => d.has_text).length;
  const missingTextIds = docs.filter((d) => !d.has_text).map((d) => d.id);

  const context = [
    `\n\n${CASE_LIBRARY_START} (PERSISTENT MEMORY — ${docs.length} DOCUMENTS ON FILE) ---`,
    'These are ALL documents the user has uploaded, saved across sessions. Treat this as your memory of the case.',
    'Use it to answer questions without asking the user to re-select files. Cite documents by their [D#] reference and file name.',
    'Summaries, key facts and dates are AI extracts: use them for facts and dates, but only quote words that appear in a "Content:" block.',
    'If a fact, date or event is NOT in this library, the case context, the vault blocks or an attachment, say so plainly — do not estimate or invent it.',
    '',
    'DOCUMENT INDEX:',
    ...indexLines,
    ...(docs.length > indexLines.length
      ? [`(+${docs.length - indexLines.length} older documents not listed here — ask the user to name one if needed.)`]
      : []),
    ...(textBlocks.length
      ? ['', 'RELEVANT DOCUMENT TEXT (verbatim, selected for this question):', ...textBlocks]
      : []),
    CASE_LIBRARY_END,
  ].join('\n');

  return { context, docCount: docs.length, docsWithText, missingTextIds };
}
