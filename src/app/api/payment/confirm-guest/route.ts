import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-10-16',
});

const currencySymbols: Record<string, string> = {
  gbp: '£', usd: '$', eur: '€', cad: 'C$', aud: 'A$', nzd: 'NZ$',
};

const currencyAmounts: Record<string, number> = {
  gbp: 35, usd: 32, eur: 30, cad: 44, aud: 49, nzd: 54,
};

/**
 * Retrieves a Stripe checkout session and returns guest registration details
 * if this was a guest (pre-payment) checkout. Used by the payment success page
 * to create the Supabase account only after payment is confirmed.
 */
export async function POST(req: NextRequest) {
  try {
    const { sessionId } = await req.json();

    if (!sessionId) {
      return NextResponse.json({ error: 'sessionId is required' }, { status: 400 });
    }

    let session: Stripe.Checkout.Session;
    try {
      session = await stripe.checkout.sessions.retrieve(sessionId);
    } catch (err) {
      console.error('[confirm-guest] Stripe session retrieval failed:', err);
      return NextResponse.json({ isGuestCheckout: false });
    }

    // Not a guest checkout — return false so the success page uses the normal flow
    if (session.metadata?.is_guest_checkout !== 'true') {
      return NextResponse.json({ isGuestCheckout: false });
    }

    // Verify payment was actually completed
    if (session.payment_status !== 'paid' || session.status !== 'complete') {
      return NextResponse.json({ isGuestCheckout: true, paymentComplete: false });
    }

    const currency = (session.metadata?.guest_currency || 'gbp').toLowerCase();
    const amount = session.amount_total ? session.amount_total / 100 : (currencyAmounts[currency] ?? 35);

    return NextResponse.json({
      isGuestCheckout: true,
      paymentComplete: true,
      registrationDetails: {
        email: session.metadata?.guest_email || '',
        password: session.metadata?.guest_password || '',
        fullName: session.metadata?.guest_full_name || '',
        country: session.metadata?.guest_country || 'GB',
        currency: (currencySymbols[currency] ? currency.toUpperCase() : 'GBP'),
        amount,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to confirm guest session';
    console.error('[confirm-guest]', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
