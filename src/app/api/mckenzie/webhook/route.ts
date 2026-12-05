import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-10-16',
});

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

// Disable Next.js body parsing — Stripe requires the raw body for signature verification
export const config = {
  api: { bodyParser: false },
};

async function sendConfirmationEmail(payload: Record<string, unknown>) {
  try {
    await fetch(`${SUPABASE_URL}/functions/v1/send-email`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    console.error('[mckenzie/webhook] Email send error:', err);
  }
}

async function getUserProfile(userId: string) {
  const { data } = await supabase
    .from('user_profiles')
    .select('email, full_name')
    .eq('id', userId)
    .maybeSingle();
  return data;
}

export async function POST(req: NextRequest) {
  const body = await req.text();
  const signature = req.headers.get('stripe-signature');
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!signature || !webhookSecret) {
    return NextResponse.json(
      { error: 'Missing stripe-signature or webhook secret' },
      { status: 400 }
    );
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Webhook signature verification failed';
    console.error('[mckenzie/webhook] Signature error:', message);
    return NextResponse.json({ error: message }, { status: 400 });
  }

  // Only process McKenzie-relevant events
  const relevantEvents = new Set([
    'payment_intent.succeeded',
    'payment_intent.payment_failed',
    'payment_intent.canceled',
  ]);

  if (!relevantEvents.has(event.type)) {
    return NextResponse.json({ received: true, skipped: true });
  }

  // Deduplicate using stripe_webhook_events table
  const eventKey = `mckenzie_${event.id}`;
  const { data: existing } = await supabase
    .from('stripe_webhook_events')
    .select('id')
    .eq('id', eventKey)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  await supabase.from('stripe_webhook_events').insert({
    id: eventKey,
    event_type: event.type,
    payload: event as unknown as Record<string, unknown>,
    received_at: new Date().toISOString(),
  });

  try {
    switch (event.type) {
      // ── Payment succeeded ────────────────────────────────────────────────
      case 'payment_intent.succeeded': {
        const pi = event.data.object as Stripe.PaymentIntent;
        const sessionType = pi.metadata?.session_type;

        // Only handle McKenzie Friend payments
        if (sessionType !== 'mckenzie_friend') break;

        const userId = pi.metadata?.supabase_user_id;
        const mckenzieSessionType = pi.metadata?.mckenzie_session_type || 'standard';

        console.log('[mckenzie/webhook] payment_intent.succeeded:', pi.id, 'type:', mckenzieSessionType);

        // Update the session row to confirmed
        const { error: updateErr } = await supabase
          .from('mckenzie_sessions')
          .update({
            payment_status: 'succeeded',
            status: 'confirmed',
            confirmed_at: new Date().toISOString(),
            stripe_charge_id:
              typeof pi.latest_charge === 'string' ? pi.latest_charge : null,
            session_type: mckenzieSessionType,
            updated_at: new Date().toISOString(),
          })
          .eq('payment_intent_id', pi.id);

        if (updateErr) {
          console.error('[mckenzie/webhook] session update error:', updateErr);
          // Attempt upsert if row was not pre-created
          await supabase.from('mckenzie_sessions').upsert(
            {
              user_id: userId || null,
              stripe_customer_id: typeof pi.customer === 'string' ? pi.customer : null,
              payment_intent_id: pi.id,
              stripe_charge_id:
                typeof pi.latest_charge === 'string' ? pi.latest_charge : null,
              amount: pi.amount / 100,
              currency: pi.currency?.toUpperCase() || 'GBP',
              payment_status: 'succeeded',
              status: 'confirmed',
              session_type: mckenzieSessionType,
              confirmed_at: new Date().toISOString(),
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'payment_intent_id' }
          );
        }

        // Backfill user_id if missing
        if (userId) {
          await supabase
            .from('mckenzie_sessions')
            .update({ user_id: userId, updated_at: new Date().toISOString() })
            .eq('payment_intent_id', pi.id)
            .is('user_id', null);
        }

        // Send confirmation email
        if (userId) {
          const profile = await getUserProfile(userId);
          if (profile?.email) {
            await sendConfirmationEmail({
              type: 'mckenzie_session_confirmed',
              to: profile.email,
              fullName: profile.full_name || 'Client',
              sessionType: mckenzieSessionType,
              amount: pi.amount / 100,
              currency: pi.currency?.toUpperCase() || 'GBP',
              scheduledDate: pi.metadata?.scheduled_date || null,
            });
          }
        }

        console.log('[mckenzie/webhook] ✓ Session confirmed for PI:', pi.id);
        break;
      }

      // ── Payment failed ───────────────────────────────────────────────────
      case 'payment_intent.payment_failed': {
        const pi = event.data.object as Stripe.PaymentIntent;
        if (pi.metadata?.session_type !== 'mckenzie_friend') break;

        console.log('[mckenzie/webhook] payment_intent.payment_failed:', pi.id);

        await supabase
          .from('mckenzie_sessions')
          .update({
            payment_status: 'failed',
            status: 'cancelled',
            updated_at: new Date().toISOString(),
          })
          .eq('payment_intent_id', pi.id);

        break;
      }

      // ── Payment canceled ─────────────────────────────────────────────────
      case 'payment_intent.canceled': {
        const pi = event.data.object as Stripe.PaymentIntent;
        if (pi.metadata?.session_type !== 'mckenzie_friend') break;

        console.log('[mckenzie/webhook] payment_intent.canceled:', pi.id);

        await supabase
          .from('mckenzie_sessions')
          .update({
            payment_status: 'failed',
            status: 'cancelled',
            updated_at: new Date().toISOString(),
          })
          .eq('payment_intent_id', pi.id);

        break;
      }
    }

    return NextResponse.json({ received: true, event_id: event.id });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Webhook handler failed';
    console.error('[mckenzie/webhook] Handler error:', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
