import { COURTCRAFT_CORE_SYSTEM_PROMPT } from '@/lib/ai/proprietaryPrompts';
import { runDashGate, formatDashSafetyResponse } from '@/lib/ai/dashRiskGate';
import { classifyDataSensitivity } from '@/lib/ai/dataSensitivityClassifier';
import { getTier2ReviewNotice, getTier2SystemPromptAddendum, generateTier2ReviewToken } from '@/lib/ai/tier2ReviewGate';
import {
  SOURCE_INTEGRITY_ADDENDUM,
  isSourceCriticalRequest,
  hasSourceMaterial,
  MISSING_SOURCE_REFUSAL,
  prioritiseCaseContext,
  isExecuteNowRequest,
  historyHasWorkingDraft,
  isGreenfieldDraftWithFacts,
  caseContextBudget,
  oversizedAttachmentMessage,
  takeAttachmentsWithinBudget,
  attachmentDeferralNote,
} from '@/lib/ai/sourceIntegrity';
import { runLiveLegalSearch, formatLiveSearchBlock } from '@/lib/ai/liveLegalResearch';
import { completion } from '@rocketnew/llm-sdk';
import { withClaudeFallback } from '@/lib/ai/claudeFallback';
import { NextRequest, NextResponse } from 'next/server';

export const maxDuration = 800;
export const dynamic = 'force-dynamic';

// ─── Context-window budget guard ─────────────────────────────────────────────
// Claude's context window is 200k tokens (input). A long conversation plus a
// large injected case context (and selected vault documents) can exceed it,
// producing a hard "prompt is too long: NNNNN tokens > 200000 maximum" error.
// We defensively cap the injected case context and drop the oldest conversation
// turns so the request always fits, while keeping the most recent — and most
// relevant — messages. We also leave headroom for the model's output tokens.
const APPROX_CHARS_PER_TOKEN = 3.5;
const MAX_CASE_CONTEXT_CHARS = 60_000; // ~17k tokens of injected case data
// Claude Sonnet 4.5 supports up to 64k output tokens. The previous 16k ceiling
// truncated long court reports/bundles mid-document, forcing the user to type
// "proceed" — which regenerated the whole document and burned credits. A 32k
// ceiling lets the great majority of reports complete in a single generation.
const MAX_OUTPUT_TOKENS = 32_000;
const MAX_INPUT_TOKENS = 150_000; // input ceiling — leaves room for output + margin
const approxTokens = (s: string) => Math.ceil((s?.length || 0) / APPROX_CHARS_PER_TOKEN);

// Absolute ceiling for the ASSEMBLED prompt (system + history + attachments).
// Anthropic's hard limit is 200k tokens; we stay well under it to absorb
// tokenizer variance and never trigger "prompt is too long: NNNNN > 200000".
const HARD_INPUT_CAP = 180_000;

// Estimate the token cost of a single content block (text / image / base64
// file). Attachments (PDF/Word/Excel) tokenise far larger than plain text, so
// they must be counted for real — a flat reserve is what let the window blow.
function estimateBlockTokens(block: any): number {
  if (!block) return 0;
  if (block.type === 'text') return approxTokens(block.text || '');
  if (block.type === 'image_url') return 1_700; // ~ upper bound per image
  if (block.type === 'file') {
    const data = block.file?.file_data || '';
    // base64 payload → decoded content is what Anthropic tokenises. A typical
    // PDF page is ~1.5–2k tokens; base64/6 is a conservative (≥ actual) estimate
    // without wildly over-trimming for small docs. Capped so one huge file can't
    // skew the budget to nonsense.
    return Math.min(100_000, Math.ceil(data.length / 6));
  }
  return approxTokens(JSON.stringify(block));
}
function estimateMessageTokens(msg: any): number {
  const c = msg?.content;
  if (typeof c === 'string') return approxTokens(c);
  if (Array.isArray(c)) return c.reduce((s, b) => s + estimateBlockTokens(b), 0);
  return approxTokens(JSON.stringify(c ?? ''));
}

