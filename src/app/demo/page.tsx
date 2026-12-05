'use client';

import React from 'react';
import Link from 'next/link';
import { WalkthroughContent } from '@/app/homepage/components/InteractiveWalkthrough';
import Icon from '@/components/ui/AppIcon';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export default function DemoPage() {
  const handleDownload = () => {
    window.open('/api/demo-download', '_blank');
  };

  return (
    <main className="min-h-screen bg-white overflow-x-hidden">
      <Header />
      {/* Hero */}
      <section className="pt-24 sm:pt-28 lg:pt-32 pb-10 sm:pb-14 px-4 sm:px-6 bg-white">
        <div className="max-w-7xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-6" style={{ background: 'rgba(201,168,76,0.10)', border: '1px solid rgba(201,168,76,0.35)' }}>
            <Icon name="SparklesIcon" size={14} className="text-gold-600" />
            <span className="label-tag text-gold-600 tracking-widest uppercase" style={{ fontSize: '9px' }}>Interactive Product Demo</span>
          </div>
          <h1
            className="font-display font-800 text-navy-900 mb-4"
            style={{ fontSize: 'clamp(1.8rem, 6vw, 3.5rem)', lineHeight: '1.08', letterSpacing: '-0.03em' }}
          >
            CourtCraft in Action.<br />
            <span className="shimmer-gold">No Login Required.</span>
          </h1>
          <p className="text-navy-700/70 text-sm sm:text-base leading-relaxed max-w-2xl mx-auto mb-8">
            Explore every tool that helps self-representing litigants navigate UK family law — from AI-powered legal guidance to court-ready document generation.
          </p>

          {/* Stats */}
          <div className="flex flex-wrap justify-center gap-8 mb-10">
            {[
              { value: '5', label: 'Core Tools' },
              { value: '50+', label: 'Legal Templates' },
              { value: '24/7', label: 'AI Availability' },
              { value: '£0', label: 'Per AI Query' },
            ]?.map(stat => (
              <div key={stat?.label} className="text-center">
                <p className="font-display font-800 text-navy-900" style={{ fontSize: 'clamp(1.4rem, 3vw, 2rem)' }}>{stat?.value}</p>
                <p className="label-tag text-navy-500/60" style={{ fontSize: '9px' }}>{stat?.label}</p>
              </div>
            ))}
          </div>

          {/* CTA buttons */}
          <div className="flex flex-col sm:flex-row gap-3 justify-center mb-4">
            <Link href="/register" className="btn-gold text-sm py-4 px-8 justify-center">
              <Icon name="ShieldCheckIcon" size={18} className="text-navy-900" />
              Get Started
            </Link>
            <button
              onClick={handleDownload}
              className="btn-outline text-sm py-4 px-8 justify-center"
            >
              <Icon name="ArrowDownTrayIcon" size={18} />
              Download Demo
            </button>
          </div>
        </div>
      </section>
      {/* Walkthrough */}
      <section className="pb-16 sm:pb-20 px-4 sm:px-6 bg-white border-t border-navy-100/60">
        <div className="max-w-7xl mx-auto pt-10">
          <WalkthroughContent showHeader={false} showTrustStrip showCTA />
        </div>
      </section>
      {/* Bottom CTA */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 bg-navy-900">
        <div className="max-w-3xl mx-auto text-center">
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-6" style={{ background: 'linear-gradient(135deg, rgba(201,168,76,0.2), rgba(201,168,76,0.1))', border: '1px solid rgba(201,168,76,0.3)' }}>
            <Icon name="ScaleIcon" size={28} className="text-gold-400" />
          </div>
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="w-8 h-px bg-gold-500" />
            <span className="label-tag text-gold-400 tracking-widest uppercase" style={{ fontSize: '9px' }}>Ready to Start</span>
            <div className="w-8 h-px bg-gold-500" />
          </div>
          <h2 className="font-display font-800 text-white mb-4" style={{ fontSize: 'clamp(1.5rem, 4vw, 2.5rem)', lineHeight: '1.1', letterSpacing: '-0.03em' }}>
            Ready to take control of your case?
          </h2>
          <p className="text-white/60 text-sm sm:text-base leading-relaxed mb-8 max-w-xl mx-auto">
            Join thousands of self-representing litigants who use CourtCraft to navigate UK family law with confidence.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/register" className="btn-gold text-sm py-4 px-10 justify-center">
              <Icon name="ShieldCheckIcon" size={18} className="text-navy-900" />
              Get Started
            </Link>
            <button
              onClick={handleDownload}
              className="btn-outline text-sm py-4 px-8 justify-center"
              style={{ color: 'rgba(255,255,255,0.8)', borderColor: 'rgba(255,255,255,0.2)' }}
            >
              <Icon name="ArrowDownTrayIcon" size={18} />
              Download Standalone Demo
            </button>
          </div>
          <p className="text-white/30 text-xs mt-4">Cancel anytime · GDPR compliant</p>
        </div>
      </section>
      <Footer />
    </main>
  );
}
