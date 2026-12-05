/**
 * Claude model fallback ladder.
 *
 * If a call to any Claude model fails (overloaded, rate-limited, 5xx, network,
 * unknown/unavailable model, timeout), we retry the PREVIOUS model (one tier
 * down) and then the NEXT model up, and finally walk the rest of the ladder, so
 * the client always receives an answer. Request parameters (temperature,
 * max_tokens, etc.) are never altered by this helper.
 *
 * Pure TypeScript with no framework imports so it can be bundled into the
 * Supabase Edge Functions (Deno) as well as used by Next.js routes.
 */

export const CLAUDE_LADDER: string[] = [
  'claude-haiku-4-5',
  'claude-sonnet-4-5',
  'claude-opus-4-5',
];

/** Map any claude model id (incl. dated / 4-6 variants) to its tier index. */
export function claudeTier(model: string): number {
  const m = String(model || '').toLowerCase();
  if (m.includes('haiku')) return 0;
  if (m.includes('opus')) return 2;
  if (m.includes('sonnet')) return 1;
  return 1;
}

/**
 * Ordered, de-duplicated list of models to try for a requested model:
 * requested -> previous (lower) -> next (higher) -> remaining ladder.
 * The caller's exact model id is always tried first.
 */
export function claudeModelChain(requested: string): string[] {
  const tier = claudeTier(requested);
  const order: number[] = [];
  const push = (i: number) => {
    if (i >= 0 && i < CLAUDE_LADDER.length && !order.includes(i)) order.push(i);
  };
  push(tier);
  push(tier - 1);
  push(tier + 1);
  for (let i = 0; i < CLAUDE_LADDER.length; i++) push(i);

  const chain: string[] = [requested];
  for (let i of order) {
    const id = CLAUDE_LADDER[i];
    if (!chain.includes(id)) chain.push(id);
  }
  return chain;
}

function errText(e: unknown): string {
  return String(
    (e as any)?.error?.message ||
      (e as any)?.body?.error?.message ||
      (e as any)?.message ||
      e ||
      ''
  ).toLowerCase();
}

function errStatus(e: unknown): number {
  return Number((e as any)?.statusCode || (e as any)?.status || (e as any)?.response?.status || 0);
}

/** Context-window overflow — handled by trimming the prompt, not by switching model. */
export function isContextOverflowError(e: unknown): boolean {
  const m = errText(e);
  return (
    m.includes('prompt is too long') ||
    m.includes('context window') ||
    m.includes('context_length') ||
    m.includes('contextwindowexceeded') ||
    (m.includes('token') && m.includes('maximum'))
  );
}

/**
 * Whether trying a different Claude model could plausibly succeed.
 * Everything except a context overflow (needs a smaller prompt) and an
 * invalid API key (every model fails identically) is worth a model switch.
 */
export function shouldTryNextClaudeModel(e: unknown): boolean {
  if (isContextOverflowError(e)) return false;
  const status = errStatus(e);
  const m = errText(e);
  if (
    status === 401 ||
    m.includes('invalid x-api-key') ||
    m.includes('invalid api key') ||
    m.includes('authentication_error')
  ) {
    return false;
  }
  return true;
}

export interface ClaudeFallbackResult<T> {
  result: T;
  model: string;
  attempts: number;
}

/**
 * Run `fn(model)` against the requested model, falling back through the chain
 * (previous model, then next model up, then the rest) until one succeeds.
 * Throws the first meaningful error only if every model fails.
 */
export async function withClaudeFallback<T>(
  requestedModel: string,
  fn: (model: string) => Promise<T>,
  opts: { label?: string } = {}
): Promise<ClaudeFallbackResult<T>> {
  const chain = claudeModelChain(requestedModel);
  let firstError: unknown = null;
  let lastError: unknown = null;

  for (let i = 0; i < chain.length; i++) {
    const model = chain[i];
    try {
      const result = await fn(model);
      if (i > 0) {
        console.warn(
          `[claude-fallback]${opts.label ? ' ' + opts.label : ''} ${requestedModel} failed; answered by ${model}`
        );
      }
      return { result, model, attempts: i + 1 };
    } catch (e) {
      if (firstError === null) firstError = e;
      lastError = e;
      if (!shouldTryNextClaudeModel(e)) throw e;
      console.warn(
        `[claude-fallback]${opts.label ? ' ' + opts.label : ''} ${model} failed (${errText(e).slice(0, 160)}); ` +
          (i < chain.length - 1 ? `trying ${chain[i + 1]}` : 'no models left')
      );
    }
  }
  throw firstError ?? lastError ?? new Error('All Claude models failed');
}

