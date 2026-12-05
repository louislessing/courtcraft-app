import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const RESEND_API_KEY = process.env.RESEND_API_KEY!;
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://courtcraftadvocate.com';

export async function POST(request: NextRequest) {
  try {
    const { userId, email, fullName, currency = 'GBP', amount = 45 } = await request.json();

    if (!email) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 });
    }

    // If userId provided, try to get profile details
    let resolvedName = fullName || 'there';
    if (userId && !fullName) {
      const adminSupabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        { auth: { autoRefreshToken: false, persistSession: false } }
      );
      const { data: profile } = await adminSupabase
        .from('user_profiles')
        .select('full_name')
        .eq('id', userId)
        .maybeSingle();
      resolvedName = profile?.full_name || 'there';
    }

    const currencySymbols: Record<string, string> = { GBP: '£', USD: '$', CAD: 'C$', AUD: 'A$', NZD: 'NZ$', EUR: '€' };
    const sym = currencySymbols[currency.toUpperCase()] ?? '£';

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
        <div style="background: linear-gradient(135deg, #0d1f0d, #0f1629); border: 1px solid #4ade8044; border-radius: 16px; padding: 24px; margin-bottom: 24px; text-align: center;">
          <p style="color: #4ade80; font-size: 32px; margin: 0 0 8px;">🔓</p>
          <h1 style="color: #ffffff; font-size: 22px; font-weight: bold; margin: 0 0 6px;">Full Access Unlocked!</h1>
          <p style="color: #cccccc; font-size: 13px; margin: 0;">Your CourtCraft Advocate subscription is now active</p>
        </div>

        <p style="color: #cccccc; line-height: 1.7; font-size: 14px;">
          Hi ${resolvedName}, congratulations — your subscription is now active and you have full, unrestricted access to every tool in CourtCraft Advocate.
        </p>

        <div style="background: #1a2035; border: 1px solid #4ade8033; border-radius: 12px; padding: 20px; margin: 20px 0;">
          <p style="color: #4ade80; margin: 0 0 12px; font-weight: bold; font-size: 13px;">✅ What's Now Unlocked</p>
          <table style="width: 100%; border-collapse: collapse;">
            <tr><td style="color: #cccccc; font-size: 12px; padding: 5px 0;">🤖</td><td style="color: #cccccc; font-size: 12px; padding: 5px 0;">CourtCraft Core AI Agent — Unlimited questions</td></tr>
            <tr><td style="color: #cccccc; font-size: 12px; padding: 5px 0;">📄</td><td style="color: #cccccc; font-size: 12px; padding: 5px 0;">Document Builder — 57 family court templates</td></tr>
            <tr><td style="color: #cccccc; font-size: 12px; padding: 5px 0;">📁</td><td style="color: #cccccc; font-size: 12px; padding: 5px 0;">Case Management — Timeline, contacts, finance tracker</td></tr>
            <tr><td style="color: #cccccc; font-size: 12px; padding: 5px 0;">📅</td><td style="color: #cccccc; font-size: 12px; padding: 5px 0;">Court Date Calendar — Never miss a deadline</td></tr>
            <tr><td style="color: #cccccc; font-size: 12px; padding: 5px 0;">🔒</td><td style="color: #cccccc; font-size: 12px; padding: 5px 0;">Secure Vault — Encrypted document storage</td></tr>
            <tr><td style="color: #cccccc; font-size: 12px; padding: 5px 0;">💬</td><td style="color: #cccccc; font-size: 12px; padding: 5px 0;">Live Support Chat — 24/7 assistance</td></tr>
            <tr><td style="color: #cccccc; font-size: 12px; padding: 5px 0;">⚖️</td><td style="color: #cccccc; font-size: 12px; padding: 5px 0;">McKenzie Friend Booking — Expert lay support</td></tr>
          </table>
        </div>

        <div style="background: #1a2035; border: 1px solid #c9a84c22; border-radius: 12px; padding: 16px; margin-bottom: 20px; text-align: center;">
          <p style="color: #888; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; margin: 0 0 6px;">Your Subscription</p>
          <p style="color: #c9a84c; font-size: 24px; font-weight: bold; margin: 0;">${sym}${amount}<span style="color: #888; font-size: 14px; font-weight: normal;">/month</span></p>
          <p style="color: #666; font-size: 11px; margin: 6px 0 0;">Cancel anytime from your dashboard settings</p>
        </div>

        <a href="${SITE_URL}/dashboard" style="${btnStyle}">
          Go to Your Dashboard →
        </a>

        <p style="color: #888; font-size: 12px; margin-top: 24px; line-height: 1.6; border-top: 1px solid #1a2035; padding-top: 16px;">
          You can manage your subscription, update payment details, or cancel at any time from your dashboard settings. A full Stripe receipt has also been sent to your email.
        </p>
        <p style="color: #666; font-size: 11px; margin-top: 12px;">
          CourtCraft Advocate — McKenzie Friend lay support services. Not regulated legal advice.
        </p>
      </div>
    `;

    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'CourtCraft Advocate <noreply@courtcraftadvocate.com>',
        to: [email],
        subject: '🔓 Full Access Unlocked — CourtCraft Advocate Subscription Active',
        html,
      }),
    });

    if (!resendRes.ok) {
      const err = await resendRes.json().catch(() => ({}));
      console.error('[paywall-unlock] Resend error:', err);
      return NextResponse.json({ error: 'Email send failed' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error('[paywall-unlock] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
