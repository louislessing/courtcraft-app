/**
 * Server-side, in-process chat completion helper.
 *
 * Tool routes (Document Investigator, Case Insights, Court Report Builder,
 * Document Builder, Chronological Timeline Builder) previously called the
 * `/api/ai/chat-completion` route by issuing an HTTP `fetch` to
 * `NEXT_PUBLIC_SITE_URL`. In any environment where that URL points at a
 * Cloudflare-protected host (e.g. production domain), the server-to-server
 * request is intercepted by the bot challenge ("Just a moment...") and the
 * route receives HTML instead of JSON, surfacing as a generic
 * "AI ... failed" 500.
 *
 * Calling the LLM SDK directly in-process avoids the network hop entirely and
 * works identically in dev and prod. This mirrors the provider fallback logic
 * used by the `/api/ai/chat-completion` route.
 */

import { completion } from '@rocketnew/llm-sdk';
import { withClaudeFallback } from './claudeFallback';

const API_KEYS: Record<string, string | undefined> = {
  OPEN_AI: process.env.OPENAI_API_KEY || process.env.NEXT_PUBLIC_OPENAI_API_KEY,
  ANTHROPIC: process.env.ANTHROPIC_API_KEY,
  GEMINI: process.env.GEMINI_API_KEY,
  PERPLEXITY: process.env.PERPLEXITY_API_KEY || process.env.NEXT_PUBLIC_PERPLEXITY_API_KEY,
};

const PROVIDER_DEFAULT_MODEL: Record<string, string> = {
  OPEN_AI: 'gpt-4o',
  ANTHROPIC: 'claude-sonnet-4-6',
  PERPLEXITY: 'sonar-pro',
  GEMINI: 'gemini-1.5-pro-latest',
};

const FALLBACK_ORDER = ['ANTHROPIC', 'OPEN_AI', 'PERPLEXITY', 'GEMINI'];

const isPlaceholderKey = (key?: string) =>
  !!key && /^(your-|placeholder|changeme|todo|sk-xxxx)/i.test(key);

const hasUsableKey = (provider: string) => {
  const key = API_KEYS[provider];
  return !!key && !isPlaceholderKey(key);
};

const isAuthError = (error: unknown) => {
  const status = (error as any)?.statusCode || (error as any)?.status || 0;
  if (status === 401 || status === 403) return true;
  const msg = String((error as any)?.message || '').toLowerCase();
  return (
    msg.includes('invalid x-api-key') ||
    msg.includes('invalid api key') ||
    msg.includes('authentication_error') ||
    msg.includes('unauthorized')
  );
};

const isQuotaError = (error: unknown) => {
  const msg = String(
    (error as any)?.error?.message ||
      (error as any)?.body?.error?.message ||
      (error as any)?.message ||
      ''
  ).toLowerCase();
  return (
    msg.includes('exceeded your current quota') ||
    msg.includes('insufficient_quota') ||
    msg.includes('insufficient credit') ||
    msg.includes('billing details')
  );
};

function pickFallbackChain(primary: string): string[] {
  const seen = new Set<string>();
  const chain: string[] = [];
  const push = (p: string) => {
    if (!seen.has(p) && API_KEYS[p] !== undefined) {
      seen.add(p);
      chain.push(p);
    }
  };
  push(primary);
  for (const p of FALLBACK_ORDER) push(p);
  return chain.filter(hasUsableKey);
}

function modelForProvider(provider: string, originalProvider: string, originalModel: string) {
  if (provider === originalProvider) return originalModel;
  return PROVIDER_DEFAULT_MODEL[provider] || originalModel;
}

function formatErrorMessage(error: unknown, provider?: string): { error: string; details: string } {
  const rawStatus = (error as any)?.statusCode || (error as any)?.status || 500;
  const providerName = (error as any)?.llmProvider || provider || 'Unknown';
  const upstreamMessage =
    (error as any)?.response?.data?.error?.message ||
    (error as any)?.error?.message ||
    (error as any)?.body?.error?.message ||
    (error instanceof Error ? error.message : String(error));

  const upstreamLower = String(upstreamMessage || '').toLowerCase();
  const isQuotaExhausted =
    upstreamLower.includes('exceeded your current quota') ||
    upstreamLower.includes('insufficient_quota') ||
    upstreamLower.includes('insufficient credit') ||
    upstreamLower.includes('billing details');

  const statusCode = isQuotaExhausted ? 402 : rawStatus;

  return {
    error: `${String(providerName).toUpperCase()} API error: ${statusCode}`,
    details: String(upstreamMessage),
  };
}

export type ChatRole = 'system' | 'user' | 'assistant' | 'tool' | 'function' | 'developer';

export interface ServerChatCompletionParams {
  provider: string;
  model: string;
  messages: { role: ChatRole; content: string }[];
  parameters?: Record<string, unknown>;
}

export interface ServerChatCompletionResult {
  content: string;
  provider: string;
  model: string;
  raw: any;
}

/**
 * Run a non-streaming chat completion directly in-process, walking the
 * provider fallback chain on auth failures. Throws an Error (with a
 * human-readable message) when all usable providers fail or none are
 * configured.
 */
export async function runServerChatCompletion(
  params: ServerChatCompletionParams
): Promise<ServerChatCompletionResult> {
  const { provider, model, messages, parameters = {} } = params;

  const chain = pickFallbackChain(provider);
  if (chain.length === 0) {
    throw new Error(
      `${String(provider).toUpperCase()} API key is not configured. Set OPENAI_API_KEY, ANTHROPIC_API_KEY, PERPLEXITY_API_KEY, or GEMINI_API_KEY in the runtime environment and restart the server.`
    );
  }

  let lastError: unknown = null;
  for (let i = 0; i < chain.length; i++) {
    const tryProvider = chain[i];
    const tryModel = modelForProvider(tryProvider, provider, model);
    const apiKey = API_KEYS[tryProvider]!;

    try {
      // Claude: walk the model ladder (previous tier, then next tier up) so a
      // failing model never reaches the client. Other providers call directly.
      const isClaude = tryProvider === 'ANTHROPIC' || /claude/i.test(tryModel);
      const callOnce = (m: string) =>
        completion({
          model: m,
          messages,
          stream: false,
          api_key: apiKey,
          ...parameters,
        }) as Promise<any>;
      const fallback = isClaude
        ? await withClaudeFallback(tryModel, callOnce, { label: 'serverChatCompletion' })
        : { result: await callOnce(tryModel), model: tryModel };
      const response: any = fallback.result;

      const content = response?.choices?.[0]?.message?.content || '';
      return { content, provider: tryProvider, model: fallback.model, raw: response };
    } catch (error) {
      lastError = error;
      if (i < chain.length - 1 && isAuthError(error) && !isQuotaError(error)) {
        console.warn(
          `[serverChatCompletion] ${tryProvider} auth failed, falling back to ${chain[i + 1]}`
        );
        continue;
      }
      const formatted = formatErrorMessage(error, tryProvider);
      throw new Error(`${formatted.error}: ${formatted.details}`);
    }
  }

  const formatted = formatErrorMessage(lastError || new Error('All providers failed'), provider);
  throw new Error(`${formatted.error}: ${formatted.details}`);
}
