import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createClient as createServiceClient } from '@supabase/supabase-js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-10-16',
});

const adminSupabase = createServiceClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

// Pricing per session type per currency (in smallest currency unit)
const SESSION_PRICES: Record<string, Record<string, number>> = {
  standard:           { gbp: 5000,  usd: 6500,  eur: 6000,  cad: 8800,  aud: 9800,  nzd: 10800 },
  document_review:    { gbp: 7500,  usd: 9500,  eur: 8800,  cad: 12800, aud: 14500, nzd: 15800 },
  urgent:             { gbp: 9500,  usd: 12000, eur: 11000, cad: 16500, aud: 18500, nzd: 20000 },
  statement_drafting: { gbp: 12000, usd: 15500, eur: 14000, cad: 21000, aud: 23500, nzd: 25500 },
};

const SESSION_LABELS: Record<string, string> = {
  standard:           'Standard Session',
  document_review:    'Document Review',
  urgent:             'Urgent / Same-Day',
  statement_drafting: 'Statement Drafting',
};

const ALLOWED_CURRENCIES = ['gbp', 'usd', 'eur', 'cad', 'aud', 'nzd'] as const;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const {
      sessionType = 'standard',
      scheduledDate,
      sessionNotes,
      currency = 'gbp',
      guestName,
      guestEmail,
    } = body as {
      sessionType?: string;
      scheduledDate?: string;
      sessionNotes?: string;
      currency?: string;
      guestName?: string;
      guestEmail?: string;
    };

    // Validate session type
    if (!sessionType || !SESSION_PRICES[sessionType]) {
      return NextResponse.json({ error: 'Invalid session type' }, { status: 400 });
    }

    const trimmedName = (guestName ?? '').trim();
    const trimmedEmail = (guestEmail ?? '').trim().toLowerCase();
    if (trimmedName.length < 2 || trimmedName.length > 120) {
      return NextResponse.json({ error: 'guestName is required (2–120 chars)' }, { status: 400 });
    }
    if (!EMAIL_RE.test(trimmedEmail)) {
      return NextResponse.json({ error: 'A valid guestEmail is required' }, { status: 400 });
    }
    if (typeof sessionNotes === 'string' && sessionNotes.length > 2000) {
      return NextResponse.json({ error: 'sessionNotes must be 2000 characters or fewer' }, { status: 400 });
    }

    const cur = String(currency).toLowerCase();
    if (!ALLOWED_CURRENCIES.includes(cur as (typeof ALLOWED_CURRENCIES)[number])) {
      return NextResponse.json({ error: 'Unsupported currency' }, { status: 400 });
    }

    // ── Duplicate session check (Part 3.2) ──────────────────────────────────
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data: existingSession } = await adminSupabase
      .from('mckenzie_sessions')
      .select('id')
      .eq('guest_email', trimmedEmail)
      .gte('created_at', twentyFourHoursAgo)
      .maybeSingle();

    let duplicateWarning: string | undefined;
    if (existingSession) {
      duplicateWarning = 'You already have a session booked. Check your confirmation email.';
      // Log duplicate flag
      await adminSupabase.from('duplicate_flags').insert({
        flag_type: 'duplicate_payment',
        details: { email: trimmedEmail, session_type: sessionType, reason: 'duplicate_session_within_24h' },
      }).catch(() => {});
    }

    // ── PAID PATH: standard Stripe flow ─────────────────────────────────────
    const currencyPrices = SESSION_PRICES[sessionType];
    const amount = currencyPrices[cur] ?? currencyPrices['gbp'];

    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency: cur,
      receipt_email: trimmedEmail || undefined,
      description: `CourtCraft McKenzie Friend — ${SESSION_LABELS[sessionType] ?? sessionType}`,
      metadata: {
        guest_name: trimmedName,
        guest_email: trimmedEmail,
        session_type: 'mckenzie_friend',
        mckenzie_session_type: sessionType,
        scheduled_date: scheduledDate || '',
      },
    });

    // ── Stripe duplicate payment fingerprint check ───────────────────────────
    // Check for recent PaymentIntents with same email within 5 minutes
    try {
      const fiveMinutesAgo = Math.floor((Date.now() - 5 * 60 * 1000) / 1000);
      const recentIntents = await stripe.paymentIntents.list({
        limit: 10,
        created: { gte: fiveMinutesAgo },
      });
      const duplicateIntent = recentIntents.data.find(
        (pi) =>
          pi.id !== paymentIntent.id &&
          pi.metadata?.guest_email === trimmedEmail &&
          pi.status !== 'canceled'
      );
      if (duplicateIntent) {
        // Cancel the new intent and return error
        await stripe.paymentIntents.cancel(paymentIntent.id).catch(() => {});
        await adminSupabase.from('duplicate_flags').insert({
          flag_type: 'duplicate_payment',
          details: { email: trimmedEmail, original_intent: duplicateIntent.id, new_intent: paymentIntent.id },
        }).catch(() => {});
        return NextResponse.json({
          error: 'A duplicate payment was detected. Please contact support if you believe this is an error.',
        }, { status: 409 });
      }
    } catch {
      // Non-fatal — proceed with payment
    }

    // Insert mckenzie_session row (pending payment) — best effort
    try {
      await adminSupabase
        .from('mckenzie_sessions')
        .insert({
          payment_intent_id: paymentIntent.id,
          guest_email: trimmedEmail,
          guest_name: trimmedName,
          amount: amount / 100,
          currency: cur.toUpperCase(),
          payment_status: 'pending',
          status: 'pending_payment',
          session_type: sessionType,
          scheduled_date: scheduledDate || null,
          session_notes: sessionNotes || null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
    } catch (dbErr) {
      // Non-fatal — webhook will upsert on success
      console.error('[mckenzie/create-session] DB insert error:', dbErr);
    }

    return NextResponse.json({
      free: false,
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      sessionType,
      amount: amount / 100,
      currency: cur,
      ...(duplicateWarning ? { warning: duplicateWarning } : {}),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create session';
    console.error('[mckenzie/create-session]', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
