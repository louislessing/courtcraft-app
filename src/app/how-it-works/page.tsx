'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Icon from '@/components/ui/AppIcon';
import { createClient } from '@/lib/supabase/client';
import HowItWorksSection from '@/app/homepage/components/HowItWorksSection';

interface AccordionItem {
  q: string;
  a: string;
}

const faqs: AccordionItem[] = [
  {
    q: 'Does the AI Agent replace a solicitor?',
    a: 'No. The CourtCraft Core AI Agent is a McKenzie Friend support tool. It provides AI-generated legal information to help you understand your position, prepare documents, and navigate court processes. It does not constitute formal legal advice. For complex matters, always consult a qualified solicitor.',
  },
  {
    q: 'How does the agent use my vault files?',
    a: 'When you select files from your Secure Vault before sending a message, the agent reads the full text of those documents and incorporates them into its analysis. It can cross-reference dates, names, financial figures, and court orders directly from your uploaded evidence.',
  },
  {
    q: 'Is my case data kept private?',
    a: 'Yes. Your vault files and case data are stored securely in your private Supabase account. The AI agent only accesses files you explicitly select for a session. No data is shared with third parties or used to train AI models.',
  },
  {
    q: 'Can the agent save its responses to my vault?',
    a: 'Yes. Every AI response includes a "Save to Vault" button. Saved responses are stored in the "AI Generated" folder in your Secure Vault, giving you a permanent record of all AI-assisted analysis.',
  },
  {
    q: 'What legislation does the agent know?',
    a: 'The agent has deep knowledge of the Children Act 1989, Family Law Act 1996, Matrimonial Causes Act 1973, Family Procedure Rules 2010, and all associated practice directions. It also uses real-time Perplexity research to surface recent case law and legislative updates from 2018 onwards.',
  },
];

const vaultCapabilities = [
  {
    icon: 'DocumentTextIcon',
    title: 'Read & Analyse Documents',
    desc: 'Upload witness statements, court orders, correspondence, or financial schedules. The agent reads the full text and references specific facts, dates, and figures in its responses.',
  },
  {
    icon: 'MagnifyingGlassIcon',
    title: 'Cross-Reference Evidence',
    desc: 'Select multiple vault files at once. The agent identifies contradictions, gaps, and supporting evidence across your entire document set.',
  },
  {
    icon: 'PencilSquareIcon',
    title: 'Generate & Save Outputs',
    desc: 'Ask the agent to draft a position statement, chronology, or response letter. Save the result directly to your vault with one click.',
  },
  {
    icon: 'ShieldCheckIcon',
    title: 'Secure, Private Context',
    desc: 'Only files you explicitly select are shared with the agent per session. Nothing is retained between sessions unless you save it.',
  },
];

const questionTips = [
  {
    label: 'Include the specific order or legislation',
    bad: 'What are my rights?',
    good: 'Under a Child Arrangements Order made on 14 March 2024, the respondent has missed three contact sessions. What are my options under the Children Act 1989?',
  },
  {
    label: 'Reference your vault files',
    bad: 'Analyse my documents.',
    good: "I have uploaded the CAFCASS report from January 2025 and the respondent\'s Form E. What inconsistencies should I highlight at the FDR hearing?",
  },
  {
    label: 'State the hearing type and date',
    bad: 'Help me prepare for court.',
    good: 'I have a Dispute Resolution Appointment on 12 June 2025 at Manchester Family Court. Draft a concise position statement addressing the outstanding contact dispute.',
  },
  {
    label: 'Ask for a specific output',
    bad: 'Tell me about non-molestation orders.',
    good: 'Draft a supporting statement for a without-notice non-molestation order application under the Family Law Act 1996 s.42, based on the incident log I have uploaded.',
  },
];

