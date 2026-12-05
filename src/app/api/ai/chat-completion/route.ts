import { completion } from '@rocketnew/llm-sdk';
import { NextRequest, NextResponse } from 'next/server';

// ─── Provider key map ────────────────────────────────────────────────────────
const API_KEYS: Record<string, string | undefined> = {
  OPEN_AI: process.env.OPENAI_API_KEY || process.env.NEXT_PUBLIC_OPENAI_API_KEY,
  ANTHROPIC: process.env.ANTHROPIC_API_KEY,
  GEMINI: process.env.GEMINI_API_KEY,
  PERPLEXITY: process.env.PERPLEXITY_API_KEY || process.env.NEXT_PUBLIC_PERPLEXITY_API_KEY,
};

// Default model per provider — used when we fall back across providers and the
// caller's original model name only makes sense for the original provider.
const PROVIDER_DEFAULT_MODEL: Record<string, string> = {
  OPEN_AI: 'gpt-4o',
  ANTHROPIC: 'claude-sonnet-4-6',
  PERPLEXITY: 'sonar-pro',
  GEMINI: 'gemini-1.5-pro-latest',
};

// Ordered list of providers we will try if the caller's primary provider fails
// with an auth error (401) — caller's choice is always attempted first.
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
  // Always try primary first if it has any key configured (auth errors will
  // still skip to next), then walk the remaining usable providers in order.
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
  // Filter out providers without any usable key — we never want to call an
  // upstream we know is going to 401.
  return chain.filter(hasUsableKey);
}

function modelForProvider(provider: string, originalProvider: string, originalModel: string) {
  if (provider === originalProvider) return originalModel;
  return PROVIDER_DEFAULT_MODEL[provider] || originalModel;
}

function formatErrorResponse(error: unknown, provider?: string) {
  const rawStatus = (error as any)?.statusCode || (error as any)?.status || 500;
  const providerName = (error as any)?.llmProvider || provider || 'Unknown';
  const upstreamMessage =
    (error as any)?.response?.data?.error?.message ||
    (error as any)?.error?.message ||
    (error as any)?.body?.error?.message ||
    (error instanceof Error ? error.message : String(error));

  // Quota-exhaustion errors are returned by Perplexity/OpenAI as 401 even
  // though the key itself is valid. Reclassify those as 402 (Payment Required)
  // so the client can render a billing-specific message rather than treating
  // the request as unauthenticated and triggering auth-redirect flows.
  const upstreamLower = String(upstreamMessage || '').toLowerCase();
  const isQuotaExhausted =
    upstreamLower.includes('exceeded your current quota') ||
    upstreamLower.includes('insufficient_quota') ||
    upstreamLower.includes('insufficient credit') ||
    upstreamLower.includes('billing details');

  const statusCode = isQuotaExhausted ? 402 : rawStatus;

  let hint = '';
  if (isQuotaExhausted) {
    hint = ` (Provider account quota exhausted — top up credits at the ${providerName.toUpperCase()} billing dashboard, then retry.)`;
  } else if (statusCode === 401) {
    hint = ` (Verify the ${providerName.toUpperCase()}_API_KEY environment variable is set and valid; restart the server after changes.)`;
  } else if (statusCode === 400) {
    hint = ' (The upstream API rejected the request — usually a malformed tool schema, unsupported model, or invalid parameters.)';
  } else if (statusCode === 429) {
    hint = ' (Rate limited — slow down or upgrade the provider plan.)';
  }

  return {
    error: `${providerName.toUpperCase()} API error: ${statusCode}`,
    details: `${upstreamMessage}${hint}`,
    statusCode,
    quotaExhausted: isQuotaExhausted,
  };
}