/**
 * Drop-in replacement for `fetch('https://api.anthropic.com/v1/messages', init)`.
 * Same signature and returns a real `Response`, so existing `res.ok` / `res.json()`
 * handling is unchanged. The request body is sent untouched except for `model`
 * (temperature, max_tokens, tools, etc. are preserved). On a failed response or
 * network error it retries the previous model, then the next model up. If every
 * model fails, the LAST failed Response (or thrown error) is returned/thrown so
 * callers' existing error handling still runs.
 */
export async function anthropicFetch(url: string, init: RequestInit): Promise<Response> {
  let requested = 'claude-sonnet-4-5';
  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = JSON.parse(String(init.body ?? '{}'));
    if (parsed && typeof parsed.model === 'string') requested = parsed.model;
  } catch {
    // Unparseable body — fall through to a single plain fetch.
  }
  if (!parsed) return fetch(url, init);

  const chain = claudeModelChain(requested);
  let lastRes: Response | null = null;
  let lastErr: unknown = null;

  for (let i = 0; i < chain.length; i++) {
    const model = chain[i];
    try {
      const res = await fetch(url, { ...init, body: JSON.stringify({ ...parsed, model }) });
      if (res.ok) {
        if (i > 0) {
          console.warn(`[claude-fallback] ${requested} failed; answered by ${model}`);
        }
        return res;
      }
      // Inspect the error without consuming the body the caller may read.
      const errBody: any = await res.clone().json().catch(() => ({}));
      const synthetic = Object.assign(new Error(errBody?.error?.message || `HTTP ${res.status}`), {
        status: res.status,
      });
      lastRes = res;
      lastErr = synthetic;
      if (!shouldTryNextClaudeModel(synthetic)) return res;
      console.warn(
        `[claude-fallback] ${model} failed (HTTP ${res.status}); ` +
          (i < chain.length - 1 ? `trying ${chain[i + 1]}` : 'no models left')
      );
    } catch (e) {
      // Network error / timeout / abort.
      if ((e as any)?.name === 'AbortError') throw e;
      lastErr = e;
      lastRes = null;
      console.warn(
        `[claude-fallback] ${model} network error (${errText(e).slice(0, 120)}); ` +
          (i < chain.length - 1 ? `trying ${chain[i + 1]}` : 'no models left')
      );
    }
  }
  if (lastRes) return lastRes;
  throw lastErr ?? new Error('All Claude models failed');
}

/**
 * Raw Anthropic Messages API call (fetch based) with the fallback ladder.
 * `body` is sent as-is except for `model`, so temperature / max_tokens / tools
 * are preserved exactly. Throws an Error with `.status` when every model fails.
 */
export async function anthropicMessagesWithFallback(
  apiKey: string,
  body: Record<string, unknown>,
  opts: { timeoutMs?: number; label?: string } = {}
): Promise<{ data: any; model: string }> {
  let requested = String(body.model || 'claude-sonnet-4-5');
  const { result, model } = await withClaudeFallback(
    requested,
    async (model) => {
      const controller = new AbortController();
      const timer = opts.timeoutMs ? setTimeout(() => controller.abort(), opts.timeoutMs) : null;
      try {
        const res = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({ ...body, model }),
          signal: controller.signal,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const err = new Error(
            data?.error?.message || `Anthropic API error: HTTP ${res.status}`
          ) as Error & { status: number };
          err.status = res.status;
          throw err;
        }
        return data;
      } finally {
        if (timer) clearTimeout(timer);
      }
    },
    { label: opts.label }
  );
  return { data: result, model };
}
