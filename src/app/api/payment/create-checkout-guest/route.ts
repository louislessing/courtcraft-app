import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-10-16',
});

const currencyPriceMap: Record<string, number> = {
  gbp: 4500,
  usd: 3200,
  eur: 3000,
  cad: 4400,
  aud: 4900,
  nzd: 5400,
};

const ENV_PRICE_IDS: Record<string, string | undefined> = {
  gbp: process.env.STRIPE_PRICE_ID_GBP || 'price_1TdIVMPPvUk2QL46awXAFykB',
  usd: process.env.STRIPE_PRICE_ID_USD,
  eur: process.env.STRIPE_PRICE_ID_EUR,
  cad: process.env.STRIPE_PRICE_ID_CAD,
  aud: process.env.STRIPE_PRICE_ID_AUD,
  nzd: process.env.STRIPE_PRICE_ID_NZD,
};

const runtimePriceCache: Record<string, string> = {};

async function getOrCreatePriceId(currency: string): Promise<string> {
  const cur = currency.toLowerCase();
  if (ENV_PRICE_IDS[cur]) return ENV_PRICE_IDS[cur]!;
  if (runtimePriceCache[cur]) return runtimePriceCache[cur];

  try {
    const existingPrices = await stripe.prices.list({ currency: cur, active: true, type: 'recurring', limit: 10 });
    const match = existingPrices.data.find(
      (p) =>
        p.unit_amount === (currencyPriceMap[cur] ?? 4500) &&
        p.recurring?.interval === 'month' &&
        (p.product as any)?.metadata?.app === 'courtcraft'
    );
    if (match) { runtimePriceCache[cur] = match.id; return match.id; }
  } catch {}

  const price = await stripe.prices.create({
    unit_amount: currencyPriceMap[cur] ?? 4500,
    currency: cur,
    recurring: { interval: 'month' },
    product_data: { name: 'CourtCraft Advocate — Monthly Subscription', metadata: { app: 'courtcraft' } },
  });
  runtimePriceCache[cur] = price.id;
  return price.id;
}

/**
 * Guest checkout — creates a Stripe checkout session WITHOUT requiring an
 * existing Supabase user. The user's registration details are stored in
 * Stripe session metadata so the account can be created after payment.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, fullName, password, country, currency = 'gbp' } = body;

    if (!email || !password) {
      return NextResponse.json({ error: 'email and password are required' }, { status: 400 });
    }

    const customer = await stripe.customers.create({
      email,
      name: fullName || email,
      metadata: { pending_registration: 'true' },
    });

    const priceId = await getOrCreatePriceId(currency);
    // Use NEXT_PUBLIC_SITE_URL which is set to the correct running domain
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://courtcraftadvocate.com';

    const session = await stripe.checkout.sessions.create({
      customer: customer.id,
      payment_method_types: ['card'],
      line_items: [{ price: priceId, quantity: 1 }],
      mode: 'subscription',
      success_url: `${siteUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/register`,
      metadata: {
        guest_email: email,
        guest_full_name: fullName || '',
        guest_password: password,
        guest_country: country || 'GB',
        guest_currency: currency.toLowerCase(),
        is_guest_checkout: 'true',
      },
      subscription_data: {
        metadata: {
          guest_email: email,
          guest_full_name: fullName || '',
          guest_country: country || 'GB',
        },
      },
      allow_promotion_codes: true,
    });

    return NextResponse.json({ sessionId: session.id, url: session.url });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Checkout session creation failed';
    console.error('[create-checkout-guest]', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
