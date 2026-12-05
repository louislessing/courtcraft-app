/**
 * CourtCraft Advocate™ — Investor-Facing Compliance Summary
 * © 2024–2026 CourtCraft Advocate Ltd. All rights reserved.
 *
 * Compliance status page for investors, regulators, and due diligence.
 * Shows ICO registration, DPIA status, processor agreements, DASH gate, and launch readiness.
 */

import React from 'react';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import BackButton from '@/components/ui/BackButton';

export const metadata = {
  title: 'Compliance Summary | CourtCraft Advocate',
  description:
    'CourtCraft Advocate regulatory compliance summary — ICO registration, UK GDPR compliance status, DASH safety gate, data processor agreements, and launch readiness for investors and regulators.',
  robots: { index: false, follow: false },
};

interface ComplianceItem {
  category: string;
  item: string;
  status: 'complete' | 'in_progress' | 'pending' | 'na';
  detail: string;
  link?: string;
}

const COMPLIANCE_ITEMS: ComplianceItem[] = [
  // ICO Registration
  { category: 'ICO Registration', item: 'Data Controller Registration', status: 'complete', detail: 'Registered with ICO under ZB812547', link: 'https://ico.org.uk/ESDWebPages/Entry/ZB812547' },
  { category: 'ICO Registration', item: 'Data Protection Officer', status: 'in_progress', detail: 'DPO appointment in progress — required before full commercial launch' },
  { category: 'ICO Registration', item: 'ICO Sandbox Engagement', status: 'complete', detail: 'ICO Regulatory Sandbox referenced (not SRA — CourtCraft is not a regulated legal firm)' },

  // UK GDPR Documentation
  { category: 'UK GDPR Documentation', item: 'Privacy Policy', status: 'complete', detail: 'Full UK GDPR-compliant privacy policy published', link: '/privacy' },
  { category: 'UK GDPR Documentation', item: 'DPIA (Article 35)', status: 'complete', detail: 'Data Protection Impact Assessment published and linked from footer', link: '/dpia' },
  { category: 'UK GDPR Documentation', item: 'Legitimate Interests Assessment', status: 'complete', detail: 'LIA completed for all Article 6(1)(f) processing activities', link: '/lia' },
  { category: 'UK GDPR Documentation', item: 'Article 33 Breach Notification Procedure', status: 'complete', detail: '72-hour ICO notification workflow and internal incident log implemented', link: '/breach-notification' },
  { category: 'UK GDPR Documentation', item: 'Records of Processing Activities (RoPA)', status: 'complete', detail: 'Full Article 30 RoPA published — 10 processing activities documented with legal basis, data categories, retention periods, and third-party processors', link: '/ropa' },

  // Data Subject Rights
  { category: 'Data Subject Rights', item: 'Right of Access (Article 15)', status: 'complete', detail: 'Full data export (JSON) available via GDPR Compliance Centre in dashboard' },
  { category: 'Data Subject Rights', item: 'Right to Erasure (Article 17)', status: 'complete', detail: 'Account deletion request workflow implemented with 30-day processing SLA' },
  { category: 'Data Subject Rights', item: 'Right to Data Portability (Article 20)', status: 'complete', detail: 'Machine-readable JSON export of all user data available on demand' },
  { category: 'Data Subject Rights', item: 'Right to Rectification (Article 16)', status: 'complete', detail: 'Profile data correction available via GDPR Compliance Centre' },
  { category: 'Data Subject Rights', item: 'Right to Restriction (Article 18)', status: 'complete', detail: 'Article 18 restriction request workflow implemented in GDPR Compliance Centre — users can submit restriction requests with reason; logged to gdpr_requests table; email confirmation sent' },
  { category: 'Data Subject Rights', item: 'Right to Object (Article 21)', status: 'complete', detail: 'Article 21 objection workflow implemented in GDPR Compliance Centre — users can object to legitimate interest processing and direct marketing; grounds selection and reason required; logged and email confirmation sent' },

  // Article 9 Special Category Data
  { category: 'Special Category Data', item: 'Article 9 Explicit Consent Modal', status: 'complete', detail: 'Shown to all new users before any special category data is processed' },
  { category: 'Special Category Data', item: 'DASH Domestic Abuse Safety Gate', status: 'complete', detail: 'Deterministic (non-AI) gate with 40+ patterns; CRITICAL tier blocks AI and shows non-dismissible crisis modal with NSPCC (0808 800 5000) and Samaritans (116 123)' },
  { category: 'Special Category Data', item: 'DASH Audit Log', status: 'complete', detail: 'Anonymised DASH screening events logged for regulatory compliance' },
  { category: 'Special Category Data', item: 'Special Category Data Encryption', status: 'complete', detail: 'All data encrypted at rest (AES-256) and in transit (TLS 1.3) via Supabase' },

  // Data Processor Agreements (Article 28)
  { category: 'Processor Agreements (Art. 28)', item: 'Supabase Inc. — DPA', status: 'in_progress', detail: 'DPA available at supabase.com/dpa — must be executed before full launch', link: 'https://supabase.com/dpa' },
  { category: 'Processor Agreements (Art. 28)', item: 'Anthropic PBC — DPA', status: 'in_progress', detail: 'Data Processing Addendum available — must be executed before full launch', link: 'https://anthropic.com/legal/data-processing-addendum' },
  { category: 'Processor Agreements (Art. 28)', item: 'OpenAI LLC — DPA', status: 'in_progress', detail: 'Data Processing Addendum available — must be executed before full launch', link: 'https://openai.com/policies/data-processing-addendum' },
  { category: 'Processor Agreements (Art. 28)', item: 'Stripe Inc. — DPA', status: 'in_progress', detail: 'Stripe Data Processing Agreement available — must be executed', link: 'https://stripe.com/legal/dpa' },
  { category: 'Processor Agreements (Art. 28)', item: 'Resend Inc. — DPA', status: 'in_progress', detail: 'DPA required for transactional email processing' },
  { category: 'Processor Agreements (Art. 28)', item: 'Perplexity AI — DPA + PII Stripping', status: 'in_progress', detail: 'No Article 28 DPA executed. PII-stripping implemented as interim measure — all personal data stripped before Perplexity API calls. DPA required before full launch.' },
  { category: 'Processor Agreements (Art. 28)', item: 'Calendly LLC — DPA', status: 'in_progress', detail: 'DPA available at calendly.com/legal/dpa', link: 'https://calendly.com/legal/dpa' },

  // AI Governance
  { category: 'AI Governance', item: 'AI Disclaimer & Limitations', status: 'complete', detail: 'Clear AI disclaimers on all AI-generated content; mandatory human review before court submission' },
  { category: 'AI Governance', item: 'No Automated Decision-Making', status: 'complete', detail: 'No Article 22 automated decisions with legal effect — all AI output requires human review' },
  { category: 'AI Governance', item: 'AI Safety Institute Clarification', status: 'complete', detail: 'Platform correctly identifies ICO (not AISI) as the relevant regulator' },
  { category: 'AI Governance', item: 'Embedding Model (voyage-3.5)', status: 'complete', detail: 'voyage-3.5 configured as active embedding model; pgvector storage implemented' },
  { category: 'AI Governance', item: 'Court of Protection Hard Block', status: 'complete', detail: 'AI agent hard-coded to refuse Court of Protection / MCA 2005 matters and display Official Solicitor referral' },
  { category: 'AI Governance', item: 'Public Law PLO Detection + Legal Aid Gate', status: 'complete', detail: 'AI agent detects care proceedings / PLO triggers and displays mandatory legal aid gate before any guidance' },
  { category: 'AI Governance', item: 'BAILII Unreported Cases Disclosure', status: 'complete', detail: 'Mandatory disclosure added to all AI responses citing case law: results represent reported principles only — the majority of family court decisions are never published' },
  { category: 'AI Governance', item: 'Perplexity PII Stripping', status: 'complete', detail: 'PII-stripping function implemented in legal-research API route — removes names, postcodes, phone numbers, email addresses, case references, NI numbers, and addresses before every Perplexity call' },

  // Legal Compliance
  { category: 'Legal Compliance', item: 'McKenzie Friend Guidance Accuracy', status: 'complete', detail: 'Corrected per McKenzie v McKenzie [1970]; Legal Services Act 2007 boundaries accurate' },
  { category: 'Legal Compliance', item: 'SRA Sandbox References Removed', status: 'complete', detail: 'All SRA sandbox references removed — CourtCraft is not a regulated legal firm' },
  { category: 'Legal Compliance', item: 'ICO Registration Displayed', status: 'complete', detail: 'ZB812547 displayed in Privacy Policy, DPIA, consent modal, and GDPR widget' },
  { category: 'Legal Compliance', item: 'Terms of Service', status: 'complete', detail: 'UK-law governed terms with accurate McKenzie Friend and liability provisions', link: '/terms' },
  { category: 'Legal Compliance', item: 'Non-Restoration Principle Warning', status: 'complete', detail: 'Onboarding Step 1 now displays mandatory warning that consumer AI use constitutes irreversible confidentiality breach that cannot be restored by any subsequent DPA' },

  // External Legal Actions Required (cannot be completed in code)
  { category: 'External Legal Actions Required', item: 'Voyage AI — IDTA / Article 46 Transfer Mechanism', status: 'pending', detail: 'REQUIRED BEFORE LAUNCH: Voyage AI has no EU/UK region. An International Data Transfer Agreement (IDTA) is required under Article 46 UK GDPR for special category data. Resolution options: (1) Execute IDTA with Voyage AI; (2) Route via Azure UK South deployment; (3) Self-host on AWS eu-west-2. Current direct API call to api.voyageai.com is an Article 46 violation for special category data.' },
  { category: 'External Legal Actions Required', item: 'Anthropic PBC — IDTA + UK-US Data Bridge Trigger Clause', status: 'pending', detail: 'REQUIRED BEFORE LAUNCH: Anthropic API is used directly (not via AWS Bedrock). An IDTA is required with 4 non-standard terms including an automatic trigger clause for UK-US Data Bridge suspension. Anthropic Schedule B.3 special category amendment required. Estimated cost: £2,000–£4,000 legal fees. Alternative: migrate to AWS Bedrock eu-west-2.' },
  { category: 'External Legal Actions Required', item: 'Tiered Data Architecture Enforcement', status: 'pending', detail: 'ARCHITECTURAL REQUIREMENT: Report mandates Tier 1 (divorce/financial remedy) via AWS Bedrock eu-west-2 only; Tier 2 (child arrangements) with human review gate; Tier 3 (domestic abuse/PD12J/CAFCASS) via Mac Studio M4 Max local processing ONLY — never cloud API. Currently all AI requests route through the same API regardless of data sensitivity. Tier 3 prohibition is architecturally violated for DASH-flagged cases.' },
  { category: 'External Legal Actions Required', item: 'Supabase Region Confirmation (eu-west-2)', status: 'pending', detail: 'IRREVERSIBLE DECISION: Supabase region must be confirmed as eu-west-2 (London) before first production client data. This decision cannot be changed after data is stored. Confirm region in Supabase dashboard and document as Gate Evidence G1. No confirmation on record.' },
  { category: 'External Legal Actions Required', item: 'Professional Indemnity & Cyber Insurance', status: 'pending', detail: 'REQUIRED BEFORE PHASE 2 (first production client data): E&O (Errors & Omissions) and Cyber Liability insurance must be bound. Recommended brokers: Insure24, Lockton. This is a hard gate before accepting paying clients with live case data.' },
  { category: 'External Legal Actions Required', item: 'LSA 2007 Written Legal Opinion', status: 'pending', detail: 'REQUIRED BEFORE LAUNCH: A written legal opinion from a qualified solicitor confirming CourtCraft\'s activities are non-reserved under the Legal Services Act 2007. Estimated cost: £3,500. This opinion is required for investor due diligence and regulatory credibility. Not yet commissioned.' },
  { category: 'External Legal Actions Required', item: 'TNA Computational Analysis Licence', status: 'pending', detail: 'REQUIRED BEFORE RAG CORPUS CONSTRUCTION: A licence from The National Archives (TNA) is required before using the TNA Find Case Law API for RAG corpus construction. BAILII Terms of Service prohibit bulk downloading. No TNA licence has been applied for.' },
  { category: 'External Legal Actions Required', item: 'Phase 0 Kill-Switch Test (Gate Evidence G11)', status: 'pending', detail: 'REQUIRED BEFORE LAUNCH: Documented Phase 0 kill-switch test comparing voyage-3.5 vs voyage-law-2 vs Qwen3 8B on 3 UK family court documents with 30 queries. Results must be logged as Gate Evidence G11. No test has been conducted or documented.' },
];

