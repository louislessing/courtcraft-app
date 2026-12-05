import { completion } from '@rocketnew/llm-sdk';
import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import { withClaudeFallback } from '@/lib/ai/claudeFallback';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const DOCUMENT_ANALYSIS_PROMPT = `You are an expert UK family law document analyst. Analyse the provided document content and extract structured information.

Return a JSON object with EXACTLY these fields:
{
  "document_type": "string — e.g. Court Order, Witness Statement, Financial Schedule, CAFCASS Report, Correspondence, Evidence, Legal Advice, Position Statement, C100 Form, FL401 Form, Other",
  "summary": "string — 2-4 sentence plain-English summary of what this document is and its purpose",
  "key_facts": ["array of strings — up to 8 most important factual points from the document"],
  "parties": ["array of strings — names of all parties, children, solicitors, judges mentioned"],
  "dates": ["array of strings — all significant dates mentioned, formatted as 'DD/MM/YYYY: description'"],
  "legal_significance": "string — 1-2 sentences on why this document matters legally and what tools it is most relevant to (e.g. Case Management, Court Filing Tracker, AI Agent)"
}

Be precise and factual. Only include information actually present in the document.`;

async function extractTextFromFile(
  fileBuffer: ArrayBuffer,
  mimeType: string,
  fileName: string
): Promise<string> {
  // For text-based files, decode directly
  if (
    mimeType === 'text/plain' ||
    mimeType === 'text/csv' ||
    mimeType === 'text/markdown'|| fileName.endsWith('.txt') ||
    fileName.endsWith('.csv') ||
    fileName.endsWith('.md')
  ) {
    return new TextDecoder('utf-8').decode(fileBuffer);
  }

  // For PDF, DOCX, XLSX — pass as base64 to Anthropic vision/document API
  // Return a marker so the caller knows to use multimodal
  return '__BINARY__';
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const fileUploadId = formData.get('fileUploadId') as string | null;
    const userId = formData.get('userId') as string | null;

    if (!file || !fileUploadId || !userId) {
      return NextResponse.json({ error: 'Missing required fields: file, fileUploadId, userId' }, { status: 400 });
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'Anthropic API key not configured' }, { status: 500 });
    }

    const fileBuffer = await file.arrayBuffer();
    const mimeType = file.type || 'application/octet-stream';
    const fileName = file.name;

    let extractedText = '';
    let messages: any[];

    const textContent = await extractTextFromFile(fileBuffer, mimeType, fileName);

    if (textContent !== '__BINARY__') {
      // Plain text — send as text message
      extractedText = textContent.slice(0, 50000); // cap at 50k chars
      messages = [
        { role: 'system', content: DOCUMENT_ANALYSIS_PROMPT },
        {
          role: 'user',
          content: `Document filename: ${fileName}\n\nDocument content:\n\n${extractedText}\n\nPlease analyse this document and return the JSON object as specified.`,
        },
      ];
    } else {
      // Binary file — send as base64 to Anthropic
      const base64 = Buffer.from(fileBuffer).toString('base64');
      const isImage =
        mimeType.startsWith('image/') ||
        ['jpg', 'jpeg', 'png', 'gif', 'webp'].some(ext => fileName.toLowerCase().endsWith(`.${ext}`));

      if (isImage) {
        messages = [
          { role: 'system', content: DOCUMENT_ANALYSIS_PROMPT },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `Document filename: ${fileName}\n\nThis is an image document. Please read all text visible in the image and analyse it. Return the JSON object as specified.`,
              },
              {
                type: 'image_url',
                image_url: { url: `data:${mimeType};base64,${base64}` },
              },
            ],
          },
        ];
      } else {
        // PDF, DOCX, XLSX — use Anthropic file document block
        const dataUri = `data:${mimeType};base64,${base64}`;
        messages = [
          { role: 'system', content: DOCUMENT_ANALYSIS_PROMPT },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `Document filename: ${fileName}\n\nPlease read and analyse this document. Return the JSON object as specified.`,
              },
              {
                type: 'file',
                file: { file_data: dataUri },
              },
            ],
          },
        ];
      }
    }

    // Call Anthropic — Claude model ladder so a failing model never surfaces.
    const { result: aiResponse } = await withClaudeFallback(
      'claude-sonnet-4-6',
      (model) =>
        completion({
          model,
          messages,
          stream: false,
          api_key: apiKey,
          max_tokens: 1500,
        } as any),
      { label: 'documents/process' }
    );

    const rawContent: string =
      (aiResponse as any)?.choices?.[0]?.message?.content || '';

    // Parse JSON from response
    let parsed: any = {};
    try {
      const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      }
    } catch {
      parsed = {
        document_type: 'Unknown',
        summary: rawContent.slice(0, 500),
        key_facts: [],
        parties: [],
        dates: [],
        legal_significance: '',
      };
    }

    // Update the file_uploads record with AI analysis
    const { error: updateError } = await supabaseAdmin
      .from('file_uploads')
      .update({
        ai_summary: parsed.summary || '',
        ai_document_type: parsed.document_type || 'Unknown',
        ai_key_facts: parsed.key_facts || [],
        ai_parties: parsed.parties || [],
        ai_dates: parsed.dates || [],
        ai_legal_significance: parsed.legal_significance || '',
        ai_processed_at: new Date().toISOString(),
        extracted_text: extractedText || null,
      })
      .eq('id', fileUploadId)
      .eq('user_id', userId);

    if (updateError) {
      console.error('Supabase update error:', updateError);
      return NextResponse.json({ error: 'Failed to save AI analysis', details: updateError.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      analysis: {
        documentType: parsed.document_type,
        summary: parsed.summary,
        keyFacts: parsed.key_facts,
        parties: parsed.parties,
        dates: parsed.dates,
        legalSignificance: parsed.legal_significance,
      },
    });
  } catch (err: any) {
    console.error('Document processing error:', err);
    return NextResponse.json(
      { error: 'Document processing failed', details: err?.message || String(err) },
      { status: 500 }
    );
  }
}