// Map raw provider errors to a clear, actionable message for the user. The
// trimming above prevents this in normal use, but a request with several very
// large attachments can still exceed the window — show guidance, not raw JSON.
function friendlyAiError(msg: string): string {
  const m = (msg || '').toLowerCase();
  if (m.includes('prompt is too long') || m.includes('context') || m.includes('too many tokens') || m.includes('maximum')) {
    return 'This conversation (plus any attached documents) is too large to process in one request. Please start a new chat, or attach fewer / smaller files (splitting a very large PDF helps), then try again.';
  }
  return msg;
}

// Real-world date context + cost/continuity rules injected into every request.
// The core prompt references fixed statutory dates but never tells the model
// what "today" is — so deadline arithmetic ("5 working days before the hearing",
// "X days remaining") was wrong. We compute it server-side and inject it, and we
// instruct the model to make targeted edits rather than regenerate whole
// documents on small follow-up changes (which was wasting the user's credits).
function buildRuntimeContext(opts?: { executeNow?: boolean }): string {
  const now = new Date();
  const todayLong = now.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const todayIso = now.toISOString().slice(0, 10);
  const executeBlock = opts?.executeNow
    ? `
EXECUTE-NOW (THIS TURN — HARD OVERRIDE):
The user has asked you to produce / finalise / apply corrections / regenerate a document (or selected an option letter).
- DELIVER the full requested document in THIS response.
- Do NOT say "I will not proceed until…", do NOT ask which option they want, and do NOT ask them to re-upload material that is already in this conversation or attached.
- A future hearing/filing date is normal — never refuse a draft because TODAY is before that date. Use the hearing/listed date the user requested (or the date on the working draft).
- Put the Options menu AFTER the deliverable, never instead of it.
`
    : '';
  return `

═══════════════════════════════════════════════════════════════
RUNTIME CONTEXT — AUTHORITATIVE (overrides any assumed date)
═══════════════════════════════════════════════════════════════
TODAY'S DATE is ${todayLong} (${todayIso}). Treat this as the single source of truth for the current calendar date.
- Compute ALL date arithmetic (deadlines, "X days remaining", "working days before the hearing", appeal windows) from this date. Never guess or assume a different current date.
- When you state a deadline, show the calculated calendar date (DD/MM/YYYY), not only a relative phrase.
- If a date you need is not in the case context provided, say so plainly rather than inventing one. Never fabricate dates.
- Future hearing / appointment dates are normal court practice. NEVER refuse to draft, finalise, or date a document because the hearing is after TODAY. Use the hearing/listed date the user (or the working draft) specifies.
${executeBlock}
EFFICIENCY & CONTINUITY (protects the user's usage):
- When the user asks for a SMALL change (e.g. fix one paragraph / one exhibit ref) to a document already produced in this conversation, return ONLY the revised section(s) clearly labelled — unless they explicitly ask for the full/final document.
- When the user asks to produce / finalise / apply a list of corrections / regenerate the full witness statement (or similar), produce the COMPLETE document in one response up to your output limit.
- If a document is long and you genuinely cannot finish, stop at a clean section boundary and tell the user exactly which section to continue from — do not restart from the beginning when they say "continue".
- Prefer the most recent working draft already in this conversation over asking for a re-upload.
${SOURCE_INTEGRITY_ADDENDUM}
═══════════════════════════════════════════════════════════════`;
}

function trimMessagesToBudget(msgs: any[], budgetTokens: number): any[] {
  // Keep the most recent messages that fit within the budget, always retaining
  // at least the latest message so the user's current question is never dropped.
  const kept: any[] = [];
  let used = 0;
  for (let i = msgs.length - 1; i >= 0; i--) {
    const m = msgs[i];
    const text = typeof m?.content === 'string' ? m.content : JSON.stringify(m?.content ?? '');
    const t = approxTokens(text);
    if (used + t > budgetTokens && kept.length > 0) break;
    kept.unshift(m);
    used += t;
  }
  return kept;
}

// ─── Supported file types ────────────────────────────────────────────────────
const IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
const PDF_TYPE = 'application/pdf';
const TEXT_TYPES = [
  'text/plain',
  'text/csv',
  'text/markdown',
  'text/html',
  'text/xml',
  'application/xml',
  'application/json',
];
const WORD_TYPES = [
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];
const EXCEL_TYPES = [
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];
// Email / WhatsApp exports are typically .eml, .msg, .txt — handled as text or binary

