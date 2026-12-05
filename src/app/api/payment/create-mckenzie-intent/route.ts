import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createClient } from '@/lib/supabase/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-10-16',
});

const adminSupabase = createServiceClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      scheduledDate,
      sessionNotes,
      currency = 'gbp',
    } = body;

    // Require authentication
    const supabase = await createClient();
    const { data: { user }, error: authErr } = await supabase.auth.getUser();
    if (authErr || !user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const userId = user.id;

    // Fetch user profile for email / name
    const { data: profile } = await adminSupabase
      .from('user_profiles')
      .select('email, full_name, stripe_customer_id')
      .eq('id', userId)
      .maybeSingle();

    const email = profile?.email || user.email || '';
    const fullName = profile?.full_name || email;

    // Amount: £50 / $65 / €60 etc.
    const amountMap: Record<string, number> = {
      gbp: 5000,
      usd: 6500,
      eur: 6000,
      cad: 8800,
      aud: 9800,
      nzd: 10800,
    };
    const cur = currency.toLowerCase();
    const amount = amountMap[cur] ?? 5000;

    // Look up or create Stripe customer
    let stripeCustomerId = profile?.stripe_customer_id || null;
    if (!stripeCustomerId) {
      const customer = await stripe.customers.create({
        email,
        name: fullName,
        metadata: { supabase_user_id: userId },
      });
      stripeCustomerId = customer.id;
      await adminSupabase
        .from('user_profiles')
        .update({ stripe_customer_id: stripeCustomerId, updated_at: new Date().toISOString() })
        .eq('id', userId);
    }

    // Create PaymentIntent
    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency: cur,
      customer: stripeCustomerId,
      receipt_email: email,
      metadata: {
        supabase_user_id: userId,
        session_type: 'mckenzie_friend',
        scheduled_date: scheduledDate || '',
      },
      description: 'CourtCraft McKenzie Friend Session',
    });

    // Insert mckenzie_session row immediately so we can track it
    const { error: insertErr } = await adminSupabase
      .from('mckenzie_sessions')
      .insert({
        user_id: userId,
        stripe_customer_id: stripeCustomerId,
        payment_intent_id: paymentIntent.id,
        amount: amount / 100,
        currency: cur.toUpperCase(),
        payment_status: 'pending',
        status: 'pending_payment',
        scheduled_date: scheduledDate || null,
        session_notes: sessionNotes || null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });

    if (insertErr) {
      console.error('[create-mckenzie-intent] insert error:', insertErr);
      // Non-fatal — the webhook will upsert on success
    }

    return NextResponse.json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create payment intent';
    console.error('[create-mckenzie-intent]', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
