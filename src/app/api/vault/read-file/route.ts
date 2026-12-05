import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import {
  MAX_CACHED_TEXT_CHARS,
  MAX_NATIVE_PDF_BYTES,
  MAX_NATIVE_PDF_PAGES,
  extractPdfText,
  findCachedText,
  isUsableExtraction,
  pageCountFromExtraction,
} from '@/lib/pdfText';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const BUCKET = 'case-files';

// Max file size for AI reading: 25MB
const MAX_FILE_SIZE = 25 * 1024 * 1024;

// Scanned PDFs (no text layer) can only be read natively; beyond this the
// page images alone overflow the model window.
const MAX_SCANNED_PDF_PAGES = 60;
const MAX_SCANNED_PDF_BYTES = 15 * 1024 * 1024;

// ─── MIME type categories ───────────────────────────────────────────────────

const TEXT_TYPES = [
  'text/plain',
  'text/csv',
  'text/html',
  'application/json',
  'text/markdown',
  'text/rtf',
  'application/rtf',
  'text/x-vcard',
  'text/calendar',
];

// Images Claude can read natively via base64 image blocks
const NATIVE_IMAGE_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/gif',
  'image/webp',
];

// Images Claude cannot read natively — we describe them as text
const CONVERTIBLE_IMAGE_TYPES = [
  'image/heic',
  'image/heif',
  'image/tiff',
  'image/tif',
  'image/bmp',
  'image/x-bmp',
  'image/svg+xml',
  'image/avif',
];

// Word-processor documents
const WORD_TYPES = [
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
  'application/msword', // .doc
  'application/vnd.oasis.opendocument.text', // .odt
];

// Spreadsheet documents
const SPREADSHEET_TYPES = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
  'application/vnd.ms-excel', // .xls
  'application/vnd.oasis.opendocument.spreadsheet', // .ods
];

// ─── Helpers ────────────────────────────────────────────────────────────────

function normaliseMime(raw: string): string {
  const m = raw.toLowerCase().trim();
  if (m === 'image/jpg') return 'image/jpeg';
  return m;
}

function matchesList(mime: string, list: string[]): boolean {
  return list.some(t => mime === t || mime.startsWith(t));
}

// ─── Format processors ──────────────────────────────────────────────────────

async function processTextFile(blob: Blob): Promise<string> {
  return blob.text();
}

async function processWordDoc(blob: Blob, fileName: string): Promise<string> {
  try {
    const mammoth = await import('mammoth');
    const arrayBuffer = await blob.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const result = await mammoth.extractRawText({ buffer });
    const text = result.value?.trim();
    if (!text) return `[Word document "${fileName}" appears to be empty or could not be parsed]`;
    return text;
  } catch (err: any) {
    return `[Word document "${fileName}" could not be fully parsed: ${err?.message || 'unknown error'}. The document may be password-protected or in an older format.]`;
  }
}

async function processSpreadsheet(blob: Blob, fileName: string): Promise<string> {
  try {
    const XLSX = await import('xlsx');
    const arrayBuffer = await blob.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer, { type: 'array' });
    const lines: string[] = [];
    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const csv = XLSX.utils.sheet_to_csv(sheet);
      if (csv.trim()) {
        lines.push(`=== Sheet: ${sheetName} ===`);
        lines.push(csv);
      }
    }
    const text = lines.join('\n\n').trim();
    if (!text) return `[Spreadsheet "${fileName}" appears to be empty]`;
    return text;
  } catch (err: any) {
    return `[Spreadsheet "${fileName}" could not be parsed: ${err?.message || 'unknown error'}]`;
  }
}

