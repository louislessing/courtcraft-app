'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Icon from '@/components/ui/AppIcon';
import ToolsBentoSection from '@/app/homepage/components/ToolsBentoSection';

const tools = [
  { icon: 'SparklesIcon', name: 'AI Legal Agent', desc: 'Ask any UK family law question and get case-specific guidance.' },
  { icon: 'DocumentTextIcon', name: 'Document Builder', desc: 'Create court-ready position statements, witness statements, and C100 applications.' },
  { icon: 'CalendarDaysIcon', name: 'Hearing Scheduler', desc: 'Track all your court dates, deadlines, and hearing preparation tasks.' },
  { icon: 'FolderOpenIcon', name: 'Secure Vault', desc: 'Store and organise all your case documents in one encrypted location.' },
  { icon: 'ChartBarIcon', name: 'Finance Tracker', desc: 'Track financial disclosures and prepare for financial remedy hearings.' },
  { icon: 'ChatBubbleLeftRightIcon', name: 'Communications Logger', desc: 'Log all communications with the other party for use as evidence.' },
  { icon: 'ClipboardDocumentListIcon', name: 'Hearing Prep Checklist', desc: 'Step-by-step checklist to ensure you are fully prepared for every hearing.' },
  { icon: 'ScaleIcon', name: 'Court Filing Tracker', desc: 'Track all court filings, deadlines, and responses in one place.' },
  { icon: 'MagnifyingGlassIcon', name: 'Document Investigator', desc: 'AI-powered analysis of uploaded documents to identify key facts and inconsistencies.' },
  { icon: 'BuildingLibraryIcon', name: 'Court Report Builder', desc: 'Build comprehensive court reports with AI assistance.' },
  { icon: 'UserGroupIcon', name: 'McKenzie Friend Guidance', desc: 'Understand your rights and how to work effectively with a McKenzie Friend.' },
  { icon: 'ShieldCheckIcon', name: 'GDPR Rights Tool', desc: 'Exercise your data rights and manage GDPR requests related to your case.' },
  { icon: 'ClockIcon', name: 'Chronological Timeline', desc: 'Build a court-ready chronological timeline of events in your case.' },
  { icon: 'BoltIcon', name: 'Case Insights', desc: 'AI-generated insights and recommendations based on your case data.' },
  { icon: 'BookOpenIcon', name: 'Navigation Expert', desc: 'Step-by-step guidance through the family court process.' },
  { icon: 'ArrowTrendingUpIcon', name: 'Outcome Tracker', desc: 'Track hearing outcomes and monitor progress toward your case goals.' },
  { icon: 'BellAlertIcon', name: 'Intelligence Bar', desc: 'Real-time alerts and updates relevant to your case type and jurisdiction.' },
  { icon: 'DocumentCheckIcon', name: 'Live Chat Support', desc: 'Connect with the CourtCraft team for real-time guidance and support.' },
];

export default function FeaturesPage() {
  return (
    <main className="min-h-screen bg-white overflow-x-hidden">
      <Header />

      {/* Hero */}
      <section className="pt-28 sm:pt-32 pb-6 sm:pb-8 px-4 sm:px-6 bg-white">
        <div className="max-w-5xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-6"
            style={{ background: 'rgba(201,168,76,0.10)', border: '1px solid rgba(201,168,76,0.40)' }}>
            <Icon name="SparklesIcon" size={14} className="text-gold-600" />
            <span className="label-tag text-gold-600 tracking-widest uppercase" style={{ fontSize: '9px' }}>18 Professional Tools</span>
          </div>
          <h1 className="font-display font-900 text-navy-900 mb-4"
            style={{ fontSize: 'clamp(1.8rem, 6vw, 3.5rem)', lineHeight: '1.08', letterSpacing: '-0.03em' }}>
            Every Tool You Need to<br />
            <span className="shimmer-gold">Win Your Case</span>
          </h1>
          <p className="text-navy-700/70 text-sm sm:text-base leading-relaxed max-w-2xl mx-auto mb-8">
            CourtCraft Advocate gives you 18 AI-powered tools designed specifically for UK family court self-representation. Everything a solicitor would use — at a fraction of the cost.
          </p>
          <Link href="/register" className="btn-gold text-sm py-4 px-10 inline-flex items-center gap-2 justify-center">
            <Icon name="ShieldCheckIcon" size={18} className="text-navy-900" />
            Get Started
          </Link>
          <p className="text-xs text-navy-400 mt-3">No commitment · Cancel anytime</p>
        </div>
      </section>

      {/* Tools grid */}
      <section className="py-6 sm:py-10 px-4 sm:px-6 bg-gray-50">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {tools.map((tool, index) => (
              <div key={tool.name}
                className="bg-white rounded-2xl p-6 border border-gray-100 hover:border-gold-300 hover:shadow-md transition-all duration-300">
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0"
                    style={{ background: 'rgba(201,168,76,0.10)', border: '1px solid rgba(201,168,76,0.25)' }}>
                    <Icon name={tool.icon as any} size={20} className="text-gold-600" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-display font-800 text-navy-900 text-sm leading-tight">{tool.name}</h3>
                      <span className="text-[9px] font-700 text-gold-600 bg-gold-100 px-1.5 py-0.5 rounded-full border border-gold-200">
                        #{index + 1}
                      </span>
                    </div>
                    <p className="text-xs text-navy-600 leading-relaxed">{tool.desc}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <ToolsBentoSection />

      <Footer />
    </main>
  );
}
