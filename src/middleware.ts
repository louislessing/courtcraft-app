/**
 * CourtCraft Advocate™ — Middleware
 * Handles: auth protection, trial enforcement, admin auth, rate limiting,
 * session fingerprinting, bot/scraper blocking.
 */

import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { rateLimit, getClientIp, RATE_LIMITS } from '@/lib/rateLimit';
import { buildFingerprint, detectAnomalies, logSecurityEvent } from '@/lib/sessionFingerprint';
import { isDemoEmail } from '@/lib/demo-accounts';

const protectedPaths = [
  '/dashboard',
  '/case-management',
  '/document-builder',
  '/court-filing-tracker',
  '/profile',
  '/settings',
  '/subscription',
  '/case-intake',
  '/onboarding',
];

// Core product tools that require an active £45/month subscription (the paywall).
// Account-management pages (/subscription, /profile, /settings, /onboarding) are
// intentionally excluded so users can pay or manage their account.
const subscriptionGatedPaths = [
  '/dashboard',
  '/case-management',
  '/document-builder',
  '/court-filing-tracker',
  '/case-intake',
];

function isSubscriptionGatedPath(pathname: string): boolean {
  return subscriptionGatedPaths.some((p) => pathname.startsWith(p));
}
const ADMIN_SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || 'admin-session-courtcraft-2024';

function isProtectedPath(pathname: string): boolean {
  return protectedPaths.some((p) => pathname.startsWith(p));
}

function isAdminPath(pathname: string): boolean {
  return pathname.startsWith('/admin/dashboard') || pathname.startsWith('/admin/creative-studio') || pathname.startsWith('/admin/asset-gallery');
}

function getProjectRef(): string {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  return url.match(/https:\/\/([^.]+)\./)?.[1] ?? '';
}

function clearAuthCookies(response: NextResponse, request: NextRequest): void {
  const projectRef = getProjectRef();
  request.cookies.getAll().forEach(({ name }) => {
    if (name.startsWith('sb-') && (name.includes('-auth-token') || name.includes('-session'))) {
      response.cookies.set(name, '', { maxAge: 0, path: '/' });
    }
  });
  response.cookies.set(`sb-${projectRef}-auth-token`, '', { maxAge: 0, path: '/' });
  response.cookies.set(`sb-${projectRef}-auth-token-code-verifier`, '', { maxAge: 0, path: '/' });
}

function isTokenError(err: any): boolean {
  const msg: string = err?.message ?? '';
  const code: string = err?.code ?? '';
  return (
    msg.includes('Refresh Token Not Found') ||
    msg.includes('Invalid Refresh Token') ||
    msg.includes('refresh_token_not_found') ||
    msg.includes('InvalidJWTToken') ||
    msg.includes('Invalid JWT') ||
    msg.includes('invalid JWT') ||
    msg.includes('JWT expired') ||
    msg.includes('rate limit') ||
    code === 'refresh_token_not_found' ||
    code === 'invalid_refresh_token' ||
    code === 'bad_jwt' ||
    code === 'session_not_found' ||
    code === 'over_request_rate_limit'
  );
}

const BLOCKED_BOT_PATTERNS = [
  /CCBot/i, /GPTBot/i, /Google-Extended/i, /anthropic-ai/i, /cohere-ai/i,
  /PerplexityBot/i, /Bytespider/i, /SemrushBot/i, /AhrefsBot/i, /MJ12bot/i,
  /DotBot/i, /BLEXBot/i, /DataForSeoBot/i, /PetalBot/i,
  /scrapy/i, /python-requests/i, /wget\/\d/i,
];

function isBlockedBot(userAgent: string): boolean {
  return BLOCKED_BOT_PATTERNS.some((p) => p.test(userAgent));
}