function isImage(mime: string) {
  return IMAGE_TYPES.includes(mime) || mime.startsWith('image/');
}
function isPdf(mime: string) {
  return mime === PDF_TYPE;
}
function isTextBased(mime: string, name: string) {
  if (TEXT_TYPES.includes(mime)) return true;
  const ext = name.split('.').pop()?.toLowerCase() || '';
  return ['txt', 'csv', 'md', 'xml', 'json', 'html', 'eml', 'vcf', 'ics', 'log'].includes(ext);
}
function isWordDoc(mime: string, name: string) {
  if (WORD_TYPES.includes(mime)) return true;
  const ext = name.split('.').pop()?.toLowerCase() || '';
  return ['doc', 'docx', 'rtf', 'odt'].includes(ext);
}
function isExcel(mime: string, name: string) {
  if (EXCEL_TYPES.includes(mime)) return true;
  const ext = name.split('.').pop()?.toLowerCase() || '';
  return ['xls', 'xlsx', 'ods', 'csv'].includes(ext);
}

// Build Anthropic-compatible content blocks from attached files
async function buildFileContentBlocks(files: File[]): Promise<any[]> {
  const blocks: any[] = [];

  for (const file of files) {
    const mime = file.type || 'application/octet-stream';
    const name = file.name;
    const buffer = await file.arrayBuffer();

    if (isImage(mime)) {
      // Image — send as image_url base64 block
      const base64 = Buffer.from(buffer).toString('base64');
      blocks.push({
        type: 'image_url',
        image_url: { url: `data:${mime};base64,${base64}`, detail: 'auto' },
      });
      blocks.push({
        type: 'text',
        text: `[Image attached: ${name}]`,
      });
    } else if (isPdf(mime)) {
      // PDF — send as file block (Anthropic supports PDF natively)
      const base64 = Buffer.from(buffer).toString('base64');
      blocks.push({
        type: 'file',
        file: {
          file_data: `data:application/pdf;base64,${base64}`,
          filename: name,
        },
      });
      blocks.push({
        type: 'text',
        text: `[PDF attached: ${name}]`,
      });
    } else if (isTextBased(mime, name)) {
      // Text-based — decode and inject as text
      const text = new TextDecoder('utf-8').decode(buffer);
      const truncated = text.length > 40000 ? text.slice(0, 40000) + '\n...[truncated]' : text;
      blocks.push({
        type: 'text',
        text: `[File: ${name}]\n\`\`\`\n${truncated}\n\`\`\``,
      });
    } else if (isWordDoc(mime, name) || isExcel(mime, name)) {
      // Word / Excel — send as file block; Anthropic can read these
      const base64 = Buffer.from(buffer).toString('base64');
      const effectiveMime = isWordDoc(mime, name)
        ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      blocks.push({
        type: 'file',
        file: {
          file_data: `data:${effectiveMime};base64,${base64}`,
          filename: name,
        },
      });
      blocks.push({
        type: 'text',
        text: `[Document attached: ${name}]`,
      });
    } else {
      // Unknown binary — attempt to send as generic file block
      const base64 = Buffer.from(buffer).toString('base64');
      const safeMime = mime === 'application/octet-stream' ? 'application/pdf' : mime;
      try {
        blocks.push({
          type: 'file',
          file: {
            file_data: `data:${safeMime};base64,${base64}`,
            filename: name,
          },
        });
        blocks.push({
          type: 'text',
          text: `[File attached: ${name}]`,
        });
      } catch {
        blocks.push({
          type: 'text',
          text: `[File: ${name} — could not be read as text; please describe its contents]`,
        });
      }
    }
  }

  return blocks;
}

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get('content-type') || '';
    let messages: any[];
    let caseContext = '';
    let jurisdictionContext = '';
    let parameters: Record<string, unknown> = {};
    let historySummary = '';
    let attachedFiles: File[] = [];

    if (contentType.includes('multipart/form-data')) {
      // FormData path — files attached
      const formData = await request.formData();
      const messagesRaw = formData.get('messages') as string | null;
      caseContext = (formData.get('caseContext') as string) || '';
      jurisdictionContext = (formData.get('jurisdictionContext') as string) || '';
      historySummary = (formData.get('historySummary') as string) || '';
      const parametersRaw = formData.get('parameters') as string | null;

      if (!messagesRaw) {
        return NextResponse.json({ error: 'Missing required field: messages' }, { status: 400 });
      }
      messages = JSON.parse(messagesRaw);
      if (parametersRaw) {
        try { parameters = JSON.parse(parametersRaw); } catch {}
      }

      // Collect all attached files
      for (const [key, value] of formData.entries()) {
        if (key.startsWith('file_') && value instanceof File) {
          attachedFiles.push(value);
        }
      }
    } else {
      // JSON path — no files
      const body = await request.json();
      messages = body.messages;
      caseContext = body.caseContext || '';
      jurisdictionContext = body.jurisdictionContext || '';
      historySummary = typeof body.historySummary === 'string' ? body.historySummary : '';
      parameters = body.parameters || {};
    }

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json({ error: 'Missing required field: messages' }, { status: 400 });
    }

    // Strip any system-role messages from the incoming array — the route builds
    // its own authoritative system prompt below. Passing a second system message
    // inside the messages array causes Anthropic to reject the request with a
    // validation error (system role is only valid as the top-level parameter).
    messages = messages.filter((m: any) => m.role !== 'system');

    // ─── DASH RISK GATE — Phase 0, deterministic, fires before any AI ──────────
    // Extract the last user message text for DASH screening
    const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user');
    const userText = typeof lastUserMessage?.content === 'string'
      ? lastUserMessage.content
      : Array.isArray(lastUserMessage?.content)
        ? lastUserMessage.content
            .filter((b: any) => b.type === 'text')
            .map((b: any) => b.text)
            .join(' ')
        : '';

    const dashAssessment = runDashGate(userText);

    // CRITICAL: block AI entirely and return safety message as stream
    if (dashAssessment.blockAiResponse) {
      const safetyResponse = formatDashSafetyResponse(dashAssessment);
      const encoder = new TextEncoder();
      const readable = new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'start' })}\n\n`));
          // Stream the safety message in chunks
          const chunks = safetyResponse.match(/.{1,100}/gs) || [safetyResponse];
          for (const chunk of chunks) {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ type: 'chunk', chunk: { choices: [{ delta: { content: chunk } }] } })}\n\n`)
            );
          }
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'done' })}\n\n`));
          controller.close();
        },
      });
      return new Response(readable, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        },
      });
    }
    // ─── END DASH GATE ──────────────────────────────────────────────────────────

    // ─── DATA SENSITIVITY TIER CLASSIFIER ──────────────────────────────────────
    // Runs after DASH gate (Tier 3 already handled above).
    // Classifies query into Tier 1 (financial remedy) or Tier 2 (child arrangements).
    const tierResult = classifyDataSensitivity(userText);

    // Tier 2: inject human review gate notice into response header
    // and add system prompt addendum requiring the AI to signal the tier.
    let tier2ReviewToken: ReturnType<typeof generateTier2ReviewToken> | null = null;
    let tier2Notice: ReturnType<typeof getTier2ReviewNotice> | null = null;
    if (tierResult.tier === 2) {
      tier2ReviewToken = generateTier2ReviewToken(userText);
      tier2Notice = getTier2ReviewNotice('phase0');
    }
    // ─── END TIER CLASSIFIER ────────────────────────────────────────────────────

    // Hard refuse: source-critical court-doc work without real source material.
    // Prevents inventing quotes from AI summaries / filenames alone.
    // If a substantial working draft is already in this chat, treat that as source
    // so "apply corrections / finalise" does not falsely demand a re-upload.
    const draftInHistory = historyHasWorkingDraft(messages);
    const executeNow = isExecuteNowRequest(userText);
    // Only hard-refuse when the request truly needs an exact source (quotes /
    // corrections / from-upload) and none is available. Plain "draft a
    // position statement" with facts in the message must proceed.
    if (
      isSourceCriticalRequest(userText) &&
      !hasSourceMaterial(attachedFiles.length, caseContext, 0, draftInHistory) &&
      !isGreenfieldDraftWithFacts(userText)
    ) {
      const encoder = new TextEncoder();
      const readable = new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'start' })}\n\n`));
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: 'chunk', chunk: { choices: [{ delta: { content: MISSING_SOURCE_REFUSAL } }] } })}\n\n`
            )
          );
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'done' })}\n\n`));
          controller.close();
        },
      });
      return new Response(readable, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        },
      });
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'ANTHROPIC_API_KEY is not configured' }, { status: 500 });
    }

    // Prepend DASH safety notice for HIGH/MEDIUM risk (AI still responds but safety message leads)
    const dashPrefix = dashAssessment.triggered ? formatDashSafetyResponse(dashAssessment) : '';

    // Deduplicate attachments by filename (sticky + vault can otherwise send the
    // same PDF twice and blow the context window).
    if (attachedFiles.length > 1) {
      const seen = new Set<string>();
      attachedFiles = attachedFiles.filter((f) => {
        const key = (f.name || '').toLowerCase();
        if (key && seen.has(key)) return false;
        if (key) seen.add(key);
        return true;
      });
    }

    const partitioned = takeAttachmentsWithinBudget(attachedFiles);
    if (partitioned.kept.length === 0 && partitioned.tooBig.length > 0) {
      const oversized = oversizedAttachmentMessage(partitioned.tooBig);
      if (oversized) {
        const encoder = new TextEncoder();
        const readable = new ReadableStream({
          start(controller) {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'start' })}\n\n`));
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ type: 'chunk', chunk: { choices: [{ delta: { content: oversized } }] } })}\n\n`
              )
            );
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'done' })}\n\n`));
            controller.close();
          },
        });
        return new Response(readable, {
          headers: {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            Connection: 'keep-alive',
          },
        });
      }
    }
    attachedFiles = partitioned.kept;
    const deferralNote = attachmentDeferralNote(partitioned.omitted, partitioned.tooBig);
    if (deferralNote) caseContext += deferralNote;

    // Cap the injected case context — never chop vault/source blocks first.
    const caseContextCap = caseContextBudget(caseContext, MAX_CASE_CONTEXT_CHARS);
    if (caseContext && caseContext.length > caseContextCap) {
      caseContext = prioritiseCaseContext(caseContext, caseContextCap);
    }

    const liveSearch = await runLiveLegalSearch(userText);
    const liveSearchBlock = formatLiveSearchBlock(liveSearch);
    const memoryBlock = historySummary.trim()
      ? `\n\nCONVERSATION MEMORY — summary of earlier exchanges in this chat. These are things the user already told you. Do not claim the history was wiped or that you cannot recall them.\n${historySummary.trim().slice(0, 14000)}\n`
      : '';

    const systemPrompt =
      COURTCRAFT_CORE_SYSTEM_PROMPT +
      buildRuntimeContext() +
      memoryBlock +
      liveSearchBlock +
      (jurisdictionContext ? jurisdictionContext : '') +
      (caseContext ? caseContext : '') +
      (dashAssessment.triggered
        ? `\n\nIMPORTANT: The user's message has triggered the DASH domestic abuse risk gate at level ${dashAssessment.riskLevel}. You MUST begin your response by acknowledging the safety concern, directing them to specialist support services, and then providing the requested legal guidance. Never minimise or dismiss domestic abuse disclosures.`
        : '') +
      (tierResult.tier === 2 ? getTier2SystemPromptAddendum() : '');

    // Trim the conversation history so (system prompt + messages) stays within
    // the input ceiling. Reserve a slice of the budget for attached file blocks
    // (images / PDFs tokenise large) when files are present.
    // Build attachment blocks FIRST so we can budget for their REAL token cost
    // (a PDF/Word/Excel tokenises far larger than the old flat 20k reserve, which
    // is what let the assembled prompt exceed 200k → ContextWindowExceededError).
    const fileBlocks = attachedFiles.length > 0 ? await buildFileContentBlocks(attachedFiles) : [];
    const fileTokens = fileBlocks.reduce((s, b) => s + estimateBlockTokens(b), 0);

    const systemTokens = approxTokens(systemPrompt);
    const historyBudget = Math.max(6_000, MAX_INPUT_TOKENS - systemTokens - fileTokens);
    messages = trimMessagesToBudget(messages, historyBudget);

    // Attach the file blocks to the most recent user message.
    let processedMessages = [...messages];
    if (fileBlocks.length > 0) {
      const lastUserIdx = processedMessages.map(m => m.role).lastIndexOf('user');
      if (lastUserIdx !== -1) {
        const lastMsg = processedMessages[lastUserIdx];
        const textContent = typeof lastMsg.content === 'string' ? lastMsg.content : '';
        // Files first so the model sees them before the question.
        const contentArray: any[] = [...fileBlocks];
        if (textContent.trim()) contentArray.push({ type: 'text', text: textContent });

        processedMessages = [
          ...processedMessages.slice(0, lastUserIdx),
          { role: 'user', content: contentArray },
          ...processedMessages.slice(lastUserIdx + 1),
        ];
      }
    }

    const fullMessages = [
      { role: 'system', content: systemPrompt },
      ...processedMessages,
    ];

    // FINAL SAFETY NET — guarantee the assembled prompt fits the 200k window
    // regardless of estimator drift. Drop the OLDEST conversation turns (never
    // the system prompt at index 0, never the final user turn with its
    // attachments) until under the hard cap. As a last resort (e.g. very large
    // attachments), strip the injected case context to reclaim ~17k tokens.
    const totalTokens = () => fullMessages.reduce((s, m) => s + estimateMessageTokens(m), 0);
    while (totalTokens() > HARD_INPUT_CAP && fullMessages.length > 2) {
      fullMessages.splice(1, 1);
    }
    if (totalTokens() > HARD_INPUT_CAP && typeof fullMessages[0].content === 'string') {
      fullMessages[0] = {
        role: 'system',
        content:
          COURTCRAFT_CORE_SYSTEM_PROMPT +
          buildRuntimeContext() +
          '\n\n[Case context omitted to fit the model context window — ask about a specific item to re-include it.]',
      };
    }

    // Open the model stream, resilient to context-window overflows regardless of
    // estimator accuracy. We PEEK the first chunk so a "prompt is too long"
    // rejection (raised as soon as the provider reads the request) is caught
    // HERE — then retry with progressively smaller context so the user ALWAYS
    // gets an answer instead of a raw ContextWindowExceededError.
    const isCtxErr = (e: unknown) => {
      const m = (e instanceof Error ? e.message : String(e)).toLowerCase();
      return (
        m.includes('prompt is too long') ||
        m.includes('context window') ||
        m.includes('context_length') ||
        m.includes('contextwindowexceeded') ||
        (m.includes('token') && m.includes('maximum'))
      );
    };
    const coreSystem =
      COURTCRAFT_CORE_SYSTEM_PROMPT +
      buildRuntimeContext() +
      (jurisdictionContext ? jurisdictionContext : '') +
      '\n\n[Case context omitted to fit the model context window — ask about a specific item to re-include it.]';
    const lastTurn = fullMessages[fullMessages.length - 1];
    // Fallback ladder: keep attachments on every attempt. NEVER drop file
    // blocks to "answer anyway" — that caused fabricated court-doc content.
    // If even the last turn with attachments will not fit, try a single-file
    // slim last turn before failing.
    const hasAttachmentsOnLastTurn =
      Array.isArray(lastTurn?.content) &&
      lastTurn.content.some((b: any) => b?.type === 'file' || b?.type === 'image_url');
    const slimLastTurnWithOneFile = () => {
      const c = lastTurn?.content;
      if (!Array.isArray(c)) return lastTurn;
      const files = c.filter((b: any) => b?.type === 'file' || b?.type === 'image_url');
      const texts = c.filter((b: any) => b?.type === 'text');
      if (files.length <= 1) return lastTurn;
      return {
        role: 'user',
        content: [
          files[0],
          ...texts,
          {
            type: 'text',
            text: '\n[Note: additional attached files were omitted to fit the model context window. Ask about one document at a time if needed.]',
          },
        ],
      };
    };
    const recentTurns = (n: number) => [
      { role: 'system', content: coreSystem },
      ...fullMessages.slice(1).slice(-n),
    ];
    const attempts: any[][] = [
      fullMessages,
      recentTurns(12),
      recentTurns(4),
      [{ role: 'system', content: coreSystem }, lastTurn],
      [{ role: 'system', content: coreSystem }, slimLastTurnWithOneFile()],
    ];

    let iterator: AsyncIterator<unknown> | null = null;
    let firstChunk: IteratorResult<unknown> | null = null;
    let overflowNotice = '';
    let openErr: unknown = null;
    // Default low temperature for precise court documents (caller may override).
    const completionParams = {
      temperature: 0.1,
      ...parameters,
    };
    for (let i = 0; i < attempts.length; i++) {
      try {
        // Model ladder: requested model, then previous tier, then next tier up,
        // so a failing model never surfaces to the client. Opening the stream
        // (first chunk) is part of the attempt so failures are caught here.
        const opened = await withClaudeFallback(
          'claude-sonnet-4-5',
          async (model) => {
            const resp = await completion({
              model,
              messages: attempts[i],
              stream: true,
              api_key: apiKey,
              max_tokens: MAX_OUTPUT_TOKENS,
              ...completionParams,
            });
            const it = (resp as unknown as AsyncIterable<unknown>)[Symbol.asyncIterator]();
            const first = await it.next(); // triggers the request; throws here on overflow
            return { it, first };
          },
          { label: 'courtcraft-agent' }
        );
        const it = opened.result.it;
        firstChunk = opened.result.first;
        iterator = it;
        if (i > 0) {
          overflowNotice =
            i === attempts.length - 1
              ? '_⚠️ Conversation and extra attachments were trimmed to fit. One source file was kept. Start a new chat with only that PDF if anything looks incomplete._\n\n'
              : '_⚠️ Part of the earlier conversation was trimmed to fit the model context window. Attached source documents were kept. If anything looks incomplete, start a new chat with only the source file(s)._ \n\n';
        }
        break;
      } catch (e) {
        openErr = e;
        if (!isCtxErr(e)) throw e;
        if (i === attempts.length - 1) {
          // Do not strip attachments entirely. Fail safely.
          const failMsg = hasAttachmentsOnLastTurn
            ? 'This request (plus attached source documents) is too large to process in one go. Please start a new chat and attach a smaller or split PDF — I will not invent content without the full source.'
            : friendlyAiError(e instanceof Error ? e.message : String(e));
          throw new Error(failMsg);
        }
      }
    }
    if (!iterator || !firstChunk) {
      throw openErr || new Error('Failed to open model stream');
    }

    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'start' })}\n\n`));

          // Emit tier metadata so the client can render the review gate UI
          if (tierResult.tier === 2 && tier2Notice && tier2ReviewToken) {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({
                type: 'tier_notice',
                tier: 2,
                reviewToken: tier2ReviewToken.token,
                notice: tier2Notice,
              })}\n\n`)
            );
          }

          // If we had to drop context/attachments to fit, tell the user first.
          if (overflowNotice) {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ type: 'chunk', chunk: { choices: [{ delta: { content: overflowNotice } }] } })}\n\n`)
            );
          }

          // Stream DASH safety prefix first if triggered
          if (dashPrefix) {
            const prefixChunks = dashPrefix.match(/.{1,100}/gs) || [dashPrefix];
            for (const chunk of prefixChunks) {
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ type: 'chunk', chunk: { choices: [{ delta: { content: chunk } }] } })}\n\n`)
              );
            }
          }

          // Emit the pre-fetched first chunk, then the remainder of the stream.
          if (firstChunk && !firstChunk.done) {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ type: 'chunk', chunk: firstChunk.value })}\n\n`)
            );
          }
          while (true) {
            const r = await iterator!.next();
            if (r.done) break;
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ type: 'chunk', chunk: r.value })}\n\n`)
            );
          }

          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'done' })}\n\n`));
          controller.close();
        } catch (error) {
          const msg = friendlyAiError(error instanceof Error ? error.message : String(error));
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ type: 'error', error: msg })}\n\n`)
          );
          controller.close();
        }
      },
    });

    return new NextResponse(readable, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  } catch (error) {
    const msg = friendlyAiError(error instanceof Error ? error.message : String(error));
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
