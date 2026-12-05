import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';

import Header from '@/components/Header';
import DisclaimerSection from '@/app/homepage/components/DisclaimerSection';
import Footer from '@/components/Footer';
import FAQSection from '@/app/homepage/components/FAQSection';

export const metadata: Metadata = {
  title: 'About CourtCraft Advocate — UK Compliance-First AI Legal Guidance',
  description: 'CourtCraft Advocate is the only UK family court AI platform built from the ground up for UK GDPR Article 9 compliance, DASH domestic abuse safeguarding, and LSA 2007 non-reserved legal activity boundaries.',
  alternates: {
    canonical: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/about`,
  },
  openGraph: {
    title: 'About CourtCraft Advocate — UK Compliance-First AI Legal Guidance',
    description: 'Built for UK family court litigants in person. DASH-gated. GDPR Article 9 compliant. ICO Sandbox applicant. The only AI legal guidance platform designed around UK regulatory requirements from day one.',
    url: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/about`,
    type: 'website',
    images: [
      {
        url: '/assets/images/app_logo.png',
        width: 1200,
        height: 630,
        alt: 'CourtCraft Advocate — UK compliance-first AI legal guidance platform for family court self-representation',
      },
    ],
  },
};

// ─── About Hero ───────────────────────────────────────────────────────────────
function AboutHero() {
  return (
    <section className="pt-32 pb-8 px-4 sm:px-6 bg-white">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-8 h-px bg-gold-500" />
          <span className="label-tag text-gold-600 tracking-widest uppercase" style={{ fontSize: '9px' }}>About CourtCraft</span>
        </div>
        <h1
          className="font-display font-900 text-navy-900 mb-6"
          style={{ fontSize: 'clamp(2rem, 6vw, 3.8rem)', lineHeight: '1.06', letterSpacing: '-0.03em' }}
        >
          Built for the people the<br />
          <span className="shimmer-gold">legal system forgot.</span>
        </h1>
        <p className="text-navy-700/70 text-base sm:text-lg leading-relaxed max-w-2xl mb-8">
          We built CourtCraft from the ground up around UK regulation, UK family law, and the real needs of self-representing parents. Not a US tool adapted for the UK. Not a generic chatbot with a disclaimer. A purpose-built platform designed to give you the same analytical capability as a legal team — at a price that doesn't require selling your house to afford it.
        </p>
        <p className="text-navy-700/60 text-sm sm:text-base leading-relaxed max-w-2xl">
          CourtCraft Advocate exists because 80% of UK family court hearings now involve at least one litigant in person — yet the tools available to them were designed for solicitors, not for parents navigating the most difficult moments of their lives.
        </p>
      </div>
    </section>
  );
}

