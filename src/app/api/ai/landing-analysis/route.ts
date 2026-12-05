import { completion } from '@rocketnew/llm-sdk';
import { NextRequest, NextResponse } from 'next/server';
import { withClaudeFallback } from '@/lib/ai/claudeFallback';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

// ─── Dedicated endpoint for the public landing-page "Analyse My Case" demo ─────
// This is intentionally SEPARATE from /api/ai/courtcraft-agent. The agent route
// strips any client system prompt and imposes the core agent prompt + DASH /
// Tier-2 safeguarding gates, which stream PROSE — so it can never return the
// strict JSON report structure the landing page renders. This route uses the
// landing prompt directly and returns a single JSON payload (non-streaming),
// so the marketing demo is reliable regardless of case category.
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

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const situation = typeof body.situation === 'string' ? body.situation.trim() : '';

    if (situation.length < 20) {
      return NextResponse.json(
        { error: 'Please describe your situation in more detail.' },
        { status: 400 },
      );
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'ANTHROPIC_API_KEY is not configured' }, { status: 500 });
    }

    // Open the stream inside the model ladder (peek first chunk) so a failing
    // model falls back to the previous / next Claude model transparently.
    const opened = await withClaudeFallback(
      'claude-sonnet-4-5',
      async (model) => {
        const resp = await completion({
          model,
          messages: [
            { role: 'system', content: LANDING_SYSTEM_PROMPT },
            { role: 'user', content: situation },
          ],
          stream: true,
          api_key: apiKey,
          max_tokens: 4000,
          temperature: 0.7,
        });
        const it = (resp as unknown as AsyncIterable<any>)[Symbol.asyncIterator]();
        const first = await it.next();
        return { it, first };
      },
      { label: 'landing-analysis' }
    );
    const streamIt = opened.result.it;
    const streamFirst = opened.result.first;
    const response = {
      async *[Symbol.asyncIterator]() {
        if (!streamFirst.done) yield streamFirst.value;
        while (true) {
          const r = await streamIt.next();
          if (r.done) break;
          yield r.value;
        }
      },
    };

    // Stream the model output as SSE so the landing page can render the report
    // live, section by section, as it is generated (the "runtime generate & view"
    // experience) instead of snapping to a finished report all at once.
    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of response as unknown as AsyncIterable<any>) {
            const text =
              chunk?.delta?.text ??
              chunk?.choices?.[0]?.delta?.content ??
              '';
            if (text) {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'delta', text })}\n\n`));
            }
          }
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'done' })}\n\n`));
          controller.close();
        } catch (streamErr) {
          const msg = streamErr instanceof Error ? streamErr.message : String(streamErr);
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'error', error: msg })}\n\n`));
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
    const msg = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
