// @ts-nocheck
// ─────────────────────────────────────────────────────────────────────────────
// CourtCraft AI Agent — Supabase Edge Function (streaming)
//
// WHY THIS EXISTS
// The Next.js route /api/ai/courtcraft-agent runs as a Netlify function, whose
// synchronous/streamed execution is capped (10–60s depending on plan). Long
// court-report generations exceed that and get cut off mid-stream. Supabase
// Edge Functions allow up to 150s (Free) / 400s (Paid) of wall-clock WITH live
// streaming, so we run the long AI generation here instead.
//
// This is a faithful port of src/app/api/ai/courtcraft-agent/route.ts. It
// imports the shared prompt/gate modules straight from src/lib/ai/* (single
// source of truth); `npm run build:edge-agent` bundles everything into the one
// paste-ready supabase/functions/courtcraft-agent/index.ts.
//
// AUTH: expects a logged-in user's Supabase access token in the Authorization
// header (role === 'authenticated'). Keep `verify_jwt = true` (the default).
// ─────────────────────────────────────────────────────────────────────────────

// NOTE: This is the BUILD SOURCE for the courtcraft-agent edge function.
// It imports the shared logic directly from src/lib/ai (single source of truth).
// `npm run build:edge-agent` bundles it into the single, paste-ready
// supabase/functions/courtcraft-agent/index.ts. Do not deploy this file.
import { completion } from "npm:@rocketnew/llm-sdk@1.1.0";
import { COURTCRAFT_CORE_SYSTEM_PROMPT } from "../src/lib/ai/proprietaryPrompts";
import { runDashGate, formatDashSafetyResponse } from "../src/lib/ai/dashRiskGate";
import { classifyDataSensitivity } from "../src/lib/ai/dataSensitivityClassifier";
import {
  getTier2ReviewNotice,
  getTier2SystemPromptAddendum,
  generateTier2ReviewToken,
} from "../src/lib/ai/tier2ReviewGate";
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
} from "../src/lib/ai/sourceIntegrity";
import { runLiveLegalSearch, formatLiveSearchBlock } from "../src/lib/ai/liveLegalResearch";
import { withClaudeFallback } from "../src/lib/ai/claudeFallback";

declare const Deno: { env: { get(key: string): string | undefined } };
declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void } | undefined;

// ─── Context-window budget guard (identical to the Next.js route) ────────────
const APPROX_CHARS_PER_TOKEN = 3.5;
const MAX_CASE_CONTEXT_CHARS = 60_000;
const MAX_OUTPUT_TOKENS = 32_000;
const MAX_INPUT_TOKENS = 150_000;
const approxTokens = (s: string) => Math.ceil((s?.length || 0) / APPROX_CHARS_PER_TOKEN);

// Absolute ceiling for the ASSEMBLED prompt (system + history + attachments).
// Anthropic's hard limit is 200k tokens; stay well under it to absorb tokenizer
// variance and never trigger "prompt is too long: NNNNN > 200000".
const HARD_INPUT_CAP = 180_000;

