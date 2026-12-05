/**
 * CourtCraft Advocate™ — Legitimate Interests Assessment (LIA)
 * © 2024–2026 CourtCraft Advocate Ltd. All rights reserved.
 *
 * Article 6(1)(f) UK GDPR — Legitimate Interests Assessment documentation.
 * Three-part test: Purpose, Necessity, Balancing.
 */

import React from 'react';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import BackButton from '@/components/ui/BackButton';

export const metadata = {
  title: 'Legitimate Interests Assessment (LIA) | CourtCraft Advocate',
  description:
    'CourtCraft Advocate Legitimate Interests Assessment under Article 6(1)(f) UK GDPR — three-part test for all processing activities relying on legitimate interests.',
  robots: { index: false, follow: false },
};

interface LIAEntry {
  activity: string;
  purpose: string;
  purposeTest: string;
  necessityTest: string;
  balancingTest: string;
  safeguards: string[];
  conclusion: 'passes' | 'borderline' | 'fails';
}

const LIA_ENTRIES: LIAEntry[] = [
  {
    activity: 'Platform Security & Fraud Prevention',
    purpose: 'Protecting the platform and its users from unauthorised access, scraping, abuse, and fraud',
    purposeTest:
      'CourtCraft has a legitimate interest in maintaining the security and integrity of its platform. This protects both the business and the data subjects who use the service. Security monitoring is a recognised legitimate interest under Recital 47 UK GDPR.',
    necessityTest:
      'Processing IP addresses, session fingerprints, access timestamps, and usage patterns is necessary to detect and prevent security threats. No less privacy-intrusive alternative would achieve the same security outcome. Data is processed at the minimum level required for threat detection.',
    balancingTest:
      'Data subjects have a reasonable expectation that a platform handling their sensitive legal data will implement security monitoring. The processing is limited to security purposes only and is not used for profiling or marketing. The benefit to data subjects (protection of their sensitive data) outweighs the minimal privacy intrusion of security logging.',
    safeguards: [
      'Security logs retained for 12 months only',
      'Access to logs restricted to authorised personnel',
      'Logs not used for any purpose other than security',
      'Data subjects informed in Privacy Policy',
    ],
    conclusion: 'passes',
  },
  {
    activity: 'Platform Improvement via Anonymised Analytics',
    purpose: 'Improving platform features and user experience through analysis of anonymised usage patterns',
    purposeTest:
      'CourtCraft has a legitimate interest in improving its service. Better features directly benefit data subjects who rely on the platform for legal case preparation. This is a standard and widely recognised legitimate interest.',
    necessityTest:
      'Anonymised usage data (feature usage counts, navigation patterns, error rates) is the minimum necessary to identify improvement opportunities. Individual user data is not required for this purpose — aggregate anonymised data is sufficient.',
    balancingTest:
      'Data subjects benefit directly from platform improvements. Analytics data is anonymised before analysis. Data subjects can opt out of analytics via GDPR settings. The processing does not involve special category data and does not create individual profiles.',
    safeguards: [
      'Analytics data anonymised before processing',
      'Opt-out available via GDPR Compliance Centre',
      'Google Analytics configured with IP anonymisation',
      'No cross-site tracking',
    ],
    conclusion: 'passes',
  },
  {
    activity: 'Transactional Email Communications',
    purpose: 'Sending account verification, court date reminders, booking confirmations, and service notifications',
    purposeTest:
      'CourtCraft has a legitimate interest in communicating with users about their account and service. Court date reminders in particular serve a direct benefit to data subjects who may miss critical court deadlines without them.',
    necessityTest:
      'Email is the minimum necessary channel for transactional communications. Users cannot receive court date reminders or booking confirmations without providing an email address. No less intrusive alternative achieves the same outcome.',
    balancingTest:
      'Data subjects have a reasonable expectation of receiving transactional communications when they create an account and book services. These communications are directly requested by or directly benefit the data subject. Marketing emails require separate consent and are not covered by this LIA.',
    safeguards: [
      'Transactional emails only — no marketing without consent',
      'Unsubscribe option in all emails',
      'Email addresses not shared with third parties for marketing',
      'Resend (processor) bound by DPA',
    ],
    conclusion: 'passes',
  },
  {
    activity: 'Session Fingerprinting for Account Security',
    purpose: 'Detecting account takeover and session hijacking by comparing session characteristics',
    purposeTest:
      'CourtCraft has a legitimate interest in protecting user accounts from takeover. Given the sensitive nature of family law data (including domestic abuse disclosures), account security is particularly important.',
    necessityTest:
      'Session fingerprinting (browser characteristics, IP, device type) is necessary to detect anomalous access patterns that may indicate account compromise. Standard authentication alone is insufficient to detect session hijacking.',
    balancingTest:
      'The processing involves technical session data only — not content data. Data subjects benefit directly from account protection. The sensitivity of the data processed by CourtCraft (special category data) means the security benefit is proportionate to the privacy intrusion. Data subjects are informed in the Privacy Policy.',
    safeguards: [
      'Fingerprint data used for security only',
      'Not used for tracking, profiling, or advertising',
      'Retained for session duration plus 30 days',
      'Data subjects informed in Privacy Policy',
    ],
    conclusion: 'passes',
  },
  {
    activity: 'Abuse Prevention & Rate Limiting',
    purpose: 'Preventing automated abuse, scraping, and API misuse that could harm the platform and other users',
    purposeTest:
      'CourtCraft has a legitimate interest in preventing abuse of its AI systems and API. Automated abuse could degrade service quality for legitimate users and expose the platform to financial and reputational harm.',
    necessityTest:
      'Rate limiting and abuse detection require processing request metadata (IP, request frequency, patterns). This is the minimum necessary to identify and block abusive behaviour.',
    balancingTest:
      'Legitimate users are not affected by abuse prevention measures in normal use. The processing is limited to technical metadata and does not involve content data. The benefit to all users (maintained service quality) outweighs the minimal privacy intrusion.',
    safeguards: [
      'Rate limit data retained for 24 hours only',
      'No content data processed for abuse detection',
      'Blocks are temporary and reviewable',
      'Data subjects informed in Terms of Service',
    ],
    conclusion: 'passes',
  },
  {
    activity: 'AI Conversation History Retention (30 days)',
    purpose: 'Retaining AI conversation context to provide continuity of legal guidance across sessions',
    purposeTest:
      'CourtCraft has a legitimate interest in providing a coherent, contextual AI experience. Without conversation history, users must re-explain their case at every session, reducing the quality of legal guidance.',
    necessityTest:
      'Short-term retention (30 days) of conversation history is necessary to provide contextual AI responses. Longer retention is not necessary for this purpose. Users can delete their conversation history at any time.',
    balancingTest:
      'This is a borderline case because conversation history may contain special category data. The 30-day retention limit and user control (deletion on demand) mitigate the privacy risk. However, CourtCraft also relies on Article 9(2)(a) explicit consent for special category data in conversations, which provides an additional legal basis.',
    safeguards: [
      'Conversation history deleted after 30 days',
      'Users can delete history at any time via GDPR settings',
      'History not used for AI model training',
      'Encrypted at rest with row-level security',
      'Article 9(2)(a) explicit consent also obtained for special category data',
    ],
    conclusion: 'borderline',
  },
];

