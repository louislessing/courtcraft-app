import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';

// Force dynamic rendering — prevents Next.js from caching or pre-processing
// the request body, which would corrupt Stripe's raw body signature check.
export const dynamic = 'force-dynamic';
// Use Node.js runtime so the full Buffer/stream API is available for raw body reads.
export const runtime = 'nodejs';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-10-16',
});

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

async function sendTransactionalEmail(payload: Record<string, unknown>) {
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
    console.error('[webhook] Email send error:', err);
  }
}

async function sendNewSubscriptionAdminNotification(details: {
  email: string;
  fullName: string;
  customerId: string;
  subscriptionId: string;
  amount: number;
  currency: string;
  isGuest: boolean;
}) {
  try {
    const sym: Record<string, string> = { GBP: '£', USD: '$', CAD: 'C$', AUD: 'A$', EUR: '€' };
    const currencySymbol = sym[details.currency] ?? '£';
    const subscribedAt = new Date().toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: 'CourtCraft Advocate <noreply@courtcraftadvocate.com>',
        to: ['support@courtcraftadvocate.com'],
        subject: `New Subscription — ${details.fullName || details.email}`,
        html: `
          <div style="font-family: Georgia, serif; background: #0a0f1e; color: #ffffff; padding: 40px; max-width: 600px; margin: 0 auto;">
            <div style="border-bottom: 1px solid #c9a84c44; padding-bottom: 20px; margin-bottom: 24px;">
              <h1 style="color: #c9a84c; font-weight: bold; font-size: 20px; margin: 0 0 6px;">New Subscription Recorded</h1>
              <p style="color: #cccccc; font-size: 13px; margin: 0;">CourtCraft Advocate — Subscription Notification</p>
            </div>

            <div style="background: #1a2035; border: 1px solid #c9a84c33; border-radius: 12px; padding: 20px; margin-bottom: 24px;">
              <table style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td style="color: #888; font-size: 13px; padding: 6px 0; width: 160px;">Full Name</td>
                  <td style="color: #ffffff; font-size: 13px; font-weight: bold; padding: 6px 0;">${details.fullName || '—'}</td>
                </tr>
                <tr>
                  <td style="color: #888; font-size: 13px; padding: 6px 0;">Email Address</td>
                  <td style="color: #c9a84c; font-size: 13px; padding: 6px 0;">${details.email}</td>
                </tr>
                <tr>
                  <td style="color: #888; font-size: 13px; padding: 6px 0;">Subscription Amount</td>
                  <td style="color: #ffffff; font-size: 13px; padding: 6px 0;">${currencySymbol}${details.amount.toFixed(2)} / month</td>
                </tr>
                <tr>
                  <td style="color: #888; font-size: 13px; padding: 6px 0;">Currency</td>
                  <td style="color: #ffffff; font-size: 13px; padding: 6px 0;">${details.currency}</td>
                </tr>
                <tr>
                  <td style="color: #888; font-size: 13px; padding: 6px 0;">Stripe Customer ID</td>
                  <td style="color: #cccccc; font-size: 12px; padding: 6px 0; font-family: monospace;">${details.customerId}</td>
                </tr>
                <tr>
                  <td style="color: #888; font-size: 13px; padding: 6px 0;">Stripe Subscription ID</td>
                  <td style="color: #cccccc; font-size: 12px; padding: 6px 0; font-family: monospace;">${details.subscriptionId}</td>
                </tr>
                <tr>
                  <td style="color: #888; font-size: 13px; padding: 6px 0;">Account Type</td>
                  <td style="color: #ffffff; font-size: 13px; padding: 6px 0;">${details.isGuest ? 'Guest Checkout' : 'Registered User'}</td>
                </tr>
                <tr>
                  <td style="color: #888; font-size: 13px; padding: 6px 0;">Subscribed At</td>
                  <td style="color: #ffffff; font-size: 13px; padding: 6px 0;">${subscribedAt} (London)</td>
                </tr>
              </table>
            </div>

            <p style="color: #666; font-size: 11px; margin-top: 20px; line-height: 1.6; border-top: 1px solid #1a2035; padding-top: 16px;">
              This is an automated notification from CourtCraft Advocate. A new subscription has been activated via Stripe. Please review the Stripe dashboard for full payment details.
            </p>
          </div>
        `,
      }),
    });
  } catch (err) {
    console.error('[webhook] Admin notification email error:', err);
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

async function getUserByCustomerId(customerId: string) {
  const { data } = await supabase
    .from('user_profiles')
    .select('id, email, full_name')
    .eq('stripe_customer_id', customerId)
    .maybeSingle();
  return data;
}

export async function POST(req: NextRequest) {
  const body = await req.text();
  const signature = req.headers.get('stripe-signature');
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!signature || !webhookSecret) {
    console.error('[webhook] Missing stripe-signature header or STRIPE_WEBHOOK_SECRET env var');
    return NextResponse.json({ error: 'Missing signature or webhook secret' }, { status: 401 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Webhook signature verification failed';
    console.error('[webhook] Signature verification failed:', message);
    return NextResponse.json({ error: `Webhook signature verification failed: ${message}` }, { status: 401 });
  }

  // Deduplicate
  const { data: existing } = await supabase
    .from('stripe_webhook_events')
    .select('id')
    .eq('id', event.id)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  await supabase.from('stripe_webhook_events').insert({
    id: event.id,
    event_type: event.type,
    payload: event as unknown as Record<string, unknown>,
    received_at: new Date().toISOString(),
  });

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.metadata?.supabase_user_id;
        const customerId = session.customer as string;
        const subscriptionId = session.subscription as string;
        const currency = session.currency?.toUpperCase() || 'GBP';
        const amount = session.amount_total ? session.amount_total / 100 : 35;
        const isGuestCheckout = session.metadata?.is_guest_checkout === 'true';

        if (userId) {
          await supabase.from('subscriptions').upsert({
            user_id: userId,
            stripe_subscription_id: subscriptionId,
            stripe_customer_id: customerId,
            status: 'active',
            payment_status: 'paid',
            currency,
            amount,
            current_period_start: new Date().toISOString(),
            current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
            plan: 'monthly',
            updated_at: new Date().toISOString(),
          }, { onConflict: 'stripe_subscription_id' });

          await supabase
            .from('user_profiles')
            .update({
              stripe_customer_id: customerId,
              subscription_status: 'active',
              updated_at: new Date().toISOString(),
            })
            .eq('id', userId);

          // Send checkout confirmation email
          const profile = await getUserProfile(userId);
          if (profile?.email) {
            await sendTransactionalEmail({
              type: 'payment_confirmation',
              to: profile.email,
              fullName: profile.full_name || 'Subscriber',
              currency,
              amount,
            });

            // Notify support of new subscription
            await sendNewSubscriptionAdminNotification({
              email: profile.email,
              fullName: profile.full_name || '',
              customerId,
              subscriptionId,
              amount,
              currency,
              isGuest: false,
            });
          }
        } else if (isGuestCheckout) {
          // Guest checkout — Supabase user doesn't exist yet at webhook time.
          // Store the subscription record without a user_id so complete-signup
          // can claim it later. Also try to look up by email in case the account
          // was already created (e.g. webhook fires after success page).
          const guestEmail = session.metadata?.guest_email;

          // Try to find an existing user profile by email
          let guestUserId: string | null = null;
          if (guestEmail) {
            const { data: existingProfile } = await supabase
              .from('user_profiles')
              .select('id')
              .eq('email', guestEmail)
              .maybeSingle();
            guestUserId = existingProfile?.id || null;
          }

          // Upsert the subscription row — with user_id if we found the profile,
          // or without it so complete-signup can backfill it.
          const subRow: Record<string, unknown> = {
            stripe_subscription_id: subscriptionId,
            stripe_customer_id: customerId,
            status: 'active',
            payment_status: 'paid',
            currency,
            amount,
            current_period_start: new Date().toISOString(),
            current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
            plan: 'monthly',
            updated_at: new Date().toISOString(),
          };
          if (guestUserId) {
            subRow.user_id = guestUserId;
          }

          await supabase
            .from('subscriptions')
            .upsert(subRow, { onConflict: 'stripe_subscription_id' });

          // If we found the user, update their profile too
          if (guestUserId) {
            await supabase
              .from('user_profiles')
              .update({
                stripe_customer_id: customerId,
                subscription_status: 'active',
                email_verified: true,
                updated_at: new Date().toISOString(),
              })
              .eq('id', guestUserId);
          }

          // Notify support of new guest subscription
          if (guestEmail) {
            let guestFullName = '';
            if (guestUserId) {
              const guestProfile = await getUserProfile(guestUserId);
              guestFullName = guestProfile?.full_name || '';
            }
            await sendNewSubscriptionAdminNotification({
              email: guestEmail,
              fullName: guestFullName,
              customerId,
              subscriptionId,
              amount,
              currency,
              isGuest: true,
            });
          }

          console.log(`[webhook] Guest checkout subscription stored. user_id=${guestUserId || 'pending'}, email=${guestEmail}`);
        }
        break;
      }

      case 'customer.subscription.updated': {
        const subscription = event.data.object as Stripe.Subscription;
        const userId = subscription.metadata?.supabase_user_id;
        const statusMap: Record<string, string> = {
          active: 'active', past_due: 'past_due', canceled: 'canceled',
          unpaid: 'unpaid', trialing: 'trialing', incomplete: 'incomplete',
          incomplete_expired: 'canceled', paused: 'paused',
        };
        const mappedStatus = statusMap[subscription.status] || subscription.status;
        const periodEnd = new Date(subscription.current_period_end * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

        await supabase
          .from('subscriptions')
          .update({
            status: mappedStatus,
            cancel_at_period_end: subscription.cancel_at_period_end,
            current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
            current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq('stripe_subscription_id', subscription.id);

        if (userId) {
          // Set active regardless of prior trial/expired/cancelled state
          const profileStatus = mappedStatus === 'active' ? 'active' : mappedStatus;
          await supabase
            .from('user_profiles')
            .update({
              subscription_status: profileStatus,
              updated_at: new Date().toISOString(),
            })
            .eq('id', userId);

          const profile = await getUserProfile(userId);
          if (profile?.email) {
            await sendTransactionalEmail({
              type: 'subscription_updated',
              to: profile.email,
              fullName: profile.full_name || 'Subscriber',
              newStatus: mappedStatus,
              cancelAtPeriodEnd: subscription.cancel_at_period_end,
              periodEnd,
            });
          }
        } else {
          // Try to find user by customer ID
          const profileByCustomer = await getUserByCustomerId(subscription.customer as string);
          if (profileByCustomer?.id && mappedStatus === 'active') {
            await supabase
              .from('user_profiles')
              .update({ subscription_status: 'active', updated_at: new Date().toISOString() })
              .eq('id', profileByCustomer.id);
          }
        }
        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        const userId = subscription.metadata?.supabase_user_id;

        await supabase
          .from('subscriptions')
          .update({ status: 'canceled', updated_at: new Date().toISOString() })
          .eq('stripe_subscription_id', subscription.id);

        if (userId) {
          await supabase
            .from('user_profiles')
            .update({ subscription_status: 'cancelled', updated_at: new Date().toISOString() })
            .eq('id', userId);

          const profile = await getUserProfile(userId);
          if (profile?.email) {
            await sendTransactionalEmail({
              type: 'subscription_canceled',
              to: profile.email,
              fullName: profile.full_name || 'Subscriber',
            });
          }
        } else {
          // Try to find user by customer ID
          const profileByCustomer = await getUserByCustomerId(subscription.customer as string);
          if (profileByCustomer?.id) {
            await supabase
              .from('user_profiles')
              .update({ subscription_status: 'cancelled', updated_at: new Date().toISOString() })
              .eq('id', profileByCustomer.id);
          }
        }
        break;
      }

      case 'invoice.payment_succeeded': {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId = invoice.customer as string;
        const currency = invoice.currency?.toUpperCase() || 'GBP';
        const amount = invoice.amount_paid / 100;
        const periodStart = invoice.period_start
          ? new Date(invoice.period_start * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
          : undefined;
        const periodEnd = invoice.period_end
          ? new Date(invoice.period_end * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
          : undefined;

        if (invoice.subscription) {
          await supabase
            .from('subscriptions')
            .update({
              status: 'active',
              payment_status: 'paid',
              stripe_invoice_id: invoice.id,
              updated_at: new Date().toISOString(),
            })
            .eq('stripe_subscription_id', invoice.subscription as string);
        }

        // Send invoice confirmation email (only for renewals, not the first checkout which is handled above)
        if (invoice.billing_reason === 'subscription_cycle') {
          const profile = await getUserByCustomerId(customerId);
          if (profile?.email) {
            await sendTransactionalEmail({
              type: 'invoice_confirmation',
              to: profile.email,
              fullName: profile.full_name || 'Subscriber',
              currency,
              amount,
              periodStart,
              periodEnd,
            });
          }
        }
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId = invoice.customer as string;
        const failureReason = (invoice as any).last_payment_error?.message || undefined;

        if (invoice.subscription) {
          await supabase
            .from('subscriptions')
            .update({ status: 'past_due', payment_status: 'failed', updated_at: new Date().toISOString() })
            .eq('stripe_subscription_id', invoice.subscription as string);
        }

        // Send payment failed email
        const profile = await getUserByCustomerId(customerId);
        if (profile?.email) {
          await sendTransactionalEmail({
            type: 'payment_failed',
            to: profile.email,
            fullName: profile.full_name || 'Subscriber',
            failureReason,
          });
        }
        break;
      }

      // ── McKenzie Friend one-off payment ──────────────────────────────────
      case 'payment_intent.succeeded': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        const piUserId = paymentIntent.metadata?.supabase_user_id;
        const sessionType = paymentIntent.metadata?.session_type;

        // Only handle McKenzie Friend sessions
        if (sessionType !== 'mckenzie_friend') break;

        // Update the mckenzie_session row by payment_intent_id
        const { error: piUpdateErr } = await supabase
          .from('mckenzie_sessions')
          .update({
            payment_status: 'succeeded',
            status: 'confirmed',
            confirmed_at: new Date().toISOString(),
            stripe_charge_id: typeof paymentIntent.latest_charge === 'string'
              ? paymentIntent.latest_charge
              : null,
            updated_at: new Date().toISOString(),
          })
          .eq('payment_intent_id', paymentIntent.id);

        if (piUpdateErr) {
          console.error('[webhook] mckenzie_sessions update error:', piUpdateErr);
        }

        // If user_id was missing on the session row, backfill it now
        if (piUserId) {
          await supabase
            .from('mckenzie_sessions')
            .update({ user_id: piUserId, updated_at: new Date().toISOString() })
            .eq('payment_intent_id', paymentIntent.id)
            .is('user_id', null);
        }

        // Send confirmation email
        const resolvedUserId = piUserId;
        if (resolvedUserId) {
          const piProfile = await getUserProfile(resolvedUserId);
          if (piProfile?.email) {
            await sendTransactionalEmail({
              type: 'mckenzie_session_confirmed',
              to: piProfile.email,
              fullName: piProfile.full_name || 'Client',
              amount: paymentIntent.amount / 100,
              currency: paymentIntent.currency?.toUpperCase() || 'GBP',
            });
          }
        }
        break;
      }

      case 'payment_intent.payment_failed': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        const sessionType = paymentIntent.metadata?.session_type;

        if (sessionType !== 'mckenzie_friend') break;

        await supabase
          .from('mckenzie_sessions')
          .update({
            payment_status: 'failed',
            status: 'cancelled',
            updated_at: new Date().toISOString(),
          })
          .eq('payment_intent_id', paymentIntent.id);

        break;
      }
    }

    return NextResponse.json({ received: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Webhook handler failed';
    console.error('[webhook] Handler error:', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
