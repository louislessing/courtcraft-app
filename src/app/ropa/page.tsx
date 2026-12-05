/**
 * CourtCraft Advocate™ — Records of Processing Activities (RoPA)
 * © 2024–2026 CourtCraft Advocate Ltd. All rights reserved.
 *
 * Article 30 UK GDPR — Records of Processing Activities
 * Required for all organisations processing special category data.
 */

import React from 'react';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import BackButton from '@/components/ui/BackButton';

export const metadata = {
  title: 'Records of Processing Activities (RoPA) | CourtCraft Advocate',
  description:
    'CourtCraft Advocate Article 30 UK GDPR Records of Processing Activities — complete register of all data processing operations, legal bases, retention periods, and third-party processors.',
  robots: { index: false, follow: false },
};

interface ProcessingRecord {
  id: string;
  activity: string;
  purpose: string;
  categories: string[];
  specialCategories: string[];
  dataSubjects: string[];
  legalBasis: string;
  specialCategoryBasis: string;
  recipients: string[];
  thirdCountryTransfers: string;
  retentionPeriod: string;
  securityMeasures: string[];
  riskLevel: 'Low' | 'Medium' | 'High' | 'Critical';
}

const PROCESSING_RECORDS: ProcessingRecord[] = [
  {
    id: 'PR-001',
    activity: 'User Account Registration & Authentication',
    purpose: 'Creating and managing user accounts; authenticating users to the platform; maintaining account security',
    categories: ['Full name', 'Email address', 'Country', 'Password (hashed)', 'Account creation date', 'Last login timestamp'],
    specialCategories: [],
    dataSubjects: ['Registered users', 'Trial users'],
    legalBasis: 'Article 6(1)(b) — Contract performance',
    specialCategoryBasis: 'N/A — no special category data',
    recipients: ['Supabase Inc. (database/auth)', 'Resend Inc. (verification emails)'],
    thirdCountryTransfers: 'USA — Supabase (SCCs + UK Addendum), Resend (SCCs)',
    retentionPeriod: 'Duration of subscription + 12 months post-termination; then deleted',
    securityMeasures: ['AES-256 encryption at rest', 'TLS 1.3 in transit', 'Row-level security (RLS)', 'Bcrypt password hashing', 'Session fingerprinting'],
    riskLevel: 'Low',
  },
  {
    id: 'PR-002',
    activity: 'AI-Assisted Legal Guidance (Chat)',
    purpose: 'Providing AI-generated legal guidance on UK family law proceedings; answering procedural and substantive legal questions',
    categories: ['Chat messages', 'Legal queries', 'Session identifiers', 'Timestamps'],
    specialCategories: ['Family law proceedings data', 'Domestic abuse disclosures (screened by DASH gate)', 'Health information (where disclosed)', 'Financial vulnerability indicators'],
    dataSubjects: ['Registered users', 'Trial users'],
    legalBasis: 'Article 6(1)(b) — Contract performance; Article 6(1)(a) — Consent',
    specialCategoryBasis: 'Article 9(2)(a) — Explicit consent; Article 9(2)(f) — Legal claims',
    recipients: ['Anthropic PBC (Claude AI)', 'OpenAI LLC (GPT)', 'Perplexity AI (legal research — PII-stripped)', 'Supabase Inc. (storage)'],
    thirdCountryTransfers: 'USA — Anthropic (IDTA pending), OpenAI (IDTA pending), Perplexity (SCCs + PII-stripping), Supabase (SCCs + UK Addendum)',
    retentionPeriod: 'Chat history retained for duration of subscription + 12 months; then deleted',
    securityMeasures: ['DASH domestic abuse gate (pre-AI screening)', 'PII-stripping before Perplexity calls', 'AES-256 encryption', 'RLS access controls', 'No AI training on user data'],
    riskLevel: 'High',
  },
  {
    id: 'PR-003',
    activity: 'DASH Domestic Abuse Risk Screening',
    purpose: 'Screening all user inputs for domestic abuse indicators before AI processing; routing high-risk disclosures to crisis resources; maintaining audit log for regulatory compliance',
    categories: ['Anonymised screening event logs', 'Risk tier classification', 'Timestamp', 'Session identifier (no user ID in log)'],
    specialCategories: ['Domestic abuse indicators (anonymised — no personal identifiers stored in DASH log)'],
    dataSubjects: ['All platform users (screened on every query)'],
    legalBasis: 'Article 6(1)(c) — Legal obligation; Article 6(1)(f) — Legitimate interests (user safety)',
    specialCategoryBasis: 'Article 9(2)(g) — Substantial public interest (Domestic Abuse Act 2021, Schedule 1, para 18)',
    recipients: ['Supabase Inc. (anonymised audit log only)'],
    thirdCountryTransfers: 'USA — Supabase (SCCs + UK Addendum) — anonymised data only',
    retentionPeriod: 'Anonymised DASH audit logs retained for 24 months for regulatory compliance; then deleted',
    securityMeasures: ['Deterministic (non-AI) pattern matching only', 'No personal identifiers in DASH log', 'Non-dismissible crisis modal for CRITICAL tier', 'NSPCC (0808 800 5000) and Samaritans (116 123) displayed'],
    riskLevel: 'Critical',
  },
  {
    id: 'PR-004',
    activity: 'Case Data Storage & Management',
    purpose: 'Storing and managing user case files, court dates, timeline events, documents, and case notes for family law proceedings',
    categories: ['Case details', 'Court dates and hearing information', 'Timeline events', 'Case notes', 'Party names (user-entered)', 'Document metadata'],
    specialCategories: ['Family law proceedings data', 'Child welfare information', 'Financial vulnerability data', 'Domestic abuse case details (where applicable)'],
    dataSubjects: ['Registered users', 'Third parties named in case files (user-entered)'],
    legalBasis: 'Article 6(1)(b) — Contract performance',
    specialCategoryBasis: 'Article 9(2)(a) — Explicit consent; Article 9(2)(f) — Legal claims',
    recipients: ['Supabase Inc. (database and storage)'],
    thirdCountryTransfers: 'USA — Supabase (SCCs + UK Addendum). NOTE: Region confirmation (eu-west-2) required before production data.',
    retentionPeriod: 'Duration of subscription + 12 months; then deleted. User may request earlier deletion via Article 17 erasure right.',
    securityMeasures: ['AES-256 encryption at rest', 'TLS 1.3 in transit', 'Row-level security — user can only access own data', 'No cross-user data access'],
    riskLevel: 'High',
  },
  {
    id: 'PR-005',
    activity: 'AI Document Generation',
    purpose: 'Generating court documents (position statements, witness statements, chronologies, Scott schedules) based on user-provided case data',
    categories: ['Case data (as per PR-004)', 'Generated document content', 'Document version history'],
    specialCategories: ['All special category data present in case files (as per PR-004)'],
    dataSubjects: ['Registered users', 'Third parties named in generated documents'],
    legalBasis: 'Article 6(1)(b) — Contract performance',
    specialCategoryBasis: 'Article 9(2)(a) — Explicit consent; Article 9(2)(f) — Legal claims',
    recipients: ['Anthropic PBC (Claude AI)', 'OpenAI LLC (GPT)', 'Supabase Inc. (storage)'],
    thirdCountryTransfers: 'USA — Anthropic (IDTA pending), OpenAI (IDTA pending), Supabase (SCCs + UK Addendum)',
    retentionPeriod: 'Generated documents retained for duration of subscription + 12 months',
    securityMeasures: ['AI-generated label on all outputs', 'Mandatory human review before court submission', 'Court of Protection hard block', 'Public law PLO detection gate'],
    riskLevel: 'High',
  },
  {
    id: 'PR-006',
    activity: 'McKenzie Friend Session Booking',
    purpose: 'Processing bookings for paid McKenzie Friend support sessions; scheduling and payment processing',
    categories: ['Full name', 'Email address', 'Session type', 'Booking date/time', 'Payment reference'],
    specialCategories: [],
    dataSubjects: ['Registered users booking McKenzie Friend sessions'],
    legalBasis: 'Article 6(1)(b) — Contract performance',
    specialCategoryBasis: 'N/A',
    recipients: ['Calendly LLC (scheduling)', 'Stripe Inc. (payment processing)'],
    thirdCountryTransfers: 'USA — Calendly (SCCs + UK Addendum), Stripe (SCCs — covered by Stripe Services Agreement)',
    retentionPeriod: 'Booking records retained for 7 years (HMRC financial records requirement)',
    securityMeasures: ['PCI DSS compliance via Stripe', 'No card data stored by CourtCraft', 'Encrypted booking data'],
    riskLevel: 'Low',
  },
  {
    id: 'PR-007',
    activity: 'Payment Processing & Subscription Management',
    purpose: 'Processing subscription payments; managing billing cycles; handling payment failures and refunds',
    categories: ['Email address', 'Subscription tier', 'Payment status', 'Stripe customer ID', 'Invoice records'],
    specialCategories: [],
    dataSubjects: ['Paying subscribers'],
    legalBasis: 'Article 6(1)(b) — Contract performance; Article 6(1)(c) — Legal obligation (HMRC)',
    specialCategoryBasis: 'N/A',
    recipients: ['Stripe Inc. (payment processor)', 'Supabase Inc. (subscription records)'],
    thirdCountryTransfers: 'USA — Stripe (SCCs — covered by Stripe Services Agreement), Supabase (SCCs + UK Addendum)',
    retentionPeriod: 'Financial records retained for 7 years (HMRC requirement); subscription status retained for duration + 12 months',
    securityMeasures: ['PCI DSS compliance via Stripe', 'No card data stored by CourtCraft', 'Webhook signature verification'],
    riskLevel: 'Low',
  },
  {
    id: 'PR-008',
    activity: 'Transactional Email Communications',
    purpose: 'Sending account verification, GDPR confirmation, payment receipts, trial countdown, and service notification emails',
    categories: ['Email address', 'Full name', 'Email type', 'Send timestamp'],
    specialCategories: [],
    dataSubjects: ['All registered users'],
    legalBasis: 'Article 6(1)(b) — Contract performance; Article 6(1)(c) — Legal obligation (GDPR confirmation emails)',
    specialCategoryBasis: 'N/A',
    recipients: ['Resend Inc. (email delivery)'],
    thirdCountryTransfers: 'USA — Resend (SCCs)',
    retentionPeriod: 'Email send logs retained for 12 months; then deleted',
    securityMeasures: ['TLS encryption in transit', 'No email content stored by CourtCraft', 'Unsubscribe mechanism for marketing'],
    riskLevel: 'Low',
  },
  {
    id: 'PR-009',
    activity: 'Analytics & Platform Improvement',
    purpose: 'Understanding how users interact with the platform; identifying bugs and performance issues; improving features',
    categories: ['Anonymised usage events', 'Page views', 'Feature interactions', 'Session duration', 'Browser/device type'],
    specialCategories: [],
    dataSubjects: ['All users who have given analytics consent'],
    legalBasis: 'Article 6(1)(a) — Consent; Article 6(1)(f) — Legitimate interests',
    specialCategoryBasis: 'N/A',
    recipients: ['Google LLC (Google Analytics — where consent given)'],
    thirdCountryTransfers: 'USA — Google (SCCs + UK Addendum)',
    retentionPeriod: 'Analytics data retained for 26 months (Google Analytics default); anonymised aggregate data retained indefinitely',
    securityMeasures: ['IP anonymisation enabled', 'Analytics only active with explicit consent', 'No cross-site tracking'],
    riskLevel: 'Low',
  },
  {
    id: 'PR-010',
    activity: 'Security Logging & Incident Response',
    purpose: 'Maintaining security audit logs; detecting unauthorised access; supporting incident response and ICO breach notification',
    categories: ['Login timestamps', 'IP addresses (hashed)', 'Session identifiers', 'Security event types', 'Failed authentication attempts'],
    specialCategories: [],
    dataSubjects: ['All users'],
    legalBasis: 'Article 6(1)(c) — Legal obligation (UK GDPR Article 32 security requirement); Article 6(1)(f) — Legitimate interests',
    specialCategoryBasis: 'N/A',
    recipients: ['Supabase Inc. (log storage)'],
    thirdCountryTransfers: 'USA — Supabase (SCCs + UK Addendum)',
    retentionPeriod: 'Security logs retained for 12 months; then deleted',
    securityMeasures: ['IP addresses hashed before storage', 'Access restricted to data controller only', 'Logs used only for security purposes'],
    riskLevel: 'Low',
  },
];

