import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import Stripe from 'stripe';
import { rateLimit, getClientIp, RATE_LIMITS } from '@/lib/rateLimit';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-10-16',
});

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(req: NextRequest) {
  // Rate limiting
  const ip = getClientIp(req);
  const rl = rateLimit(`payment:confirm:${ip}`, RATE_LIMITS.payment);
  if (!rl.success) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait before trying again.' },
      {
        status: 429,
        headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) },
      }
    );
  }

  try {
    const { sessionId, userId } = await req.json();

    if (!sessionId || !userId) {
      return NextResponse.json({ error: 'sessionId and userId are required' }, { status: 400 });
    }

    // First check if subscription already exists in DB (webhook may have already fired)
    const { data: existingSub } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('user_id', userId)
      .in('status', ['active', 'trialing'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existingSub) {
      return NextResponse.json({
        status: 'active',
        subscription: {
          id: existingSub.id,
          status: existingSub.status,
          currentPeriodEnd: existingSub.current_period_end,
          plan: existingSub.plan,
          currency: existingSub.currency,
          amount: existingSub.amount,
        },
      });
    }

    // Webhook hasn't fired yet — verify directly with Stripe and activate immediately
    let session: Stripe.Checkout.Session;
    try {
      session = await stripe.checkout.sessions.retrieve(sessionId, {
        expand: ['subscription'],
      });
    } catch (stripeErr) {
      console.error('[payment/confirm] Stripe session retrieval failed:', stripeErr);
      return NextResponse.json({ status: 'pending', message: 'Unable to verify session' });
    }

    if (session.payment_status !== 'paid' || session.status !== 'complete') {
      return NextResponse.json({ status: 'pending', message: 'Payment not yet complete' });
    }

    // Payment is confirmed — write subscription to DB immediately
    const customerId = session.customer as string;
    const rawSubscriptionId = session.subscription;
    const subscriptionId =
      rawSubscriptionId && typeof rawSubscriptionId !== 'string'
        ? (rawSubscriptionId as Stripe.Subscription).id
        : (rawSubscriptionId as string | null) ?? null;

    const currency = session.currency?.toUpperCase() || 'GBP';
    const amount = session.amount_total ? session.amount_total / 100 : 35;

    // Get subscription period dates from Stripe if available
    let periodStart = new Date().toISOString();
    let periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    if (session.subscription && typeof session.subscription !== 'string') {
      const sub = session.subscription as Stripe.Subscription;
      periodStart = new Date(sub.current_period_start * 1000).toISOString();
      periodEnd = new Date(sub.current_period_end * 1000).toISOString();
    }

    // Build the subscription record. If stripe_subscription_id is null we
    // cannot use it as the conflict target — fall back to user_id conflict.
    const subscriptionRecord = {
      user_id: userId,
      stripe_subscription_id: subscriptionId,
      stripe_customer_id: customerId,
      status: 'active',
      payment_status: 'paid',
      currency,
      amount,
      current_period_start: periodStart,
      current_period_end: periodEnd,
      plan: 'monthly',
      updated_at: new Date().toISOString(),
    };

    if (subscriptionId) {
      // Preferred path: upsert on stripe_subscription_id
      const { error: upsertErr } = await supabase
        .from('subscriptions')
        .upsert(subscriptionRecord, { onConflict: 'stripe_subscription_id' });
      if (upsertErr) {
        console.error('[payment/confirm] subscriptions upsert error:', upsertErr);
      }
    } else {
      // Fallback: stripe_subscription_id not yet available — upsert on user_id
      const { error: upsertErr } = await supabase
        .from('subscriptions')
        .upsert(subscriptionRecord, { onConflict: 'user_id' });
      if (upsertErr) {
        // Last resort: plain insert
        const { error: insertErr } = await supabase.from('subscriptions').insert(subscriptionRecord);
        if (insertErr) {
          console.error('[payment/confirm] subscriptions insert error:', insertErr);
        }
      }
    }

    await supabase
      .from('user_profiles')
      .update({
        stripe_customer_id: customerId,
        subscription_status: 'active',
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId);

    return NextResponse.json({
      status: 'active',
      subscription: {
        status: 'active',
        currentPeriodEnd: periodEnd,
        plan: 'monthly',
        currency,
        amount,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Confirmation failed';
    console.error('[payment/confirm]', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
