import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { rateLimit, getClientIp, RATE_LIMITS } from '@/lib/rateLimit';

function createServiceRoleClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export async function POST(request: NextRequest) {
  // Rate limiting — prevent code brute force
  const ip = getClientIp(request);
  const rl = rateLimit(`auth:verify-code:${ip}`, RATE_LIMITS.auth);
  if (!rl.success) {
    return NextResponse.json(
      { error: 'Too many attempts. Please wait before trying again.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)),
        },
      }
    );
  }

  try {
    const { email, code } = await request.json();

    if (!email || !code) {
      return NextResponse.json({ error: 'Email and code are required' }, { status: 400 });
    }

    // Use service role client to bypass RLS for verification code operations
    const supabase = createServiceRoleClient();

    // Look up the verification code
    const { data: record, error: fetchError } = await supabase
      .from('email_verification_codes')
      .select('*')
      .eq('email', email)
      .eq('code', code.trim())
      .is('used_at', null)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (fetchError || !record) {
      return NextResponse.json(
        { error: 'Invalid or expired verification code. Please check the code and try again.' },
        { status: 400 }
      );
    }

    // Mark code as used
    const { error: markUsedError } = await supabase
      .from('email_verification_codes')
      .update({ used_at: new Date().toISOString() })
      .eq('id', record.id);

    if (markUsedError) {
      console.error('Failed to mark verification code as used:', markUsedError);
      // Non-fatal — continue with the flow
    }

    // If a user_profile already exists for this email, mark email as verified.
    // This handles cases where the profile was created before verification completed.
    try {
      const { error: profileUpdateError } = await supabase
        .from('user_profiles')
        .update({ email_verified: true })
        .eq('email', email);

      if (profileUpdateError) {
        // Profile may not exist yet (created during complete-signup) — this is fine
        console.warn('Could not update email_verified on profile (may not exist yet):', profileUpdateError.message);
      }
    } catch (profileErr) {
      console.warn('Profile email_verified update skipped:', profileErr);
    }

    return NextResponse.json({ success: true, verified: true });
  } catch (error: unknown) {
    console.error('Verify code error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
