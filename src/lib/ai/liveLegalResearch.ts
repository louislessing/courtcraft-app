/**
 * Live legal research via Perplexity.
 * Used by the CourtCraft agent (Next.js route and the Supabase edge function)
 * and by /api/ai/legal-research.
 *
 * The key may live in either PERPLEXITY_API_KEY or NEXT_PUBLIC_PERPLEXITY_API_KEY.
 * On the edge runtime only Deno.env is available, so both are checked.
 *
 * Queries are PII-stripped before they leave the server. Perplexity does not
 * have an executed Article 28 DPA with CourtCraft Advocate.
 */

export type LiveSearchResult =
  | { status: 'ok'; text: string }
  | { status: 'skipped' }
  | { status: 'missing_key' }
  | { status: 'failed'; error: string };

const LIVE_CUE =
  /\b(latest|current law|up to date|as of today|recent (case|judgment|judgement|legislation|amendment)|case law|precedent|statute|legislation|practice direction|\bfpr\b|family procedure rules|what does the law|is it legal|bailii|amendment|children act|domestic abuse act|form [a-z]{1,3}\d{1,4}|which form|2024|2025|2026)\b/i;

const EDIT_ONLY =
  /\b(fix (the )?(typo|paragraph|spelling)|shorten|make (this|it) shorter|apply (the |these )?corrections|change paragraph|rewrite (this|the) paragraph|continue from|just (the|that) section)\b/i;

function readEnv(name: string): string | undefined {
  try {
    if (fromProcess && fromProcess.trim()) return fromProcess.trim();
  } catch {
    /* process is absent on Deno */
  }
  try {
    const deno = (globalThis as { Deno?: { env?: { get(key: string): string | undefined } } }).Deno;
    const fromDeno = deno?.env?.get?.(name);
    if (fromDeno && fromDeno.trim()) return fromDeno.trim();
  } catch {
    /* not on Deno */
  }
  return undefined;
}

export function resolvePerplexityKey(): string | undefined {
  const key = readEnv('PERPLEXITY_API_KEY') || readEnv('NEXT_PUBLIC_PERPLEXITY_API_KEY');
  if (!key) return undefined;
  if (/your-|placeholder|xxx|changeme/i.test(key)) return undefined;
  return key;
}

/** True when the turn needs a live legislation / case-law / procedure lookup. */
export function needsLiveLegalSearch(text: string): boolean {
  const t = (text || '').trim();
  if (t.length < 12) return false;
  if (/^(hi|hello|hey|thanks|thank you|ok|okay|yes|no|proceed|continue)\b/i.test(t) && t.length < 48) {
    return false;
  }
  if (EDIT_ONLY.test(t) && !LIVE_CUE.test(t)) return false;
  if (LIVE_CUE.test(t)) return true;
  if (
    t.length >= 90 &&
    /\b(what|how|can|does|is there|are there|should|whether|right to|court order|contact|residence|financial remedy)\b/i.test(t) &&
    !/\b(draft|rewrite|finalise|finalize|position statement|witness statement)\b/i.test(t)
  ) {
    return true;
  }
  return false;
}

/** Strip personal data before a query is sent to Perplexity. */
export function stripPII(text: string): string {
  let stripped = text;
  stripped = stripped.replace(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g, '[EMAIL REMOVED]');
  stripped = stripped.replace(/(\+44\s?|0)(\d[\s\-]?){9,10}/g, '[PHONE REMOVED]');
  stripped = stripped.replace(/\b[A-Z]{1,2}\d{1,2}[A-Z]?\s?\d[A-Z]{2}\b/gi, '[POSTCODE REMOVED]');
  stripped = stripped.replace(/\b[A-CEGHJ-PR-TW-Z]{2}\s?\d{2}\s?\d{2}\s?\d{2}\s?[A-D]\b/gi, '[NI NUMBER REMOVED]');
  stripped = stripped.replace(/\b[A-Z]{2,4}[\-\s]?\d{2,4}[\-\s]?[A-Z]?\d{4,6}\b/g, '[CASE REF REMOVED]');
  stripped = stripped.replace(/\b\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4}\b/g, '[DATE REMOVED]');
  stripped = stripped.replace(
    /\b\d+[a-zA-Z]?\s+[A-Z][a-z]+\s+(Street|Road|Avenue|Lane|Drive|Close|Way|Place|Court|Gardens?|Crescent|Terrace|Row|Walk|Square|Hill|Rise|View|Park|Grove|Mews)\b/gi,
    '[ADDRESS REMOVED]'
  );
  stripped = stripped.replace(
    /\b(my name is|i am called|i'm called|called|named)\s+[A-Z][a-z]+(\s+[A-Z][a-z]+)?\b/gi,
    '$1 [NAME REMOVED]'
  );
  stripped = stripped.replace(
    /\b(applicant|respondent|claimant|petitioner|defendant)\s+[A-Z][a-z]+(\s+[A-Z][a-z]+)?\b/gi,
    '$1 [NAME REMOVED]'
  );
  stripped = stripped.replace(/\b[A-Z][a-z]+\s+v\s+[A-Z][a-z]+\b/g, '[PARTY A] v [PARTY B]');
  return stripped;
}

