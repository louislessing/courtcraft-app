// @ts-nocheck
// ─────────────────────────────────────────────────────────────────────────────
// CourtCraft — Landing-page "Analyse My Case" (PUBLIC, streaming)
//
// WHY THIS EXISTS
// The Next.js route /api/ai/landing-analysis runs as a Netlify function, whose
// synchronous/streamed execution is capped (~10s default, ~26s max). A full
// landing report takes 18–30s+ to generate (measured), so on the live site the
// function is killed mid-stream and the browser shows "API error 500" / network
// errors. Supabase Edge Functions allow 150s (Free) / 400s (Paid) of wall-clock
// WITH live streaming, so the generation runs reliably here instead.
//
// This is a faithful, self-contained port of
// src/app/api/ai/landing-analysis/route.ts. It emits the SAME SSE events
// (`{type:'delta',text}` … `{type:'done'}`) so the landing page consumes it with
// no client changes beyond the endpoint URL.
//
// AUTH: PUBLIC — the landing page has no logged-in user. Deploy with
// "Verify JWT" OFF (verify_jwt = false, see config.toml). No new secret is
// needed: ANTHROPIC_API_KEY is a project-wide Supabase secret already set for
// the courtcraft-agent function.
// ─────────────────────────────────────────────────────────────────────────────
import { completion } from "npm:@rocketnew/llm-sdk@1.1.0";

declare const Deno: {
  env: { get(key: string): string | undefined };
  serve: (handler: (req: Request) => Response | Promise<Response>) => void;
};
declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void } | undefined;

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

const LANDING_SYSTEM_PROMPT = `You are CourtCraft Advocate — a specialist AI trained exclusively on UK family court proceedings, case law, court procedure, and statutory instruments for England and Wales. You are not a generic AI. You are a deeply specialised legal analysis engine.

A member of the public has described their legal situation. You must generate a comprehensive, authoritative, and genuinely surprising legal analysis that demonstrates a level of insight they would not expect from any AI — the kind of analysis that makes them stop and think "this knows my case".

You must respond with ONLY a valid JSON object — no markdown, no preamble, no explanation outside the JSON. The JSON must have exactly this structure:

{
  "title": "A precise, case-specific report title (e.g. 'Child arrangements: contact dispute and parental rights analysis')",
  "s1": "HTML string for Section 01 — Executive Summary. 2-3 paragraphs. Authoritative, case-specific, cites the exact statutory provisions that apply (Children Act 1989, Matrimonial Causes Act 1973, Family Law Act 1996, Domestic Abuse Act 2021 etc). Use <span class=\"lr\">statute name</span> for all legal citations. Must immediately demonstrate that you understand the specific facts of their situation.",
  "s2": "HTML string for Section 02 — How a Judge Will See This Case. 3-4 paragraphs with bold subheadings using <strong>. Written from the judicial perspective. What the judge will notice first, where sympathy will land, what will concern them. Cite specific case law with <span class=\"lr\">case name [year]</span>. This must be genuinely surprising — the user should not have expected an AI to think like a judge.",
  "s3": "HTML string for Section 03 — What the Other Party Will Argue. 3-4 paragraphs with bold subheadings. Precise, uncomfortable analysis of the strongest arguments the other side will make. Case-specific. Drawn from the facts they described. Creates urgency. Cite relevant case law and statutory provisions.",
  "s4": "HTML string for Section 04 — Key Legal Risks and Vulnerabilities. 3-4 paragraphs with bold subheadings. The specific legal risks in their position that they may not have considered. Procedural traps, timing risks, evidential weaknesses. Cite specific case law and rules.",
  "s5": ["Array of 6 strings — Section 05 — Evidence checklist items. Each item is a plain text string (no HTML). Each item must be specific to their case category and situation. Start each with the evidence type, then explain exactly what it is, why it matters, and how to obtain it. These must be genuinely tailored to what they described, not generic."]
}

CRITICAL RULES:
- Every section must be specific to the facts the user described. Never be generic.
- Cite real UK case law, real statutory provisions, real court forms, real practice directions.
- Use <span class="lr">citation</span> for all legal citations within HTML sections.
- The s5 array must contain exactly 6 strings.
- Return ONLY the JSON object. No text before or after it.
- Do not truncate any section. Each must be complete and substantive.
- The analysis must be at the level of a specialist family law barrister reviewing the case.`;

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
      const msg = error instanceof Error ? error.message : String(error);
      try { await write({ type: "error", error: msg }); } catch { /* stream already closed */ }
    } finally {
      try { await writer.close(); } catch { /* already closed */ }
    }
  })();

  try { EdgeRuntime?.waitUntil?.(run); } catch { /* not on Supabase runtime */ }

  return new Response(readable, { headers: sseHeaders });
}