// ─── Route handler ──────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    const { fileId, userId } = await request.json();

    if (!fileId || !userId) {
      return NextResponse.json({ error: 'Missing fileId or userId' }, { status: 400 });
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // Verify file belongs to user
    const { data: fileMeta, error: metaError } = await supabase
      .from('file_uploads')
      .select('id, file_name, storage_path, mime_type, file_size, context, extracted_text')
      .eq('id', fileId)
      .eq('user_id', userId)
      .single();

    if (metaError || !fileMeta) {
      return NextResponse.json({ error: 'File not found or access denied' }, { status: 404 });
    }

    if (fileMeta.file_size > MAX_FILE_SIZE) {
      return NextResponse.json({
        error: 'File too large for AI reading (max 25MB)',
        fileName: fileMeta.file_name,
      }, { status: 413 });
    }

    const rawMime = fileMeta.mime_type || 'application/octet-stream';
    const mimeType = normaliseMime(rawMime);
    const fileName = fileMeta.file_name || 'unknown';
    const folder = fileMeta.context?.replace('dashboard-secure/', '') || 'General';

    // Download file from storage
    const { data: fileData, error: downloadError } = await supabase.storage
      .from(BUCKET)
      .download(fileMeta.storage_path);

    if (downloadError || !fileData) {
      return NextResponse.json({ error: 'Failed to download file from storage' }, { status: 500 });
    }

    // ── Route by type ──────────────────────────────────────────────────────

    // 1. Plain text types → return as text
    if (matchesList(mimeType, TEXT_TYPES)) {
      const text = await processTextFile(fileData);
      return NextResponse.json({ fileName, mimeType, contentType: 'text', content: text, folder });
    }

    // 2. PDF → large ones as extracted text, small ones as a native base64 document block
    if (mimeType === 'application/pdf') {
      let text = await findCachedText(supabase, userId, fileMeta);
      if (!text) {
        const extracted = await extractPdfText(fileData, fileName);
        if (isUsableExtraction(extracted)) {
          text = extracted;
          await supabase
            .from('file_uploads')
            .update({ extracted_text: extracted.slice(0, MAX_CACHED_TEXT_CHARS) })
            .eq('id', fileMeta.id);
        } else {
          text = extracted;
        }
      }
      const pages = pageCountFromExtraction(text);
      const sizeMb = Math.round(((fileMeta.file_size || 0) / (1024 * 1024)) * 10) / 10;
      const isLarge = (fileMeta.file_size || 0) > MAX_NATIVE_PDF_BYTES || (pages ?? 0) > MAX_NATIVE_PDF_PAGES;

      if (isLarge && isUsableExtraction(text)) {
        return NextResponse.json({ fileName, mimeType, contentType: 'text', content: text, folder, pages });
      }
      if (isLarge && ((pages ?? 0) > MAX_SCANNED_PDF_PAGES || (fileMeta.file_size || 0) > MAX_SCANNED_PDF_BYTES)) {
        const content = `[PDF "${fileName}" (${pages ?? 'unknown'} pages, ${sizeMb}MB) is a scanned document with no readable text and is too large for the AI to read in one go. Split it into parts of up to ${MAX_NATIVE_PDF_PAGES} pages and upload those, then select the part you need. Do NOT invent its contents.]`;
        return NextResponse.json({ fileName, mimeType, contentType: 'text', content, folder, pages });
      }

      const arrayBuffer = await fileData.arrayBuffer();
      const base64 = Buffer.from(arrayBuffer).toString('base64');
      return NextResponse.json({ fileName, mimeType, contentType: 'binary', base64, folder, fileSize: fileMeta.file_size });
    }

    // 3. Native images (JPEG, PNG, GIF, WebP) → base64 image block
    if (matchesList(mimeType, NATIVE_IMAGE_TYPES)) {
      const arrayBuffer = await fileData.arrayBuffer();
      const base64 = Buffer.from(arrayBuffer).toString('base64');
      return NextResponse.json({ fileName, mimeType, contentType: 'binary', base64, folder, fileSize: fileMeta.file_size });
    }

    // 4. Non-native images (HEIC, TIFF, BMP, SVG, AVIF) → describe as text
    if (matchesList(mimeType, CONVERTIBLE_IMAGE_TYPES)) {
      const ext = fileName.split('.').pop()?.toUpperCase() || mimeType.split('/')[1]?.toUpperCase() || 'IMAGE';
      const content = `[${ext} image file: "${fileName}" — This image format cannot be directly rendered by the AI. The file is stored in your vault. If this is a screenshot or photo of a document, please convert it to JPEG or PNG for full AI analysis. File size: ${Math.round((fileMeta.file_size || 0) / 1024)}KB]`;
      return NextResponse.json({ fileName, mimeType, contentType: 'text', content, folder });
    }

    // 5. Word documents (.docx, .doc, .odt) → extract text via mammoth
    if (matchesList(mimeType, WORD_TYPES)) {
      const text = await processWordDoc(fileData, fileName);
      return NextResponse.json({ fileName, mimeType, contentType: 'text', content: text, folder });
    }

    // 6. Spreadsheets (.xlsx, .xls, .ods) → extract as CSV via xlsx
    if (matchesList(mimeType, SPREADSHEET_TYPES)) {
      const text = await processSpreadsheet(fileData, fileName);
      return NextResponse.json({ fileName, mimeType, contentType: 'text', content: text, folder });
    }

    // 7. Fallback: try to read as UTF-8 text (catches .txt with wrong MIME, WhatsApp exports, etc.)
    try {
      const text = await fileData.text();
      // Heuristic: if more than 20% of chars are non-printable, it's a true binary
      const sample = text.slice(0, 2000);
      const nonPrintable = (sample.match(/[\x00-\x08\x0E-\x1F\x7F]/g) || []).length;
      if (nonPrintable / Math.max(sample.length, 1) < 0.2) {
        return NextResponse.json({ fileName, mimeType, contentType: 'text', content: text, folder });
      }
    } catch {
      // ignore — fall through to unsupported
    }

    // 8. True binary with unknown format — inform Claude what the file is
    const ext = fileName.split('.').pop()?.toUpperCase() || 'UNKNOWN';
    const fallbackContent = `[Binary file: "${fileName}" (${ext} format, ${mimeType}) — This file type cannot be directly read by the AI. File size: ${Math.round((fileMeta.file_size || 0) / 1024)}KB. To analyse this file, please convert it to a supported format (PDF, JPEG, PNG, DOCX, XLSX, or plain text) and re-upload.]`;
    return NextResponse.json({ fileName, mimeType, contentType: 'text', content: fallbackContent, folder });

  } catch (err: any) {
    console.error('Vault read-file error:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}