const RISK_CONFIG = {
  Low: { color: 'bg-green-50 border-green-200 text-green-700', dot: 'bg-green-500' },
  Medium: { color: 'bg-amber-50 border-amber-200 text-amber-700', dot: 'bg-amber-500' },
  High: { color: 'bg-orange-50 border-orange-200 text-orange-700', dot: 'bg-orange-500' },
  Critical: { color: 'bg-red-50 border-red-200 text-red-700', dot: 'bg-red-500' },
};

export default function RopaPage() {
  const specialCategoryCount = PROCESSING_RECORDS.filter((r) => r.specialCategories.length > 0).length;
  const highRiskCount = PROCESSING_RECORDS.filter((r) => r.riskLevel === 'High' || r.riskLevel === 'Critical').length;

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
              Article 30 UK GDPR
            </p>
            <h1 className="text-3xl sm:text-4xl font-display font-900 tracking-tight mb-4 text-navy-900">
              Records of Processing Activities
            </h1>
            <p className="text-sm text-navy-500 mb-1">CourtCraft Advocate Ltd — ICO Registration No. <strong>ZB812547</strong></p>
            <p className="text-xs text-navy-400">Version 1.0 | Prepared: May 2026 | Next Review: May 2027</p>
          </div>

          {/* Legal Basis Notice */}
          <div className="rounded-2xl bg-navy-900 p-6 sm:p-8 mb-10 text-white">
            <h2 className="text-lg font-display font-800 text-white mb-3">Article 30 Obligation</h2>
            <p className="text-sm text-white/80 leading-relaxed mb-4">
              Under <strong className="text-gold-400">Article 30 of the UK GDPR</strong>, controllers must maintain
              a record of all processing activities carried out under their responsibility. This record must be made
              available to the ICO on request. CourtCraft Advocate Ltd is required to maintain this RoPA because it
              processes <strong className="text-gold-400">special category personal data</strong> (Article 9) on a
              large scale.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Processing Activities', value: String(PROCESSING_RECORDS.length) },
                { label: 'Special Category', value: `${specialCategoryCount} activities` },
                { label: 'High/Critical Risk', value: `${highRiskCount} activities` },
                { label: 'Third Countries', value: 'USA (SCCs)' },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl bg-white/5 border border-white/10 p-4 text-center">
                  <p className="text-lg font-display font-900 text-gold-400">{stat.value}</p>
                  <p className="text-xs text-white/60 mt-0.5">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Controller Details */}
          <section className="rounded-2xl border border-gray-200 overflow-hidden mb-8">
            <div className="bg-navy-900 px-6 py-4">
              <h2 className="text-white font-display font-700 text-base">Controller Details (Article 30(1)(a))</h2>
            </div>
            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              {[
                { label: 'Data Controller', value: 'CourtCraft Advocate Ltd' },
                { label: 'ICO Registration', value: 'ZB812547' },
                { label: 'Contact', value: 'privacy@courtcraftadvocate.com' },
                { label: 'DPO Status', value: 'Appointment in progress — required before full commercial launch' },
                { label: 'Jurisdiction', value: 'England & Wales (UK GDPR / DPA 2018)' },
                { label: 'RoPA Version', value: '1.0 — May 2026' },
              ].map((item) => (
                <div key={item.label} className="rounded-xl bg-gray-50 border border-gray-200 p-4">
                  <p className="text-xs font-700 text-navy-500 uppercase tracking-wider mb-1">{item.label}</p>
                  <p className="text-sm text-navy-900">{item.value}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Processing Records */}
          <div className="space-y-6">
            {PROCESSING_RECORDS.map((record) => {
              const riskCfg = RISK_CONFIG[record.riskLevel];
              return (
                <section key={record.id} className="rounded-2xl border border-gray-200 overflow-hidden">
                  <div className="bg-navy-900 px-6 py-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-700 text-white/50 font-mono">{record.id}</span>
                      <h2 className="text-white font-display font-700 text-sm">{record.activity}</h2>
                    </div>
                    <span className={`flex-shrink-0 text-xs px-2 py-0.5 rounded-full border font-600 ${riskCfg.color}`}>
                      {record.riskLevel} Risk
                    </span>
                  </div>

                  <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    {/* Purpose */}
                    <div className="sm:col-span-2 rounded-xl bg-blue-50 border border-blue-100 p-4">
                      <p className="font-700 text-navy-700 uppercase tracking-wider mb-1">Purpose of Processing (Art. 30(1)(b))</p>
                      <p className="text-navy-700 leading-relaxed">{record.purpose}</p>
                    </div>

                    {/* Data Categories */}
                    <div className="rounded-xl bg-gray-50 border border-gray-200 p-4">
                      <p className="font-700 text-navy-700 uppercase tracking-wider mb-2">Personal Data Categories (Art. 30(1)(c))</p>
                      <div className="flex flex-wrap gap-1">
                        {record.categories.map((cat) => (
                          <span key={cat} className="px-2 py-0.5 rounded-full bg-white border border-gray-200 text-navy-600">{cat}</span>
                        ))}
                      </div>
                    </div>

                    {/* Special Category Data */}
                    <div className={`rounded-xl border p-4 ${record.specialCategories.length > 0 ? 'bg-red-50 border-red-200' : 'bg-gray-50 border-gray-200'}`}>
                      <p className="font-700 text-navy-700 uppercase tracking-wider mb-2">Special Category Data (Art. 9)</p>
                      {record.specialCategories.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {record.specialCategories.map((cat) => (
                            <span key={cat} className="px-2 py-0.5 rounded-full bg-red-100 border border-red-200 text-red-700">{cat}</span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-navy-500 italic">No special category data</p>
                      )}
                    </div>

                    {/* Data Subjects */}
                    <div className="rounded-xl bg-gray-50 border border-gray-200 p-4">
                      <p className="font-700 text-navy-700 uppercase tracking-wider mb-2">Data Subjects (Art. 30(1)(c))</p>
                      <div className="flex flex-wrap gap-1">
                        {record.dataSubjects.map((ds) => (
                          <span key={ds} className="px-2 py-0.5 rounded-full bg-white border border-gray-200 text-navy-600">{ds}</span>
                        ))}
                      </div>
                    </div>

                    {/* Legal Basis */}
                    <div className="rounded-xl bg-green-50 border border-green-200 p-4">
                      <p className="font-700 text-navy-700 uppercase tracking-wider mb-1">Legal Basis (Art. 30(1)(b))</p>
                      <p className="text-navy-700 mb-2">{record.legalBasis}</p>
                      {record.specialCategories.length > 0 && (
                        <>
                          <p className="font-700 text-navy-700 uppercase tracking-wider mb-1 mt-2">Art. 9 Basis</p>
                          <p className="text-navy-700">{record.specialCategoryBasis}</p>
                        </>
                      )}
                    </div>

                    {/* Recipients */}
                    <div className="rounded-xl bg-gray-50 border border-gray-200 p-4">
                      <p className="font-700 text-navy-700 uppercase tracking-wider mb-2">Recipients (Art. 30(1)(d))</p>
                      <div className="space-y-1">
                        {record.recipients.map((r) => (
                          <p key={r} className="text-navy-600">• {r}</p>
                        ))}
                      </div>
                    </div>

                    {/* Third Country Transfers */}
                    <div className={`rounded-xl border p-4 ${record.thirdCountryTransfers.includes('IDTA pending') ? 'bg-amber-50 border-amber-200' : 'bg-gray-50 border-gray-200'}`}>
                      <p className="font-700 text-navy-700 uppercase tracking-wider mb-1">Third Country Transfers (Art. 30(1)(e))</p>
                      <p className={`leading-relaxed ${record.thirdCountryTransfers.includes('IDTA pending') ? 'text-amber-800' : 'text-navy-600'}`}>
                        {record.thirdCountryTransfers.includes('IDTA pending') && '⚠️ '}{record.thirdCountryTransfers}
                      </p>
                    </div>

                    {/* Retention Period */}
                    <div className="rounded-xl bg-gray-50 border border-gray-200 p-4">
                      <p className="font-700 text-navy-700 uppercase tracking-wider mb-1">Retention Period (Art. 30(1)(f))</p>
                      <p className="text-navy-600 leading-relaxed">{record.retentionPeriod}</p>
                    </div>

                    {/* Security Measures */}
                    <div className="sm:col-span-2 rounded-xl bg-gray-50 border border-gray-200 p-4">
                      <p className="font-700 text-navy-700 uppercase tracking-wider mb-2">Security Measures (Art. 30(1)(g) / Art. 32)</p>
                      <div className="flex flex-wrap gap-1.5">
                        {record.securityMeasures.map((measure) => (
                          <span key={measure} className="px-2 py-0.5 rounded-full bg-white border border-gray-200 text-navy-600">{measure}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                </section>
              );
            })}
          </div>

          {/* Retention Schedule — Prompt Block 10.1 */}
          <section className="rounded-2xl border border-gray-200 overflow-hidden mt-8 mb-8">
            <div className="bg-navy-900 px-6 py-4">
              <h2 className="text-white font-display font-700 text-base">Retention Schedule</h2>
              <p className="text-white/60 text-xs mt-0.5">UK GDPR Article 5(1)(e) — Storage Limitation Principle</p>
            </div>
            <div className="p-6">
              <p className="text-sm text-navy-700 mb-4">
                Under <strong>Article 5(1)(e) UK GDPR</strong>, personal data must not be kept in a form which
                permits identification of data subjects for longer than is necessary for the purposes for which
                the personal data are processed. The following retention periods apply:
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-navy-900 text-white">
                      <th className="text-left p-3 rounded-tl-lg">Data Category</th>
                      <th className="text-left p-3">Retention Period</th>
                      <th className="text-left p-3">Legal Basis</th>
                      <th className="text-left p-3 rounded-tr-lg">Deletion Method</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {[
                      { category: 'Account data (name, email, subscription)', retention: 'Duration of subscription + 12 months', basis: 'Art. 6(1)(b) contract performance', deletion: 'Automated deletion on account termination + 12 months' },
                      { category: 'Case data (court dates, timeline, notes)', retention: 'Duration of subscription + 12 months', basis: 'Art. 6(1)(b) contract performance', deletion: 'Automated deletion; user may request earlier deletion via Art. 17' },
                      { category: 'AI conversation history', retention: '30 days', basis: 'Art. 6(1)(f) legitimate interests', deletion: 'Automated rolling deletion after 30 days' },
                      { category: 'Generated documents', retention: 'Duration of subscription + 12 months', basis: 'Art. 6(1)(b) contract performance', deletion: 'Deleted with account; user may request earlier deletion' },
                      { category: 'DASH domestic abuse audit logs (anonymised)', retention: '24 months', basis: 'Art. 6(1)(c) legal obligation', deletion: 'Automated deletion after 24 months; no personal identifiers stored' },
                      { category: 'Security logs (IP hashed, session events)', retention: '12 months', basis: 'Art. 6(1)(c) legal obligation', deletion: 'Automated deletion after 12 months' },
                      { category: 'Payment records (invoices, Stripe records)', retention: '7 years', basis: 'Art. 6(1)(c) HMRC legal obligation', deletion: 'Deleted after 7 years per HMRC requirement' },
                      { category: 'Breach incident log', retention: '3 years minimum', basis: 'Art. 6(1)(c) ICO requirement', deletion: 'Reviewed by DPO; deleted after 3 years unless ongoing proceedings' },
                      { category: 'Email send logs', retention: '12 months', basis: 'Art. 6(1)(b) contract performance', deletion: 'Automated deletion after 12 months' },
                    ].map((row, i) => (
                      <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                        <td className="p-3 text-navy-700 font-600">{row.category}</td>
                        <td className="p-3 text-navy-700">{row.retention}</td>
                        <td className="p-3 text-navy-600">{row.basis}</td>
                        <td className="p-3 text-navy-600">{row.deletion}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Document Control */}
          <section className="rounded-2xl border border-gray-200 overflow-hidden mt-8">
            <div className="bg-navy-900 px-6 py-4">
              <h2 className="text-white font-display font-700 text-base">Document Control</h2>
            </div>
            <div className="p-6 text-sm text-navy-700 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { label: 'Version', value: '1.0' },
                  { label: 'Prepared', value: 'May 2026' },
                  { label: 'Next Review', value: 'May 2027' },
                  { label: 'Prepared by', value: 'CourtCraft Advocate Ltd' },
                  { label: 'DPO Sign-off', value: 'Pending — required before full commercial launch' },
                  { label: 'ICO Available', value: 'Yes — available on request to ICO' },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl bg-gray-50 border border-gray-200 p-4">
                    <p className="text-xs font-700 text-navy-500 uppercase tracking-wider mb-1">{item.label}</p>
                    <p className="text-sm text-navy-900">{item.value}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-800">
                <p className="font-700 mb-1">⚠️ Outstanding Items</p>
                <ul className="space-y-1 list-disc list-inside">
                  <li>Anthropic IDTA must be executed before PR-002 and PR-005 are fully compliant</li>
                  <li>Supabase region must be confirmed as eu-west-2 before PR-004 is fully compliant</li>
                  <li>DPO appointment required before this RoPA can be formally signed off</li>
                  <li>TNA Computational Analysis Licence required before any RAG corpus construction</li>
                </ul>
              </div>
            </div>
          </section>

          {/* Navigation */}
          <div className="mt-10 pt-8 border-t border-gray-200 flex flex-wrap gap-6">
            <Link href="/dpia" className="text-sm text-gold-600 hover:text-gold-700 transition-colors">← DPIA (Article 35)</Link>
            <Link href="/processor-register" className="text-sm text-gold-600 hover:text-gold-700 transition-colors">Processor Register (Art. 28) →</Link>
            <Link href="/compliance-register" className="text-sm text-gold-600 hover:text-gold-700 transition-colors">Compliance Register →</Link>
            <Link href="/privacy" className="text-sm text-gold-600 hover:text-gold-700 transition-colors">Privacy Policy →</Link>
          </div>

          <div className="mt-8 pt-6 border-t border-gray-100">
            <p className="text-xs text-navy-400 text-center">
              © 2024–2026 CourtCraft Advocate™ Ltd. All rights reserved.
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
