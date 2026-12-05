import React from 'react';
import type { Metadata } from 'next';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import PricingSection from '@/app/homepage/components/PricingSection';
import BackButton from '@/components/ui/BackButton';

export const metadata: Metadata = {
  title: 'Pricing — CourtCraft Advocate',
  description: 'Full access to every CourtCraft Advocate tool for £45/month. AI legal assistant, 50+ document templates, McKenzie Friend support, and more. Cancel anytime.',
  alternates: {
    canonical: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/pricing`,
  },
  openGraph: {
    title: 'Pricing — CourtCraft Advocate',
    description: 'Everything a solicitor would give you at a fraction of the cost. £45/month, cancel anytime.',
    url: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/pricing`,
    type: 'website',
    images: [
      {
        url: '/assets/images/app_logo.png',
        width: 1200,
        height: 630,
        alt: 'CourtCraft Advocate Pricing — £45/month for full access',
      },
    ],
  },
};

export default function PricingPage() {
  return (
    <main className="min-h-screen bg-white overflow-x-hidden">
      <Header />

      {/* Page intro */}
      <section className="pt-24 sm:pt-28 lg:pt-32 pb-0 px-4 sm:px-6 bg-white">
        <div className="max-w-5xl mx-auto">
          <div className="mb-4 sm:mb-6">
            <BackButton />
          </div>
          <div className="flex items-center gap-3 mb-3 sm:mb-4">
            <div className="w-8 h-px bg-gold-500" />
            <span className="label-tag text-gold-600 tracking-widest uppercase" style={{ fontSize: '9px' }}>
              Simple, Transparent Pricing
            </span>
          </div>
          <h1
            className="text-navy-900 font-display font-800 mb-3"
            style={{ fontSize: 'clamp(1.8rem, 6vw, 3.5rem)', lineHeight: '1.08', letterSpacing: '-0.03em' }}
          >
            One Plan.<br className="hidden sm:block" />
            <span className="shimmer-gold"> Everything Included.</span>
          </h1>
          <p className="text-navy-700/70 text-sm sm:text-base leading-relaxed max-w-xl mb-4">
            No hidden fees, no per-document charges, no upsells. One flat monthly price gives you full access to every tool on the platform.
          </p>
        </div>
      </section>

      <PricingSection />

      {/* Urgency + social proof */}
      <section className="py-6 sm:py-8 px-4 sm:px-6 bg-white border-t border-gray-100">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="font-display font-800 text-navy-900 mb-3" style={{ fontSize: 'clamp(1.3rem, 3.5vw, 2rem)', lineHeight: '1.15' }}>
            Got a hearing coming up?
          </h2>
          <p className="text-navy-600 text-sm sm:text-base leading-relaxed mb-6 max-w-lg mx-auto">
            Get fully prepared in 48 hours. Our AI assistant, document builder, and McKenzie Friend support are available the moment you sign up.
          </p>
          <a href="/register" className="btn-gold text-sm py-4 px-10 inline-flex items-center gap-2 justify-center">
            Get Started
          </a>
        </div>
      </section>

      <Footer />
    </main>
  );
}
