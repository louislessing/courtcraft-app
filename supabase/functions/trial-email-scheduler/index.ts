import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')!;
const SITE_URL = Deno.env.get('NEXT_PUBLIC_SITE_URL') || 'https://courtcraftadvocate.com';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function sendEmail(to: string, subject: string, html: string) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from: 'CourtCraft Advocate <support@courtcraftadvocate.com>',
      to: [to],
      subject,
      html,
    }),
  });
  if (!res.ok) {
    const err = await res.text();
    console.error(`[trial-email-scheduler] Email send failed to ${to}:`, err);
  }
}

function day4Email(fullName: string): string {
  return `
    <div style="font-family: sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a;">
      <div style="background: linear-gradient(135deg, #1a3560, #234a85); padding: 32px; border-radius: 12px 12px 0 0;">
        <h1 style="color: #c9a84c; font-size: 22px; margin: 0 0 8px;">3 days left in your trial — are you court-ready?</h1>
        <p style="color: rgba(255,255,255,0.7); font-size: 14px; margin: 0;">CourtCraft Advocate</p>
      </div>
      <div style="background: #ffffff; padding: 32px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 12px 12px;">
        <p style="color: #475569;">Hi ${fullName},</p>
        <p style="color: #475569; line-height: 1.6;">Your 7-day free trial is 4 days in — which means you have <strong>3 days left</strong> to explore every CourtCraft tool before your trial ends.</p>
        <p style="color: #475569; line-height: 1.6;">Here are the two tools that make the biggest difference before a hearing:</p>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin: 20px 0;">
          <p style="margin: 0 0 12px; font-weight: 700; color: #0f172a;">📄 Document Builder</p>
          <p style="margin: 0 0 16px; color: #64748b; font-size: 14px;">Create court-ready position statements, witness statements, and C100 applications in minutes.</p>
          <p style="margin: 0 0 12px; font-weight: 700; color: #0f172a;">🤖 AI Legal Agent</p>
          <p style="margin: 0; color: #64748b; font-size: 14px;">Ask any family law question and get case-specific guidance based on your documents.</p>
        </div>
        <a href="${SITE_URL}/dashboard" style="display: inline-block; background: #c9a84c; color: #0f172a; font-weight: 700; padding: 14px 28px; border-radius: 10px; text-decoration: none; margin: 8px 0;">Open My Dashboard →</a>
        <p style="color: #475569; line-height: 1.6; margin-top: 20px;">Subscribe now to keep your access after your trial ends — just <strong>£45/month</strong>, cancel anytime.</p>
        <a href="${SITE_URL}/pricing" style="display: inline-block; background: #1a3560; color: #ffffff; font-weight: 700; padding: 12px 24px; border-radius: 10px; text-decoration: none;">Subscribe Now — £45/month</a>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
        <p style="color: #94a3b8; font-size: 12px;">CourtCraft Advocate · <a href="${SITE_URL}" style="color: #c9a84c;">courtcraftadvocate.com</a></p>
      </div>
    </div>
  `;
}

function day7Email(fullName: string): string {
  return `
    <div style="font-family: sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a;">
      <div style="background: linear-gradient(135deg, #7f1d1d, #991b1b); padding: 32px; border-radius: 12px 12px 0 0;">
        <h1 style="color: #fca5a5; font-size: 22px; margin: 0 0 8px;">Your CourtCraft trial expires tomorrow — don&apos;t lose your work</h1>
        <p style="color: rgba(255,255,255,0.7); font-size: 14px; margin: 0;">CourtCraft Advocate</p>
      </div>
      <div style="background: #ffffff; padding: 32px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 12px 12px;">
        <p style="color: #475569;">Hi ${fullName},</p>
        <p style="color: #475569; line-height: 1.6;">Your 7-day free trial ends in <strong>24 hours</strong>. After that, you will lose access to your dashboard, documents, and all 18 AI tools.</p>
        <p style="color: #475569; line-height: 1.6;">Subscribe for <strong>£45/month</strong> and keep every document you&apos;ve built — plus continued full access to every CourtCraft tool.</p>
        <a href="${SITE_URL}/pricing" style="display: inline-block; background: #c9a84c; color: #0f172a; font-weight: 700; padding: 16px 32px; border-radius: 10px; text-decoration: none; font-size: 16px; margin: 16px 0;">Subscribe for £45/month →</a>
        <p style="color: #64748b; font-size: 13px;">No commitment · Cancel anytime · All your documents preserved</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
        <p style="color: #94a3b8; font-size: 12px;">CourtCraft Advocate · <a href="${SITE_URL}" style="color: #c9a84c;">courtcraftadvocate.com</a></p>
      </div>
    </div>
  `;
}

serve(async (_req) => {
  try {
    const now = new Date();

    // Email 2 — Day 4 nudge: users whose trial started 4 days ago (±1 hour window)
    const day4Start = new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000 - 60 * 60 * 1000);
    const day4End = new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000 + 60 * 60 * 1000);

    const { data: day4Users } = await supabase
      .from('user_profiles')
      .select('id, email, full_name, trial_start_date')
      .eq('subscription_status', 'trial')
      .gte('trial_start_date', day4Start.toISOString())
      .lte('trial_start_date', day4End.toISOString());

    for (const user of day4Users || []) {
      if (!user.email) continue;
      await sendEmail(
        user.email,
        '3 days left in your trial — are you court-ready?',
        day4Email(user.full_name || 'there')
      );
      console.log(`[trial-email-scheduler] Day 4 email sent to ${user.email}`);
    }

    // Email 3 — Day 7 expiry warning: trial ends in ~24 hours (±1 hour window)
    const day7Start = new Date(now.getTime() + 23 * 60 * 60 * 1000);
    const day7End = new Date(now.getTime() + 25 * 60 * 60 * 1000);

    const { data: day7Users } = await supabase
      .from('user_profiles')
      .select('id, email, full_name, trial_end_date')
      .eq('subscription_status', 'trial')
      .gte('trial_end_date', day7Start.toISOString())
      .lte('trial_end_date', day7End.toISOString());

    for (const user of day7Users || []) {
      if (!user.email) continue;
      await sendEmail(
        user.email,
        "Your CourtCraft trial expires tomorrow — don't lose your work",
        day7Email(user.full_name || 'there')
      );
      console.log(`[trial-email-scheduler] Day 7 email sent to ${user.email}`);
    }

    return new Response(
      JSON.stringify({ success: true, day4Count: day4Users?.length || 0, day7Count: day7Users?.length || 0 }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('[trial-email-scheduler] Error:', err);
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
});
