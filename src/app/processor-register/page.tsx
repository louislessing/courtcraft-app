/**
 * CourtCraft Advocate™ — Article 28 Data Processor & Sub-Processor Register
 * © 2024–2026 CourtCraft Advocate Ltd. All rights reserved.
 *
 * Article 28 UK GDPR — Data Processor and Sub-Processor Register
 * All third-party processors documented with DPA status and processing instructions.
 * Maintained as a live document — updated on any change to processor relationships.
 */

import React from 'react';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import BackButton from '@/components/ui/BackButton';

export const metadata = {
  title: 'Article 28 Data Processor Register | CourtCraft Advocate',
  description:
    'CourtCraft Advocate Article 28 UK GDPR Data Processor and Sub-Processor Register — all third-party processors documented with DPA status, processing instructions, and transfer mechanisms.',
  robots: { index: false, follow: false },
};

interface Processor {
  id: string;
  name: string;
  role: string;
  processingActivity: string;
  dataCategories: string[];
  specialCategory: boolean;
  location: string;
  transferMechanism: string;
  dpaStatus: 'executed' | 'pending' | 'covered_by_service_agreement';
  dpaUrl: string;
  processingInstructions: string;
  subProcessors: string[];
  retentionByProcessor: string;
  lastReviewed: string;
}

