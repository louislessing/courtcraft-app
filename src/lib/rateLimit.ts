/**
 * Simple in-memory rate limiter for Next.js API routes.
 * Uses a sliding window approach per IP address.
 */

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateLimitEntry>();

// Clean up expired entries every 5 minutes
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const now = Date.now();
    store.forEach((entry, key) => {
      if (entry.resetAt < now) store.delete(key);
    });
  }, 5 * 60 * 1000);
}

export interface RateLimitConfig {
  /** Maximum number of requests allowed within the window */
  limit: number;
  /** Window duration in seconds */
  windowSeconds: number;
}

export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
}

export function rateLimit(
  identifier: string,
  config: RateLimitConfig
): RateLimitResult {
  const now = Date.now();
  const windowMs = config.windowSeconds * 1000;
  const key = identifier;

  const existing = store.get(key);

  if (!existing || existing.resetAt < now) {
    // New window
    const entry: RateLimitEntry = { count: 1, resetAt: now + windowMs };
    store.set(key, entry);
    return {
      success: true,
      limit: config.limit,
      remaining: config.limit - 1,
      resetAt: entry.resetAt,
    };
  }

  existing.count += 1;

  if (existing.count > config.limit) {
    return {
      success: false,
      limit: config.limit,
      remaining: 0,
      resetAt: existing.resetAt,
    };
  }

  return {
    success: true,
    limit: config.limit,
    remaining: config.limit - existing.count,
    resetAt: existing.resetAt,
  };
}

/**
 * Extract the best available IP identifier from a Next.js request.
 */
export function getClientIp(request: Request): string {
  const headers = request.headers as Headers;
  return (
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    headers.get('x-real-ip') ||
    'unknown'
  );
}

// Pre-configured rate limit profiles
export const RATE_LIMITS = {
  /** AI endpoints — expensive, limit tightly */
  ai: { limit: 20, windowSeconds: 60 } satisfies RateLimitConfig,
  /** Auth endpoints — prevent brute force */
  auth: { limit: 10, windowSeconds: 60 } satisfies RateLimitConfig,
  /** Payment endpoints */
  payment: { limit: 15, windowSeconds: 60 } satisfies RateLimitConfig,
  /** General API endpoints */
  general: { limit: 60, windowSeconds: 60 } satisfies RateLimitConfig,
  /** Admin endpoints */
  admin: { limit: 30, windowSeconds: 60 } satisfies RateLimitConfig,
  /** Email endpoints */
  email: { limit: 5, windowSeconds: 60 } satisfies RateLimitConfig,
} as const;
