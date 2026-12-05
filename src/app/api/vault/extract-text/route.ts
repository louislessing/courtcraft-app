import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import { MAX_CACHED_TEXT_CHARS, extractPdfText, findCachedText, isUsableExtraction } from '@/lib/pdfText';
import { withClaudeFallback } from '@/lib/ai/claudeFallback';

// Text extraction parses large PDFs/Word/Excel files and may call vision on
// images — this can run past the default serverless timeout, after which the
// platform returns an HTML error page. The Document Investigator then tried to
// JSON.parse that HTML, surfacing as "Unexpected token '<' … is not valid JSON".
// An explicit duration keeps the request alive long enough to finish.
export const maxDuration = 300;
export const dynamic = 'force-dynamic';

const BUCKET = 'case-files';
const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB

// ─── MIME type categories ────────────────────────────────────────────────────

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

const NATIVE_IMAGE_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/gif',
  'image/webp',
];

const WORD_TYPES = [
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'application/vnd.oasis.opendocument.text',
];

const SPREADSHEET_TYPES = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'application/vnd.oasis.opendocument.spreadsheet',
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function normaliseMime(raw: string): string {
  return raw.toLowerCase().trim().replace('image/jpg', 'image/jpeg');
}

function matchesList(mime: string, list: string[]): boolean {
  return list.some(t => mime === t || mime.startsWith(t));
}

// context='vault' → 'Secure Vault'; 'document-uploader' → 'Document Uploader';
// 'dashboard-secure/Evidence' → 'Evidence' (legacy)
function folderLabel(context: string | null | undefined): string {
  const ctx = context || '';
  if (ctx === 'vault') return 'Secure Vault';
  if (ctx === 'document-uploader') return 'Document Uploader';
  if (ctx.startsWith('dashboard-secure/')) return ctx.replace('dashboard-secure/', '');
  return ctx || 'General';
}

// ─── Extractors ───────────────────────────────────────────────────────────────

async function extractWordText(blob: Blob, fileName: string): Promise<string> {
  try {
    const mammoth = await import('mammoth');
    const arrayBuffer = await blob.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const result = await mammoth.extractRawText({ buffer });
    const text = result.value?.trim();
    if (!text) return `[Word document "${fileName}" appears to be empty or could not be parsed]`;
    return text;
  } catch (err: any) {
    return `[Word document "${fileName}" could not be parsed: ${err?.message || 'unknown error'}]`;
  }
}

async function extractSpreadsheetText(blob: Blob, fileName: string): Promise<string> {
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

async function extractImageText(blob: Blob, fileName: string, mimeType: string): Promise<string> {
  // Use Anthropic vision directly to describe the image and extract any text
  try {
    const Anthropic = (await import('@anthropic-ai/sdk')).default;
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    const arrayBuffer = await blob.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString('base64');
    const safeMediaType = mimeType === 'image/jpg' ? 'image/jpeg' : mimeType;

    const validMediaTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!validMediaTypes.includes(safeMediaType)) {
      return `[Image "${fileName}" — format ${mimeType} cannot be processed for text extraction]`;
    }

    const response = await withClaudeFallback('claude-haiku-4-5', (model) =>
      client.messages.create({
        model,
        max_tokens: 1500,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: safeMediaType as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp',
                  data: base64,
                },
              },
              {
                type: 'text',
                text: 'This is a legal document image. Please:\n1. Extract ALL text visible in this image verbatim\n2. Describe any charts, tables, signatures, or non-text elements\n3. Note the document type if identifiable\n\nFormat: Start with "EXTRACTED TEXT:" then all text, then "VISUAL ELEMENTS:" for any non-text content.',
              },
            ],
          },
        ],
      }),
      { label: 'extract-text' }
    ).then((r) => r.result);

    const content = response.content[0];
    if (content.type === 'text') {
      return `[Image: "${fileName}"]\n\n${content.text}`;
    }
    return `[Image "${fileName}" — could not extract content]`;
  } catch (err: any) {
    return `[Image "${fileName}" — vision extraction failed: ${err?.message || 'unknown error'}]`;
  }
}

