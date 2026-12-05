'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import AppLogo from '@/components/ui/AppLogo';
import Icon from '@/components/ui/AppIcon';
import { useAuth } from '@/contexts/AuthContext';
import { trackPaymentSuccess } from '@/lib/analytics';
import { formatDateObjLong } from '@/lib/dateUtils';

// ── Step indicator ────────────────────────────────────────────────────────────
function StepIndicator({ step, label, done }: { step: number; label: string; done: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div
        className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-700 transition-all ${
          done
            ? 'bg-green-500/20 border border-green-500/50 text-green-400' :'bg-white/5 border border-white/10 text-white/30'
        }`}
      >
        {done ? <Icon name="CheckIcon" size={13} /> : step}
      </div>
      <span className={`text-sm ${done ? 'text-white/70' : 'text-white/30'}`}>{label}</span>
    </div>
  );
}

// ── Subscription active badge ─────────────────────────────────────────────────
function SubscriptionActiveBadge({ email, currency, amount }: { email?: string; currency?: string; amount?: number }) {
  const sym = currency === 'EUR' ? '€' : currency === 'USD' ? '$' : '£';
  const displayAmount = amount ?? 45;
  const today = formatDateObjLong(new Date());
  const nextRenewal = formatDateObjLong(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000));

  return (
    <div className="rounded-xl border border-green-500/25 bg-green-500/8 overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-green-500/15 flex items-center gap-2.5">
        <div className="w-6 h-6 rounded-full bg-green-500/20 flex items-center justify-center flex-shrink-0">
          <Icon name="CheckBadgeIcon" size={14} className="text-green-400" />
        </div>
        <div>
          <p className="text-green-400 text-xs font-700">Subscription Active</p>
          <p className="text-white/40 text-xs">CourtCraft Advocate — Monthly Plan</p>
        </div>
        <div className="ml-auto">
          <span className="text-green-400 text-xs font-700 bg-green-500/15 px-2 py-0.5 rounded-full">LIVE</span>
        </div>
      </div>
      {/* Details */}
      <div className="px-4 py-3 space-y-2">
        <div className="flex justify-between items-center">
          <span className="text-white/40 text-xs">Amount</span>
          <span className="text-gold-400 text-xs font-700">{sym}{displayAmount}.00 / month</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-white/40 text-xs">Started</span>
          <span className="text-white/60 text-xs">{today}</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-white/40 text-xs">Next renewal</span>
          <span className="text-white/60 text-xs">{nextRenewal}</span>
        </div>
        {email && (
          <div className="flex justify-between items-center border-t border-white/5 pt-2">
            <span className="text-white/40 text-xs">Receipt sent to</span>
            <span className="text-white/60 text-xs truncate max-w-[180px]">{email}</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Trial cancelled notice ────────────────────────────────────────────────────
function TrialCancelledNotice() {
  return (
    <div className="rounded-xl border border-amber-500/20 bg-amber-500/8 px-4 py-3 flex items-start gap-3">
      <div className="w-6 h-6 rounded-full bg-amber-500/15 flex items-center justify-center flex-shrink-0 mt-0.5">
        <Icon name="ClockIcon" size={13} className="text-amber-400" />
      </div>
      <div>
        <p className="text-amber-300 text-xs font-700 mb-0.5">Previous Access Period Ended</p>
        <p className="text-amber-200/60 text-xs leading-relaxed">
          Your previous access period has been replaced by your active subscription. Full access continues uninterrupted — no action needed.
        </p>
      </div>
    </div>
  );
}

// ── EU payment notice ─────────────────────────────────────────────────────────
function EuPaymentNotice() {
  return (
    <div className="rounded-xl border border-blue-500/20 bg-blue-500/8 px-4 py-3 flex items-start gap-3">
      <Icon name="InformationCircleIcon" size={15} className="text-blue-400 flex-shrink-0 mt-0.5" />
      <div>
        <p className="text-blue-300 text-xs font-700 mb-0.5">EU Payment — Activation Timeline</p>
        <p className="text-blue-200/60 text-xs leading-relaxed">
          EU card payments may show pending with your bank for 1–3 business days. This is normal — your account is fully activated immediately.
        </p>
      </div>
    </div>
  );
}

// ── Onboarding prompt ─────────────────────────────────────────────────────────
function OnboardingPrompt({ countdown, onGo }: { countdown: number; onGo: () => void }) {
  const steps = [
    { icon: 'UserCircleIcon', label: 'Complete your profile', desc: 'Add your name and case details' },
    { icon: 'FolderOpenIcon', label: 'Create your first case', desc: 'Organise your legal journey' },
    { icon: 'SparklesIcon', label: 'Ask the AI assistant', desc: 'Get instant UK Family Law guidance' },
  ];

  return (
    <div className="rounded-xl border border-gold-500/20 bg-navy-800/60 overflow-hidden">
      <div className="px-4 py-3 border-b border-white/5 flex items-center gap-2">
        <Icon name="RocketLaunchIcon" size={14} className="text-gold-400" />
        <p className="text-white text-xs font-700">Your onboarding checklist</p>
      </div>
      <div className="px-4 py-3 space-y-3">
        {steps.map((s, i) => (
          <div key={i} className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-lg bg-gold-500/10 flex items-center justify-center flex-shrink-0">
              <Icon name={s.icon as any} size={14} className="text-gold-400" />
            </div>
            <div>
              <p className="text-white/80 text-xs font-600">{s.label}</p>
              <p className="text-white/35 text-xs">{s.desc}</p>
            </div>
            <div className="ml-auto">
              <Icon name="ArrowRightIcon" size={12} className="text-gold-500/40" />
            </div>
          </div>
        ))}
      </div>
      <div className="px-4 pb-4">
        <button
          onClick={onGo}
          className="w-full py-3 rounded-xl font-display font-700 text-sm text-white flex items-center justify-center gap-2 transition-all hover:opacity-90 active:scale-[0.98]"
          style={{ background: 'linear-gradient(135deg, #f59e0b, #ef4444)' }}
        >
          <Icon name="RocketLaunchIcon" size={15} />
          Go to Dashboard
          {countdown > 0 && (
            <span className="ml-1 text-white/60 text-xs font-400">({countdown}s)</span>
          )}
        </button>
      </div>
    </div>
  );
}

// ── Main content ──────────────────────────────────────────────────────────────
function PaymentSuccessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading, signIn } = useAuth();

  const [verifying, setVerifying] = useState(true);
  const [verified, setVerified] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Confirming your payment…');
  const [userEmail, setUserEmail] = useState<string | undefined>();
  const [isEuUser, setIsEuUser] = useState(false);
  const [currency, setCurrency] = useState('GBP');
  const [amount, setAmount] = useState(45);
  const [countdown, setCountdown] = useState(10);
  const [wasTrialing, setWasTrialing] = useState(false);
  const [hasTrackedPayment, setHasTrackedPayment] = useState(false);

  const sessionId = searchParams?.get('session_id');

  useEffect(() => {
    if (authLoading) return;

    const verify = async () => {
      try {
        setStatusMessage('Verifying payment with Stripe…');

        const sessionRes = await fetch('/api/payment/confirm-guest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId }),
        });
        const sessionData = await sessionRes.json();

        if (sessionData.isGuestCheckout && sessionData.registrationDetails) {
          setStatusMessage('Payment confirmed! Creating your account…');
          const { email, password, fullName, country, currency: c, amount: a } = sessionData.registrationDetails;

          if (country === 'IE' || c === 'eur') setIsEuUser(true);
          setUserEmail(email);
          if (c) setCurrency(c.toUpperCase());
          if (a) setAmount(a);

          const signupRes = await fetch('/api/auth/complete-signup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password, fullName, country, currency: c, amount: a }),
          });
          const signupData = await signupRes.json();

          if (!signupRes.ok && signupRes.status !== 409) {
            console.error('[payment/success] Account creation failed:', signupData.error);
          }

          setStatusMessage('Signing you in…');
          try {
            await signIn(email, password);
          } catch (signInErr) {
            console.warn('[payment/success] Auto sign-in failed:', signInErr);
          }

          setVerified(true);
          setVerifying(false);

          // Track payment success for guest checkout
          if (!hasTrackedPayment) {
            trackPaymentSuccess({
              currency: c?.toUpperCase() || 'GBP',
              value: a || 45,
              transactionId: sessionId || undefined,
            });
            setHasTrackedPayment(true);
          }
          return;
        }

        if (!user) {
          router.replace('/sign-in');
          return;
        }

        setUserEmail(user.email);

        // Check if user was previously trialing
        try {
          const { createClient } = await import('@/lib/supabase/client');
          const supabase = createClient();
          const { data: profile } = await supabase
            .from('user_profiles')
            .select('subscription_status, trial_expires_at')
            .eq('id', user.id)
            .single();
          if (profile?.subscription_status === 'trialing' || profile?.trial_expires_at) {
            setWasTrialing(true);
          }
        } catch {
          // non-fatal
        }

        let attempts = 0;
        const maxAttempts = 3;

        const poll = async (): Promise<void> => {
          attempts++;
          const res = await fetch('/api/payment/confirm', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId, userId: user.id }),
          });
          const data = await res.json();

          if (data.status === 'active') {
            setVerified(true);
            setVerifying(false);

            // Track payment success for logged-in user
            if (!hasTrackedPayment) {
              trackPaymentSuccess({
                currency: currency,
                value: amount,
                transactionId: sessionId || undefined,
                userId: user.id,
              });
              setHasTrackedPayment(true);
            }
            return;
          }

          if (attempts < maxAttempts) {
            await new Promise((r) => setTimeout(r, 1500));
            return poll();
          }

          setVerified(true);
          setVerifying(false);
        };

        await poll();
      } catch {
        setVerified(true);
        setVerifying(false);
      }
    };

    verify();
  }, [authLoading, sessionId, router, user, signIn]);

  // Auto-redirect countdown
  useEffect(() => {
    if (!verified) return;
    if (countdown <= 0) {
      router.replace('/dashboard');
      return;
    }
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [verified, countdown, router]);

  const handleGo = () => router.replace('/dashboard');

  return (
    <div className="min-h-screen bg-navy-950 flex flex-col items-center justify-center px-4 py-12">
      {/* Logo */}
      <Link href="/homepage" className="flex items-center gap-2 mb-8">
        <AppLogo size={28} iconName="ScaleIcon" className="text-gold-500" />
        <div className="flex flex-col">
          <span className="font-display font-900 text-base tracking-tight text-white leading-none">
            Court<span className="text-gold-500">Craft</span>
          </span>
          <span className="text-gold-500 opacity-70 leading-none" style={{ fontSize: '7px', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
            Advocate
          </span>
        </div>
      </Link>

      <div className="bg-navy-900 border border-gold-500/20 rounded-2xl p-6 max-w-md w-full">
        {verifying ? (
          /* ── Loading state ── */
          <div className="text-center py-6">
            <div className="w-14 h-14 rounded-full bg-gold-500/10 flex items-center justify-center mx-auto mb-4">
              <div className="w-7 h-7 border-2 border-gold-500 border-t-transparent rounded-full animate-spin" />
            </div>
            <h1 className="font-display font-900 text-xl text-white mb-2">Setting Up Your Account…</h1>
            <p className="text-white/50 text-sm">{statusMessage}</p>
            {/* Progress steps */}
            <div className="mt-6 space-y-2.5 text-left">
              <StepIndicator step={1} label="Payment verified with Stripe" done={statusMessage.includes('Creating') || statusMessage.includes('Signing')} />
              <StepIndicator step={2} label="Account created" done={statusMessage.includes('Signing')} />
              <StepIndicator step={3} label="Signing you in" done={false} />
            </div>
          </div>
        ) : (
          /* ── Confirmed state ── */
          <div className="space-y-4">
            {/* Hero */}
            <div className="text-center pb-2">
              <div className="w-16 h-16 rounded-full bg-green-500/15 border border-green-500/30 flex items-center justify-center mx-auto mb-4">
                <Icon name="CheckBadgeIcon" size={32} className="text-green-400" />
              </div>
              <h1 className="font-display font-900 text-2xl text-white mb-1">
                You&apos;re All Set!
              </h1>
              <p className="text-white/50 text-sm">
                Your CourtCraft Advocate subscription is now active and ready to use.
              </p>
            </div>

            {/* Subscription active badge */}
            <SubscriptionActiveBadge email={userEmail} currency={currency} amount={amount} />

            {/* Trial cancelled notice — shown if user was previously trialing */}
            {wasTrialing && <TrialCancelledNotice />}

            {/* EU notice */}
            {isEuUser && <EuPaymentNotice />}

            {/* Onboarding prompt */}
            <OnboardingPrompt countdown={countdown} onGo={handleGo} />

            <p className="text-center text-white/20 text-xs">
              A payment confirmation email has been sent to {userEmail || 'your inbox'}.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-navy-950 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-gold-500 border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <PaymentSuccessContent />
    </Suspense>
  );
}
