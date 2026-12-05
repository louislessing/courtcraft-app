'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';

interface PaywallModalProps {
  isOpen: boolean;
  onClose?: () => void;
  /** Optional tool name that triggered the paywall */
  toolName?: string;
}

const PaywallModal: React.FC<PaywallModalProps> = ({ isOpen, onClose, toolName }) => {
  const router = useRouter();
  const { user, profile } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleUpgrade = async () => {
    if (!user) {
      router.push('/sign-in');
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const currency = profile?.country === 'US' ? 'usd' : profile?.country === 'CA' ? 'cad' : profile?.country === 'AU' ? 'aud' : 'gbp';
      const res = await fetch('/api/payment/create-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          email: user.email,
          fullName: profile?.full_name || '',
          currency,
        }),
      });
      const data = await res.json();
      if (data.url) {
        // Send paywall unlock notification email (non-blocking)
        fetch('/api/email/paywall-unlock', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user.id,
            email: user.email,
            fullName: profile?.full_name || '',
            currency: currency.toUpperCase(),
            amount: currency === 'gbp' ? 45 : currency === 'usd' ? 55 : currency === 'cad' ? 65 : currency === 'aud' ? 75 : 45,
          }),
        }).catch(() => {});
        window.location.href = data.url;
      } else {
        setError(data.error || 'Failed to start checkout. Please try again.');
        setIsLoading(false);
      }
    } catch {
      setError('Something went wrong. Please try again.');
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative z-10 w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-600/20 to-amber-500/10 border-b border-slate-700 px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-500/20 rounded-full flex items-center justify-center flex-shrink-0">
              <span className="text-xl">🔒</span>
            </div>
            <div>
              <h2 className="text-white font-bold text-lg leading-tight">
                Subscription Required
              </h2>
              <p className="text-slate-400 text-sm mt-0.5">
                {toolName ? `Unlock ${toolName} and all tools` : 'Subscribe to continue using all tools'}
              </p>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4">
          <p className="text-slate-300 text-sm leading-relaxed">
                        Subscribe to CourtCraft Advocate to access all tools — your data is safe and preserved.
          </p>

          {/* Feature list */}
          <ul className="space-y-2">
            {[
              'CourtCraft Core AI Agent',
              'Document Builder & Court Reports',
              'Case Management & Timeline',
              'Secure Vault & File Storage',
              'Child Contact Logs',
              'McKenzie Friend Booking',
            ].map((feature) => (
              <li key={feature} className="flex items-center gap-2 text-sm text-slate-300">
                <span className="text-amber-400 flex-shrink-0">✓</span>
                {feature}
              </li>
            ))}
          </ul>

          {/* Price */}
          <div className="bg-slate-800 rounded-xl p-4 text-center border border-slate-700">
            <p className="text-slate-400 text-xs uppercase tracking-wider mb-1">Monthly Subscription</p>
            <p className="text-white text-3xl font-bold">
              £45<span className="text-slate-400 text-base font-normal">/month</span>
            </p>
            <p className="text-slate-500 text-xs mt-1">Cancel anytime</p>
          </div>

          {error && (
            <p className="text-red-400 text-sm text-center">{error}</p>
          )}

          {/* CTA */}
          <button
            onClick={handleUpgrade}
            disabled={isLoading}
            className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-60 disabled:cursor-not-allowed text-black font-bold py-3 rounded-xl transition-colors text-sm"
          >
            {isLoading ? 'Redirecting to checkout…' : 'Subscribe & Continue →'}
          </button>

          {onClose && (
            <button
              onClick={onClose}
              className="w-full text-slate-500 hover:text-slate-300 text-sm py-1 transition-colors"
            >
              Maybe later
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default PaywallModal;
