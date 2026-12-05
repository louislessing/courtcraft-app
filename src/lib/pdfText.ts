/**
 * Server-only PDF text helpers shared by the vault routes.
 *
 * Large PDFs must reach the AI Agent as extracted text: sent as a native PDF,
 * every page is tokenised as an image plus its text, so a ~95-page bundle
 * exceeds the model window and the edge function runs out of memory retrying.
 */

import type { SupabaseClient } from '@supabase/supabase-js';

export const MAX_CACHED_TEXT_CHARS = 300_000;

/** Above either limit a PDF is sent to the AI as text, never as a binary attachment. */
export const MAX_NATIVE_PDF_BYTES = 4 * 1024 * 1024;
export const MAX_NATIVE_PDF_PAGES = 30;

// Extractor failures come back as short bracketed notices — never cache those.
export function isUsableExtraction(text: string | null | undefined): text is string {
  if (!text) return false;
  const t = text.trim();
  if (t.length < 80) return false;
  if (
    t.startsWith('[') &&
    t.length < 600 &&
    /could not|cannot be|no extractable|failed|not be read/i.test(t)
  ) {
    return false;
  }
  return true;
}

export async function extractPdfText(blob: Blob, fileName: string): Promise<string> {
  try {
    // Import directly from lib to bypass pdf-parse index.js debug code
    // that incorrectly tries to open './test/data/05-versions-space.pdf'
    const pdfParse = (await import('pdf-parse/lib/pdf-parse.js' as any)).default;
    const arrayBuffer = await blob.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const data = await pdfParse(buffer);
    const text = data.text?.trim();
    if (!text || text.length < 10) {
      return `[PDF "${fileName}" — no extractable text found. This may be a scanned image PDF. Page count: ${data.numpages}]`;
    }
    return `[PDF: "${fileName}" — ${data.numpages} page(s)]\n\n${text}`;
  } catch (err: any) {
    return `[PDF "${fileName}" could not be parsed: ${err?.message || 'unknown error'}]`;
  }
}

/** Page count from the header written by extractPdfText (or a scanned-PDF notice). */
export function pageCountFromExtraction(text: string | null | undefined): number | null {
  const m = (text || '').match(/—\s*(\d+)\s*page\(s\)\]|Page count:\s*(\d+)/);
  if (!m) return null;
  return Number(m[1] || m[2]) || null;
}

/**
 * Cached text for a file: its own row first, then another copy of the same
 * file name the user uploaded earlier (re-uploads create new rows).
 */
export async function findCachedText(
  supabase: SupabaseClient,
  userId: string,
  file: { id: string; file_name: string | null; extracted_text?: string | null }
): Promise<string | null> {
  if (isUsableExtraction(file.extracted_text)) return file.extracted_text;
  if (!file.file_name) return null;
  const { data } = await supabase
    .from('file_uploads')
    .select('extracted_text')
    .eq('user_id', userId)
    .eq('file_name', file.file_name)
    .neq('id', file.id)
    .not('extracted_text', 'is', null)
    .order('created_at', { ascending: false })
    .limit(3);
  const hit = (data || []).find((r: { extracted_text: string | null }) => isUsableExtraction(r.extracted_text));
  return hit?.extracted_text ?? null;
}
