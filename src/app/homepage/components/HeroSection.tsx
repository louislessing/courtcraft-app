import React from 'react';
import Link from 'next/link';
import AppImage from '@/components/ui/AppImage';
import Icon from '@/components/ui/AppIcon';

// Server component (no `'use client'`): the hero is above-the-fold marketing
// content, so it must paint from server-rendered HTML on first byte — never
// gated behind a client JS chunk. Previously this was a client component only
// to run an IntersectionObserver "reveal" effect, but the `.reveal-*` classes
// already resolve to `opacity: 1` (the reveal is a visual no-op), so the
// observer added nothing except a client boundary that left the hero blank
// until hydration (very visible during dev on-demand compilation).
const HeroSection: React.FC = () => {
  return (
    <section className="relative min-h-screen flex flex-col overflow-hidden bg-white">
      {/* Background image — subtle */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <AppImage
          src="https://img.rocket.new/generatedImages/rocket_gen_img_139d4669f-1779221195470.png"
          alt="UK court building with classical columns and British justice architecture"
          fill
          priority
          className="object-cover object-center opacity-[0.06]"
          sizes="100vw" />
        
        <div className="absolute inset-0 bg-gradient-to-br from-white via-white/95 to-white/80" />
        <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 60% 50% at 70% 50%, rgba(201,168,76,0.07), transparent)' }} />
      </div>

      {/* Main content */}
      <div className="relative z-10 flex-1 flex items-center">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 sm:pt-24 lg:pt-28 pb-10 sm:pb-14 lg:pb-16">

          {/* Single-column centred layout */}
          <div className="max-w-3xl mx-auto text-center">
            {/* Label pill */}
            <div className="mb-4 sm:mb-5 lg:mb-6 inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 rounded-full"
              style={{ background: 'rgba(201,168,76,0.12)', border: '1px solid rgba(201,168,76,0.55)' }}>
              <div className="w-1.5 h-1.5 rounded-full bg-gold-500 flex-shrink-0" />
              <span className="label-tag text-gold-600 tracking-widest uppercase" style={{ fontSize: '9px' }}>
                UK Family Court Self-Advocacy Platform
              </span>
            </div>

            {/* Hero headline */}
            <h1 className="text-navy-900 font-display font-800 mb-3 sm:mb-4"
              style={{ fontSize: 'clamp(2rem, 6.5vw, 4.4rem)', lineHeight: '1.04', letterSpacing: '-0.03em' }}>
              Built for the Moment When Getting It Wrong{' '}
              <span className="shimmer-gold">Is Not an Option.</span>
            </h1>

            {/* Tagline */}
            <p className="font-600 text-gold-600 sm:text-sm tracking-widest uppercase mb-4 sm:mb-5 lg:mb-6 text-[19px]">
              Prepare. Represent. Prevail.™
            </p>

            {/* Subheadline */}
            <div className="text-navy-700/70 text-sm sm:text-base leading-relaxed mb-6 sm:mb-7 lg:mb-8">
              <p>
We built CourtCraft from the ground up around UK regulation, UK family law, and the real needs of self-representing parents. Not a US tool adapted for the UK. Not a generic chatbot with a disclaimer. A purpose-built platform designed to give you the same analytical capability as a legal team — at a price that doesn't require selling your house to afford it.
              </p>
            </div>

            {/* CTA buttons */}
            <div className="flex flex-col xs:flex-row gap-3 mb-4 sm:mb-5 lg:mb-6 justify-center">
              <Link href="/register" className="btn-gold text-sm py-4 px-8 w-full xs:w-auto justify-center">
                <Icon name="ShieldCheckIcon" size={18} className="text-navy-900" />
                Get Started
              </Link>
              <Link href="/how-it-works" className="btn-outline text-sm py-4 px-8 w-full xs:w-auto justify-center">
                <Icon name="PlayIcon" size={18} />
                See How It Works
              </Link>
            </div>

            {/* Trust badges */}
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 sm:gap-x-4 sm:gap-y-2.5">
              {[
                { icon: 'ShieldCheckIcon', text: 'GDPR Compliant' },
                { icon: 'LockClosedIcon', text: 'AES-256 Encrypted' },
                { icon: 'DocumentTextIcon', text: '50+ Templates' },
                { icon: 'ScaleIcon', text: 'England & Wales' }
              ].map((item) =>
                <div key={item.text} className="flex items-center gap-1.5">
                  <Icon name={item.icon as any} size={12} className="text-gold-500 flex-shrink-0" />
                  <span className="label-tag text-navy-700/50" style={{ fontSize: '9px' }}>{item.text}</span>
                </div>
              )}
            </div>
          </div>

          {/* Copyright notice */}
          <div className="mt-10 sm:mt-12 lg:mt-16 pt-5 border-t border-navy-100/60">
            <p className="text-navy-500/40 text-xs text-center">
              © 2024–2026 CourtCraft Advocate Ltd. All rights reserved. CourtCraft Advocate™ is a registered trademark.
            </p>
          </div>
        </div>
      </div>
    </section>);

};

export default HeroSection;