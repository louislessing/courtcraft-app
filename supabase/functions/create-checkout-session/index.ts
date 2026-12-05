// supabase/functions/create-checkout-session/index.ts
// Creates a Stripe Checkout Session for subscription payments
// @ts-nocheck
import { serve } from "https://deno.land/std@0.192.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@14.21.0?target=deno";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, {
      apiVersion: "2023-10-16",
    });

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const body = await req.json();
    const { userId, email, fullName, currency = "gbp", priceId, successUrl, cancelUrl } = body;

    if (!userId || !email) {
      return new Response(
        JSON.stringify({ error: "userId and email are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Look up or create Stripe customer
    let stripeCustomerId: string | null = null;

    const { data: existingCustomer } = await supabase
      .from("stripe_customers")
      .select("stripe_customer_id")
      .eq("user_id", userId)
      .maybeSingle();

    if (existingCustomer?.stripe_customer_id) {
      stripeCustomerId = existingCustomer.stripe_customer_id;
      // Update customer details in Stripe
      await stripe.customers.update(stripeCustomerId, {
        email,
        name: fullName || email,
      });
    } else {
      // Create new Stripe customer
      const customer = await stripe.customers.create({
        email,
        name: fullName || email,
        metadata: { supabase_user_id: userId },
      });
      stripeCustomerId = customer.id;

      // Save to stripe_customers table
      await supabase.from("stripe_customers").upsert({
        user_id: userId,
        stripe_customer_id: stripeCustomerId,
        email,
        name: fullName || email,
        currency: currency.toLowerCase(),
        updated_at: new Date().toISOString(),
      }, { onConflict: "stripe_customer_id" });

      // Also update user_profiles
      await supabase
        .from("user_profiles")
        .update({ stripe_customer_id: stripeCustomerId })
        .eq("id", userId);
    }

    // Determine price — use provided priceId or derive from currency
    const currencyPriceMap: Record<string, number> = {
      gbp: 4500,
      usd: 3200,
      eur: 3000,
      cad: 4400,
      aud: 4900,
      nzd: 5400,
    };
    const unitAmount = currencyPriceMap[currency.toLowerCase()] ?? 4500;

    let resolvedPriceId = priceId;

    if (!resolvedPriceId) {
      // Create a price on-the-fly for the subscription
      const price = await stripe.prices.create({
        unit_amount: unitAmount,
        currency: currency.toLowerCase(),
        recurring: { interval: "month" },
        product_data: {
          name: "CourtCraft Advocate — Monthly Subscription",
          metadata: { app: "courtcraft" },
        },
      });
      resolvedPriceId = price.id;
    }

    const siteUrl = Deno.env.get("NEXT_PUBLIC_SITE_URL") || "https://courtcraft5759.builtwithrocket.new";

    // Create Stripe Checkout Session
    const session = await stripe.checkout.sessions.create({
      customer: stripeCustomerId,
      payment_method_types: ["card"],
      line_items: [
        {
          price: resolvedPriceId,
          quantity: 1,
        },
      ],
      mode: "subscription",
      success_url: successUrl || `${siteUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: cancelUrl || `${siteUrl}/payment/failure`,
      metadata: {
        supabase_user_id: userId,
        currency: currency.toLowerCase(),
      },
      subscription_data: {
        metadata: {
          supabase_user_id: userId,
        },
      },
      allow_promotion_codes: true,
    });

    return new Response(
      JSON.stringify({ sessionId: session.id, url: session.url }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Checkout session creation failed";
    console.error("[create-checkout-session]", message);
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