export async function runLiveLegalSearch(query: string): Promise<LiveSearchResult> {
  if (!needsLiveLegalSearch(query)) return { status: 'skipped' };
  const apiKey = resolvePerplexityKey();
  if (!apiKey) {
    console.warn(
      '[courtcraft-agent] Perplexity live search unavailable: set PERPLEXITY_API_KEY or NEXT_PUBLIC_PERPLEXITY_API_KEY on this runtime'
    );
    return { status: 'missing_key' };
  }

  const sanitised = stripPII(query).slice(0, 4000);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 18_000);
  try {
    const res = await fetch('https://api.perplexity.ai/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'sonar-pro',
        messages: [
          {
            role: 'system',
            content:
              'You are a legal research assistant for UK family law (England & Wales unless the question says otherwise). Cite statutes, sections, practice directions, and judgments with dates. Prefer sources from 2018 to today. Do not give personal legal advice. Note when a 2024–2026 amendment matters. The Scott Schedule was removed from PD12J on 5 January 2026.',
          },
          {
            role: 'user',
            content: `Research this family-law question and return only current, sourced legal information:\n"${sanitised}"\n\nInclude relevant legislation, up to 3 recent cases, the current legal position, procedural rules, and the correct court form if one applies. Under 700 words.`,
          },
        ],
        max_tokens: 1200,
        temperature: 0.1,
        search_recency_filter: 'year',
        return_citations: true,
      }),
      signal: controller.signal,
    });
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      citations?: string[];
      error?: { message?: string };
    };
    if (!res.ok) {
      const message = data?.error?.message || `HTTP ${res.status}`;
      console.warn(`[courtcraft-agent] Perplexity live search failed: ${message}`);
      return { status: 'failed', error: message };
    }
    const content = data?.choices?.[0]?.message?.content?.trim() || '';
    if (!content) return { status: 'failed', error: 'empty response' };
    const citations = (data.citations || []).slice(0, 8);
    const text = citations.length
      ? `${content}\n\nSources: ${citations.join(' | ')}`
      : content;
    console.info('[courtcraft-agent] Perplexity live search: completed');
    return { status: 'ok', text };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[courtcraft-agent] Perplexity live search failed: ${message}`);
    return { status: 'failed', error: message };
  } finally {
    clearTimeout(timer);
  }
}

/** System-prompt block for a live-search result. Empty when the turn was skipped. */
export function formatLiveSearchBlock(result: LiveSearchResult): string {
  if (result.status === 'skipped') return '';
  if (result.status === 'ok') {
    return `

LIVE LEGAL RESEARCH — Perplexity sonar-pro, retrieved for this turn after personal details were removed from the query.
Use these citations for current legislation, case law, and procedure. Do not invent citations that are not listed here.
${result.text}
`;
  }
  if (result.status === 'missing_key') {
    return `

LIVE LEGAL RESEARCH — Perplexity is integrated, but this server has no PERPLEXITY_API_KEY or NEXT_PUBLIC_PERPLEXITY_API_KEY, so a live search did not run.
Do NOT tell the user the feature was never built or was never integrated. Say live search is temporarily unavailable and answer from the verified material already in your instructions.
`;
  }
  return `

LIVE LEGAL RESEARCH — Perplexity is integrated, but the live search failed (${result.error}).
Do NOT tell the user the feature was never built. Answer from the verified material already in your instructions and say the live lookup did not complete.
`;
}
