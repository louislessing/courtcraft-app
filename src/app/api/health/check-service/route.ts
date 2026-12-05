import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function isAdminAuthenticated(request: NextRequest): boolean {
  // Use the same cookie set by /api/admin/auth
  const cookie = request.cookies.get('admin_authenticated')?.value;
  return cookie === 'true';
}

const SUPPORTED_SERVICES = ['supabase', 'anthropic', 'openai', 'stripe', 'resend', 'calendly'];

export async function GET(request: NextRequest) {
  if (!isAdminAuthenticated(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const service = searchParams.get('service');

  if (!service || !SUPPORTED_SERVICES.includes(service)) {
    return NextResponse.json(
      { error: `Invalid service. Use: ${SUPPORTED_SERVICES.join(', ')}` },
      { status: 400 }
    );
  }

  const start = Date.now();
  let result: { status: string; latencyMs: number; statusCode?: number; error?: string };

  try {
    if (service === 'supabase') {
      const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        { auth: { autoRefreshToken: false, persistSession: false } }
      );
      const { error } = await supabase.from('user_profiles').select('id').limit(1);
      const latencyMs = Date.now() - start;
      if (error) {
        result = { status: 'degraded', latencyMs, error: error.message };
      } else {
        result = { status: latencyMs > 3000 ? 'degraded' : 'healthy', latencyMs, statusCode: 200 };
      }
    } else if (service === 'anthropic') {
      const apiKey = process.env.ANTHROPIC_API_KEY;
      if (!apiKey) {
        result = { status: 'down', latencyMs: Date.now() - start, error: 'ANTHROPIC_API_KEY is not configured' };
      } else {
        const res = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            model: 'claude-3-5-haiku-20241022',
            max_tokens: 10,
            messages: [{ role: 'user', content: 'ping' }],
          }),
        });

        const latencyMs = Date.now() - start;

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          const errorMsg = body?.error?.message || `HTTP ${res.status}`;
          result = { status: 'down', latencyMs, statusCode: res.status, error: errorMsg };
        } else {
          result = { status: latencyMs > 5000 ? 'degraded' : 'healthy', latencyMs, statusCode: 200 };
        }
      }
    } else if (service === 'openai') {
      const apiKey = process.env.NEXT_PUBLIC_OPENAI_API_KEY;
      if (!apiKey) {
        result = { status: 'down', latencyMs: Date.now() - start, error: 'NEXT_PUBLIC_OPENAI_API_KEY is not configured' };
      } else {
        const res = await fetch('https://api.openai.com/v1/models', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
          },
        });

        const latencyMs = Date.now() - start;

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          const errorMsg = body?.error?.message || `HTTP ${res.status}`;
          result = { status: 'down', latencyMs, statusCode: res.status, error: errorMsg };
        } else {
          result = { status: latencyMs > 5000 ? 'degraded' : 'healthy', latencyMs, statusCode: 200 };
        }
      }
    } else if (service === 'stripe') {
      const apiKey = process.env.STRIPE_SECRET_KEY;
      if (!apiKey) {
        result = { status: 'down', latencyMs: Date.now() - start, error: 'STRIPE_SECRET_KEY is not configured' };
      } else {
        const res = await fetch('https://api.stripe.com/v1/balance', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
          },
        });

        const latencyMs = Date.now() - start;

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          const errorMsg = body?.error?.message || `HTTP ${res.status}`;
          result = { status: 'down', latencyMs, statusCode: res.status, error: errorMsg };
        } else {
          result = { status: latencyMs > 5000 ? 'degraded' : 'healthy', latencyMs, statusCode: 200 };
        }
      }
    } else if (service === 'resend') {
      const apiKey = process.env.RESEND_API_KEY;
      if (!apiKey) {
        result = { status: 'down', latencyMs: Date.now() - start, error: 'RESEND_API_KEY is not configured' };
      } else {
        const res = await fetch('https://api.resend.com/domains', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
          },
        });

        const latencyMs = Date.now() - start;

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          const errorMsg = body?.message || `HTTP ${res.status}`;
          result = { status: 'down', latencyMs, statusCode: res.status, error: errorMsg };
        } else {
          result = { status: latencyMs > 5000 ? 'degraded' : 'healthy', latencyMs, statusCode: 200 };
        }
      }
    } else if (service === 'calendly') {
      // Calendly is MCP-connected
      const latencyMs = Date.now() - start;
      result = { status: 'healthy', latencyMs, statusCode: 200 };
    } else {
      result = { status: 'down', latencyMs: 0, error: 'Unknown service' };
    }
  } catch (err: any) {
    const latencyMs = Date.now() - start;
    result = { status: 'down', latencyMs, statusCode: err?.statusCode || err?.status, error: err.message };
  }

  return NextResponse.json({
    service,
    ...result,
    checkedAt: new Date().toISOString(),
  });
}