function estimateBlockTokens(block: any): number {
  if (!block) return 0;
  if (block.type === "text") return approxTokens(block.text || "");
  if (block.type === "image_url") return 1_700; // ~ upper bound per image
  if (block.type === "file") {
    const data = block.file?.file_data || "";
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
  if (typeof c === "string") return approxTokens(c);
  if (Array.isArray(c)) return c.reduce((s: number, b: any) => s + estimateBlockTokens(b), 0);
  return approxTokens(JSON.stringify(c ?? ""));
}

// Map raw provider errors to a clear, actionable message for the user. The
// trimming above prevents this in normal use, but a request with several very
// large attachments can still exceed the window — show guidance, not raw JSON.
function friendlyAiError(msg: string): string {
  const m = (msg || "").toLowerCase();
  if (m.includes("prompt is too long") || m.includes("context") || m.includes("too many tokens") || m.includes("maximum")) {
    return "This conversation (plus any attached documents) is too large to process in one request. Please start a new chat, or attach fewer / smaller files (splitting a very large PDF helps), then try again.";
  }
  return msg;
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const sseHeaders = {
  ...corsHeaders,
  "Content-Type": "text/event-stream",
  "Cache-Control": "no-cache",
  Connection: "keep-alive",
};

function buildRuntimeContext(opts?: { executeNow?: boolean }): string {
  const now = new Date();
  const todayLong = now.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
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
    : "";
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
  const kept: any[] = [];
  let used = 0;
  for (let i = msgs.length - 1; i >= 0; i--) {
    const m = msgs[i];
    const text = typeof m?.content === "string" ? m.content : JSON.stringify(m?.content ?? "");
    const t = approxTokens(text);
    if (used + t > budgetTokens && kept.length > 0) break;
    kept.unshift(m);
    used += t;
  }
  return kept;
}

// ─── Supported file types ────────────────────────────────────────────────────
const IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/gif", "image/webp"];
const PDF_TYPE = "application/pdf";
const TEXT_TYPES = [
  "text/plain",
  "text/csv",
  "text/markdown",
  "text/html",
  "text/xml",
  "application/xml",
  "application/json",
];
const WORD_TYPES = [
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
const EXCEL_TYPES = [
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
];

function isImage(mime: string) {
  return IMAGE_TYPES.includes(mime) || mime.startsWith("image/");
}
function isPdf(mime: string) {
  return mime === PDF_TYPE;
}
function isTextBased(mime: string, name: string) {
  if (TEXT_TYPES.includes(mime)) return true;
  const ext = name.split(".").pop()?.toLowerCase() || "";
  return ["txt", "csv", "md", "xml", "json", "html", "eml", "vcf", "ics", "log"].includes(ext);
}
function isWordDoc(mime: string, name: string) {
  if (WORD_TYPES.includes(mime)) return true;
  const ext = name.split(".").pop()?.toLowerCase() || "";
  return ["doc", "docx", "rtf", "odt"].includes(ext);
}
function isExcel(mime: string, name: string) {
  if (EXCEL_TYPES.includes(mime)) return true;
  const ext = name.split(".").pop()?.toLowerCase() || "";
  return ["xls", "xlsx", "ods", "csv"].includes(ext);
}

// Base64 encode an ArrayBuffer without Node's Buffer (chunked to avoid call-stack
// limits on large PDFs).
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk) as unknown as number[]);
  }
  return btoa(binary);
}

async function buildFileContentBlocks(files: File[]): Promise<any[]> {
  const blocks: any[] = [];
  for (const file of files) {
    const mime = file.type || "application/octet-stream";
    const name = file.name;
    const buffer = await file.arrayBuffer();

    if (isImage(mime)) {
      const base64 = arrayBufferToBase64(buffer);
      blocks.push({ type: "image_url", image_url: { url: `data:${mime};base64,${base64}`, detail: "auto" } });
      blocks.push({ type: "text", text: `[Image attached: ${name}]` });
    } else if (isPdf(mime)) {
      const base64 = arrayBufferToBase64(buffer);
      blocks.push({ type: "file", file: { file_data: `data:application/pdf;base64,${base64}`, filename: name } });
      blocks.push({ type: "text", text: `[PDF attached: ${name}]` });
    } else if (isTextBased(mime, name)) {
      const text = new TextDecoder("utf-8").decode(buffer);
      const truncated = text.length > 40000 ? text.slice(0, 40000) + "\n...[truncated]" : text;
      blocks.push({ type: "text", text: `[File: ${name}]\n\`\`\`\n${truncated}\n\`\`\`` });
    } else if (isWordDoc(mime, name) || isExcel(mime, name)) {
      const base64 = arrayBufferToBase64(buffer);
      const effectiveMime = isWordDoc(mime, name)
        ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
      blocks.push({ type: "file", file: { file_data: `data:${effectiveMime};base64,${base64}`, filename: name } });
      blocks.push({ type: "text", text: `[Document attached: ${name}]` });
    } else {
      const base64 = arrayBufferToBase64(buffer);
      const safeMime = mime === "application/octet-stream" ? "application/pdf" : mime;
      try {
        blocks.push({ type: "file", file: { file_data: `data:${safeMime};base64,${base64}`, filename: name } });
        blocks.push({ type: "text", text: `[File attached: ${name}]` });
      } catch {
        blocks.push({ type: "text", text: `[File: ${name} — could not be read as text; please describe its contents]` });
      }
    }
  }
  return blocks;
}