// ─── Route handler ────────────────────────────────────────────────────────────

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

    const cachedText = await findCachedText(supabase, userId, fileMeta);
    if (cachedText) {
      if (cachedText !== fileMeta.extracted_text) {
        await supabase.from('file_uploads').update({ extracted_text: cachedText }).eq('id', fileMeta.id);
      }
      return NextResponse.json({
        fileName: fileMeta.file_name,
        mimeType: fileMeta.mime_type,
        folder: folderLabel(fileMeta.context),
        content: cachedText,
        cached: true,
      });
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
    const folder = folderLabel(fileMeta.context);

    // Download file from storage
    const { data: fileData, error: downloadError } = await supabase.storage
      .from(BUCKET)
      .download(fileMeta.storage_path);

    if (downloadError || !fileData) {
      return NextResponse.json({ error: 'Failed to download file from storage' }, { status: 500 });
    }

    let extractedText = '';

    // ── Route by type — always return plain text ──────────────────────────────

    // 1. Plain text types → read directly
    if (matchesList(mimeType, TEXT_TYPES)) {
      extractedText = await fileData.text();
    }

    // 2. PDF → extract text with pdf-parse
    else if (mimeType === 'application/pdf') {
      extractedText = await extractPdfText(fileData, fileName);
    }

    // 3. Native images → use Anthropic vision to extract text + describe
    else if (matchesList(mimeType, NATIVE_IMAGE_TYPES)) {
      extractedText = await extractImageText(fileData, fileName, mimeType);
    }

    // 4. Word documents → extract text via mammoth
    else if (matchesList(mimeType, WORD_TYPES)) {
      extractedText = await extractWordText(fileData, fileName);
    }

    // 5. Spreadsheets → extract as CSV text via xlsx
    else if (matchesList(mimeType, SPREADSHEET_TYPES)) {
      extractedText = await extractSpreadsheetText(fileData, fileName);
    }

    // 6. Non-native images (HEIC, TIFF, BMP, SVG, AVIF) → describe as text
    else if (mimeType.startsWith('image/')) {
      const ext = fileName.split('.').pop()?.toUpperCase() || 'IMAGE';
      extractedText = `[${ext} image file: "${fileName}" — This image format (${mimeType}) cannot be processed for text extraction. File size: ${Math.round((fileMeta.file_size || 0) / 1024)}KB. Please convert to JPEG or PNG for full AI analysis.]`;
    }

    // 7. Fallback: try UTF-8 heuristic
    else {
      try {
        const text = await fileData.text();
        const sample = text.slice(0, 2000);
        const nonPrintable = (sample.match(/[\x00-\x08\x0E-\x1F\x7F]/g) || []).length;
        if (nonPrintable / Math.max(sample.length, 1) < 0.2) {
          extractedText = text;
        } else {
          const ext = fileName.split('.').pop()?.toUpperCase() || 'UNKNOWN';
          extractedText = `[Binary file: "${fileName}" (${ext} format, ${mimeType}) — This file type cannot be read by the AI. File size: ${Math.round((fileMeta.file_size || 0) / 1024)}KB. Please convert to a supported format (PDF, JPEG, PNG, DOCX, XLSX, or plain text).]`;
        }
      } catch {
        const ext = fileName.split('.').pop()?.toUpperCase() || 'UNKNOWN';
        extractedText = `[File: "${fileName}" (${ext}, ${mimeType}) — could not be read. File size: ${Math.round((fileMeta.file_size || 0) / 1024)}KB]`;
      }
    }

    // Persist so the case library (AI Agent memory) and every other tool reuse it
    // across sessions instead of re-reading the file each time.
    if (isUsableExtraction(extractedText)) {
      await supabase
        .from('file_uploads')
        .update({ extracted_text: extractedText.slice(0, MAX_CACHED_TEXT_CHARS) })
        .eq('id', fileMeta.id);
    }

    return NextResponse.json({
      fileName,
      mimeType,
      folder,
      content: extractedText,
    });

  } catch (err: any) {
    console.error('Vault extract-text error:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}