// ── Claude model fallback ladder (inlined; mirrors src/lib/ai/claudeFallback.ts)
// If a model fails, retry the previous model, then the next model up, so the
// client always gets an answer. Request params (temperature etc.) are untouched.
const CLAUDE_LADDER = ["claude-haiku-4-5", "claude-sonnet-4-5", "claude-opus-4-5"];
function claudeTier(model: string): number {
  const m = String(model || "").toLowerCase();
  if (m.includes("haiku")) return 0;
  if (m.includes("opus")) return 2;
  return 1;
}
function claudeModelChain(requested: string): string[] {
  const tier = claudeTier(requested);
  const order: number[] = [];
  const push = (i: number) => { if (i >= 0 && i < CLAUDE_LADDER.length && !order.includes(i)) order.push(i); };
  push(tier); push(tier - 1); push(tier + 1);
  for (let i = 0; i < CLAUDE_LADDER.length; i++) push(i);
  const chain = [requested];
  for (let i of order) if (!chain.includes(CLAUDE_LADDER[i])) chain.push(CLAUDE_LADDER[i]);
  return chain;
}
function claudeErrText(e: any): string {
  return String(e?.error?.message || e?.body?.error?.message || e?.message || e || "").toLowerCase();
}
function shouldTryNextClaudeModel(e: any): boolean {
  const m = claudeErrText(e);
  if (m.includes("prompt is too long") || m.includes("context window") || m.includes("context_length")) return false;
  const status = Number(e?.statusCode || e?.status || 0);
  if (status === 401 || m.includes("invalid x-api-key") || m.includes("authentication_error")) return false;
  return true;
}
async function withClaudeFallback<T>(requested: string, fn: (model: string) => Promise<T>): Promise<{ result: T; model: string }> {
  const chain = claudeModelChain(requested);
  let firstError: unknown = null;
  for (let i = 0; i < chain.length; i++) {
    try {
      return { result: await fn(chain[i]), model: chain[i] };
    } catch (e) {
      if (firstError === null) firstError = e;
      if (!shouldTryNextClaudeModel(e)) throw e;
      console.warn(`[claude-fallback] ${chain[i]} failed (${claudeErrText(e).slice(0, 160)})`);
    }
  }
  throw firstError ?? new Error("All Claude models failed");
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const body = await request.json().catch(() => ({}));
    const situation = typeof body.situation === "string" ? body.situation.trim() : "";

    if (situation.length < 20) {
      return jsonResponse({ error: "Please describe your situation in more detail." }, 400);
    }

    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) {
      return jsonResponse({ error: "ANTHROPIC_API_KEY is not configured" }, 500);
    }

    const opened = await withClaudeFallback("claude-sonnet-4-5", async (model) => {
      const resp = await completion({
        model,
        messages: [
          { role: "system", content: LANDING_SYSTEM_PROMPT },
          { role: "user", content: situation },
        ],
        stream: true,
        api_key: apiKey,
        max_tokens: 4000,
        temperature: 0.7,
      });
      const it = (resp as unknown as AsyncIterable<any>)[Symbol.asyncIterator]();
      const first = await it.next();
      return { it, first };
    });
    const streamIt = opened.result.it;
    const streamFirst = opened.result.first;

    return sseStream(async (write) => {
      const emit = async (chunk: any) => {
        const text = chunk?.delta?.text ?? chunk?.choices?.[0]?.delta?.content ?? "";
        if (text) await write({ type: "delta", text });
      };
      if (!streamFirst.done) await emit(streamFirst.value);
      while (true) {
        const r = await streamIt.next();
        if (r.done) break;
        await emit(r.value);
      }
      await write({ type: "done" });
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return jsonResponse({ error: msg }, 500);
  }
});