export default function LiaPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Header />
      <main className="flex-1 py-16 sm:py-24 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <div className="mb-6">
            <BackButton />
          </div>

          {/* Page Header */}
          <div className="mb-10">
            <p className="text-xs font-display font-700 text-gold-600 tracking-widest uppercase mb-3">
              GDPR Compliance
            </p>
            <h1 className="text-3xl sm:text-4xl font-display font-900 tracking-tight mb-4 text-navy-900">
              Legitimate Interests Assessment
            </h1>
            <p className="text-sm text-navy-500 mb-5">
              Article 6(1)(f) UK GDPR — Three-Part Test Documentation
            </p>

            <div className="flex items-start gap-3 bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center mt-0.5">
                <svg className="w-4 h-4 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-700 text-blue-900">ICO Registered Data Controller — ZB812547</p>
                <p className="text-xs text-blue-700 mt-1">
                  This Legitimate Interests Assessment (LIA) documents CourtCraft Advocate Ltd&apos;s three-part test
                  for each processing activity relying on Article 6(1)(f) UK GDPR as its legal basis. This document
                  was prepared in May 2026 and must be reviewed annually or when processing activities change.
                </p>
              </div>
            </div>
          </div>

          {/* What is a LIA */}
          <section className="rounded-2xl border border-gray-200 overflow-hidden mb-8">
            <div className="bg-navy-900 px-6 py-4">
              <h2 className="text-white font-display font-700 text-base">What is a Legitimate Interests Assessment?</h2>
            </div>
            <div className="p-6 space-y-4 text-sm text-navy-700">
              <p>
                Under <strong>Article 6(1)(f) UK GDPR</strong>, processing is lawful if it is necessary for the
                purposes of the legitimate interests pursued by the controller or a third party, except where such
                interests are overridden by the interests or fundamental rights and freedoms of the data subject.
              </p>
              <p>
                The ICO requires controllers relying on legitimate interests to conduct a three-part test:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  {
                    step: '1',
                    title: 'Purpose Test',
                    desc: 'Is there a legitimate interest? The interest must be real, present, and not trivial.',
                    color: 'bg-blue-50 border-blue-200 text-blue-900',
                  },
                  {
                    step: '2',
                    title: 'Necessity Test',
                    desc: 'Is the processing necessary? Could the same purpose be achieved with less privacy impact?',
                    color: 'bg-purple-50 border-purple-200 text-purple-900',
                  },
                  {
                    step: '3',
                    title: 'Balancing Test',
                    desc: 'Do the individual\'s interests override the legitimate interest? Consider impact, expectations, and safeguards.',
                    color: 'bg-green-50 border-green-200 text-green-900',
                  },
                ].map((item) => (
                  <div key={item.step} className={`rounded-xl border p-4 ${item.color}`}>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="w-6 h-6 rounded-full bg-white/60 flex items-center justify-center text-xs font-800">{item.step}</span>
                      <p className="text-sm font-700">{item.title}</p>
                    </div>
                    <p className="text-xs leading-relaxed opacity-80">{item.desc}</p>
                  </div>
                ))}
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                <p className="text-xs font-700 text-amber-900 mb-1">⚠️ Important Note on Special Category Data</p>
                <p className="text-xs text-amber-800">
                  Legitimate interests <strong>cannot</strong> be used as the legal basis for processing special
                  category data under Article 9 UK GDPR. All processing of special category data (health, domestic
                  abuse, etc.) relies on Article 9(2)(a) explicit consent, Article 9(2)(f) legal claims, and/or
                  Article 9(2)(g) substantial public interest. This LIA covers only Article 6 processing activities.
                </p>
              </div>
            </div>
          </section>

          {/* LIA Entries */}
          <div className="space-y-6">
            {LIA_ENTRIES.map((entry, index) => (
              <section key={entry.activity} className="rounded-2xl border border-gray-200 overflow-hidden">
                <div className={`px-6 py-4 flex items-center justify-between ${
                  entry.conclusion === 'passes' ? 'bg-green-700' :
                  entry.conclusion === 'borderline' ? 'bg-amber-600' : 'bg-red-700'
                }`}>
                  <div>
                    <p className="text-white/70 text-xs font-600 uppercase tracking-wider mb-0.5">
                      LIA {String(index + 1).padStart(2, '0')}
                    </p>
                    <h2 className="text-white font-display font-700 text-base">{entry.activity}</h2>
                  </div>
                  <span className={`flex-shrink-0 px-3 py-1 rounded-full text-xs font-700 uppercase tracking-wider ${
                    entry.conclusion === 'passes' ? 'bg-green-900/50 text-green-100' :
                    entry.conclusion === 'borderline' ? 'bg-amber-900/50 text-amber-100' : 'bg-red-900/50 text-red-100'
                  }`}>
                    {entry.conclusion === 'passes' ? '✓ Passes' : entry.conclusion === 'borderline' ? '⚠ Borderline' : '✗ Fails'}
                  </span>
                </div>
                <div className="p-6 space-y-5">
                  <div>
                    <p className="text-xs font-700 text-navy-500 uppercase tracking-wider mb-1.5">Purpose</p>
                    <p className="text-sm text-navy-700">{entry.purpose}</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {[
                      { label: '1. Purpose Test', content: entry.purposeTest, color: 'bg-blue-50 border-blue-100' },
                      { label: '2. Necessity Test', content: entry.necessityTest, color: 'bg-purple-50 border-purple-100' },
                      { label: '3. Balancing Test', content: entry.balancingTest, color: 'bg-green-50 border-green-100' },
                    ].map((test) => (
                      <div key={test.label} className={`rounded-xl border p-4 ${test.color}`}>
                        <p className="text-xs font-700 text-navy-700 mb-2">{test.label}</p>
                        <p className="text-xs text-navy-600 leading-relaxed">{test.content}</p>
                      </div>
                    ))}
                  </div>
                  <div>
                    <p className="text-xs font-700 text-navy-500 uppercase tracking-wider mb-2">Safeguards in Place</p>
                    <div className="flex flex-wrap gap-2">
                      {entry.safeguards.map((s) => (
                        <span key={s} className="text-xs px-3 py-1 rounded-full bg-gray-100 border border-gray-200 text-navy-700">
                          ✓ {s}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            ))}
          </div>

          {/* Review Schedule */}
          <section className="rounded-2xl border border-gray-200 overflow-hidden mt-8">
            <div className="bg-navy-900 px-6 py-4">
              <h2 className="text-white font-display font-700 text-base">Review Schedule</h2>
            </div>
            <div className="p-6 text-sm text-navy-700 space-y-3">
              <p>This LIA must be reviewed:</p>
              <ul className="list-disc pl-5 space-y-1.5 text-sm">
                <li>Annually (next review: May 2027)</li>
                <li>When a new processing activity relying on legitimate interests is introduced</li>
                <li>When the nature of an existing processing activity changes significantly</li>
                <li>Following a data breach or ICO investigation</li>
                <li>When relevant ICO guidance or case law changes</li>
              </ul>
              <div className="mt-4 pt-4 border-t border-gray-200 flex flex-wrap gap-4 text-xs">
                <span className="text-navy-500">First prepared: May 2026</span>
                <span className="text-navy-500">Next review: May 2027</span>
                <span className="text-navy-500">ICO Reg: ZB812547</span>
              </div>
            </div>
          </section>

          {/* Navigation */}
          <div className="mt-10 pt-8 border-t border-gray-200 flex flex-wrap gap-4 text-xs">
            <Link href="/dpia" className="text-gold-600 hover:text-gold-700 underline font-600">→ DPIA (Article 35)</Link>
            <Link href="/breach-notification" className="text-gold-600 hover:text-gold-700 underline font-600">→ Breach Notification (Article 33)</Link>
            <Link href="/privacy" className="text-gold-600 hover:text-gold-700 underline font-600">→ Privacy Policy</Link>
            <Link href="/compliance" className="text-gold-600 hover:text-gold-700 underline font-600">→ Compliance Summary</Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
