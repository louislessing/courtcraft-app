/**
 * CourtCraft Advocate™ — Article 33 UK GDPR Breach Notification Workflow
 * © 2024–2026 CourtCraft Advocate Ltd. All rights reserved.
 *
 * 72-hour ICO breach notification procedure and internal incident log.
 * Required under Article 33 UK GDPR.
 */

import React from 'react';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import BackButton from '@/components/ui/BackButton';
import BreachNotificationClient from './BreachNotificationClient';

export const metadata = {
  title: 'Data Breach Notification Procedure | CourtCraft Advocate',
  description:
    'CourtCraft Advocate Article 33 UK GDPR 72-hour breach notification procedure and internal incident log. ICO Registration ZB812547.',
  robots: { index: false, follow: false },
};

export default function BreachNotificationPage() {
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
              Article 33 — Breach Notification
            </h1>
            <p className="text-sm text-navy-500 mb-5">
              72-Hour ICO Notification Procedure &amp; Internal Incident Log
            </p>

            {/* ICO Registration */}
            <div className="flex items-start gap-3 bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center mt-0.5">
                <svg className="w-4 h-4 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-700 text-blue-900">ICO Registered Data Controller</p>
                <p className="text-xs text-blue-700 mt-1">
                  CourtCraft Advocate Ltd — ICO Registration No. <strong>ZB812547</strong>
                </p>
                <p className="text-xs text-blue-700 mt-1">
                  Under Article 33 UK GDPR, we must notify the ICO of a personal data breach within{' '}
                  <strong>72 hours</strong> of becoming aware of it, unless the breach is unlikely to result in a risk
                  to individuals&apos; rights and freedoms.
                </p>
              </div>
            </div>
          </div>

          {/* Static Procedure Documentation */}
          <div className="space-y-8 mb-12">
            {/* Section 1: Legal Framework */}
            <section className="rounded-2xl border border-gray-200 overflow-hidden">
              <div className="bg-navy-900 px-6 py-4">
                <h2 className="text-white font-display font-700 text-base">1. Legal Framework</h2>
              </div>
              <div className="p-6 space-y-4 text-sm text-navy-700">
                <p>
                  <strong>Article 33 UK GDPR</strong> requires CourtCraft Advocate Ltd, as data controller, to notify
                  the Information Commissioner&apos;s Office (ICO) of a personal data breach without undue delay and,
                  where feasible, <strong>not later than 72 hours</strong> after becoming aware of it.
                </p>
                <p>
                  <strong>Article 34 UK GDPR</strong> additionally requires us to communicate a breach directly to
                  affected data subjects without undue delay where the breach is likely to result in a{' '}
                  <strong>high risk</strong> to their rights and freedoms.
                </p>
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                  <p className="text-xs font-700 text-amber-900 mb-2">⚠️ Notification Threshold</p>
                  <p className="text-xs text-amber-800">
                    Notification to the ICO is required unless the breach is <em>unlikely to result in a risk</em> to
                    individuals. Where there is doubt, we notify. Notification to affected individuals is required
                    where the breach is likely to result in a <em>high risk</em> — particularly relevant given we
                    process special category data including domestic abuse disclosures.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      title: 'ICO Breach Report Portal',
                      desc: 'Report a breach to the ICO online',
                      href: 'https://ico.org.uk/for-organisations/report-a-breach/',
                      badge: 'External',
                    },
                    {
                      title: 'ICO Breach Guidance',
                      desc: 'ICO guidance on personal data breaches',
                      href: 'https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/personal-data-breaches/',
                      badge: 'External',
                    },
                  ]?.map((link) => (
                    <a
                      key={link?.title}
                      href={link?.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start gap-3 p-4 rounded-xl bg-white border border-gray-200 hover:border-gold-300 hover:shadow-sm transition-all group"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-700 text-navy-900 group-hover:text-gold-700 transition-colors">
                          {link?.title}
                        </p>
                        <p className="text-xs text-navy-500 mt-0.5">{link?.desc}</p>
                      </div>
                      <span className="flex-shrink-0 text-xs px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 font-600">
                        {link?.badge}
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            </section>

            {/* Section 2: 72-Hour Workflow */}
            <section className="rounded-2xl border border-gray-200 overflow-hidden">
              <div className="bg-navy-900 px-6 py-4">
                <h2 className="text-white font-display font-700 text-base">2. 72-Hour Response Workflow</h2>
              </div>
              <div className="p-6">
                <div className="space-y-4">
                  {[
                    {
                      phase: 'Hour 0',
                      title: 'Detection & Initial Assessment',
                      color: 'bg-red-500',
                      steps: [
                        'Breach detected — by automated monitoring, user report, or third-party notification',
                        'Assign Incident Lead (DPO or senior technical officer)',
                        'Open incident log entry immediately (see log below)',
                        'Preserve evidence — do not delete logs or modify affected systems',
                        'Contain the breach — isolate affected systems if necessary',
                      ],
                    },
                    {
                      phase: 'Hours 1–4',
                      title: 'Scope & Risk Assessment',
                      color: 'bg-amber-500',
                      steps: [
                        'Identify what data was affected (categories, volume, sensitivity)',
                        'Identify how many individuals are affected',
                        'Assess whether special category data (Article 9) is involved',
                        'Assess whether domestic abuse data or child data is involved — treat as CRITICAL',
                        'Determine likely cause: unauthorised access, accidental disclosure, system failure, third-party breach',
                        'Assess risk level: Low / Medium / High / Critical',
                      ],
                    },
                    {
                      phase: 'Hours 4–24',
                      title: 'Internal Escalation & Remediation',
                      color: 'bg-blue-500',
                      steps: [
                        'Notify all relevant internal stakeholders',
                        'Implement technical remediation (patch, revoke access, reset credentials)',
                        'Notify affected third-party processors (Supabase, Anthropic, OpenAI, Stripe, Resend, Perplexity, Calendly) as applicable',
                        'Document all actions taken with timestamps',
                        'Prepare ICO notification draft (see Article 33(3) requirements below)',
                      ],
                    },
                    {
                      phase: 'Hours 24–72',
                      title: 'ICO Notification (if required)',
                      color: 'bg-green-500',
                      steps: [
                        'Submit notification via ICO breach report portal: ico.org.uk/for-organisations/report-a-breach/',
                        'Include: nature of breach, categories and approximate number of individuals affected, categories and approximate number of records affected, name and contact details of DPO, likely consequences of breach, measures taken or proposed to address the breach',
                        'If notification cannot be made within 72 hours, submit with reasons for delay',
                        'If HIGH RISK to individuals: notify affected data subjects without undue delay (Article 34)',
                        'Log ICO reference number in incident log',
                      ],
                    },
                    {
                      phase: 'Post-72h',
                      title: 'Review & Lessons Learned',
                      color: 'bg-purple-500',
                      steps: [
                        'Complete full incident report within 7 days',
                        'Conduct root cause analysis',
                        'Update security controls and procedures as required',
                        'Review and update DPIA if processing activities changed',
                        'Retain incident log for minimum 3 years (ICO requirement)',
                        'Report to board/senior management',
                      ],
                    },
                  ]?.map((phase) => (
                    <div key={phase?.phase} className="flex gap-4">
                      <div className="flex flex-col items-center flex-shrink-0">
                        <div className={`w-10 h-10 rounded-full ${phase?.color} flex items-center justify-center`}>
                          <span className="text-white text-xs font-700 text-center leading-tight px-1">{phase?.phase?.split(' ')?.[0]}</span>
                        </div>
                        <div className="w-0.5 flex-1 bg-gray-200 mt-2" />
                      </div>
                      <div className="flex-1 pb-6">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-xs font-700 text-navy-500 uppercase tracking-wider">{phase?.phase}</span>
                          <span className="text-sm font-display font-700 text-navy-900">{phase?.title}</span>
                        </div>
                        <ul className="space-y-1.5">
                          {phase?.steps?.map((step, i) => (
                            <li key={i} className="flex items-start gap-2 text-xs text-navy-600">
                              <span className="flex-shrink-0 w-4 h-4 rounded-full bg-gray-100 border border-gray-200 flex items-center justify-center text-navy-500 font-700 mt-0.5" style={{ fontSize: '9px' }}>
                                {i + 1}
                              </span>
                              {step}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Section 3: Article 33(3) Requirements */}
            <section className="rounded-2xl border border-gray-200 overflow-hidden">
              <div className="bg-navy-900 px-6 py-4">
                <h2 className="text-white font-display font-700 text-base">3. Article 33(3) — Required ICO Notification Content</h2>
              </div>
              <div className="p-6">
                <p className="text-sm text-navy-700 mb-4">
                  Every ICO breach notification must include the following information under Article 33(3) UK GDPR:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { label: 'Nature of breach', desc: 'Categories and approximate number of data subjects concerned; categories and approximate number of personal data records concerned' },
                    { label: 'DPO contact details', desc: 'Name and contact details of the Data Protection Officer or other contact point' },
                    { label: 'Likely consequences', desc: 'Description of the likely consequences of the personal data breach' },
                    { label: 'Measures taken', desc: 'Description of the measures taken or proposed to address the breach, including measures to mitigate its possible adverse effects' },
                    { label: 'Processor notification', desc: 'If breach originated at a processor (Article 28), the processor must notify CourtCraft without undue delay after becoming aware' },
                    { label: 'Phased notification', desc: 'Where all information is not available at once, it may be provided in phases without undue further delay' },
                  ]?.map((item) => (
                    <div key={item?.label} className="rounded-xl bg-gray-50 border border-gray-200 p-4">
                      <p className="text-xs font-700 text-navy-900 mb-1">{item?.label}</p>
                      <p className="text-xs text-navy-600 leading-relaxed">{item?.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Section 4: Special Category Data Considerations */}
            <section className="rounded-2xl border border-red-200 overflow-hidden">
              <div className="bg-red-700 px-6 py-4">
                <h2 className="text-white font-display font-700 text-base">4. Special Category Data — Elevated Response</h2>
              </div>
              <div className="p-6 space-y-4 text-sm text-navy-700">
                <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                  <p className="text-xs font-700 text-red-900 mb-2">🚨 CRITICAL: Domestic Abuse Data</p>
                  <p className="text-xs text-red-800 leading-relaxed">
                    Any breach involving domestic abuse disclosures, DASH risk assessments, or data that could identify
                    a victim of domestic abuse must be treated as a <strong>CRITICAL incident</strong>. Immediate
                    notification to the ICO is required. Affected individuals must be notified with safety guidance.
                    Contact the National Domestic Abuse Helpline (0808 2000 247) for guidance on victim notification.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { category: 'Health data', action: 'HIGH risk — notify ICO within 72h; notify individuals if high risk to their rights' },
                    { category: 'Child welfare data', action: 'HIGH risk — notify ICO within 72h; consider safeguarding referral' },
                    { category: 'Financial vulnerability data', action: 'MEDIUM risk — notify ICO; assess individual notification need' },
                    { category: 'Legal proceedings data', action: 'HIGH risk — notify ICO; assess contempt of court implications' },
                  ]?.map((item) => (
                    <div key={item?.category} className="rounded-xl bg-white border border-gray-200 p-3">
                      <p className="text-xs font-700 text-navy-900 mb-1">{item?.category}</p>
                      <p className="text-xs text-navy-600">{item?.action}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>

          {/* Interactive Incident Log */}
          <BreachNotificationClient />

          {/* Links */}
          <div className="mt-10 pt-8 border-t border-gray-200 flex flex-wrap gap-4 text-xs">
            <Link href="/dpia" className="text-gold-600 hover:text-gold-700 underline font-600">
              → DPIA (Article 35)
            </Link>
            <Link href="/privacy" className="text-gold-600 hover:text-gold-700 underline font-600">
              → Privacy Policy
            </Link>
            <Link href="/compliance" className="text-gold-600 hover:text-gold-700 underline font-600">
              → Compliance Summary
            </Link>
            <a
              href="https://ico.org.uk/for-organisations/report-a-breach/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gold-600 hover:text-gold-700 underline font-600"
            >
              → ICO Breach Report Portal ↗
            </a>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