// ─── Mission & Values ─────────────────────────────────────────────────────────
function MissionSection() {
  const values = [
    {
      icon: '⚖️',
      title: 'Access to Justice',
      description: 'Legal representation costs £200–£400 per hour. We believe the quality of your legal preparation should not depend on the size of your bank account.',
    },
    {
      icon: '🛡️',
      title: 'Safety First',
      description: 'Every query is screened by our DASH domestic abuse risk classifier before any AI response is generated. Vulnerable users are protected at the infrastructure level, not as an afterthought.',
    },
    {
      icon: '🇬🇧',
      title: 'UK-Native by Design',
      description: 'Built around the Children Act 1989, Family Law Act 1996, UK GDPR, and the Legal Services Act 2007. Not retrofitted from a US product — designed for UK courts from day one.',
    },
    {
      icon: '🔒',
      title: 'Privacy Without Compromise',
      description: 'Your case data is yours. Full UK GDPR Article 9 compliance, DPIA completed, Article 30 RoPA maintained. We never use your data to train AI models.',
    },
  ];

  return (
    <section className="py-8 sm:py-12 px-4 sm:px-6 bg-gray-50">
      <div className="max-w-6xl mx-auto">
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-px bg-gold-500" />
            <span className="label-tag text-gold-600 tracking-widest uppercase" style={{ fontSize: '9px' }}>Our Mission</span>
          </div>
          <h2
            className="font-display font-800 text-navy-900 mb-4"
            style={{ fontSize: 'clamp(1.8rem, 5vw, 3rem)', lineHeight: '1.08', letterSpacing: '-0.03em' }}
          >
            Why we built this.
          </h2>
          <p className="text-navy-700/70 text-sm sm:text-base leading-relaxed max-w-2xl">
            CourtCraft was founded on a single belief: that every parent who walks into a UK family courtroom deserves to be prepared. Our four founding principles shape every decision we make.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {values.map((v) => (
            <div key={v.title} className="surface-card p-7 flex flex-col gap-4">
              <div className="w-12 h-12 rounded-2xl bg-gold-100/60 border border-gold-200/60 flex items-center justify-center">
                <span className="text-2xl" role="img" aria-hidden>{v.icon}</span>
              </div>
              <div>
                <h3 className="font-display font-700 text-navy-900 text-base mb-2">{v.title}</h3>
                <p className="text-navy-700/65 text-sm leading-relaxed">{v.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── UK Compliance Competitive Advantage Section ──────────────────────────────
function UKComplianceSection() {
  const pillars = [
    {
      icon: '🛡️',
      title: 'DASH Domestic Abuse Gate',
      tier: 'Tier 3 Protection',
      description: 'Every query is screened by a deterministic DASH risk classifier before any AI response is generated. Domestic abuse disclosures trigger immediate safety resources and block cloud AI entirely — no data leaves the platform.',
      badge: 'Deterministic · Pre-AI · Always On',
      color: 'red',
    },
    {
      icon: '👶',
      title: 'Child Arrangements Review Gate',
      tier: 'Tier 2 Safeguard',
      description: 'AI guidance on child arrangements matters is subject to a mandatory human review acknowledgement before delivery. The welfare of the child is the paramount consideration under s.1 Children Act 1989 — our architecture reflects that.',
      badge: 'Human Review · Paramountcy Principle',
      color: 'purple',
    },
    {
      icon: '🔒',
      title: 'UK GDPR Article 9 Compliance',
      tier: 'Special Category Data',
      description: 'Explicit consent obtained at onboarding for Article 9 special category data processing. DPIA completed. Article 30 RoPA maintained. Breach notification, erasure, portability, restriction, and objection rights all implemented.',
      badge: 'DPIA · RoPA · Article 9(2)(a)',
      color: 'blue',
    },
    {
      icon: '🏛️',
      title: 'ICO Sandbox Applicant',
      tier: 'Regulatory Engagement',
      description: 'CourtCraft has applied to the ICO Innovation Sandbox to obtain regulatory guidance on AI-assisted legal guidance for vulnerable users. We engage with the regulator proactively — not reactively.',
      badge: 'ICO Sandbox · Proactive Compliance',
      color: 'green',
    },
    {
      icon: '⚖️',
      title: 'LSA 2007 Non-Reserved Boundary',
      tier: 'Legal Services Act',
      description: 'CourtCraft operates strictly within the non-reserved legal activity boundary under the Legal Services Act 2007. We provide guidance, not legal advice. Every response is framed accordingly, with mandatory independent legal advice signposting.',
      badge: 'LSA 2007 · Non-Reserved Activity',
      color: 'yellow',
    },
    {
      icon: '🗂️',
      title: 'Tiered Data Architecture',
      tier: 'Three-Tier Classification',
      description: 'Every query is classified into Tier 1 (financial remedy), Tier 2 (child arrangements), or Tier 3 (domestic abuse). Each tier has distinct routing rules, AI handling, and safeguarding requirements — built into the infrastructure, not bolted on.',
      badge: 'Tier 1 · Tier 2 · Tier 3',
      color: 'indigo',
    },
  ];

  const colorMap: Record<string, { bg: string; border: string; badge: string; icon: string }> = {
    red: { bg: 'bg-red-50', border: 'border-red-200', badge: 'bg-red-100 text-red-700 border-red-200', icon: 'text-red-600' },
    purple: { bg: 'bg-purple-50', border: 'border-purple-200', badge: 'bg-purple-100 text-purple-700 border-purple-200', icon: 'text-purple-600' },
    blue: { bg: 'bg-blue-50', border: 'border-blue-200', badge: 'bg-blue-100 text-blue-700 border-blue-200', icon: 'text-blue-600' },
    green: { bg: 'bg-green-50', border: 'border-green-200', badge: 'bg-green-100 text-green-700 border-green-200', icon: 'text-green-600' },
    yellow: { bg: 'bg-yellow-50', border: 'border-yellow-200', badge: 'bg-yellow-100 text-yellow-700 border-yellow-200', icon: 'text-yellow-600' },
    indigo: { bg: 'bg-indigo-50', border: 'border-indigo-200', badge: 'bg-indigo-100 text-indigo-700 border-indigo-200', icon: 'text-indigo-600' },
  };

  return (
    <section className="py-8 sm:py-12 px-4 sm:px-6 bg-white">
      <div className="max-w-6xl mx-auto">
        {/* Section Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-px bg-gold-500" />
            <span className="label-tag text-gold-600 tracking-widest uppercase" style={{ fontSize: '9px' }}>UK Compliance Advantage</span>
          </div>
          <h2 className="font-display font-800 text-navy-900 mb-5" style={{ fontSize: 'clamp(1.8rem, 5vw, 3rem)', lineHeight: '1.08', letterSpacing: '-0.03em' }}>
            Built for UK regulation.<br />
            <span className="shimmer-gold">Not retrofitted to it.</span>
          </h2>
          <p className="text-navy-700/70 text-sm sm:text-base leading-relaxed max-w-2xl">
            Every other AI legal tool was built for the US market and adapted for the UK. CourtCraft was designed from the ground up around UK GDPR, the Legal Services Act 2007, the Children Act 1989, and the DASH domestic abuse risk framework.
          </p>
        </div>

        {/* Asymmetric bento grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          {pillars.map((pillar) => {
            const colors = colorMap[pillar.color];
            return (
              <div
                key={pillar.title}
                className="surface-card p-6 flex flex-col gap-4 group"
              >
                <div className="flex items-start gap-3">
                  <div className={`w-10 h-10 rounded-xl ${colors.bg} ${colors.border} border flex items-center justify-center flex-shrink-0`}>
                    <span className="text-lg" role="img" aria-hidden>{pillar.icon}</span>
                  </div>
                  <div>
                    <p className="font-display font-700 text-navy-900 text-sm leading-tight">{pillar.title}</p>
                    <p className={`text-xs font-700 mt-0.5 ${colors.icon}`}>{pillar.tier}</p>
                  </div>
                </div>
                <p className="text-navy-700/70 text-sm leading-relaxed flex-1">{pillar.description}</p>
                <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-700 border ${colors.badge}`}>
                  {pillar.badge}
                </span>
              </div>
            );
          })}
        </div>

        {/* Competitive comparison strip */}
        <div className="surface-card overflow-hidden">
          <div className="px-6 py-4 border-b border-navy-100/60">
            <h3 className="font-display font-700 text-navy-900 text-sm">How CourtCraft compares on UK compliance</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-navy-100/60">
                  <th className="text-left px-6 py-3 text-navy-500/70 text-xs font-700 uppercase tracking-wide">Compliance Feature</th>
                  <th className="text-center px-4 py-3 text-gold-600 text-xs font-700 uppercase tracking-wide">CourtCraft</th>
                  <th className="text-center px-4 py-3 text-navy-400 text-xs font-700 uppercase tracking-wide">US-origin AI tools</th>
                  <th className="text-center px-4 py-3 text-navy-400 text-xs font-700 uppercase tracking-wide">Generic UK chatbots</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-100/40">
                {[
                  ['DASH domestic abuse risk gate', '✅ Deterministic, pre-AI', '❌ None', '❌ None'],
                  ['UK GDPR Article 9 special category handling', '✅ Full — DPIA, RoPA, consent', '⚠️ Partial — US CCPA focus', '⚠️ Basic privacy policy only'],
                  ['Child arrangements human review gate', '✅ Tier 2 safeguard', '❌ None', '❌ None'],
                  ['LSA 2007 non-reserved boundary', '✅ Hardcoded in system prompt', '❌ Not applicable', '⚠️ Disclaimer only'],
                  ['ICO regulatory engagement', '✅ Sandbox applicant', '❌ None', '❌ None'],
                  ['Tiered data sensitivity architecture', '✅ 3-tier classifier', '❌ None', '❌ None'],
                  ['PII stripping before third-party AI calls', '✅ Mandatory, pre-call', '❌ None', '❌ None'],
                ].map(([feature, courtcraft, us, generic]) => (
                  <tr key={feature} className="hover:bg-gold-100/20 transition-colors">
                    <td className="px-6 py-3 text-navy-700/70 text-xs">{feature}</td>
                    <td className="px-4 py-3 text-center text-xs text-green-600 font-700">{courtcraft}</td>
                    <td className="px-4 py-3 text-center text-xs text-navy-400">{us}</td>
                    <td className="px-4 py-3 text-center text-xs text-navy-400">{generic}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── About CTA ────────────────────────────────────────────────────────────────
function AboutCTA() {
  return (
    <section className="py-8 sm:py-12 px-4 sm:px-6 bg-navy-900">
      <div className="max-w-3xl mx-auto text-center">
        <h2
          className="font-display font-900 text-white mb-4"
          style={{ fontSize: 'clamp(1.5rem, 4vw, 2.5rem)', lineHeight: '1.1' }}
        >
          Ready to prepare your case?
        </h2>
        <p className="text-white/60 text-sm sm:text-base leading-relaxed mb-8 max-w-lg mx-auto">
          Join thousands of UK parents who have used CourtCraft to walk into court prepared, confident, and informed.
        </p>
        <Link href="/register" className="btn-gold text-sm py-4 px-10 inline-flex items-center gap-2 justify-center">
          Get Started
        </Link>
      </div>
    </section>
  );
}

export default function AboutPage() {
  return (
    <main className="min-h-screen bg-white overflow-x-hidden">
      <Header />
      <AboutHero />
      <MissionSection />
      <UKComplianceSection />
      <FAQSection />
      <AboutCTA />
      <DisclaimerSection />
      <Footer />
    </main>
  );
}
