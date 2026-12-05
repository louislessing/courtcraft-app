'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Icon from '@/components/ui/AppIcon';
import Header from '@/components/Header';
import { useAuth } from '@/contexts/AuthContext';
import { createClient } from '@/lib/supabase/client';
import { trackBeginCheckout, trackSubscriptionCancelled } from '@/lib/analytics';
import { formatDateLong } from '@/lib/dateUtils';
import { isDemoEmail } from '@/lib/demo-accounts';

interface Subscription {
  id: string;
  status: string;
  current_period_end: string;
  plan: string;
  currency: string;
  amount: number;
  cancel_at_period_end: boolean;
  stripe_subscription_id: string | null;
}

const currencySymbols: Record<string, string> = {
  GBP: '£', USD: '$', EUR: '€', CAD: 'C$', AUD: 'A$', NZD: 'NZ$',
};

const statusConfig: Record<string, { label: string; color: string; bg: string }> = {
  active: { label: 'Active', color: 'text-green-400', bg: 'bg-green-500/10 border-green-500/30' },
  trialing: { label: 'Trial', color: 'text-blue-400', bg: 'bg-blue-500/10 border-blue-500/30' },
  past_due: { label: 'Past Due', color: 'text-orange-400', bg: 'bg-orange-500/10 border-orange-500/30' },
  canceled: { label: 'Cancelled', color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/30' },
  inactive: { label: 'Inactive', color: 'text-white/40', bg: 'bg-white/5 border-white/10' },
};

// Payment method icons as inline SVGs
function PaymentMethodIcons() {
  return (
    <div className="flex items-center justify-center gap-2 flex-wrap">
      {/* Visa */}
      <div className="flex items-center justify-center px-2 py-1 rounded bg-white border border-gray-200 shadow-sm" style={{ minWidth: 44, height: 28 }}>
        <svg viewBox="0 0 48 16" width="36" height="12" aria-label="Visa">
          <text x="0" y="13" fontFamily="Arial, sans-serif" fontWeight="bold" fontSize="14" fill="#1A1F71">VISA</text>
        </svg>
      </div>
      {/* Mastercard */}
      <div className="flex items-center justify-center px-1.5 py-1 rounded bg-white border border-gray-200 shadow-sm" style={{ minWidth: 44, height: 28 }}>
        <svg viewBox="0 0 38 24" width="32" height="20" aria-label="Mastercard">
          <circle cx="14" cy="12" r="10" fill="#EB001B" />
          <circle cx="24" cy="12" r="10" fill="#F79E1B" />
          <path d="M19 5.8a10 10 0 0 1 0 12.4A10 10 0 0 1 19 5.8z" fill="#FF5F00" />
        </svg>
      </div>
      {/* Amex */}
      <div className="flex items-center justify-center px-2 py-1 rounded bg-white border border-gray-200 shadow-sm" style={{ minWidth: 44, height: 28 }}>
        <svg viewBox="0 0 52 16" width="40" height="12" aria-label="American Express">
          <text x="0" y="13" fontFamily="Arial, sans-serif" fontWeight="bold" fontSize="11" fill="#2E77BC">AMEX</text>
        </svg>
      </div>
      {/* Apple Pay */}
      <div className="flex items-center justify-center px-2 py-1 rounded bg-white border border-gray-200 shadow-sm" style={{ minWidth: 52, height: 28 }}>
        <svg viewBox="0 0 60 24" width="46" height="18" aria-label="Apple Pay">
          <text x="0" y="17" fontFamily="-apple-system, Arial, sans-serif" fontWeight="600" fontSize="13" fill="#000">Pay</text>
          <path d="M2 4C2 4 3.5 2 5 3.5C6.5 5 5 7 5 7C5 7 3.5 8 2 6.5C0.5 5 2 4 2 4Z" fill="#000" transform="translate(0,2)" />
        </svg>
      </div>
      {/* Google Pay */}
      <div className="flex items-center justify-center px-2 py-1 rounded bg-white border border-gray-200 shadow-sm" style={{ minWidth: 52, height: 28 }}>
        <svg viewBox="0 0 60 24" width="46" height="18" aria-label="Google Pay">
          <text x="0" y="17" fontFamily="Arial, sans-serif" fontWeight="500" fontSize="12" fill="#5F6368">G</text>
          <text x="12" y="17" fontFamily="Arial, sans-serif" fontWeight="500" fontSize="12" fill="#5F6368">Pay</text>
        </svg>
      </div>
    </div>
  );
}

export default function SubscriptionPage() {
  const router = useRouter();
  const { user, profile, loading: authLoading } = useAuth();
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [error, setError] = useState('');
  const supabase = createClient();

  const isEuUser = profile?.country === 'IE';
  const isDemo = isDemoEmail(user?.email || '');

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/sign-in');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (!user) return;

    const fetchSubscription = async () => {
      setLoading(true);
      try {
        const { data, error: subError } = await supabase
          .from('subscriptions')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (subError) throw subError;
        setSubscription(data);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to load subscription';
        setError(msg);
      } finally {
        setLoading(false);
      }
    };

    fetchSubscription();
  }, [user]);

  // Track cancellation event when subscription is loaded with cancelled state
  useEffect(() => {
    if (!subscription || !user) return;
    if (subscription.status === 'canceled' || subscription.cancel_at_period_end) {
      trackSubscriptionCancelled({
        userId: user.id,
        plan: subscription.plan || 'monthly',
        currency: subscription.currency || 'GBP',
        value: subscription.amount || 0,
      });
    }
  // Only fire once when subscription data first loads
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subscription?.status, subscription?.cancel_at_period_end]);

  const handleSubscribe = async () => {
    if (!user) return;
    setCheckoutLoading(true);
    setError('');

    const currency = profile?.country === 'US' ? 'usd'
      : profile?.country === 'CA' ? 'cad'
      : profile?.country === 'AU' ? 'aud'
      : profile?.country === 'NZ' ? 'nzd'
      : profile?.country === 'IE' ? 'eur' : 'gbp';

    // Track checkout initiation
    const currencyAmountMap: Record<string, number> = { gbp: 45, usd: 32, eur: 30, cad: 44, aud: 49, nzd: 54 };
    trackBeginCheckout({
      currency,
      value: currencyAmountMap[currency] ?? 45,
      userId: user.id,
    });

    const payload = {
      userId: user.id,
      email: user.email,
      fullName: profile?.full_name || user.email,
      currency,
    };

    // Try edge function first
    let checkoutUrl: string | null = null;

    try {
      const { data, error: fnError } = await supabase.functions.invoke('create-checkout-session', {
        body: payload,
      });

      if (!fnError && data?.url) {
        checkoutUrl = data.url;
      }
    } catch {
      // Edge function unreachable — fall through to API route
    }

    // Fallback to Next.js API route
    if (!checkoutUrl) {
      try {
        const res = await fetch('/api/payment/create-checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok || !data?.url) {
          throw new Error(data?.error || 'Failed to create checkout session');
        }
        checkoutUrl = data.url;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Checkout failed. Please try again.';
        setError(msg);
        setCheckoutLoading(false);
        return;
      }
    }

    window.location.href = checkoutUrl as string;
  };

  const status = subscription?.status || 'inactive';
  const statusInfo = statusConfig[status] || statusConfig.inactive;
  const isActive = status === 'active' || status === 'trialing';
  const currencySymbol = currencySymbols[subscription?.currency || 'GBP'] || '£';
  const periodEnd = subscription?.current_period_end
    ? formatDateLong(subscription.current_period_end)
    : null;
  const showLoadingState = authLoading || loading;

  // Demo users always have full active access
  if (!showLoadingState && isDemo) {
    return (
      <div
        className="min-h-screen bg-gradient-to-b from-gray-50 to-white"
        style={{ paddingTop: 'var(--banner-height, 0px)' }}
      >
        <Header />
        <main
          className="max-w-5xl mx-auto px-4 sm:px-6 pb-16 flex flex-col items-center"
          style={{ paddingTop: 'clamp(96px, 14vw, 132px)' }}
        >
          <div className="w-full max-w-2xl mb-6 flex items-center justify-between gap-3">
            <div>
              <h1 className="font-display font-900 text-2xl sm:text-3xl text-navy-900 leading-tight">
                Your Subscription
              </h1>
              <p className="text-gray-500 text-sm mt-1">
                Manage your CourtCraft Advocate plan and billing
              </p>
            </div>
            <Link
              href="/profile"
              prefetch
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-navy-900/10 text-navy-700 hover:border-gold-500 hover:text-gold-700 text-xs font-700 transition-colors"
            >
              <Icon name="UserCircleIcon" size={14} />
              Profile
            </Link>
          </div>

          <div className="surface-card rounded-2xl p-6 sm:p-8 max-w-2xl w-full">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display font-800 text-base text-navy-900">Plan Status</h2>
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-700 border ${statusConfig.active.bg} ${statusConfig.active.color}`}>
                <span className="w-1.5 h-1.5 rounded-full bg-current" />
                Active
              </span>
            </div>

            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-gray-500 text-sm">Plan</span>
                  <span className="text-navy-900 font-700">Full Access</span>
                </div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-gray-500 text-sm">Status</span>
                  <span className="text-green-600 font-700">Unlimited</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-500 text-sm">Features</span>
                  <span className="text-navy-700 text-sm font-600">All tools included</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-green-50 border border-green-200">
                <div className="flex items-start gap-2">
                  <Icon name="ShieldCheckIcon" size={16} className="text-green-500 flex-shrink-0 mt-0.5" />
                  <p className="text-green-700 text-sm leading-relaxed">
                    You have full access to all CourtCraft Advocate tools and features.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center justify-center gap-2 w-full py-3.5 rounded-xl font-display font-700 text-sm transition-all hover:opacity-90"
                  style={{ background: 'linear-gradient(135deg, #f59e0b, #ef4444)', color: 'white' }}
                >
                  <Icon name="HomeIcon" size={16} />
                  Go to Dashboard
                </Link>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-gradient-to-b from-gray-50 to-white"
      style={{ paddingTop: 'var(--banner-height, 0px)' }}
    >
      <Header />

      <main
        className="max-w-5xl mx-auto px-4 sm:px-6 pb-16 flex flex-col items-center"
        style={{ paddingTop: 'clamp(96px, 14vw, 132px)' }}
      >
        <div className="w-full max-w-2xl mb-6 flex items-center justify-between gap-3">
          <div>
            <h1 className="font-display font-900 text-2xl sm:text-3xl text-navy-900 leading-tight">
              Your Subscription
            </h1>
            <p className="text-gray-500 text-sm mt-1">
              Manage your CourtCraft Advocate plan and billing
            </p>
          </div>
          <Link
            href="/profile"
            prefetch
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-navy-900/10 text-navy-700 hover:border-gold-500 hover:text-gold-700 text-xs font-700 transition-colors"
          >
            <Icon name="UserCircleIcon" size={14} />
            Profile
          </Link>
        </div>

      {showLoadingState ? (
        <div className="surface-card rounded-2xl p-8 max-w-2xl w-full flex items-center justify-center min-h-[280px]">
          <div className="flex items-center gap-3 text-gray-500 text-sm">
            <span className="w-5 h-5 border-2 border-gray-200 border-t-gold-500 rounded-full animate-spin" />
            Loading subscription…
          </div>
        </div>
      ) : (
      <div className="surface-card rounded-2xl p-6 sm:p-8 max-w-2xl w-full">
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-display font-800 text-base text-navy-900">Plan Status</h2>
          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-700 border ${statusInfo.bg} ${statusInfo.color}`}>
            <span className="w-1.5 h-1.5 rounded-full bg-current" />
            {statusInfo.label}
          </span>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm">
            {error}
          </div>
        )}

        {isActive && subscription ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-gray-50 border border-gray-200">
              <div className="flex items-center justify-between mb-3">
                <span className="text-gray-500 text-sm">Plan</span>
                <span className="text-navy-900 font-700 capitalize">{subscription.plan || 'Monthly'}</span>
              </div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-gray-500 text-sm">Amount</span>
                <span className="text-gold-600 font-700">
                  {currencySymbol}{Number(subscription.amount).toFixed(2)}/month
                </span>
              </div>
              {periodEnd && (
                <div className="flex items-center justify-between">
                  <span className="text-gray-500 text-sm">
                    {subscription.cancel_at_period_end ? 'Cancels on' : 'Renews on'}
                  </span>
                  <span className="text-navy-700 text-sm">{periodEnd}</span>
                </div>
              )}
            </div>

            {subscription.cancel_at_period_end && (
              <div className="p-3 rounded-xl bg-orange-50 border border-orange-200">
                <p className="text-orange-600 text-sm">
                  Your subscription will cancel at the end of the current billing period.
                </p>
              </div>
            )}

            <div className="flex flex-col gap-2 pt-2">
              <Link
                href={profile && !profile.onboarding_completed ? '/onboarding?step=3' : '/dashboard'}
                className="inline-flex items-center justify-center gap-2 w-full py-3.5 rounded-xl font-display font-700 text-sm transition-all hover:opacity-90"
                style={{ background: 'linear-gradient(135deg, #f59e0b, #ef4444)', color: 'white' }}
              >
                <Icon name={profile && !profile.onboarding_completed ? 'RocketLaunchIcon' : 'HomeIcon'} size={16} />
                {profile && !profile.onboarding_completed ? 'Complete Setup' : 'Go to Dashboard'}
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="text-center py-4">
              <div className="w-14 h-14 rounded-full bg-gold-500/10 border border-gold-300 flex items-center justify-center mx-auto mb-4">
                <Icon name="CreditCardIcon" size={24} className="text-gold-500" />
              </div>
              <p className="text-gray-600 text-sm leading-relaxed">
                {status === 'canceled' ? 'Your subscription has been cancelled. Resubscribe to regain full access.'
                  : status === 'past_due'? 'Your last payment failed. Please update your payment method to continue.' :'Subscribe to unlock full access to all CourtCraft Advocate tools.'}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-gray-50 border border-gray-200">
              <div className="flex items-end gap-2 mb-3">
                <span className="font-display font-900 text-4xl text-gold-500">£45</span>
                <span className="text-gray-400 text-sm mb-1 font-600">/month</span>
              </div>
              <ul className="space-y-1.5">
                {['AI Legal Assistant (24/7)', 'Court Report Builder', 'Document Templates', 'Case Management', 'Secure Storage (5GB)'].map((f) => (
                  <li key={f} className="flex items-center gap-2 text-sm text-gray-700">
                    <Icon name="CheckIcon" size={14} className="text-gold-500 flex-shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>
            </div>

            {/* EU Funding Timeline Notice */}
            {isEuUser && (
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                <div className="flex items-start gap-2">
                  <Icon name="InformationCircleIcon" size={16} className="text-blue-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-blue-800 text-xs font-700 mb-0.5">EU Payment Processing</p>
                    <p className="text-blue-700 text-xs leading-relaxed">
                      Payments from Ireland and EU countries are processed in EUR (€). Your subscription activates immediately upon payment confirmation — typically within 1–2 minutes. EU card payments may require 3D Secure authentication via your bank.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Payment Method Icons */}
            <div className="space-y-2">
              <p className="text-center text-xs text-gray-400 font-600">Accepted payment methods</p>
              <PaymentMethodIcons />
            </div>

            <button
              onClick={handleSubscribe}
              disabled={checkoutLoading}
              className="inline-flex items-center justify-center gap-2 w-full py-3.5 rounded-xl font-display font-700 text-sm transition-all hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed"
              style={{ background: 'linear-gradient(135deg, #f59e0b, #ef4444)', color: 'white' }}
            >
              {checkoutLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  Redirecting to Checkout…
                </>
              ) : (
                <>
                  <Icon name="CreditCardIcon" size={16} />
                  Subscribe Now — £45/month
                </>
              )}
            </button>

            {/* Trust badges */}
            <div className="flex items-center justify-center gap-4 pt-1">
              <div className="flex items-center gap-1.5">
                <Icon name="LockClosedIcon" size={12} className="text-green-500" />
                <span className="text-xs text-gray-400">SSL Encrypted</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Icon name="ShieldCheckIcon" size={12} className="text-green-500" />
                <span className="text-xs text-gray-400">Secured by Stripe</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Icon name="ArrowPathIcon" size={12} className="text-gray-400" />
                <span className="text-xs text-gray-400">Cancel anytime</span>
              </div>
            </div>
          </div>
        )}
      </div>
      )}

      {/* Testimonials */}
      <div className="max-w-2xl w-full mt-8 space-y-4">
        <p className="text-center text-xs font-700 text-gray-400 uppercase tracking-widest">What our members say</p>
        {[
          {
            name: 'Rebecca Hartley',
            location: 'Manchester, UK',
            role: 'Child Arrangements — Won Primary Residence',
            text: 'CourtCraft Advocate gave me the confidence to represent myself. I won primary residence of my two children after a 14-month battle.',
            outcome: '✓ Successful Outcome',
          },
          {
            name: 'James Okafor',
            location: 'London, UK',
            role: 'Financial Remedy — £180k Settlement',
            text: 'The document builder alone saved me thousands in solicitor fees. My Form E was court-ready and the judge commended its clarity.',
            outcome: '✓ Verified Member',
          },
        ].map((review) => (
          <div key={review.name} className="bg-white border border-gray-200 shadow-sm rounded-2xl p-5">
            <p className="text-sm text-gray-700 italic mb-3">&ldquo;{review.text}&rdquo;</p>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-display font-700 text-gold-600">{review.name}</p>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-green-50 border border-green-200">
                    <svg className="w-2.5 h-2.5 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    <span className="text-green-600 font-600" style={{ fontSize: '8px' }}>VERIFIED</span>
                  </span>
                </div>
                <p className="text-gray-400 text-xs mt-0.5">{review.location} · {review.role}</p>
              </div>
              <span className="text-green-600 font-600 whitespace-nowrap text-xs">{review.outcome}</span>
            </div>
          </div>
        ))}
      </div>
      </main>
    </div>
  );
}
