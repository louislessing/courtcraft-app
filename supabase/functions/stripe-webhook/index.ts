// supabase/functions/stripe-webhook/index.ts
// Handles Stripe webhook events and syncs subscription status to Supabase
// @ts-nocheck
import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@14.21.0?target=deno";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

async function sendTransactionalEmail(payload: Record<string, unknown>) {
  try {
    await fetch(`${SUPABASE_URL}/functions/v1/send-email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    console.error("[stripe-webhook] Email send error:", err);
  }
}

serve(async (req: Request) => {
  const signature = req.headers.get("stripe-signature");
  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");

  if (!signature || !webhookSecret) {
    console.error("[stripe-webhook] Missing signature or webhook secret");
    return new Response(JSON.stringify({ error: "Missing signature" }), { status: 400 });
  }

  let event: Stripe.Event;

  try {
    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, {
      apiVersion: "2023-10-16",
    });

    const body = await req.text();
    event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Webhook signature verification failed";
    console.error("[stripe-webhook] Signature error:", message);
    return new Response(JSON.stringify({ error: message }), { status: 400 });
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  // Deduplicate: skip if already processed
  const { data: existing } = await supabase
    .from("stripe_webhook_events")
    .select("id")
    .eq("id", event.id)
    .maybeSingle();

  if (existing) {
    return new Response(JSON.stringify({ received: true, duplicate: true }), { status: 200 });
  }

  // Record the event
  await supabase.from("stripe_webhook_events").insert({
    id: event.id,
    event_type: event.type,
    payload: event as unknown as Record<string, unknown>,
    received_at: new Date().toISOString(),
  });

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.metadata?.supabase_user_id;
        const customerId = session.customer as string;
        const subscriptionId = session.subscription as string;
        const currency = session.currency?.toUpperCase() || "GBP";
        const amount = session.amount_total ? session.amount_total / 100 : 35;

        if (!userId) {
          console.error("[stripe-webhook] No supabase_user_id in session metadata");
          break;
        }

        await supabase.from("subscriptions").upsert({
          user_id: userId,
          stripe_subscription_id: subscriptionId,
          stripe_customer_id: customerId,
          status: "active",
          payment_status: "paid",
          currency,
          amount,
          current_period_start: new Date().toISOString(),
          current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          plan: "monthly",
          updated_at: new Date().toISOString(),
        }, { onConflict: "stripe_subscription_id" });

        await supabase
          .from("user_profiles")
          .update({
            stripe_customer_id: customerId,
            subscription_status: "active",
            updated_at: new Date().toISOString(),
          })
          .eq("id", userId);

        // Send checkout confirmation email
        const { data: profile } = await supabase
          .from("user_profiles")
          .select("email, full_name")
          .eq("id", userId)
          .maybeSingle();

        if (profile?.email) {
          await sendTransactionalEmail({
            type: "payment_confirmation",
            to: profile.email,
            fullName: profile.full_name || "Subscriber",
            currency,
            amount,
          });
        }

        break;
      }

      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        const userId = subscription.metadata?.supabase_user_id;

        const statusMap: Record<string, string> = {
          active: "active",
          past_due: "past_due",
          canceled: "canceled",
          unpaid: "unpaid",
          trialing: "trialing",
          incomplete: "incomplete",
          incomplete_expired: "canceled",
          paused: "paused",
        };

        const mappedStatus = statusMap[subscription.status] || subscription.status;
        const periodEnd = new Date(subscription.current_period_end * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

        await supabase
          .from("subscriptions")
          .update({
            status: mappedStatus,
            cancel_at_period_end: subscription.cancel_at_period_end,
            current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
            current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("stripe_subscription_id", subscription.id);

        if (userId) {
          await supabase
            .from("user_profiles")
            .update({
              subscription_status: mappedStatus,
              updated_at: new Date().toISOString(),
            })
            .eq("id", userId);

          // Send subscription updated email
          const { data: profile } = await supabase
            .from("user_profiles")
            .select("email, full_name")
            .eq("id", userId)
            .maybeSingle();

          if (profile?.email) {
            await sendTransactionalEmail({
              type: "subscription_updated",
              to: profile.email,
              fullName: profile.full_name || "Subscriber",
              newStatus: mappedStatus,
              cancelAtPeriodEnd: subscription.cancel_at_period_end,
              periodEnd,
            });
          }
        }

        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        const userId = subscription.metadata?.supabase_user_id;

        await supabase
          .from("subscriptions")
          .update({
            status: "canceled",
            cancel_at_period_end: false,
            updated_at: new Date().toISOString(),
          })
          .eq("stripe_subscription_id", subscription.id);

        if (userId) {
          await supabase
            .from("user_profiles")
            .update({
              subscription_status: "canceled",
              updated_at: new Date().toISOString(),
            })
            .eq("id", userId);

          // Send subscription cancelled email
          const { data: profile } = await supabase
            .from("user_profiles")
            .select("email, full_name")
            .eq("id", userId)
            .maybeSingle();

          if (profile?.email) {
            await sendTransactionalEmail({
              type: "subscription_canceled",
              to: profile.email,
              fullName: profile.full_name || "Subscriber",
            });
          }
        }

        break;
      }

      case "invoice.payment_succeeded": {
        const invoice = event.data.object as Stripe.Invoice;
        const subscriptionId = invoice.subscription as string;
        const customerId = invoice.customer as string;
        const currency = invoice.currency?.toUpperCase() || "GBP";
        const amount = invoice.amount_paid / 100;
        const periodStart = invoice.period_start
          ? new Date(invoice.period_start * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
          : undefined;
        const periodEnd = invoice.period_end
          ? new Date(invoice.period_end * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
          : undefined;

        if (subscriptionId) {
          await supabase
            .from("subscriptions")
            .update({
              status: "active",
              payment_status: "paid",
              stripe_invoice_id: invoice.id,
              stripe_charge_id: invoice.charge as string || null,
              updated_at: new Date().toISOString(),
            })
            .eq("stripe_subscription_id", subscriptionId);
        }

        // Record payment
        if (invoice.payment_intent) {
          const { data: existingPayment } = await supabase
            .from("payments")
            .select("id")
            .eq("stripe_payment_intent_id", invoice.payment_intent as string)
            .maybeSingle();

          if (!existingPayment) {
            const { data: customerRecord } = await supabase
              .from("stripe_customers")
              .select("user_id")
              .eq("stripe_customer_id", customerId)
              .maybeSingle();

            if (customerRecord?.user_id) {
              await supabase.from("payments").insert({
                user_id: customerRecord.user_id,
                stripe_payment_intent_id: invoice.payment_intent as string,
                stripe_customer_id: customerId,
                stripe_invoice_id: invoice.id,
                stripe_charge_id: invoice.charge as string || null,
                stripe_status: "succeeded",
                currency,
                amount: invoice.amount_paid,
                receipt_url: invoice.hosted_invoice_url || null,
                metadata: { subscription_id: subscriptionId },
              });
            }
          }
        }

        // Send renewal invoice email (only for subscription renewals, not first checkout)
        if ((invoice as any).billing_reason === "subscription_cycle") {
          const { data: profile } = await supabase
            .from("user_profiles")
            .select("email, full_name")
            .eq("stripe_customer_id", customerId)
            .maybeSingle();

          if (profile?.email) {
            await sendTransactionalEmail({
              type: "invoice_confirmation",
              to: profile.email,
              fullName: profile.full_name || "Subscriber",
              currency,
              amount,
              periodStart,
              periodEnd,
            });
          }
        }

        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const subscriptionId = invoice.subscription as string;
        const customerId = invoice.customer as string;
        const failureReason = (invoice as any).last_payment_error?.message || undefined;

        if (subscriptionId) {
          await supabase
            .from("subscriptions")
            .update({
              status: "past_due",
              payment_status: "failed",
              updated_at: new Date().toISOString(),
            })
            .eq("stripe_subscription_id", subscriptionId);
        }

        // Send payment failed email
        const { data: profile } = await supabase
          .from("user_profiles")
          .select("email, full_name")
          .eq("stripe_customer_id", customerId)
          .maybeSingle();

        if (profile?.email) {
          await sendTransactionalEmail({
            type: "payment_failed",
            to: profile.email,
            fullName: profile.full_name || "Subscriber",
            failureReason,
          });
        }

        break;
      }

      default:
        console.log(`[stripe-webhook] Unhandled event type: ${event.type}`);
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Webhook handler failed";
    console.error("[stripe-webhook] Handler error:", message);
    return new Response(JSON.stringify({ error: message }), { status: 500 });
  }
});