export async function POST(request: NextRequest) {
  let body: any = {};

  try {
    body = await request.json();
    const { provider, model, messages, stream = false, parameters = {} } = body;

    if (!provider || !model || !messages?.length) {
      return NextResponse.json(
        { error: 'Missing required fields: provider, model, messages', details: 'Request validation failed' },
        { status: 400 }
      );
    }

    // Build the ordered try-chain. If no provider has a usable key, fail fast
    // with a clear configuration error.
    const chain = pickFallbackChain(provider);
    if (chain.length === 0) {
      return NextResponse.json(
        {
          error: `${provider.toUpperCase()} API key is not configured`,
          details: `No usable AI provider key found. Set OPENAI_API_KEY, ANTHROPIC_API_KEY, PERPLEXITY_API_KEY, or GEMINI_API_KEY in the runtime environment and restart the server.`,
        },
        { status: 400 }
      );
    }

    // ── Streaming path ─────────────────────────────────────────────────────
    if (stream) {
      // For streaming, attempt providers in order. The first one to produce a
      // non-auth response (success OR a non-auth error) wins, and we proxy its
      // SSE stream straight through to the client.
      let lastError: unknown = null;

      for (let i = 0; i < chain.length; i++) {
        const tryProvider = chain[i];
        const tryModel = modelForProvider(tryProvider, provider, model);
        const apiKey = API_KEYS[tryProvider]!;

        let response: unknown;
        try {
          response = await completion({
            model: tryModel,
            messages,
            stream: true,
            api_key: apiKey,
            ...parameters,
          });
        } catch (error) {
          lastError = error;
          if (i < chain.length - 1 && isAuthError(error) && !isQuotaError(error)) {
            console.warn(
              `[chat-completion] ${tryProvider} auth failed, falling back to ${chain[i + 1]}`,
            );
            continue;
          }
          // Non-auth error or last in chain — return formatted error
          const formatted = formatErrorResponse(error, tryProvider);
          console.error('API Route Error:', { error: formatted.error, details: formatted.details });
          return NextResponse.json(
            { error: formatted.error, details: formatted.details },
            { status: formatted.statusCode },
          );
        }

        // We have a streaming response — proxy it to the client.
        const encoder = new TextEncoder();
        let closed = false;
        const usedProvider = tryProvider;
        const usedModel = tryModel;

        const readable = new ReadableStream({
          async start(controller) {
            const safeEnqueue = (payload: object) => {
              if (closed) return;
              try {
                controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
              } catch {
                closed = true;
              }
            };
            const safeClose = () => {
              if (closed) return;
              closed = true;
              try { controller.close(); } catch { /* already closed */ }
            };

            try {
              safeEnqueue({ type: 'start', provider: usedProvider, model: usedModel });

              for await (const chunk of response as unknown as AsyncIterable<unknown>) {
                if (closed || request.signal.aborted) break;
                safeEnqueue({ type: 'chunk', chunk });
              }

              safeEnqueue({ type: 'done' });
              safeClose();
            } catch (error) {
              if (closed || request.signal.aborted) {
                safeClose();
                return;
              }
              const formatted = formatErrorResponse(error, usedProvider);
              console.error('API Route Error:', { error: formatted.error, details: formatted.details });
              safeEnqueue({ type: 'error', error: formatted.error, details: formatted.details });
              safeClose();
            }
          },
          cancel() {
            closed = true;
          },
        });

        return new NextResponse(readable, {
          headers: {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive',
            'X-Accel-Buffering': 'no',
            'X-AI-Provider': usedProvider,
            'X-AI-Model': usedModel,
          },
        });
      }

      // Should not reach here, but guard anyway.
      const formatted = formatErrorResponse(lastError || new Error('All providers failed'), provider);
      return NextResponse.json(
        { error: formatted.error, details: formatted.details },
        { status: formatted.statusCode },
      );
    }

    // ── Non-streaming path ────────────────────────────────────────────────
    let lastError: unknown = null;
    for (let i = 0; i < chain.length; i++) {
      const tryProvider = chain[i];
      const tryModel = modelForProvider(tryProvider, provider, model);
      const apiKey = API_KEYS[tryProvider]!;

      try {
        let response = await completion({
          model: tryModel,
          messages,
          stream: false,
          api_key: apiKey,
          ...parameters,
        });
        // Attach provider metadata (non-fatal if response is read-only).
        return NextResponse.json(response, {
          headers: { 'X-AI-Provider': tryProvider, 'X-AI-Model': tryModel },
        });
      } catch (error) {
        lastError = error;
        if (i < chain.length - 1 && isAuthError(error) && !isQuotaError(error)) {
          console.warn(
            `[chat-completion] ${tryProvider} auth failed, falling back to ${chain[i + 1]}`,
          );
          continue;
        }
        const formatted = formatErrorResponse(error, tryProvider);
        console.error('API Route Error:', { error: formatted.error, details: formatted.details });
        return NextResponse.json(
          { error: formatted.error, details: formatted.details },
          { status: formatted.statusCode },
        );
      }
    }

    const formatted = formatErrorResponse(lastError || new Error('All providers failed'), provider);
    return NextResponse.json(
      { error: formatted.error, details: formatted.details },
      { status: formatted.statusCode },
    );
  } catch (error) {
    const formatted = formatErrorResponse(error, body?.provider);
    console.error('API Route Error:', { error: formatted.error, details: formatted.details });
    return NextResponse.json(
      { error: formatted.error, details: formatted.details },
      { status: formatted.statusCode }
    );
  }
}
