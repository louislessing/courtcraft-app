import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { rateLimit, getClientIp, RATE_LIMITS } from '@/lib/rateLimit';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const RESEND_API_KEY = process.env.RESEND_API_KEY!;
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://courtcraftadvocate.com';

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = rateLimit(`auth:password-reset:${ip}`, RATE_LIMITS.auth);
  if (!rl.success) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait before trying again.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } }
    );
  }

  try {
    const { email } = await request.json();
    if (!email) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 });
    }

    // Generate the Supabase password reset link
    const adminSupabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: linkData, error: linkError } = await adminSupabase.auth.admin.generateLink({
      type: 'recovery',
      email: email.trim().toLowerCase(),
      options: { redirectTo: `${SITE_URL}/reset-password` },
    });

    if (linkError) {
      // Don't reveal whether the email exists — always return success
      console.warn('[password-reset-email] generateLink error:', linkError.message);
      return NextResponse.json({ success: true });
    }

    const resetLink = linkData?.properties?.action_link;
    if (!resetLink) {
      return NextResponse.json({ success: true });
    }

    // Look up the user's name for personalisation
    const { data: profile } = await adminSupabase
      .from('user_profiles')
      .select('full_name')
      .eq('email', email.trim().toLowerCase())
      .maybeSingle();

    const fullName = profile?.full_name || 'there';

    const baseStyle = `
      font-family: Georgia, serif;
      background: #0a0f1e;
      color: #ffffff;
      padding: 40px;
      max-width: 600px;
      margin: 0 auto;
    `;
    const goldStyle = 'color: #c9a84c; font-weight: bold;';
    const btnStyle = `
      display: inline-block;
      background: linear-gradient(135deg, #c9a84c, #f0d080);
      color: #0a0f1e;
      padding: 14px 28px;
      border-radius: 12px;
      text-decoration: none;
      font-weight: bold;
      font-family: Georgia, serif;
      margin-top: 20px;
    `;

    const html = `
      <div style="${baseStyle}">
        <div style="border-bottom: 1px solid #c9a84c44; padding-bottom: 20px; margin-bottom: 24px;">
          <h1 style="${goldStyle} font-size: 22px; margin: 0 0 6px;">Reset Your Password</h1>
          <p style="color: #cccccc; font-size: 13px; margin: 0;">CourtCraft Advocate — Account Security</p>
        </div>

        <p style="color: #cccccc; line-height: 1.7; font-size: 14px;">
          Hi ${fullName}, we received a request to reset the password for your CourtCraft Advocate account.
        </p>

        <div style="background: #1a2035; border: 1px solid #c9a84c33; border-radius: 12px; padding: 20px; margin: 24px 0; text-align: center;">
          <p style="color: #888; font-size: 12px; margin: 0 0 16px; text-transform: uppercase; letter-spacing: 1px;">Click the button below to set a new password</p>
          <a href="${resetLink}" style="${btnStyle}">
            Reset My Password →
          </a>
          <p style="color: #666; font-size: 11px; margin: 16px 0 0;">This link expires in 1 hour</p>
        </div>

        <p style="color: #cccccc; line-height: 1.7; font-size: 13px;">
          If the button above doesn't work, copy and paste this link into your browser:
        </p>
        <p style="color: #c9a84c; font-size: 11px; word-break: break-all; margin: 8px 0 20px; line-height: 1.5;">
          ${resetLink}
        </p>

        <div style="background: #1a1a2e; border: 1px solid #ef444433; border-radius: 10px; padding: 16px; margin: 20px 0;">
          <p style="color: #ef4444; font-weight: bold; font-size: 12px; margin: 0 0 6px;">⚠️ Security Notice</p>
          <p style="color: #cccccc; font-size: 12px; margin: 0; line-height: 1.6;">
            If you did not request a password reset, please ignore this email. Your password will not be changed unless you click the link above. If you are concerned about your account security, please contact us immediately.
          </p>
        </div>

        <p style="color: #666; font-size: 11px; margin-top: 30px; line-height: 1.6; border-top: 1px solid #1a2035; padding-top: 16px;">
          CourtCraft Advocate — McKenzie Friend lay support services. Not regulated legal advice.<br/>
          courtcraftadvocate.com
        </p>
      </div>
    `;

    // Send via Resend directly from Next.js API route
    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'CourtCraft Advocate <noreply@courtcraftadvocate.com>',
        to: [email.trim().toLowerCase()],
        subject: '🔐 Reset Your CourtCraft Advocate Password',
        html,
      }),
    });

    if (!resendRes.ok) {
      const resendErr = await resendRes.json().catch(() => ({}));
      console.error('[password-reset-email] Resend error:', resendErr);
    }

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error('[password-reset-email] Error:', error);
    return NextResponse.json({ success: true }); // Always return success to prevent email enumeration
  }
}
