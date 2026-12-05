'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/ui/AppIcon';
import { useAuth } from '@/contexts/AuthContext';
import { createClient } from '@/lib/supabase/client';

const features = [
  'AI Legal Assistant (24/7)',
  'AI-Assisted Court Report Builder',
  'Child Contact Tracker',
  'Finance Tracker',
  'Communication Logger',
  'Custody Calendar',
  'Secure Document Storage (5GB)',
  'McKenzie Friend Support Guidance',
  '50+ Professional Document Templates',
  'Case Timeline Builder',
  'Analytics Dashboard',
  'Legal Resources Library',
  'GDPR Compliant — AES-256 Encryption',
  'Cancel Anytime',
];

const MONTHLY_PRICE = 45;

const PricingSection: React.FC = () => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const { user } = useAuth();
  const [subscriptionStatus, setSubscriptionStatus] = useState<string | null>(null);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const supabase = createClient();

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) entry.target.classList.add('revealed');
        });
      },
      { threshold: 0.1 }
    );
    const elements = sectionRef.current?.querySelectorAll('.reveal-hidden');
    elements?.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!user) return;
    supabase
      .from('user_profiles')
      .select('subscription_status')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.subscription_status) setSubscriptionStatus(data.subscription_status);
      });
  }, [user]);

  const handleCheckout = async () => {
    if (!user) {
      window.location.href = '/register';
      return;
    }
    setCheckoutLoading(true);
    setCheckoutError(null);
    try {
      const { data, error } = await supabase.functions.invoke('create-checkout-session', {
        body: {
          userId: user.id,
          email: user.email,
          currency: 'gbp',
        },
      });
      if (error || !data?.url) throw new Error((data as { error?: string })?.error || 'Checkout failed. Please try again.');
      window.location.href = data.url;
    } catch (err: any) {
      setCheckoutError(err?.message || 'Something went wrong. Please try again or contact support.');
      setCheckoutLoading(false);
    }
  };

  const isActive = subscriptionStatus === 'active' || subscriptionStatus === 'trialing';

  return (
    <section ref={sectionRef} id="pricing" className="py-8 sm:py-12 px-4 sm:px-6 bg-gray-50">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="reveal-hidden text-center mb-5 sm:mb-7">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="w-8 h-px bg-gold-500" />
            <span className="label-tag text-gold-600">Transparent Pricing</span>
            <div className="w-8 h-px bg-gold-500" />
          </div>
          <h2 className="section-title text-navy-900 mb-3">
            Less Than One Hour<br />
            <span className="text-gold-gradient">With a Solicitor.</span>
          </h2>
          <p className="text-navy-600 text-sm sm:text-base max-w-xl mx-auto mb-4">
            The same information a solicitor would give you — at a fraction of the cost.
          </p>
          <div className="inline-flex flex-col xs:flex-row items-center gap-3 xs:gap-0 px-4 sm:px-5 py-3 rounded-2xl bg-navy-900 border border-gold-500/30 w-full xs:w-auto max-w-xs xs:max-w-none mx-auto">
            <div className="flex flex-col items-center px-3 sm:px-4 w-full xs:w-auto">
              <span className="text-xs text-white/40 font-display font-600 uppercase tracking-widest" style={{ fontSize: '9px' }}>Solicitor</span>
              <span className="font-display font-900 text-red-400 text-xl leading-tight">£300–£400<span className="text-sm font-600">/hr</span></span>
            </div>
            <div className="hidden xs:block w-px h-8 bg-white/20" />
            <div className="xs:hidden w-full h-px bg-white/20" />
            <div className="flex flex-col items-center px-3 sm:px-4 w-full xs:w-auto">
              <span className="text-xs text-white/40 font-display font-600 uppercase tracking-widest" style={{ fontSize: '9px' }}>CourtCraft</span>
              <span className="font-display font-900 text-gold-400 text-xl leading-tight">£{MONTHLY_PRICE}<span className="text-sm font-600">/month</span></span>
            </div>
            <div className="hidden xs:block w-px h-8 bg-white/20" />
            <div className="xs:hidden w-full h-px bg-white/20" />
            <div className="flex flex-col items-center px-3 sm:px-4 w-full xs:w-auto">
              <span className="text-xs text-white/40 font-display font-600 uppercase tracking-widest" style={{ fontSize: '9px' }}>You Save</span>
              <span className="font-display font-900 text-green-400 text-xl leading-tight">~90%</span>
            </div>
          </div>
        </div>

        {/* Main pricing card */}
        <div className="reveal-hidden mb-5">
          <div className="pricing-card featured">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 lg:gap-10">
              {/* Left: price + CTA */}
              <div className="flex flex-col gap-4 sm:gap-5">
                <div>
                  <span className="badge badge-gold mb-3 sm:mb-4">Everything Included</span>
                  <div className="flex items-end gap-2 mb-2">
                    <span className="font-display font-900 text-5xl sm:text-6xl md:text-7xl text-gold-400 leading-none">
                      £{MONTHLY_PRICE}
                    </span>
                    <span className="text-white/40 text-lg mb-2 font-display font-600">/month</span>
                  </div>
                </div>

                <div className="divider-gold" />

                <p className="text-white/60 text-sm leading-relaxed">
                  Full access to every CourtCraft Advocate™ tool. No hidden fees, no per-document charges. One flat price for everything.
                </p>

                <div className="flex flex-col gap-3">
                  {isActive ? (
                    <Link href="/dashboard" className="btn-gold text-sm py-4 justify-center w-full">
                      <Icon name="HomeIcon" size={18} className="text-navy-900" />
                      Manage Subscription
                    </Link>
                  ) : user ? (
                    <>
                      {checkoutError && (
                        <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl" style={{ background: 'rgba(239,68,68,0.10)', border: '1px solid rgba(239,68,68,0.30)' }}>
                          <Icon name="ExclamationCircleIcon" size={15} className="text-red-400 flex-shrink-0 mt-0.5" />
                          <p className="text-xs text-red-300 leading-relaxed">{checkoutError}</p>
                        </div>
                      )}
                      <button
                        onClick={() => handleCheckout()}
                        disabled={checkoutLoading}
                        className="btn-gold text-sm py-4 justify-center w-full disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {checkoutLoading ? (
                          <>
                            <div className="w-4 h-4 border-2 border-navy-900/40 border-t-navy-900 rounded-full animate-spin" />
                            Redirecting…
                          </>
                        ) : (
                          <>
                            <Icon name="CreditCardIcon" size={18} className="text-navy-900" />
                            Subscribe Now — £{MONTHLY_PRICE}/month
                          </>
                        )}
                      </button>
                    </>
                  ) : (
                    <>
                      <Link href="/register" className="btn-gold text-sm py-4 justify-center w-full">
                        <Icon name="ShieldCheckIcon" size={18} className="text-navy-900" />
                        Get Started
                      </Link>
                    </>
                  )}
                  <p className="text-center text-xs text-white/40">
                    No commitment · Cancel anytime
                  </p>
                </div>
              </div>

              {/* Right: features list */}
              <div className="flex flex-col gap-3 sm:gap-4">
                <p className="text-white/40 text-xs font-display font-700 uppercase tracking-widest">What&apos;s Included</p>
                <div className="grid grid-cols-1 gap-2">
                  {features.map((feature) => (
                    <div key={feature} className="flex items-center gap-2.5">
                      <div className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(201,168,76,0.15)' }}>
                        <Icon name="CheckIcon" size={9} className="text-gold-400" />
                      </div>
                      <span className="text-xs text-white/70">{feature}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Social proof */}
        <div className="reveal-hidden text-center">
          <p className="text-navy-500 text-xs">
            Not a generic AI. Trained specifically on UK family law and court procedure.
          </p>
        </div>
      </div>
    </section>
  );
};

export default PricingSection;