function getRateLimitConfig(pathname: string) {
  if (pathname.startsWith('/api/ai/')) return RATE_LIMITS.ai;
  if (pathname.startsWith('/api/auth/')) return RATE_LIMITS.auth;
  if (pathname.startsWith('/api/payment/')) return RATE_LIMITS.payment;
  if (pathname.startsWith('/api/admin/')) return RATE_LIMITS.admin;
  if (pathname.startsWith('/api/email/')) return RATE_LIMITS.email;
  if (pathname.startsWith('/api/')) return RATE_LIMITS.general;
  return null;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const userAgent = request.headers.get('user-agent') || '';

  // ── 1. Block known AI training bots and scrapers ──
  if (isBlockedBot(userAgent)) {
    return new NextResponse('Access denied. Automated access is prohibited.', {
      status: 403,
      headers: { 'Content-Type': 'text/plain' },
    });
  }

  // ── 2. Session fingerprinting & anomaly detection ──
  if (pathname.startsWith('/api/') || isProtectedPath(pathname)) {
    try {
      const fp = buildFingerprint(request);
      const anomaly = detectAnomalies(fp);
      if (anomaly.isAnomalous) {
        logSecurityEvent('anomaly_detected', fp, anomaly);
        if (anomaly.riskScore >= 70) {
          logSecurityEvent('scraper_blocked', fp, anomaly);
          return new NextResponse(
            JSON.stringify({ error: 'Access temporarily restricted. Contact support@courtcraftadvocate.com if you believe this is an error.' }),
            { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': '60' } }
          );
        }
      }
    } catch {
      // Never let fingerprinting errors block legitimate requests
    }
  }

  // ── 3. Rate limiting on API routes ──
  if (pathname.startsWith('/api/')) {
    const rateLimitConfig = getRateLimitConfig(pathname);
    if (rateLimitConfig) {
      const ip = getClientIp(request as unknown as Request);
      const identifier = `${ip}:${pathname.split('/').slice(0, 4).join('/')}`;
      const result = rateLimit(identifier, rateLimitConfig);

      if (!result.success) {
        const fp = buildFingerprint(request);
        logSecurityEvent('rate_limited', fp, { isAnomalous: false, reasons: ['Rate limit exceeded'], riskScore: 50 });
        return new NextResponse(
          JSON.stringify({ error: 'Too many requests. Please slow down.', retryAfter: Math.ceil((result.resetAt - Date.now()) / 1000) }),
          {
            status: 429,
            headers: {
              'Content-Type': 'application/json',
              'X-RateLimit-Limit': String(result.limit),
              'X-RateLimit-Remaining': '0',
              'X-RateLimit-Reset': String(result.resetAt),
              'Retry-After': String(Math.ceil((result.resetAt - Date.now()) / 1000)),
            },
          }
        );
      }

      const response = NextResponse.next({ request });
      response.headers.set('X-RateLimit-Limit', String(result.limit));
      response.headers.set('X-RateLimit-Remaining', String(result.remaining));
      response.headers.set('X-RateLimit-Reset', String(result.resetAt));
      return response;
    }
    return NextResponse.next({ request });
  }

  // ── 4. Admin route protection ──
  if (isAdminPath(pathname)) {
    const adminAuth = request.cookies.get('admin_authenticated')?.value;
    if (adminAuth !== 'true') {
      const url = request.nextUrl.clone();
      url.pathname = '/admin/login';
      return NextResponse.redirect(url);
    }
    return NextResponse.next({ request });
  }

  // ── 5. Supabase auth protection for protected routes ──
  if (!isProtectedPath(pathname)) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            supabaseResponse.cookies.set(name, value, {
              ...options,
              sameSite: 'none',
              secure: true,
              httpOnly: false,
            });
          });
        },
      },
    }
  );

  let user = null;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      if (isTokenError(error)) {
        clearAuthCookies(supabaseResponse, request);
      }
    } else if (data.user) {
      user = data.user;
    }
  } catch (err: any) {
    if (isTokenError(err)) {
      clearAuthCookies(supabaseResponse, request);
    }
  }

  if (!user) {
    const url = request.nextUrl.clone();
    url.pathname = '/sign-in';
    const redirectResponse = NextResponse.redirect(url);
    supabaseResponse.cookies.getAll().forEach(({ name, value, ...options }) => {
      redirectResponse.cookies.set(name, value, options as any);
    });
    return redirectResponse;
  }

  // ── 6. Subscription paywall ──────────────────────────────────────────────
  // The core product tools require an active £45/month subscription. Users
  // without one are sent to /subscription (the checkout wall). There is no
  // free-trial concept — access is granted only once a subscription is active.
  // Demo accounts are always allowed so the product can be showcased without
  // payment. This check fails open on error so a transient DB issue can never
  // lock out paying customers.
  if (isSubscriptionGatedPath(pathname) && !isDemoEmail(user.email || '')) {
    try {
      const { data: profileRow } = await supabase
        .from('user_profiles')
        .select('subscription_status')
        .eq('id', user.id)
        .maybeSingle();

      const status = profileRow?.subscription_status;
      const hasAccess = status === 'active' || status === 'trialing';

      if (!hasAccess) {
        const url = request.nextUrl.clone();
        url.pathname = '/subscription';
        const redirectResponse = NextResponse.redirect(url);
        supabaseResponse.cookies.getAll().forEach(({ name, value, ...options }) => {
          redirectResponse.cookies.set(name, value, options as any);
        });
        return redirectResponse;
      }
    } catch {
      // Fail open — never block access due to a transient query error.
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