const PROCESSORS: Processor[] = [
  {
    id: 'P-001',
    name: 'Supabase Inc.',
    role: 'Database, Authentication & Storage Provider',
    processingActivity: 'Stores all user account data, case data, documents, AI conversation history, audit logs, and vault data. Provides authentication services.',
    dataCategories: ['Account data', 'Case data', 'AI conversation history', 'Document content', 'Audit logs', 'Session data'],
    specialCategory: true,
    location: 'USA (data hosted EU — eu-west-2 London, confirmation required)',
    transferMechanism: 'Standard Contractual Clauses (SCCs) + UK Addendum (IDTA)',
    dpaStatus: 'pending',
    dpaUrl: 'https://supabase.com/dpa',
    processingInstructions: 'Process only on documented instructions from CourtCraft Advocate Ltd. No sub-processing of personal data without prior written authorisation. Data must remain in eu-west-2 (London) region. Row-level security must be maintained at all times.',
    subProcessors: ['AWS (eu-west-2 — infrastructure)', 'Cloudflare (CDN — no personal data stored)'],
    retentionByProcessor: 'Deleted on account termination + 30 days. Backups purged within 90 days of deletion instruction.',
    lastReviewed: 'May 2026',
  },
  {
    id: 'P-002',
    name: 'Anthropic PBC',
    role: 'AI Language Model Provider (Claude)',
    processingActivity: 'Processes user queries and case data to generate AI-assisted legal guidance, court documents, and case analysis. Processes special category data including domestic abuse disclosures and family law proceedings data.',
    dataCategories: ['Chat messages', 'Legal queries', 'Case context', 'Document generation instructions'],
    specialCategory: true,
    location: 'USA',
    transferMechanism: 'IDTA (International Data Transfer Agreement) — PENDING EXECUTION',
    dpaStatus: 'pending',
    dpaUrl: 'https://anthropic.com/legal/data-processing-addendum',
    processingInstructions: 'Process only on documented instructions. No use of personal data for AI model training. No retention of personal data beyond active API session. Special category data (Article 9) must not be used for any purpose other than the active case query. Processing basis: Article 9(2)(f) — legal claims.',
    subProcessors: ['AWS (infrastructure — USA)'],
    retentionByProcessor: 'No retention beyond active API session per Anthropic DPA. Logs retained for security purposes only (30 days maximum).',
    lastReviewed: 'May 2026',
  },
  {
    id: 'P-003',
    name: 'OpenAI LLC',
    role: 'AI Language Model & Image Generation Provider',
    processingActivity: 'Processes user queries for AI-assisted legal guidance and generates images. Used as secondary AI provider.',
    dataCategories: ['Chat messages', 'Legal queries', 'Image generation prompts'],
    specialCategory: false,
    location: 'USA',
    transferMechanism: 'Standard Contractual Clauses (SCCs) + UK Addendum — PENDING EXECUTION',
    dpaStatus: 'pending',
    dpaUrl: 'https://openai.com/policies/data-processing-addendum',
    processingInstructions: 'Process only on documented instructions. No use of personal data for AI model training (zero data retention API tier required). Special category data must not be transmitted to OpenAI without explicit user consent and Article 9(2)(f) basis confirmed.',
    subProcessors: ['Microsoft Azure (infrastructure)'],
    retentionByProcessor: 'Zero data retention API tier — no retention beyond active session.',
    lastReviewed: 'May 2026',
  },
  {
    id: 'P-004',
    name: 'Perplexity AI Inc.',
    role: 'AI-Assisted Legal Research Provider',
    processingActivity: 'Processes PII-stripped legal research queries to retrieve UK family law information. Personal data is stripped before transmission.',
    dataCategories: ['Anonymised legal research queries (PII stripped before transmission)'],
    specialCategory: false,
    location: 'USA',
    transferMechanism: 'Standard Contractual Clauses (SCCs) + PII-stripping as additional safeguard',
    dpaStatus: 'pending',
    dpaUrl: 'https://perplexity.ai/privacy',
    processingInstructions: 'All queries must be PII-stripped before transmission. No personal identifiers, case numbers, or party names may be transmitted. Processing basis: Article 6(1)(b) — contract performance for anonymised research queries only.',
    subProcessors: ['AWS (infrastructure)'],
    retentionByProcessor: 'No personal data retained (PII-stripped queries only).',
    lastReviewed: 'May 2026',
  },
  {
    id: 'P-005',
    name: 'Stripe Inc.',
    role: 'Payment Processing Provider',
    processingActivity: 'Processes subscription payments, McKenzie Friend session payments, and manages billing. Handles payment card data under PCI DSS.',
    dataCategories: ['Email address', 'Subscription tier', 'Payment status', 'Stripe customer ID', 'Invoice records'],
    specialCategory: false,
    location: 'USA / EU (data localisation available)',
    transferMechanism: 'Covered by Stripe Services Agreement (includes SCCs)',
    dpaStatus: 'covered_by_service_agreement',
    dpaUrl: 'https://stripe.com/legal/dpa',
    processingInstructions: 'Process payment data only for subscription and session payment purposes. No card data stored by CourtCraft. Webhook signature verification required on all Stripe events.',
    subProcessors: ['Various financial institution sub-processors (listed in Stripe DPA)'],
    retentionByProcessor: 'Financial records retained 7 years (HMRC requirement). Card data not retained by Stripe beyond transaction.',
    lastReviewed: 'May 2026',
  },
  {
    id: 'P-006',
    name: 'Resend Inc.',
    role: 'Transactional Email Delivery Provider',
    processingActivity: 'Delivers account verification emails, GDPR confirmation emails, payment receipts, trial countdown notifications, and court date reminders.',
    dataCategories: ['Email address', 'Full name', 'Email content (transactional only)'],
    specialCategory: false,
    location: 'USA',
    transferMechanism: 'Standard Contractual Clauses (SCCs)',
    dpaStatus: 'pending',
    dpaUrl: 'https://resend.com/legal/dpa',
    processingInstructions: 'Send transactional emails only on documented instructions. No marketing emails without separate consent. Email content must not include special category data. Logs retained for delivery confirmation only.',
    subProcessors: ['AWS SES (email infrastructure)'],
    retentionByProcessor: 'Email send logs retained 30 days. Email content not retained beyond delivery.',
    lastReviewed: 'May 2026',
  },
  {
    id: 'P-007',
    name: 'Calendly LLC',
    role: 'McKenzie Friend Session Scheduling Provider',
    processingActivity: 'Manages booking and scheduling of paid McKenzie Friend support sessions. Processes booking data including name, email, and session type.',
    dataCategories: ['Full name', 'Email address', 'Session type', 'Booking date/time'],
    specialCategory: false,
    location: 'USA',
    transferMechanism: 'Standard Contractual Clauses (SCCs) + UK Addendum',
    dpaStatus: 'pending',
    dpaUrl: 'https://calendly.com/dpa',
    processingInstructions: 'Process booking data only for McKenzie Friend session scheduling. No special category data to be transmitted via Calendly. Booking data used solely for session management.',
    subProcessors: ['AWS (infrastructure)', 'Stripe (payment processing for paid bookings)'],
    retentionByProcessor: 'Booking records retained per Calendly standard terms. CourtCraft instructs deletion on account termination.',
    lastReviewed: 'May 2026',
  },
  {
    id: 'P-008',
    name: 'Vercel Inc.',
    role: 'Platform Hosting & Deployment Provider',
    processingActivity: 'Hosts the CourtCraft Advocate web application. Processes HTTP request logs and edge function execution. No personal data stored by Vercel beyond standard access logs.',
    dataCategories: ['IP addresses (access logs)', 'HTTP request metadata', 'Edge function logs'],
    specialCategory: false,
    location: 'USA / EU (edge network)',
    transferMechanism: 'Standard Contractual Clauses (SCCs)',
    dpaStatus: 'covered_by_service_agreement',
    dpaUrl: 'https://vercel.com/legal/dpa',
    processingInstructions: 'Process only HTTP request and deployment data. No personal data stored beyond standard access logs. Edge functions must not log personal data content.',
    subProcessors: ['AWS (infrastructure)', 'Cloudflare (CDN)'],
    retentionByProcessor: 'Access logs retained 30 days per Vercel standard terms.',
    lastReviewed: 'May 2026',
  },
  {
    id: 'P-009',
    name: 'Google LLC',
    role: 'Analytics Provider (consent-gated)',
    processingActivity: 'Collects anonymised usage analytics where user consent has been given. IP anonymisation enabled. No special category data processed.',
    dataCategories: ['Anonymised usage events', 'Page views', 'Session duration', 'Browser/device type (anonymised)'],
    specialCategory: false,
    location: 'USA',
    transferMechanism: 'Standard Contractual Clauses (SCCs) + UK Addendum',
    dpaStatus: 'covered_by_service_agreement',
    dpaUrl: 'https://business.safety.google/adsprocessorterms/',
    processingInstructions: 'Analytics only active with explicit user consent. IP anonymisation must remain enabled at all times. No cross-site tracking. No special category data to be transmitted.',
    subProcessors: ['Google Cloud (infrastructure)'],
    retentionByProcessor: '26 months (Google Analytics default). Anonymised aggregate data retained indefinitely.',
    lastReviewed: 'May 2026',
  },
];