const STATUS_CONFIG = {
  complete: { label: 'Complete', color: 'bg-green-100 text-green-800 border-green-200', dot: 'bg-green-500' },
  in_progress: { label: 'In Progress', color: 'bg-amber-100 text-amber-800 border-amber-200', dot: 'bg-amber-500' },
  pending: { label: 'Pending', color: 'bg-red-100 text-red-800 border-red-200', dot: 'bg-red-500' },
  na: { label: 'N/A', color: 'bg-gray-100 text-gray-600 border-gray-200', dot: 'bg-gray-400' },
};

export default function CompliancePage() {
  const categories = [...new Set(COMPLIANCE_ITEMS.map((i) => i.category))];

  const totalItems = COMPLIANCE_ITEMS.length;
  const completeItems = COMPLIANCE_ITEMS.filter((i) => i.status === 'complete').length;
  const inProgressItems = COMPLIANCE_ITEMS.filter((i) => i.status === 'in_progress').length;
  const pendingItems = COMPLIANCE_ITEMS.filter((i) => i.status === 'pending').length;
  const completionPct = Math.round((completeItems / totalItems) * 100);

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Header />
      <main className="flex-1 py-16 sm:py-24 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto">
          <div className="mb-6">
            <BackButton />
          </div>

          {/* Page Header */}
          <div className="mb-10">
            <p className="text-xs font-display font-700 text-gold-600 tracking-widest uppercase mb-3">
              Regulatory Compliance
            </p>
            <h1 className="text-3xl sm:text-4xl font-display font-900 tracking-tight mb-4 text-navy-900">
              Compliance Summary
            </h1>
            <p className="text-sm text-navy-500 mb-2">
              For investors, regulators, and due diligence — CourtCraft Advocate Ltd
            </p>
            <p className="text-xs text-navy-400">
              ICO Registration No. <strong>ZB812547</strong> &nbsp;|&nbsp; Last updated: May 2026
            </p>
          </div>

          {/* Executive Summary */}
          <div className="rounded-2xl bg-navy-900 p-6 sm:p-8 mb-10 text-white">
            <div className="flex items-start gap-4 mb-6">
              <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-gold-500/20 border border-gold-500/30 flex items-center justify-center">
                <svg className="w-6 h-6 text-gold-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <div>
                <h2 className="text-xl font-display font-800 text-white mb-1">Executive Compliance Summary</h2>
                <p className="text-white/60 text-sm">CourtCraft Advocate Ltd — UK GDPR &amp; Regulatory Compliance Status</p>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-700 text-white/80">Overall Compliance Progress</span>
                <span className="text-2xl font-display font-900 text-gold-400">{completionPct}%</span>
              </div>
              <div className="h-3 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-gold-500 to-gold-400 transition-all"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
              <div className="flex gap-4 mt-3 text-xs">
                <span className="text-green-400 font-600">✓ {completeItems} Complete</span>
                <span className="text-amber-400 font-600">⟳ {inProgressItems} In Progress</span>
                <span className="text-red-400 font-600">○ {pendingItems} Pending</span>
              </div>
            </div>

            {/* Key Facts */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'ICO Registration', value: 'ZB812547', sub: 'Verified' },
                { label: 'DASH Safety Gate', value: 'Active', sub: '40+ patterns' },
                { label: 'Data Subjects Rights', value: '4 of 6', sub: 'Implemented' },
                { label: 'Processor DPAs', value: '0 of 7', sub: 'Executed (pending)' },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl bg-white/5 border border-white/10 p-4 text-center">
                  <p className="text-lg font-display font-900 text-gold-400">{stat.value}</p>
                  <p className="text-xs font-700 text-white/80 mt-0.5">{stat.label}</p>
                  <p className="text-xs text-white/40 mt-0.5">{stat.sub}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Pre-Launch Checklist */}
          <section className="rounded-2xl border border-amber-200 bg-amber-50 overflow-hidden mb-10">
            <div className="bg-amber-600 px-6 py-4">
              <h2 className="text-white font-display font-700 text-base">⚠️ Pre-Launch Requirements</h2>
            </div>
            <div className="p-6">
              <p className="text-sm text-navy-700 mb-4">
                The following items must be completed before full commercial launch to ensure UK GDPR compliance:
              </p>
              <div className="space-y-2">
                {[
                  { item: 'Appoint a qualified Data Protection Officer (DPO)', priority: 'Critical' },
                  { item: 'Execute Article 28 DPA with Supabase Inc.', priority: 'Critical' },
                  { item: 'Execute Article 28 DPA with Anthropic PBC', priority: 'Critical' },
                  { item: 'Execute Article 28 DPA with OpenAI LLC', priority: 'Critical' },
                  { item: 'Execute Article 28 DPA with Stripe Inc.', priority: 'High' },
                  { item: 'Execute Article 28 DPA with Resend Inc.', priority: 'High' },
                  { item: 'Execute Article 28 DPA with Perplexity AI', priority: 'High' },
                  { item: 'Execute Article 28 DPA with Calendly LLC', priority: 'High' },
                  { item: 'Complete Records of Processing Activities (RoPA) under Article 30', priority: 'High' },
                  { item: 'Implement Right to Restriction (Article 18) workflow', priority: 'Medium' },
                  { item: 'Implement Right to Object (Article 21) workflow', priority: 'Medium' },
                  { item: 'DPO review and sign-off of DPIA', priority: 'Critical' },
                ].map((req) => (
                  <div key={req.item} className="flex items-center gap-3 p-3 rounded-xl bg-white border border-amber-100">
                    <div className={`flex-shrink-0 w-2 h-2 rounded-full ${
                      req.priority === 'Critical' ? 'bg-red-500' :
                      req.priority === 'High' ? 'bg-amber-500' : 'bg-blue-500'
                    }`} />
                    <p className="flex-1 text-sm text-navy-700">{req.item}</p>
                    <span className={`flex-shrink-0 text-xs px-2 py-0.5 rounded-full font-600 ${
                      req.priority === 'Critical' ? 'bg-red-100 text-red-700 border border-red-200' :
                      req.priority === 'High'? 'bg-amber-100 text-amber-700 border border-amber-200' : 'bg-blue-100 text-blue-700 border border-blue-200'
                    }`}>
                      {req.priority}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Full Compliance Table by Category */}
          {categories.map((category) => {
            const items = COMPLIANCE_ITEMS.filter((i) => i.category === category);
            const catComplete = items.filter((i) => i.status === 'complete').length;
            return (
              <section key={category} className="rounded-2xl border border-gray-200 overflow-hidden mb-6">
                <div className="bg-navy-900 px-6 py-4 flex items-center justify-between">
                  <h2 className="text-white font-display font-700 text-base">{category}</h2>
                  <span className="text-xs text-white/60 font-600">{catComplete}/{items.length} complete</span>
                </div>
                <div className="divide-y divide-gray-100">
                  {items.map((item) => {
                    const cfg = STATUS_CONFIG[item.status];
                    return (
                      <div key={item.item} className="flex items-start gap-4 px-6 py-4">
                        <div className={`flex-shrink-0 w-2 h-2 rounded-full mt-2 ${cfg.dot}`} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-sm font-700 text-navy-900">{item.item}</p>
                            <span className={`flex-shrink-0 text-xs px-2 py-0.5 rounded-full border font-600 ${cfg.color}`}>
                              {cfg.label}
                            </span>
                          </div>
                          <p className="text-xs text-navy-600 mt-1 leading-relaxed">{item.detail}</p>
                          {item.link && (
                            item.link.startsWith('http') ? (
                              <a href={item.link} target="_blank" rel="noopener noreferrer" className="text-xs text-gold-600 hover:text-gold-700 underline mt-1 inline-block">
                                View →
                              </a>
                            ) : (
                              <Link href={item.link} className="text-xs text-gold-600 hover:text-gold-700 underline mt-1 inline-block">
                                View →
                              </Link>
                            )
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {/* Regulatory Contacts */}
          <section className="rounded-2xl border border-gray-200 overflow-hidden mb-8">
            <div className="bg-navy-900 px-6 py-4">
              <h2 className="text-white font-display font-700 text-base">Regulatory Contacts</h2>
            </div>
            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-navy-700">
              {[
                { label: 'Data Controller', value: 'CourtCraft Advocate Ltd', sub: 'ICO Reg. ZB812547' },
                { label: 'Privacy Contact', value: 'privacy@courtcraftadvocate.com', sub: 'Data subject rights requests' },
                { label: 'ICO Supervisory Authority', value: 'Information Commissioner\'s Office', sub: 'ico.org.uk | 0303 123 1113' },
                { label: 'ICO Breach Portal', value: 'ico.org.uk/for-organisations/report-a-breach/', sub: '72-hour notification window' },
              ].map((contact) => (
                <div key={contact.label} className="rounded-xl bg-gray-50 border border-gray-200 p-4">
                  <p className="text-xs font-700 text-navy-500 uppercase tracking-wider mb-1">{contact.label}</p>
                  <p className="text-sm font-700 text-navy-900">{contact.value}</p>
                  <p className="text-xs text-navy-500 mt-0.5">{contact.sub}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Navigation */}
          <div className="mt-8 pt-6 border-t border-gray-200 flex flex-wrap gap-4 text-xs">
            <Link href="/dpia" className="text-gold-600 hover:text-gold-700 underline font-600">→ DPIA (Article 35)</Link>
            <Link href="/ropa" className="text-gold-600 hover:text-gold-700 underline font-600">→ Records of Processing (Article 30)</Link>
            <Link href="/compliance-register" className="text-gold-600 hover:text-gold-700 underline font-600">→ Live Compliance Register</Link>
            <Link href="/lia" className="text-gold-600 hover:text-gold-700 underline font-600">→ Legitimate Interests Assessment</Link>
            <Link href="/breach-notification" className="text-gold-600 hover:text-gold-700 underline font-600">→ Breach Notification (Article 33)</Link>
            <Link href="/privacy" className="text-gold-600 hover:text-gold-700 underline font-600">→ Privacy Policy</Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