// Decode a JWT payload without verifying the signature (Supabase's gateway has
// already verified it when verify_jwt = true). We only read the `role` claim to
// reject calls that use the public anon key rather than a logged-in session.
function jwtRole(token: string): string | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(json)?.role ?? null;
  } catch {
    return null;
  }
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// Build an SSE stream from a producer callback, keeping the isolate alive until
// the producer finishes (prevents Supabase early-retirement of the worker).
function sseStream(produce: (write: (obj: unknown) => Promise<void>) => Promise<void>): Response {
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const encoder = new TextEncoder();
  const write = (obj: unknown) => writer.write(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));

  const run = (async () => {
    try {
      await produce(write);
    } catch (error) {
      const msg = friendlyAiError(error instanceof Error ? error.message : String(error));
      try { await write({ type: "error", error: msg }); } catch { /* stream already closed */ }
    } finally {
      try { await writer.close(); } catch { /* already closed */ }
    }
  })();

  try { EdgeRuntime?.waitUntil?.(run); } catch { /* not on Supabase runtime */ }

  return new Response(readable, { headers: sseHeaders });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  // ─── Auth: require a logged-in user (not the anon key) ──────────────────────
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  const role = jwtRole(token);
  if (role !== "authenticated") {
    return jsonResponse({ error: "Unauthorized — a signed-in session is required." }, 401);
  }

  try {
    const contentType = request.headers.get("content-type") || "";
    let messages: any[];
    let caseContext = "";
    let jurisdictionContext = "";
    let parameters: Record<string, unknown> = {};
    let historySummary = "";
    let attachedFiles: File[] = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const messagesRaw = formData.get("messages") as string | null;
      caseContext = (formData.get("caseContext") as string) || "";
      jurisdictionContext = (formData.get("jurisdictionContext") as string) || "";
      historySummary = (formData.get("historySummary") as string) || "";
      const parametersRaw = formData.get("parameters") as string | null;

      if (!messagesRaw) return jsonResponse({ error: "Missing required field: messages" }, 400);
      messages = JSON.parse(messagesRaw);
      if (parametersRaw) {
        try { parameters = JSON.parse(parametersRaw); } catch { /* ignore */ }
      }
      for (const [key, value] of formData.entries()) {
        if (key.startsWith("file_") && value instanceof File) attachedFiles.push(value);
      }
    } else {
      const body = await request.json();
      messages = body.messages;
      caseContext = body.caseContext || "";
      jurisdictionContext = body.jurisdictionContext || "";
      historySummary = typeof body.historySummary === "string" ? body.historySummary : "";
      parameters = body.parameters || {};
    }

    if (!messages || !Array.isArray(messages)) {
      return jsonResponse({ error: "Missing required field: messages" }, 400);
    }

    // ─── DASH RISK GATE ─────────────────────────────────────────────────────
    const lastUserMessage = [...messages].reverse().find((m) => m.role === "user");
    const userText = typeof lastUserMessage?.content === "string"
      ? lastUserMessage.content
      : Array.isArray(lastUserMessage?.content)
        ? lastUserMessage.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join(" ")
        : "";

    const dashAssessment = runDashGate(userText);

    if (dashAssessment.blockAiResponse) {
      const safetyResponse = formatDashSafetyResponse(dashAssessment);
      return sseStream(async (write) => {
        await write({ type: "start" });
        const chunks = safetyResponse.match(/.{1,100}/gs) || [safetyResponse];
        for (const chunk of chunks) {
          await write({ type: "chunk", chunk: { choices: [{ delta: { content: chunk } }] } });
        }
        await write({ type: "done" });
      });
    }

    // ─── DATA SENSITIVITY TIER CLASSIFIER ───────────────────────────────────
    const tierResult = classifyDataSensitivity(userText);
    let tier2ReviewToken: ReturnType<typeof generateTier2ReviewToken> | null = null;
    let tier2Notice: ReturnType<typeof getTier2ReviewNotice> | null = null;
    if (tierResult.tier === 2) {
      tier2ReviewToken = generateTier2ReviewToken(userText);
      tier2Notice = getTier2ReviewNotice("phase0");
    }

    // Hard refuse: source-critical court-doc work without real source material.
    // If a substantial working draft is already in this chat, treat that as source.
    // Plain greenfield drafts with facts in the message must proceed (not refuse).
    const draftInHistory = historyHasWorkingDraft(messages);
    const executeNow = isExecuteNowRequest(userText);
    if (
      isSourceCriticalRequest(userText) &&
      !hasSourceMaterial(attachedFiles.length, caseContext, 0, draftInHistory) &&
      !isGreenfieldDraftWithFacts(userText)
    ) {
      return sseStream(async (write) => {
        await write({ type: "start" });
        await write({
          type: "chunk",
          chunk: { choices: [{ delta: { content: MISSING_SOURCE_REFUSAL } }] },
        });
        await write({ type: "done" });
      });
    }

    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) return jsonResponse({ error: "ANTHROPIC_API_KEY is not configured" }, 500);

    const dashPrefix = dashAssessment.triggered ? formatDashSafetyResponse(dashAssessment) : "";

    // Deduplicate attachments by filename (sticky + vault can send the same PDF twice).
    if (attachedFiles.length > 1) {
      const seen = new Set<string>();
      attachedFiles = attachedFiles.filter((f) => {
        const key = (f.name || "").toLowerCase();
        if (key && seen.has(key)) return false;
        if (key) seen.add(key);
        return true;
      });
    }

    const partitioned = takeAttachmentsWithinBudget(attachedFiles);
    if (partitioned.kept.length === 0 && partitioned.tooBig.length > 0) {
      const oversized = oversizedAttachmentMessage(partitioned.tooBig);
      if (oversized) {
        return sseStream(async (write) => {
          await write({ type: "start" });
          await write({ type: "chunk", chunk: { choices: [{ delta: { content: oversized } }] } });
          await write({ type: "done" });
        });
      }
    }
    attachedFiles = partitioned.kept;
    const deferralNote = attachmentDeferralNote(partitioned.omitted, partitioned.tooBig);
    if (deferralNote) caseContext += deferralNote;

    const caseContextCap = caseContextBudget(caseContext, MAX_CASE_CONTEXT_CHARS);
    if (caseContext && caseContext.length > caseContextCap) {
      caseContext = prioritiseCaseContext(caseContext, caseContextCap);
    }

    const liveSearch = await runLiveLegalSearch(userText);
    const liveSearchBlock = formatLiveSearchBlock(liveSearch);
    const memoryBlock = historySummary.trim()
      ? `\n\nCONVERSATION MEMORY — summary of earlier exchanges in this chat. These are things the user already told you. Do not claim the history was wiped or that you cannot recall them.\n${historySummary.trim().slice(0, 14000)}\n`
      : "";

    const systemPrompt =
      COURTCRAFT_CORE_SYSTEM_PROMPT +
      buildRuntimeContext() +
      memoryBlock +
      liveSearchBlock +
      (jurisdictionContext ? jurisdictionContext : "") +
      (caseContext ? caseContext : "") +
      (dashAssessment.triggered
        ? `\n\nIMPORTANT: The user's message has triggered the DASH domestic abuse risk gate at level ${dashAssessment.riskLevel}. You MUST begin your response by acknowledging the safety concern, directing them to specialist support services, and then providing the requested legal guidance. Never minimise or dismiss domestic abuse disclosures.`
        : "") +
      (tierResult.tier === 2 ? getTier2SystemPromptAddendum() : "");

    // Build attachment blocks FIRST so we can budget for their REAL token cost
    // (a PDF/Word/Excel tokenises far larger than the old flat 20k reserve, which
    // is what let the assembled prompt exceed 200k → ContextWindowExceededError).
    const fileBlocks = attachedFiles.length > 0 ? await buildFileContentBlocks(attachedFiles) : [];
    const fileTokens = fileBlocks.reduce((s: number, b: any) => s + estimateBlockTokens(b), 0);

    const systemTokens = approxTokens(systemPrompt);
    const historyBudget = Math.max(6_000, MAX_INPUT_TOKENS - systemTokens - fileTokens);
    messages = trimMessagesToBudget(messages, historyBudget);

    let processedMessages = [...messages];
    if (fileBlocks.length > 0) {
      const lastUserIdx = processedMessages.map((m) => m.role).lastIndexOf("user");
      if (lastUserIdx !== -1) {
        const lastMsg = processedMessages[lastUserIdx];
        const textContent = typeof lastMsg.content === "string" ? lastMsg.content : "";
        const contentArray: any[] = [...fileBlocks];
        if (textContent.trim()) contentArray.push({ type: "text", text: textContent });
        processedMessages = [
          ...processedMessages.slice(0, lastUserIdx),
          { role: "user", content: contentArray },
          ...processedMessages.slice(lastUserIdx + 1),
        ];
      }
    }

    const fullMessages = [{ role: "system", content: systemPrompt }, ...processedMessages];

    // FINAL SAFETY NET — guarantee the assembled prompt fits the 200k window
    // regardless of estimator drift. Drop the OLDEST conversation turns (never
    // the system prompt at index 0, never the final user turn with its
    // attachments) until under the hard cap. As a last resort (e.g. very large
    // attachments), strip the injected case context to reclaim ~17k tokens.
    const totalTokens = () => fullMessages.reduce((s: number, m: any) => s + estimateMessageTokens(m), 0);
    while (totalTokens() > HARD_INPUT_CAP && fullMessages.length > 2) {
      fullMessages.splice(1, 1);
    }
    if (totalTokens() > HARD_INPUT_CAP && typeof fullMessages[0].content === "string") {
      fullMessages[0] = {
        role: "system",
        content:
          COURTCRAFT_CORE_SYSTEM_PROMPT +
          buildRuntimeContext() +
          "\n\n[Case context omitted to fit the model context window — ask about a specific item to re-include it.]",
      };
    }

    // Open the model stream, resilient to context-window overflows regardless of
    // estimator accuracy. PEEK the first chunk so a "prompt is too long"
    // rejection is caught HERE, then retry with progressively smaller context so
    // the user ALWAYS gets an answer instead of a raw ContextWindowExceededError.
    const isCtxErr = (e: unknown) => {
      const m = (e instanceof Error ? e.message : String(e)).toLowerCase();
      return (
        m.includes("prompt is too long") ||
        m.includes("context window") ||
        m.includes("context_length") ||
        m.includes("contextwindowexceeded") ||
        (m.includes("token") && m.includes("maximum"))
      );
    };
    const coreSystem =
      COURTCRAFT_CORE_SYSTEM_PROMPT +
      buildRuntimeContext() +
      (jurisdictionContext ? jurisdictionContext : "") +
      "\n\n[Case context omitted to fit the model context window — ask about a specific item to re-include it.]";
    const lastTurn = fullMessages[fullMessages.length - 1];
    // Keep attachments on every attempt — never strip files and invent content.
    const hasAttachmentsOnLastTurn =
      Array.isArray(lastTurn?.content) &&
      lastTurn.content.some((b: any) => b?.type === "file" || b?.type === "image_url");
    const slimLastTurnWithOneFile = () => {
      const c = lastTurn?.content;
      if (!Array.isArray(c)) return lastTurn;
      const files = c.filter((b: any) => b?.type === "file" || b?.type === "image_url");
      const texts = c.filter((b: any) => b?.type === "text");
      if (files.length <= 1) return lastTurn;
      return {
        role: "user",
        content: [
          files[0],
          ...texts,
          {
            type: "text",
            text: "\n[Note: additional attached files were omitted to fit the model context window. Ask about one document at a time if needed.]",
          },
        ],
      };
    };
    const recentTurns = (n: number) => [
      { role: "system", content: coreSystem },
      ...fullMessages.slice(1).slice(-n),
    ];
    const attempts: any[][] = [
      fullMessages,
      recentTurns(12),
      recentTurns(4),
      [{ role: "system", content: coreSystem }, lastTurn],
      [{ role: "system", content: coreSystem }, slimLastTurnWithOneFile()],
    ];

    let iterator: AsyncIterator<unknown> | null = null;
    let firstChunk: IteratorResult<unknown> | null = null;
    let overflowNotice = "";
    let openErr: unknown = null;
    const completionParams = { temperature: 0.1, ...parameters };
    for (let i = 0; i < attempts.length; i++) {
      try {
        // Model ladder: requested model, then previous tier, then next tier up,
        // so a failing model never surfaces to the client.
        const opened = await withClaudeFallback(
          "claude-sonnet-4-5",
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
          { label: "courtcraft-agent" }
        );
        const it = opened.result.it;
        firstChunk = opened.result.first;
        iterator = it;
        if (i > 0) {
          overflowNotice =
            i === attempts.length - 1
              ? "_⚠️ Conversation and extra attachments were trimmed to fit. One source file was kept. Start a new chat with only that PDF if anything looks incomplete._\n\n"
              : "_⚠️ Part of the earlier conversation was trimmed to fit the model context window. Attached source documents were kept. If anything looks incomplete, start a new chat with only the source file(s)._ \n\n";
        }
        break;
      } catch (e) {
        openErr = e;
        if (!isCtxErr(e)) throw e;
        if (i === attempts.length - 1) {
          const failMsg = hasAttachmentsOnLastTurn
            ? "This request (plus attached source documents) is too large to process in one go. Please start a new chat and attach a smaller or split PDF — I will not invent content without the full source."
            : friendlyAiError(e instanceof Error ? e.message : String(e));
          throw new Error(failMsg);
        }
      }
    }
    if (!iterator || !firstChunk) throw openErr || new Error("Failed to open model stream");

    const streamIterator = iterator;
    const streamFirst = firstChunk;
    return sseStream(async (write) => {
      await write({ type: "start" });

      if (tierResult.tier === 2 && tier2Notice && tier2ReviewToken) {
        await write({ type: "tier_notice", tier: 2, reviewToken: tier2ReviewToken.token, notice: tier2Notice });
      }

      if (overflowNotice) {
        await write({ type: "chunk", chunk: { choices: [{ delta: { content: overflowNotice } }] } });
      }

      if (dashPrefix) {
        const prefixChunks = dashPrefix.match(/.{1,100}/gs) || [dashPrefix];
        for (const chunk of prefixChunks) {
          await write({ type: "chunk", chunk: { choices: [{ delta: { content: chunk } }] } });
        }
      }

      if (streamFirst && !streamFirst.done) {
        await write({ type: "chunk", chunk: streamFirst.value });
      }
      while (true) {
        const r = await streamIterator.next();
        if (r.done) break;
        await write({ type: "chunk", chunk: r.value });
      }

      await write({ type: "done" });
    });
  } catch (error) {
    const msg = friendlyAiError(error instanceof Error ? error.message : String(error));
    return jsonResponse({ error: msg }, 500);
  }
});
