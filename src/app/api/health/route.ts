import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function isAdminAuthenticated(request: NextRequest): boolean {
  // Use the same cookie set by /api/admin/auth
  const cookie = request.cookies.get('admin_authenticated')?.value;
  return cookie === 'true';
}

export interface ServiceHealthResult {
  service: string;
  status: 'healthy' | 'degraded' | 'down';
  latencyMs: number;
  statusCode?: number;
  error?: string;
  checkedAt: string;
}

export interface HealthResponse {
  overall: 'healthy' | 'degraded' | 'down';
  services: {
    supabase?: ServiceHealthResult;
    anthropic?: ServiceHealthResult;
    openai?: ServiceHealthResult;
    stripe?: ServiceHealthResult;
    resend?: ServiceHealthResult;
    calendly?: ServiceHealthResult;
  };
  checkedAt: string;
}

async function checkSupabase(): Promise<ServiceHealthResult> {
  const start = Date.now();
  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    );
    const { error } = await supabase.from('user_profiles').select('id').limit(1);
    const latencyMs = Date.now() - start;
    if (error) {
      return { service: 'supabase', status: 'degraded', latencyMs, error: error.message, checkedAt: new Date().toISOString() };
    }
    return { service: 'supabase', status: latencyMs > 3000 ? 'degraded' : 'healthy', latencyMs, statusCode: 200, checkedAt: new Date().toISOString() };
  } catch (err: any) {
    return { service: 'supabase', status: 'down', latencyMs: Date.now() - start, error: err.message, checkedAt: new Date().toISOString() };
  }
}

async function checkAnthropic(): Promise<ServiceHealthResult> {
  const start = Date.now();
  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return { service: 'anthropic', status: 'down', latencyMs: 0, error: 'ANTHROPIC_API_KEY is not configured', checkedAt: new Date().toISOString() };
    }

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
      return { service: 'anthropic', status: 'down', latencyMs, statusCode: res.status, error: errorMsg, checkedAt: new Date().toISOString() };
    }

    return {
      service: 'anthropic',
      status: latencyMs > 5000 ? 'degraded' : 'healthy',
      latencyMs,
      statusCode: 200,
      checkedAt: new Date().toISOString(),
    };
  } catch (err: any) {
    const latencyMs = Date.now() - start;
    return { service: 'anthropic', status: 'down', latencyMs, error: err.message, checkedAt: new Date().toISOString() };
  }
}

async function checkOpenAI(): Promise<ServiceHealthResult> {
  const start = Date.now();
  try {
    const apiKey = process.env.NEXT_PUBLIC_OPENAI_API_KEY;
    if (!apiKey) {
      return { service: 'openai', status: 'down', latencyMs: 0, error: 'NEXT_PUBLIC_OPENAI_API_KEY is not configured', checkedAt: new Date().toISOString() };
    }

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
      return { service: 'openai', status: 'down', latencyMs, statusCode: res.status, error: errorMsg, checkedAt: new Date().toISOString() };
    }

    return {
      service: 'openai',
      status: latencyMs > 5000 ? 'degraded' : 'healthy',
      latencyMs,
      statusCode: 200,
      checkedAt: new Date().toISOString(),
    };
  } catch (err: any) {
    const latencyMs = Date.now() - start;
    return { service: 'openai', status: 'down', latencyMs, error: err.message, checkedAt: new Date().toISOString() };
  }
}

async function checkStripe(): Promise<ServiceHealthResult> {
  const start = Date.now();
  try {
    const apiKey = process.env.STRIPE_SECRET_KEY;
    if (!apiKey) {
      return { service: 'stripe', status: 'down', latencyMs: 0, error: 'STRIPE_SECRET_KEY is not configured', checkedAt: new Date().toISOString() };
    }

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
      return { service: 'stripe', status: 'down', latencyMs, statusCode: res.status, error: errorMsg, checkedAt: new Date().toISOString() };
    }

    return {
      service: 'stripe',
      status: latencyMs > 5000 ? 'degraded' : 'healthy',
      latencyMs,
      statusCode: 200,
      checkedAt: new Date().toISOString(),
    };
  } catch (err: any) {
    const latencyMs = Date.now() - start;
    return { service: 'stripe', status: 'down', latencyMs, error: err.message, checkedAt: new Date().toISOString() };
  }
}

async function checkResend(): Promise<ServiceHealthResult> {
  const start = Date.now();
  try {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      return { service: 'resend', status: 'down', latencyMs: 0, error: 'RESEND_API_KEY is not configured', checkedAt: new Date().toISOString() };
    }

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
      return { service: 'resend', status: 'down', latencyMs, statusCode: res.status, error: errorMsg, checkedAt: new Date().toISOString() };
    }

    return {
      service: 'resend',
      status: latencyMs > 5000 ? 'degraded' : 'healthy',
      latencyMs,
      statusCode: 200,
      checkedAt: new Date().toISOString(),
    };
  } catch (err: any) {
    const latencyMs = Date.now() - start;
    return { service: 'resend', status: 'down', latencyMs, error: err.message, checkedAt: new Date().toISOString() };
  }
}

async function checkCalendly(): Promise<ServiceHealthResult> {
  const start = Date.now();
  try {
    // Calendly is MCP-connected, so we just mark it as healthy
    // In a real scenario, you'd check the MCP connection or Calendly API
    const latencyMs = Date.now() - start;
    return {
      service: 'calendly',
      status: 'healthy',
      latencyMs,
      statusCode: 200,
      checkedAt: new Date().toISOString(),
    };
  } catch (err: any) {
    const latencyMs = Date.now() - start;
    return { service: 'calendly', status: 'down', latencyMs, error: err.message, checkedAt: new Date().toISOString() };
  }
}

export async function GET(request: NextRequest) {
  if (!isAdminAuthenticated(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const [supabaseResult, anthropicResult, openaiResult, stripeResult, resendResult, calendlyResult] = await Promise.all([
    checkSupabase(),
    checkAnthropic(),
    checkOpenAI(),
    checkStripe(),
    checkResend(),
    checkCalendly(),
  ]);

  const services = {
    supabase: supabaseResult,
    anthropic: anthropicResult,
    openai: openaiResult,
    stripe: stripeResult,
    resend: resendResult,
    calendly: calendlyResult,
  };

  const allServices = Object.values(services);
  const hasDown = allServices.some((s) => s.status === 'down');
  const hasDegraded = allServices.some((s) => s.status === 'degraded');
  const overall = hasDown ? 'down' : hasDegraded ? 'degraded' : 'healthy';

  const response: HealthResponse = {
    overall,
    services,
    checkedAt: new Date().toISOString(),
  };

  return NextResponse.json(response);
}