const agentCapabilities = [
  { icon: 'ScaleIcon', title: 'UK Family Law Specialist', desc: 'Children Act 1989, FLA 1996, MCA 1973, FPR 2010, and all practice directions.' },
  { icon: 'MagnifyingGlassIcon', title: 'Real-Time Legal Research', desc: 'Perplexity integration pulls live case law and legislation updates before every response.' },
  { icon: 'DocumentCheckIcon', title: 'Court Document Drafting', desc: 'Position statements, skeleton arguments, chronologies, witness statements, and more.' },
  { icon: 'CalendarDaysIcon', title: 'Case-Anchored Responses', desc: 'Reads your hearing dates, timeline, contacts, and finance data to give case-specific guidance.' },
  { icon: 'LockClosedIcon', title: 'Vault File Integration', desc: 'Analyses uploaded evidence and saves AI outputs directly to your Secure Vault.' },
  { icon: 'SpeakerWaveIcon', title: 'Text-to-Speech Output', desc: 'Listen to any AI response hands-free — useful when reviewing documents or preparing in court.' },
];

function Accordion({ items }: { items: AccordionItem[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <div key={i} className="surface-card overflow-hidden">
          <button
            className="w-full flex items-center justify-between gap-4 px-6 py-5 text-left bg-white hover:bg-gold-100/20 transition-colors"
            onClick={() => setOpen(open === i ? null : i)}
            aria-expanded={open === i}
          >
            <span className="font-display font-700 text-navy-900 text-sm sm:text-base">{item.q}</span>
            <Icon
              name={open === i ? 'ChevronUpIcon' : 'ChevronDownIcon'}
              size={18}
              className="text-gold-500 flex-shrink-0"
            />
          </button>
          {open === i && (
            <div className="px-6 py-5 text-navy-700/70 text-sm leading-relaxed border-t border-navy-100/60">
              {item.a}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export default function HowItWorksPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const supabase = createClient();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setIsAuthenticated(!!data.session?.user);
    });
  }, []);

  const primaryCTA = isAuthenticated
    ? { href: '/dashboard', text: 'Open the AI Agent' }
    : { href: '/register', text: 'Get Started' };

  return (
    <main className="min-h-screen bg-white overflow-x-hidden">
      <Header />

      {/* Hero */}
      <section className="relative pt-32 pb-10 px-4 sm:px-6 overflow-hidden bg-white">
        <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse 60% 50% at 70% 50%, rgba(201,168,76,0.06), transparent)' }} />

        <div className="max-w-4xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-2 rounded-full px-4 py-2 mb-8" style={{ background: 'rgba(201,168,76,0.10)', border: '1px solid rgba(201,168,76,0.40)' }}>
            <Icon name="SparklesIcon" size={14} className="text-gold-600" />
            <span className="label-tag text-gold-600 tracking-widest uppercase" style={{ fontSize: '9px' }}>CourtCraft Core AI Agent</span>
          </div>
          <h1 className="font-display font-800 text-navy-900 mb-6" style={{ fontSize: 'clamp(1.8rem, 6vw, 3.5rem)', lineHeight: '1.08', letterSpacing: '-0.03em' }}>
            How the AI Agent <span className="shimmer-gold">Works</span>
          </h1>
          <p className="text-navy-700/70 text-sm sm:text-base leading-relaxed max-w-2xl mx-auto mb-10">
            Understand what the CourtCraft Core AI Agent can do, how it reads your vault files, and how to ask questions that get the most accurate, case-specific legal guidance.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href={primaryCTA.href} className="btn-gold text-sm py-3 px-8">
              {primaryCTA.text}
            </Link>
            {!isAuthenticated && (
              <Link href="/how-it-works#capabilities" className="btn-outline text-sm py-3 px-8">
                See Capabilities
              </Link>
            )}
          </div>
          {!isAuthenticated && (
            <p className="text-xs text-navy-400 mt-4">No commitment · Cancel anytime</p>
          )}
        </div>
      </section>

      {/* What the Agent Can Do */}
      <section id="capabilities" className="py-8 sm:py-12 px-4 sm:px-6 bg-white">
        <div className="max-w-6xl mx-auto">
          <div className="mb-6">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-8 h-px bg-gold-500" />
              <span className="label-tag text-gold-600 tracking-widest uppercase" style={{ fontSize: '9px' }}>Capabilities</span>
            </div>
            <h2 className="font-display font-800 text-navy-900" style={{ fontSize: 'clamp(1.8rem, 5vw, 3rem)', lineHeight: '1.08', letterSpacing: '-0.03em' }}>What the agent can do</h2>
          </div>

          {/* Bento grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Large feature card */}
            <div className="lg:col-span-2 surface-card p-8 flex flex-col gap-4 group">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: 'rgba(201,168,76,0.10)', border: '1px solid rgba(201,168,76,0.30)' }}>
                <Icon name="ScaleIcon" size={22} className="text-gold-600" />
              </div>
              <div>
                <h3 className="font-display font-700 text-navy-900 text-xl mb-2">UK Family Law Specialist</h3>
                <p className="text-navy-700/65 text-sm leading-relaxed">
                  Deep expertise across Children Act 1989, Family Law Act 1996, Matrimonial Causes Act 1973, and Family Procedure Rules 2010. The agent cites specific sections, practice directions, and recent case law in every response — not generic summaries.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 mt-auto">
                {['Children Act 1989', 'FLA 1996', 'MCA 1973', 'FPR 2010', 'CAFCASS'].map((tag) => (
                  <span key={tag} className="text-xs bg-gold-100/60 border border-gold-200/60 text-navy-600 rounded-full px-3 py-1">{tag}</span>
                ))}
              </div>
            </div>

            {/* Real-time research card */}
            <div className="surface-card p-8 flex flex-col gap-4 group" style={{ background: 'rgba(201,168,76,0.04)' }}>
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: 'rgba(201,168,76,0.12)', border: '1px solid rgba(201,168,76,0.35)' }}>
                <Icon name="MagnifyingGlassIcon" size={22} className="text-gold-600" />
              </div>
              <div>
                <h3 className="font-display font-700 text-navy-900 text-lg mb-2">Real-Time Legal Research</h3>
                <p className="text-navy-700/65 text-sm leading-relaxed">
                  Perplexity runs a live search before every response — surfacing recent judgments, updated legislation, and FPR procedural rules from 2018 to today.
                </p>
              </div>
              <div className="mt-auto flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                <span className="text-green-600 text-xs font-700">Live research active</span>
              </div>
            </div>

            {[
              { icon: 'DocumentCheckIcon', title: 'Court Document Drafting', desc: 'Position statements, skeleton arguments, chronologies, witness statements, and more.' },
              { icon: 'CalendarDaysIcon', title: 'Case-Anchored Responses', desc: 'Reads your hearing dates, timeline, contacts, and finance data to give case-specific guidance.' },
              { icon: 'LockClosedIcon', title: 'Vault File Integration', desc: 'Analyses uploaded evidence and saves AI outputs directly to your Secure Vault.' },
              { icon: 'SpeakerWaveIcon', title: 'Text-to-Speech Output', desc: 'Listen to any AI response hands-free — useful when reviewing documents or preparing in court.' },
            ].map((cap) => (
              <div key={cap.title} className="surface-card p-6 flex flex-col gap-3 group">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(201,168,76,0.10)', border: '1px solid rgba(201,168,76,0.25)' }}>
                  <Icon name={cap.icon as any} size={18} className="text-gold-600" />
                </div>
                <div>
                  <h3 className="font-display font-700 text-navy-900 text-base mb-1">{cap.title}</h3>
                  <p className="text-navy-700/60 text-sm leading-relaxed">{cap.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Steps */}
      <HowItWorksSection />

      {/* Bottom CTA */}
      <section className="py-8 sm:py-12 px-4 sm:px-6 bg-navy-900">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="font-display font-900 text-white mb-4" style={{ fontSize: 'clamp(1.4rem, 4vw, 2.2rem)' }}>
            Ready to prepare your case?
          </h2>
          <p className="text-white/60 text-sm mb-8 max-w-lg mx-auto">
            Get full access to the AI Agent and all 18 tools.
          </p>
          <Link href={primaryCTA.href} className="btn-gold text-sm py-4 px-10 inline-flex items-center gap-2 justify-center">
            {primaryCTA.text}
          </Link>
        </div>
      </section>

      <Footer />
    </main>
  );
}
