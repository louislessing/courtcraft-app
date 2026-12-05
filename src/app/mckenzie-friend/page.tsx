'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import type { Stripe, StripeCardElement } from '@stripe/stripe-js';
import Icon from '@/components/ui/AppIcon';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import TrustStatsSection from '@/app/homepage/components/TrustStatsSection';

// ── Calendly inline embed ────────────────────────────────────────────────────
// Time-slot booking only — payment (£50/hr etc.) is taken separately via Stripe
// below. This must point to a LIVE Calendly event on the louis-lessing account.
// The previous slug ("mckenzie-friend-session") no longer exists and returned a
// 404, which broke the booking step. Pointing at the live "1 Hour Meeting" event.
const CALENDLY_PAID_URL = 'https://calendly.com/louis-lessing/30min';

function CalendlyEmbed() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const existing = document.getElementById('calendly-script');
    if (!existing) {
      const script = document.createElement('script');
      script.id = 'calendly-script';
      script.src = 'https://assets.calendly.com/assets/external/widget.js';
      script.async = true;
      document.head.appendChild(script);
    }
  }, []);

  return (
    <div
      ref={containerRef}
      className="calendly-inline-widget w-full rounded-2xl overflow-hidden border border-gray-200"
      data-url={CALENDLY_PAID_URL}
      style={{ minWidth: '320px', height: '700px' }}
    />
  );
}

// ── Session Types ────────────────────────────────────────────────────────────
interface SessionType {
  id: string;
  label: string;
  description: string;
  icon: string;
  durationLabel: string;
  prices: Record<string, number>;
  priceLabels: Record<string, string>;
}

const SESSION_TYPES: SessionType[] = [
  {
    id: 'standard',
    label: 'Standard Session',
    description: 'General court support, hearing preparation, and procedural guidance.',
    icon: 'ScaleIcon',
    durationLabel: '1 hour',
    prices: { gbp: 5000, usd: 6500, eur: 6000, cad: 8800, aud: 9800, nzd: 10800 },
    priceLabels: { gbp: '£50', usd: '$65', eur: '€60', cad: 'CA$88', aud: 'AU$98', nzd: 'NZ$108' },
  },
  {
    id: 'document_review',
    label: 'Document Review',
    description: 'In-depth review of court documents, position statements, or evidence bundles.',
    icon: 'DocumentTextIcon',
    durationLabel: '1.5 hours',
    prices: { gbp: 7500, usd: 9500, eur: 8800, cad: 12800, aud: 14500, nzd: 15800 },
    priceLabels: { gbp: '£75', usd: '$95', eur: '€88', cad: 'CA$128', aud: 'AU$145', nzd: 'NZ$158' },
  },
  {
    id: 'urgent',
    label: 'Urgent / Same-Day',
    description: 'Priority support for urgent hearings or last-minute court preparation.',
    icon: 'BoltIcon',
    durationLabel: '1 hour',
    prices: { gbp: 9500, usd: 12000, eur: 11000, cad: 16500, aud: 18500, nzd: 20000 },
    priceLabels: { gbp: '£95', usd: '$120', eur: '€110', cad: 'CA$165', aud: 'AU$185', nzd: 'NZ$200' },
  },
  {
    id: 'statement_drafting',
    label: 'Statement Drafting',
    description: 'Assistance drafting or reviewing a witness statement or position statement.',
    icon: 'PencilSquareIcon',
    durationLabel: '2 hours',
    prices: { gbp: 12000, usd: 15500, eur: 14000, cad: 21000, aud: 23500, nzd: 25500 },
    priceLabels: { gbp: '£120', usd: '$155', eur: '€140', cad: 'CA$210', aud: 'AU$235', nzd: 'NZ$255' },
  },
];

