/**
 * CourtCraft Advocate™ — Session Fingerprinting & Security Utilities
 * © 2024–2026 CourtCraft Advocate Ltd. All rights reserved.
 * Owner: CourtCraftAdvocate Ltd. Proprietary and confidential.
 *
 * Detects and logs unusual access patterns to protect platform IP.
 * Used server-side only — never exposed to the client.
 */

import { NextRequest } from 'next/server';

export interface SessionFingerprint {
  ip: string;
  userAgent: string;
  country: string | null;
  timestamp: number;
  path: string;
  method: string;
  referer: string | null;
  acceptLanguage: string | null;
  fingerprint: string;
}

export interface AnomalyResult {
  isAnomalous: boolean;
  reasons: string[];
  riskScore: number;
}

// In-memory store for session tracking (per-process)
// In production, this would be backed by Redis/Supabase for cross-instance tracking
const sessionStore = new Map<string, { requests: number[]; paths: Set<string>; userAgents: Set<string> }>();

// Clean up old entries every 10 minutes
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const cutoff = Date.now() - 10 * 60 * 1000;
    sessionStore.forEach((entry, key) => {
      entry.requests = entry.requests.filter((t) => t > cutoff);
      if (entry.requests.length === 0) sessionStore.delete(key);
    });
  }, 10 * 60 * 1000);
}

/**
 * Extract client IP from request headers.
 */
export function extractIp(request: NextRequest): string {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  );
}

/**
 * Build a session fingerprint from the incoming request.
 */
export function buildFingerprint(request: NextRequest): SessionFingerprint {
  const ip = extractIp(request);
  const userAgent = request.headers.get('user-agent') || 'unknown';
  const country = request.headers.get('x-vercel-ip-country') || null;
  const referer = request.headers.get('referer') || null;
  const acceptLanguage = request.headers.get('accept-language') || null;
  const path = request.nextUrl.pathname;
  const method = request.method;
  const timestamp = Date.now();

  // Simple fingerprint hash (non-cryptographic, for grouping)
  const raw = `${ip}:${userAgent}:${country}`;
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    hash = (hash << 5) - hash + raw.charCodeAt(i);
    hash |= 0;
  }
  const fingerprint = Math.abs(hash).toString(36);

  return { ip, userAgent, country, timestamp, path, method, referer, acceptLanguage, fingerprint };
}

/**
 * Known bot/scraper user-agent patterns.
 */
const BOT_PATTERNS = [
  /bot/i, /crawler/i, /spider/i, /scraper/i, /python-requests/i, /curl/i, /wget/i,
  /axios/i, /node-fetch/i, /go-http/i, /java\//i, /okhttp/i, /scrapy/i,
  /phantomjs/i, /selenium/i, /puppeteer/i, /playwright/i, /headless/i,
  /ccbot/i, /gptbot/i, /google-extended/i, /anthropic-ai/i, /cohere-ai/i,
  /perplexitybot/i, /bytespider/i, /semrushbot/i, /ahrefsbot/i, /mj12bot/i,
];

/**
 * Detect anomalous access patterns that may indicate scraping or systematic extraction.
 */
export function detectAnomalies(fp: SessionFingerprint): AnomalyResult {
  const reasons: string[] = [];
  let riskScore = 0;

  // 1. Known bot user-agent
  if (BOT_PATTERNS.some((p) => p.test(fp.userAgent))) {
    reasons.push('Known bot/scraper user-agent detected');
    riskScore += 40;
  }

  // 2. Missing user-agent (highly suspicious)
  if (!fp.userAgent || fp.userAgent === 'unknown') {
    reasons.push('Missing user-agent header');
    riskScore += 30;
  }

  // 3. Track request frequency per IP
  const now = Date.now();
  const windowMs = 60 * 1000; // 1 minute
  const entry = sessionStore.get(fp.ip) || { requests: [], paths: new Set<string>(), userAgents: new Set<string>() };

  entry.requests = entry.requests.filter((t) => t > now - windowMs);
  entry.requests.push(now);
  entry.paths.add(fp.path);
  entry.userAgents.add(fp.userAgent);
  sessionStore.set(fp.ip, entry);

  // High request frequency
  if (entry.requests.length > 60) {
    reasons.push(`High request frequency: ${entry.requests.length} requests/min`);
    riskScore += 35;
  } else if (entry.requests.length > 30) {
    reasons.push(`Elevated request frequency: ${entry.requests.length} requests/min`);
    riskScore += 15;
  }

  // Broad path scanning (many different paths from same IP)
  if (entry.paths.size > 20) {
    reasons.push(`Broad path scanning: ${entry.paths.size} unique paths`);
    riskScore += 25;
  }

  // Multiple user-agents from same IP (UA rotation)
  if (entry.userAgents.size > 3) {
    reasons.push(`User-agent rotation detected: ${entry.userAgents.size} different UAs`);
    riskScore += 30;
  }

  // 4. No referer on API requests (direct API hammering)
  if (fp.path.startsWith('/api/') && !fp.referer) {
    riskScore += 5; // Low weight — legitimate API calls often lack referer
  }

  return {
    isAnomalous: riskScore >= 40,
    reasons,
    riskScore,
  };
}

/**
 * Log a security event (server-side only).
 * In production, this would write to Supabase security_logs table.
 */
export function logSecurityEvent(
  event: 'anomaly_detected' | 'rate_limited' | 'bot_blocked' | 'scraper_blocked',
  fp: SessionFingerprint,
  anomaly: AnomalyResult,
  extra?: Record<string, unknown>
): void {
  if (process.env.NODE_ENV === 'production') {
    // Structured log for production monitoring
    console.warn(
      JSON.stringify({
        event,
        timestamp: new Date(fp.timestamp).toISOString(),
        ip: fp.ip,
        fingerprint: fp.fingerprint,
        path: fp.path,
        method: fp.method,
        country: fp.country,
        riskScore: anomaly.riskScore,
        reasons: anomaly.reasons,
        userAgent: fp.userAgent.slice(0, 200),
        ...extra,
      })
    );
  } else {
    console.warn(`[Security] ${event} | IP: ${fp.ip} | Score: ${anomaly.riskScore} | Reasons: ${anomaly.reasons.join(', ')}`);
  }
}