const DPA_STATUS_CONFIG = {
  executed: { label: 'DPA Executed', color: 'bg-green-50 border-green-200 text-green-700', dot: 'bg-green-500' },
  pending: { label: 'DPA Pending', color: 'bg-amber-50 border-amber-200 text-amber-700', dot: 'bg-amber-500' },
  covered_by_service_agreement: { label: 'Covered by Service Agreement', color: 'bg-blue-50 border-blue-200 text-blue-700', dot: 'bg-blue-500' },
};

export default function ProcessorRegisterPage() {
  const specialCategoryCount = PROCESSORS.filter((p) => p.specialCategory).length;
  const pendingDpaCount = PROCESSORS.filter((p) => p.dpaStatus === 'pending').length;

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
              Article 28 UK GDPR
            </p>
            <h1 className="text-3xl sm:text-4xl font-display font-900 tracking-tight mb-4 text-navy-900">
              Data Processor &amp; Sub-Processor Register
            </h1>
            <p className="text-sm text-navy-500 mb-1">
              CourtCraft Advocate Ltd — ICO Registration No. <strong>ZB812547</strong>
            </p>
            <p className="text-xs text-navy-400">Version 1.0 | Prepared: May 2026 | Next Review: May 2027 | Living Document</p>
          </div>

          {/* Article 28 Obligation Banner */}
          <div className="rounded-2xl bg-navy-900 p-6 sm:p-8 mb-10 text-white">
            <h2 className="text-lg font-display font-800 text-white mb-3">Article 28 Obligation</h2>
            <p className="text-sm text-white/80 leading-relaxed mb-4">
              Under <strong className="text-gold-400">Article 28 of the UK GDPR</strong>, CourtCraft Advocate Ltd
              may only use processors that provide sufficient guarantees to implement appropriate technical and
              organisational measures. All processing by sub-processors must be governed by a contract imposing the
              same data protection obligations as the controller-processor contract. Sub-processors may only process
              data on documented instructions from CourtCraft Advocate Ltd.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Total Processors', value: String(PROCESSORS.length) },
                { label: 'Special Category', value: `${specialCategoryCount} processors` },
                { label: 'DPA Pending', value: `${pendingDpaCount} processors` },
                { label: 'Legal Framework', value: 'UK GDPR Art. 28' },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl bg-white/5 border border-white/10 p-4 text-center">
                  <p className="text-lg font-display font-900 text-gold-400">{stat.value}</p>
                  <p className="text-xs text-white/60 mt-0.5">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Article 28 Requirements */}
          <section className="rounded-2xl border border-gray-200 overflow-hidden mb-8">
            <div className="bg-navy-900 px-6 py-4">
              <h2 className="text-white font-display font-700 text-base">Article 28 Mandatory Contract Requirements</h2>
            </div>
            <div className="p-6">
              <p className="text-sm text-navy-700 mb-4">
                All Data Processing Agreements with processors must include the following mandatory provisions under Article 28(3) UK GDPR:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { ref: 'Art. 28(3)(a)', req: 'Process personal data only on documented instructions from CourtCraft Advocate Ltd' },
                  { ref: 'Art. 28(3)(b)', req: 'Ensure persons authorised to process personal data are bound by confidentiality' },
                  { ref: 'Art. 28(3)(c)', req: 'Implement all security measures required under Article 32' },
                  { ref: 'Art. 28(3)(d)', req: 'Respect conditions for engaging sub-processors — prior written authorisation required' },
                  { ref: 'Art. 28(3)(e)', req: 'Assist CourtCraft in responding to data subject rights requests' },
                  { ref: 'Art. 28(3)(f)', req: 'Assist CourtCraft in ensuring compliance with Articles 32–36 (security, breach notification, DPIA)' },
                  { ref: 'Art. 28(3)(g)', req: 'Delete or return all personal data at end of service and delete existing copies' },
                  { ref: 'Art. 28(3)(h)', req: 'Make available all information necessary to demonstrate compliance; allow audits' },
                ].map((item) => (
                  <div key={item.ref} className="rounded-xl bg-gray-50 border border-gray-200 p-4">
                    <p className="text-xs font-700 text-gold-700 mb-1">{item.ref}</p>
                    <p className="text-xs text-navy-700 leading-relaxed">{item.req}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* DPP Law Enforcement Notice */}
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-5 mb-8">
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center mt-0.5">
                <svg className="w-4 h-4 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-700 text-amber-900 mb-1">
                  ICO Enforcement Reference — DPP Law Ltd, £60,000 Fine (April 2025)
                </p>
                <p className="text-xs text-amber-800 leading-relaxed">
                  The ICO fined DPP Law Ltd £60,000 in April 2025 for inadequate security of special category data
                  in a legal context. This register documents CourtCraft Advocate&apos;s Article 28 compliance posture
                  to demonstrate that all processors handling special category data are subject to documented
                  processing instructions and adequate contractual safeguards.
                </p>
              </div>
            </div>
          </div>

          {/* Processor Register */}
          <div className="space-y-6 mb-10">
            <h2 className="text-xl font-display font-800 text-navy-900">Registered Processors</h2>
            {PROCESSORS.map((processor) => {
              const dpaConfig = DPA_STATUS_CONFIG[processor.dpaStatus];
              return (
                <section key={processor.id} className="rounded-2xl border border-gray-200 overflow-hidden">
                  {/* Processor Header */}
                  <div className="bg-navy-900 px-6 py-4 flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-600 text-white/50 uppercase tracking-wider">{processor.id}</span>
                        {processor.specialCategory && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-red-500/20 border border-red-400/30 text-red-300 font-600">
                            Article 9 Data
                          </span>
                        )}
                      </div>
                      <h3 className="text-white font-display font-700 text-base">{processor.name}</h3>
                      <p className="text-white/60 text-xs mt-0.5">{processor.role}</p>
                    </div>
                    <span className={`flex-shrink-0 flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border font-600 ${dpaConfig.color}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${dpaConfig.dot}`} />
                      {dpaConfig.label}
                    </span>
                  </div>

                  {/* Processor Details */}
                  <div className="p-6 space-y-4">
                    {/* Processing Activity */}
                    <div>
                      <p className="text-xs font-700 text-navy-500 uppercase tracking-wider mb-1.5">Processing Activity</p>
                      <p className="text-sm text-navy-700 leading-relaxed">{processor.processingActivity}</p>
                    </div>

                    {/* Data Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs font-700 text-navy-500 uppercase tracking-wider mb-1.5">Data Categories</p>
                        <div className="flex flex-wrap gap-1.5">
                          {processor.dataCategories.map((cat) => (
                            <span key={cat} className="text-xs px-2 py-0.5 rounded-full bg-gray-100 border border-gray-200 text-navy-600">
                              {cat}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div>
                        <p className="text-xs font-700 text-navy-500 uppercase tracking-wider mb-1.5">Location &amp; Transfer Mechanism</p>
                        <p className="text-xs text-navy-700 mb-1"><span className="font-600">Location:</span> {processor.location}</p>
                        <p className="text-xs text-navy-700"><span className="font-600">Transfer:</span> {processor.transferMechanism}</p>
                      </div>
                    </div>

                    {/* Processing Instructions */}
                    <div className="rounded-xl bg-blue-50 border border-blue-200 p-4">
                      <p className="text-xs font-700 text-blue-900 mb-1.5">Article 28(3)(a) — Documented Processing Instructions</p>
                      <p className="text-xs text-blue-800 leading-relaxed">{processor.processingInstructions}</p>
                    </div>

                    {/* Sub-processors & Retention */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="rounded-xl bg-gray-50 border border-gray-200 p-4">
                        <p className="text-xs font-700 text-navy-700 mb-1.5">Sub-Processors</p>
                        <ul className="space-y-1">
                          {processor.subProcessors.map((sp) => (
                            <li key={sp} className="flex items-start gap-1.5 text-xs text-navy-600">
                              <span className="flex-shrink-0 w-1 h-1 rounded-full bg-navy-400 mt-1.5" />
                              {sp}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-xl bg-gray-50 border border-gray-200 p-4">
                        <p className="text-xs font-700 text-navy-700 mb-1.5">Retention by Processor</p>
                        <p className="text-xs text-navy-600 leading-relaxed">{processor.retentionByProcessor}</p>
                      </div>
                    </div>

                    {/* DPA Link */}
                    <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                      <p className="text-xs text-navy-500">Last reviewed: {processor.lastReviewed}</p>
                      <a
                        href={processor.dpaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-gold-600 hover:text-gold-700 underline font-600 transition-colors"
                      >
                        View DPA →
                      </a>
                    </div>
                  </div>
                </section>
              );
            })}
          </div>

          {/* Action Required */}
          <div className="rounded-2xl bg-red-50 border-2 border-red-300 p-6 mb-10">
            <h3 className="text-base font-display font-800 text-red-800 mb-3">
              ⚠️ Action Required — DPA Execution
            </h3>
            <p className="text-sm text-red-700 mb-4">
              The following processors require formal Data Processing Agreements before processing live user data at commercial scale. This is a pre-launch compliance requirement under Article 28 UK GDPR.
            </p>
            <div className="space-y-2">
              {PROCESSORS.filter((p) => p.dpaStatus === 'pending').map((p) => (
                <div key={p.id} className="flex items-center gap-3 rounded-lg bg-white border border-red-200 p-3">
                  <span className="flex-shrink-0 w-2 h-2 rounded-full bg-amber-500" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-700 text-navy-900">{p.name}</p>
                    <p className="text-xs text-navy-500">{p.role}</p>
                  </div>
                  <a
                    href={p.dpaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-shrink-0 text-xs text-gold-600 hover:text-gold-700 underline font-600"
                  >
                    DPA →
                  </a>
                </div>
              ))}
            </div>
          </div>

          {/* Navigation */}
          <div className="mt-12 pt-8 border-t border-gray-200 flex flex-wrap gap-6">
            <Link href="/dpia" className="text-sm text-gold-600 hover:text-gold-700 transition-colors">
              ← DPIA
            </Link>
            <Link href="/compliance-register" className="text-sm text-gold-600 hover:text-gold-700 transition-colors">
              Compliance Register →
            </Link>
            <Link href="/ropa" className="text-sm text-gold-600 hover:text-gold-700 transition-colors">
              RoPA →
            </Link>
          </div>

          <div className="mt-8 pt-6 border-t border-gray-100">
            <p className="text-xs text-navy-400 leading-relaxed text-center">
              © 2024–2026 CourtCraft Advocate™ Ltd. All rights reserved.
              <br />
              ICO Registration No. ZB812547 | Article 28 UK GDPR | Living Document — updated on any change to processor relationships
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