const CURRENCY_LABELS: Record<string, string> = {
  gbp: 'GBP (£)',
  usd: 'USD ($)',
  eur: 'EUR (€)',
  cad: 'CAD (CA$)',
  aud: 'AUD (AU$)',
  nzd: 'NZD (NZ$)',
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function McKenzieFriendPage() {
  const cardRef = useRef<HTMLDivElement>(null);
  const stripeRef = useRef<Stripe | null>(null);
  const cardElementRef = useRef<StripeCardElement | null>(null);

  const [selectedType, setSelectedType] = useState<string>('standard');
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [sessionNotes, setSessionNotes] = useState('');
  const [currency, setCurrency] = useState('gbp');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [success, setSuccess] = useState(false);
  const [cardReady, setCardReady] = useState(false);

  // Mount Stripe card element on load
  useEffect(() => {
    if (!cardRef.current || cardElementRef.current) return;
    let mounted = true;
    loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!).then((stripe) => {
      if (!mounted || !stripe || !cardRef.current || cardElementRef.current) return;
      stripeRef.current = stripe;
      const elements = stripe.elements();
      const card = elements.create('card', {
        style: {
          base: {
            fontSize: '14px',
            color: '#0f172a',
            '::placeholder': { color: '#94a3b8' },
            fontFamily: 'inherit',
          },
        },
      });
      card.mount(cardRef.current);
      cardElementRef.current = card;
      setCardReady(true);
    });
    return () => {
      mounted = false;
      cardElementRef.current?.destroy();
      cardElementRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const activeSession = SESSION_TYPES.find((s) => s.id === selectedType) ?? SESSION_TYPES[0];
  const displayPrice = activeSession.priceLabels[currency] ?? activeSession.priceLabels['gbp'];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestName.trim()) { setError('Please enter your name.'); return; }
    if (!guestEmail.trim()) { setError('Please enter your email address.'); return; }
    if (!stripeRef.current || !cardElementRef.current) {
      setError('Card details are required. Please wait for the payment form to load.');
      return;
    }

    setLoading(true);
    setError('');
    setWarning('');

    try {
      const res = await fetch('/api/mckenzie/create-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionType: selectedType,
          sessionNotes,
          currency,
          guestName: guestName.trim(),
          guestEmail: guestEmail.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create session');

      if (data.warning) {
        setWarning(data.warning);
      }

      const { clientSecret } = data;
      const { error: stripeError, paymentIntent } = await stripeRef.current!.confirmCardPayment(
        clientSecret,
        { payment_method: { card: cardElementRef.current! } }
      );

      if (stripeError) throw new Error(stripeError.message);
      if (paymentIntent?.status === 'succeeded') {
        setSuccess(true);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Booking failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <Header />
        <main className="flex-1 flex items-center justify-center">
          <div className="text-center py-16 px-4 max-w-md mx-auto">
            <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
              <Icon name="CheckCircleIcon" size={32} className="text-green-600" />
            </div>
            <h2 className="font-display font-800 text-navy-900 mb-2" style={{ fontSize: 'clamp(1.4rem, 3vw, 2rem)', letterSpacing: '-0.03em' }}>
              Session Booked!
            </h2>
            <p className="text-navy-700/70 text-sm sm:text-base leading-relaxed mb-1">
              Your McKenzie Friend session has been confirmed.
            </p>
            <p className="text-navy-500/60 text-sm">A confirmation email is on its way.</p>
            <div className="flex flex-col sm:flex-row gap-3 mt-8 justify-center">
              <a href="/dashboard" className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-display font-700 text-sm bg-navy-900 text-white hover:bg-navy-800 transition-all">
                <Icon name="HomeIcon" size={16} className="text-gold-400" />
                Go to Dashboard
              </a>
              <a href="/" className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-display font-700 text-sm border border-navy-200 text-navy-700 hover:bg-navy-50 transition-all">
                <Icon name="ArrowLeftIcon" size={16} />
                Back to Home
              </a>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <Header />
      <TrustStatsSection />
      <main className="max-w-2xl mx-auto px-4 py-12 sm:py-16">
        {/* Page Header */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-6" style={{ background: 'rgba(201,168,76,0.10)', border: '1px solid rgba(201,168,76,0.40)' }}>
            <div className="w-1.5 h-1.5 rounded-full bg-gold-500" />
            <span className="label-tag text-gold-600 tracking-widest uppercase" style={{ fontSize: '9px' }}>McKenzie Friend Support</span>
          </div>
          <h1 className="font-display font-800 text-navy-900 mb-4" style={{ fontSize: 'clamp(1.8rem, 6vw, 3.5rem)', lineHeight: '1.08', letterSpacing: '-0.03em' }}>
            Book a McKenzie Friend
          </h1>
          <p className="text-navy-700/70 text-sm sm:text-base leading-relaxed max-w-md mx-auto">
            Professional lay support for your court proceedings. Choose your session type and price below, then complete payment to confirm.
          </p>
        </div>

        {/* Step 1 — Session Type Selection (shown FIRST, before email) */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(201,168,76,0.10)', border: '1px solid rgba(201,168,76,0.35)' }}>
              <span className="text-gold-600 text-xs font-mono font-700">1</span>
            </div>
            <p className="font-display font-700 text-navy-900 text-sm">Select Session Type &amp; Price</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SESSION_TYPES.map((type) => {
              const isActive = selectedType === type.id;
              return (
                <button
                  key={type.id}
                  type="button"
                  onClick={() => setSelectedType(type.id)}
                  className={`text-left p-4 rounded-2xl border transition-all duration-150 ${
                    isActive ? 'border-gold-500 bg-gold-100/30 ring-2 ring-gold-500/20' : 'border-navy-100/60 bg-white hover:border-gold-400/50 hover:bg-gold-100/20'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 ${isActive ? 'bg-navy-900' : 'bg-gold-100/60'}`}>
                      <Icon name={type.icon as any} size={15} className={isActive ? 'text-gold-400' : 'text-gold-600'} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span className="text-sm font-display font-700 text-navy-900 leading-tight">{type.label}</span>
                        <span className={`text-sm font-display font-700 flex-shrink-0 ${isActive ? 'text-gold-600' : 'text-navy-700/60'}`}>
                          {type.priceLabels[currency] ?? type.priceLabels['gbp']}
                        </span>
                      </div>
                      <p className="text-xs text-navy-700/60 leading-snug">{type.description}</p>
                      <span className="inline-flex items-center gap-1 mt-1.5 text-xs text-navy-500/50">
                        <Icon name="ClockIcon" size={11} className="text-gold-500/60" />
                        {type.durationLabel}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2 — Pick a time with Calendly */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(201,168,76,0.10)', border: '1px solid rgba(201,168,76,0.35)' }}>
              <span className="text-gold-600 text-xs font-mono font-700">2</span>
            </div>
            <p className="font-display font-700 text-navy-900 text-sm">Choose Your Session Time</p>
          </div>
          <CalendlyEmbed />
        </div>

        {/* Step 3 — Payment */}
        <div>
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(201,168,76,0.10)', border: '1px solid rgba(201,168,76,0.35)' }}>
              <span className="text-gold-600 text-xs font-mono font-700">3</span>
            </div>
            <p className="font-display font-700 text-navy-900 text-sm">Complete Payment</p>
          </div>

          <div className="surface-card p-7 sm:p-10">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Guest Name */}
              <div>
                <label className="label-tag text-navy-500 block mb-2" style={{ fontSize: '10px' }}>
                  YOUR NAME <span className="text-red-500">*</span>
                </label>
                <input type="text" value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="Full name" required className="input-light w-full" />
              </div>

              {/* Guest Email */}
              <div>
                <label className="label-tag text-navy-500 block mb-2" style={{ fontSize: '10px' }}>
                  EMAIL ADDRESS <span className="text-red-500">*</span>
                </label>
                <input type="email" value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} placeholder="you@example.com" required className="input-light w-full" />
                <p className="text-xs text-navy-500/50 mt-1">Confirmation email sent on payment.</p>
              </div>

              {/* Session Notes */}
              <div>
                <label className="label-tag text-navy-500 block mb-2" style={{ fontSize: '10px' }}>
                  SESSION NOTES <span className="text-navy-400/60 normal-case font-400 tracking-normal">(optional)</span>
                </label>
                <textarea value={sessionNotes} onChange={(e) => setSessionNotes(e.target.value)} rows={3} placeholder="Briefly describe what you need help with…" className="input-light w-full resize-none" />
              </div>

              {/* Currency */}
              <div>
                <label className="label-tag text-navy-500 block mb-2" style={{ fontSize: '10px' }}>CURRENCY</label>
                <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="input-light w-full">
                  {Object.entries(CURRENCY_LABELS).map(([code, label]) => (
                    <option key={code} value={code}>{label}</option>
                  ))}
                </select>
              </div>

              {/* Card Element */}
              <div>
                <label className="label-tag text-navy-500 block mb-2" style={{ fontSize: '10px' }}>CARD DETAILS</label>
                <div ref={cardRef} className="input-light w-full" style={{ minHeight: '44px', paddingTop: '12px', paddingBottom: '12px' }} />
                {!cardReady && <p className="text-xs text-navy-500/50 mt-1">Loading secure card form…</p>}
              </div>

              {/* Order Summary */}
              <div className="flex items-center justify-between px-4 py-3 rounded-xl" style={{ background: 'rgba(201,168,76,0.06)', border: '1px solid rgba(201,168,76,0.20)' }}>
                <div>
                  <p className="label-tag text-navy-500/60 mb-0.5" style={{ fontSize: '9px' }}>SESSION TOTAL</p>
                  <p className="font-display font-700 text-navy-900 text-sm">{activeSession.label}</p>
                </div>
                <p className="font-display font-800 text-gold-600" style={{ fontSize: 'clamp(1.2rem, 3vw, 1.5rem)' }}>{displayPrice}</p>
              </div>

              {warning && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <Icon name="ExclamationTriangleIcon" size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-amber-700">{warning}</p>
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-100">
                  <Icon name="ExclamationCircleIcon" size={16} className="text-red-500 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-red-700">{error}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !cardReady}
                className="btn-gold w-full py-4 justify-center disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-navy-900/30 border-t-navy-900 rounded-full animate-spin" />
                    Processing…
                  </>
                ) : (
                  <>
                    <Icon name="LockClosedIcon" size={16} className="text-navy-900" />
                    Pay &amp; Confirm — {displayPrice}
                  </>
                )}
              </button>
              <p className="text-center text-xs text-navy-500/50">
                Secured by Stripe · GDPR compliant · Confirmation email sent on payment
              </p>
            </form>
          </div>
        </div>

        {/* What's included */}
        <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 gap-3">
          {[
            { icon: 'DocumentTextIcon', label: 'Document Review' },
            { icon: 'ScaleIcon', label: 'Court Guidance' },
            { icon: 'AcademicCapIcon', label: 'Hearing Prep' },
            { icon: 'PencilSquareIcon', label: 'Statement Drafting' },
            { icon: 'ShieldCheckIcon', label: 'GDPR Compliant' },
            { icon: 'ClockIcon', label: 'Flexible Duration' },
          ].map((item) => (
            <div key={item.label} className="surface-card flex items-center gap-2.5 p-3">
              <div className="w-7 h-7 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(201,168,76,0.10)', border: '1px solid rgba(201,168,76,0.25)' }}>
                <Icon name={item.icon as any} size={13} className="text-gold-600" />
              </div>
              <span className="font-display font-700 text-navy-900 text-xs">{item.label}</span>
            </div>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
