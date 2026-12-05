import { NextResponse } from 'next/server';

// ─────────────────────────────────────────────────────────────────────────────
// DISABLED — the 7-day free trial was removed from the platform at the client's
// request, so there are no trial countdowns to send. The endpoint is kept as a
// no-op so any existing scheduled cron pointing here does not 404. Stripe
// billing emails are handled separately by the Stripe webhook.
// ─────────────────────────────────────────────────────────────────────────────
export async function POST() {
  return NextResponse?.json({ success: true, disabled: true, processed: 0 });
}
