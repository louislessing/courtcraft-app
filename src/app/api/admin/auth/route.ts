import { NextRequest, NextResponse } from 'next/server';
import { rateLimit, getClientIp, RATE_LIMITS } from '@/lib/rateLimit';

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'CourtCraftAdmin2024!';
const ADMIN_SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || 'admin-session-courtcraft-2024';

// ─── Super Agent token ────────────────────────────────────────────────────────
// The admin Super Agent runs on a Supabase Edge Function (*.supabase.co), a
// different origin that can NEVER receive the httpOnly `admin_authenticated`
// cookie. So on login we ALSO mint a short-scoped, JS-readable `sa_token` (an
// HS256 JWT) that the admin UI reads client-side and forwards to the edge
// function as a Bearer token. The edge function verifies it with the SAME
// ADMIN_SESSION_SECRET. This keeps ALL heavy work on Supabase with no dedicated
// app-domain auth endpoint. The master session cookie stays httpOnly.
function b64url(input: ArrayBuffer | Uint8Array | string): string {
  let bytes: Uint8Array;
  if (typeof input === 'string') bytes = new TextEncoder().encode(input);
  else if (input instanceof Uint8Array) bytes = input;
  else bytes = new Uint8Array(input);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function signSuperAgentToken(ttlSeconds: number): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const payload = { scope: 'super-agent', iat: now, exp: now + ttlSeconds };
  const data = `${b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${b64url(JSON.stringify(payload))}`;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(ADMIN_SESSION_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return `${data}.${b64url(sig)}`;
}

// Cookie attributes that work both for direct browser access AND inside
// cross-site preview iframes (rocket.new, Vercel preview, Stripe Checkout, etc).
//
// - SameSite=None + Secure  → allows the cookie to be sent in cross-site contexts.
// - Partitioned             → opts the cookie into CHIPS, so modern browsers
//                              with third-party cookies blocked still accept it,
//                              keyed by the top-level site of the iframe.
//
// `localhost` is treated as a secure context by all major browsers, so
// `Secure: true` is safe in development too — without it, SameSite=None is
// rejected entirely and the cookie is silently dropped.
const CROSS_SITE_COOKIE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  partitioned: true,
  path: '/',
};

export async function POST(request: NextRequest) {
  // Rate limiting — prevent brute force on admin login
  const ip = getClientIp(request);
  const rl = rateLimit(`admin:auth:${ip}`, RATE_LIMITS.auth);
  if (!rl.success) {
    return NextResponse.json(
      { error: 'Too many login attempts. Please wait before trying again.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)),
        },
      }
    );
  }

  try {
    const { password } = await request.json();

    if (!password) {
      return NextResponse.json({ error: 'Password required' }, { status: 400 });
    }

    if (password !== ADMIN_PASSWORD) {
      return NextResponse.json({ error: 'Invalid password. Access denied.' }, { status: 401 });
    }

    const response = NextResponse.json({ success: true });

    response.cookies.set('admin_authenticated', 'true', {
      ...CROSS_SITE_COOKIE,
      maxAge: 60 * 60 * 8, // 8 hours
    });

    // JS-readable so the client can forward it to the Supabase edge function.
    // Same lifetime as the session; scoped only to the Super Agent.
    const saToken = await signSuperAgentToken(60 * 60 * 8);
    response.cookies.set('sa_token', saToken, {
      ...CROSS_SITE_COOKIE,
      httpOnly: false,
      maxAge: 60 * 60 * 8, // 8 hours
    });

    return response;
  } catch {
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const cookie = request.cookies.get('admin_authenticated')?.value;
  if (cookie === 'true') {
    return NextResponse.json({ authenticated: true });
  }
  return NextResponse.json({ authenticated: false }, { status: 401 });
}

export async function DELETE() {
  const response = NextResponse.json({ success: true });
  // Must match the original cookie attributes (esp. Partitioned + SameSite=None)
  // or the browser will not delete the partitioned cookie set during login.
  response.cookies.set('admin_authenticated', '', {
    ...CROSS_SITE_COOKIE,
    maxAge: 0,
  });
  response.cookies.set('sa_token', '', {
    ...CROSS_SITE_COOKIE,
    httpOnly: false,
    maxAge: 0,
  });
  return response;
}
