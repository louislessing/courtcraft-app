import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

function createServiceRoleClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function POST(request: NextRequest) {
  const steps: Array<{ step: string; status: 'ok' | 'fail' | 'skip'; detail?: string }> = [];

  // ── Step 1: Verify env vars are present ─────────────────────────────────
  const resendKey = process.env.RESEND_API_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  steps.push({
    step: 'ENV: RESEND_API_KEY',
    status: resendKey && !resendKey.includes('your-') ? 'ok' : 'fail',
    detail: resendKey
      ? resendKey.startsWith('re_')
        ? `Present — starts with re_ (${resendKey.slice(0, 8)}…)`
        : `Present but unexpected prefix: ${resendKey.slice(0, 8)}…`
      : 'Missing or placeholder',
  });

  steps.push({
    step: 'ENV: NEXT_PUBLIC_SUPABASE_URL',
    status: supabaseUrl && supabaseUrl.startsWith('https://') ? 'ok' : 'fail',
    detail: supabaseUrl ? `${supabaseUrl.slice(0, 30)}…` : 'Missing',
  });

  steps.push({
    step: 'ENV: SUPABASE_SERVICE_ROLE_KEY',
    status: serviceKey && !serviceKey.includes('your-') ? 'ok' : 'fail',
    detail: serviceKey ? `Present (${serviceKey.slice(0, 8)}…)` : 'Missing or placeholder',
  });

  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json({
      success: false,
      steps,
      summary: 'Cannot proceed — Supabase env vars missing.',
    });
  }

  // ── Step 2: Parse request body for target email ──────────────────────────
  let targetEmail = 'test@example.com';
  let emailType = 'email_verification';
  try {
    const body = await request.json().catch(() => ({}));
    if (body.email) targetEmail = body.email;
    if (body.type) emailType = body.type;
  } catch {
    // use defaults
  }

  steps.push({
    step: 'Target email',
    status: 'ok',
    detail: targetEmail,
  });

  // ── Step 3: Invoke the send-email edge function ──────────────────────────
  const adminSupabase = createServiceRoleClient();

  let invokePayload: Record<string, unknown> = {};

  if (emailType === 'email_verification') {
    invokePayload = {
      type: 'email_verification',
      to: targetEmail,
      fullName: 'Test User',
      verificationCode: '123456',
    };
  } else if (emailType === 'welcome') {
    invokePayload = {
      type: 'welcome',
      to: targetEmail,
      fullName: 'Test User',
      currency: 'GBP',
      amount: 35,
    };
  } else {
    invokePayload = {
      type: emailType,
      to: targetEmail,
      fullName: 'Test User',
    };
  }

  steps.push({
    step: 'Edge function payload',
    status: 'ok',
    detail: JSON.stringify(invokePayload),
  });

  let invokeError: unknown = null;
  let invokeData: unknown = null;

  try {
    const { data, error } = await adminSupabase.functions.invoke('send-email', {
      body: invokePayload,
    });
    invokeData = data;
    invokeError = error;
  } catch (err: unknown) {
    invokeError = err;
  }

  if (invokeError) {
    const errMsg =
      invokeError instanceof Error
        ? invokeError.message
        : typeof invokeError === 'object' && invokeError !== null
        ? JSON.stringify(invokeError)
        : String(invokeError);

    steps.push({
      step: 'Edge function invoke',
      status: 'fail',
      detail: errMsg,
    });

    return NextResponse.json({
      success: false,
      steps,
      summary: `Edge function invocation failed: ${errMsg}`,
    });
  }

  steps.push({
    step: 'Edge function invoke',
    status: 'ok',
    detail: invokeData ? JSON.stringify(invokeData).slice(0, 300) : 'No response body',
  });

  // ── Step 4: Check response for Resend message ID ─────────────────────────
  const responseStr = invokeData ? JSON.stringify(invokeData) : '';
  const hasMessageId =
    responseStr.includes('"id"') ||
    responseStr.includes('msg_') ||
    responseStr.includes('"messageId"');

  steps.push({
    step: 'Resend message ID in response',
    status: hasMessageId ? 'ok' : 'fail',
    detail: hasMessageId
      ? 'Resend returned a message ID — email accepted for delivery'
      : 'No message ID found — Resend may have rejected the request or returned an error',
  });

  // ── Step 5: Check for error field in edge function response ─────────────
  const hasError =
    responseStr.includes('"error"') ||
    responseStr.toLowerCase().includes('"statuscode":4') ||
    responseStr.toLowerCase().includes('"statuscode":5');

  steps.push({
    step: 'Error field in edge response',
    status: hasError ? 'fail' : 'ok',
    detail: hasError
      ? `Response contains error indicators: ${responseStr.slice(0, 200)}`
      : 'No error fields detected in response',
  });

  const allOk = steps.every((s) => s.status !== 'fail');

  return NextResponse.json({
    success: allOk,
    steps,
    summary: allOk
      ? `✅ Email pipeline healthy — ${emailType} email dispatched to ${targetEmail} via Resend`
      : `⚠️ Pipeline issues detected — review failed steps above`,
    rawResponse: invokeData,
  });
}

// GET: quick health check without sending an email
export async function GET() {
  const resendKey = process.env.RESEND_API_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  return NextResponse.json({
    checks: {
      RESEND_API_KEY: resendKey
        ? resendKey.startsWith('re_')
          ? `✅ Present (re_… prefix)`
          : `⚠️ Present but unexpected prefix`
        : '❌ Missing',
      NEXT_PUBLIC_SUPABASE_URL: supabaseUrl ? `✅ ${supabaseUrl.slice(0, 30)}…` : '❌ Missing',
      SUPABASE_SERVICE_ROLE_KEY: serviceKey ? '✅ Present' : '❌ Missing',
    },
    usage: {
      GET: 'Returns env var status only (no email sent)',
      POST: 'Runs full pipeline test. Body: { "email": "you@example.com", "type": "email_verification" | "welcome" }',
    },
  });
}
