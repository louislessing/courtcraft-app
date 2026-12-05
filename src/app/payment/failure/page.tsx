'use client';

import React from 'react';
import Link from 'next/link';
import AppLogo from '@/components/ui/AppLogo';
import Icon from '@/components/ui/AppIcon';

export default function PaymentFailurePage() {
  return (
    <div className="min-h-screen bg-navy-950 flex flex-col items-center justify-center px-4 py-12">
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
      <div className="bg-navy-900 border border-red-500/20 rounded-2xl p-8 max-w-md w-full text-center">
        <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center mx-auto mb-5">
          <Icon name="XMarkIcon" size={32} className="text-red-400" />
        </div>

        <h1 className="font-display font-900 text-2xl text-white mb-2">Payment Cancelled</h1>
        <p className="text-white/60 text-sm leading-relaxed mb-6">
          Your payment was not completed. No charges have been made. You can try again whenever you&apos;re ready.
        </p>

        <div className="p-4 rounded-xl bg-navy-800 border border-white/5 mb-6 text-left">
          <p className="text-white/50 text-xs mb-2 font-600 uppercase tracking-wider">Common reasons</p>
          <ul className="space-y-1.5">
            {[
              'Card declined — try a different card',
              'Insufficient funds',
              'Payment cancelled by user',
              '3D Secure authentication failed',
            ]?.map((reason) => (
              <li key={reason} className="flex items-center gap-2 text-sm text-white/50">
                <span className="w-1 h-1 rounded-full bg-white/30 flex-shrink-0" />
                {reason}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-3">
          <Link
            href="/homepage#pricing"
            className="inline-flex items-center justify-center gap-2 w-full py-3.5 rounded-xl font-display font-700 text-sm transition-all hover:opacity-90"
            style={{ background: 'linear-gradient(135deg, #f59e0b, #ef4444)', color: 'white' }}
          >
            <Icon name="ArrowPathIcon" size={16} />
            Try Again
          </Link>
          <Link
            href="/homepage"
            className="inline-flex items-center justify-center gap-2 w-full py-3.5 rounded-xl font-display font-700 text-sm bg-navy-800 border border-white/10 text-white/70 hover:text-white transition-all"
          >
            Back to Home
          </Link>
        </div>

        <p className="text-white/25 text-xs mt-4">
          Need help?{' '}
          <Link href="/homepage#contact" className="text-gold-400 hover:underline">
            Contact support
          </Link>
        </p>
      </div>
    </div>
  );
}
