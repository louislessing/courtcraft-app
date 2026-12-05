/**
 * CourtCraft Advocate™ — Data Protection Impact Assessment (DPIA)
 * © 2024–2026 CourtCraft Advocate Ltd. All rights reserved.
 *
 * ICO-compliant DPIA documentation page.
 * Required under Article 35 UK GDPR for high-risk processing activities.
 * This page is publicly accessible to demonstrate regulatory compliance.
 */

import React from 'react';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import BackButton from '@/components/ui/BackButton';

export const metadata = {
  title: 'Data Protection Impact Assessment (DPIA) | CourtCraft Advocate',
  description:
    'CourtCraft Advocate DPIA — Article 35 UK GDPR Data Protection Impact Assessment for AI-assisted legal guidance processing special category personal data.',
  robots: { index: true, follow: true },
};

interface DpiaSection {
  number: string;
  title: string;
  content: React.ReactNode;
}

const DPIA_SECTIONS: DpiaSection[] = [
  {
    number: '1',
    title: 'Overview and Purpose of This DPIA',
    content: (
      <div className="space-y-3 text-sm text-navy-700">
        <p>
          This Data Protection Impact Assessment (DPIA) has been prepared by CourtCraft Advocate Ltd in accordance
          with <strong>Article 35 of the UK General Data Protection Regulation (UK GDPR)</strong> and the guidance
          issued by the Information Commissioner's Office (ICO).
        </p>
        <p>
          A DPIA is required where processing is likely to result in a high risk to the rights and freedoms of
          individuals. CourtCraft Advocate processes <strong>special category personal data</strong> (Article 9 UK
          GDPR) — including information about family law proceedings, domestic abuse, health, and financial
          vulnerability — using AI-assisted tools. This combination of special category data and AI processing
          triggers the DPIA requirement.
        </p>
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <p className="text-xs font-700 text-blue-900 mb-1">ICO Registration</p>
          <p className="text-xs text-blue-700">
            CourtCraft Advocate Ltd — ICO Registration No. <strong>ZB812547</strong>
          </p>
          <p className="text-xs text-blue-700 mt-1">
            <a
              href="https://ico.org.uk/ESDWebPages/Entry/ZB812547"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-blue-900"
            >
              Verify on ICO Register →
            </a>
          </p>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
          <p className="text-xs font-700 text-amber-900 mb-1">⚠️ DPIA Status</p>
          <p className="text-xs text-amber-800">
            This DPIA is a living document. It was first prepared in May 2026 and will be reviewed annually or
            whenever a significant change to processing activities occurs. It must be reviewed and signed off by a
            qualified Data Protection Officer (DPO) before full commercial launch.
          </p>
        </div>
      </div>
    ),
  },
  {
    number: '2',
    title: 'Description of Processing Activities',
    content: (
      <div className="space-y-4 text-sm text-navy-700">
        <p>CourtCraft Advocate processes personal data through the following activities:</p>
        <div className="space-y-3">
          {[
            {
              activity: 'AI-Assisted Legal Guidance',
              description:
                'Users submit queries about their family law proceedings. These queries are processed by AI language models (Anthropic Claude, OpenAI GPT) to generate legal guidance. Queries may contain special category data including domestic abuse disclosures, health information, and financial vulnerability.',
              risk: 'High',
              basis: 'Article 9(2)(a) explicit consent; Article 9(2)(f) legal claims',
            },
            {
              activity: 'DASH Domestic Abuse Risk Gate',
              description:
                'A deterministic (non-AI) decision tree screens all user inputs for domestic abuse indicators before any AI processing occurs. This gate operates on pattern matching only — no AI inference is applied to domestic abuse disclosures.',
              risk: 'Medium',
              basis: 'Article 9(2)(a) explicit consent; Article 9(2)(g) substantial public interest',
            },
            {
              activity: 'Case Data Storage',
              description:
                'Users store case details, court dates, timeline events, documents, and communications in their secure vault. This data is stored in Supabase (EU data centres) with row-level security.',
              risk: 'High',
              basis: 'Article 6(1)(b) contract performance; Article 9(2)(a) explicit consent',
            },
            {
              activity: 'Document Generation',
              description:
                'AI tools generate court documents (position statements, witness statements, chronologies) based on user-provided case data. Generated documents may contain special category data.',
              risk: 'High',
              basis: 'Article 9(2)(a) explicit consent; Article 9(2)(f) legal claims',
            },
            {
              activity: 'McKenzie Friend Session Booking',
              description:
                'Users book paid McKenzie Friend support sessions. Booking data (name, contact details, session type) is processed via Calendly and Stripe.',
              risk: 'Low',
              basis: 'Article 6(1)(b) contract performance',
            },
            {
              activity: 'Analytics and Platform Improvement',
              description:
                'Anonymised usage data is collected via Google Analytics (where consent is given) to improve platform features.',
              risk: 'Low',
              basis: 'Article 6(1)(a) consent; Article 6(1)(f) legitimate interests',
            },
          ].map((item) => (
            <div key={item.activity} className="rounded-xl bg-white border border-gray-200 p-4">
              <div className="flex items-start justify-between gap-3 mb-2">
                <p className="text-sm font-display font-700 text-navy-900">{item.activity}</p>
                <span
                  className={`flex-shrink-0 text-xs px-2 py-0.5 rounded-full font-600 ${
                    item.risk === 'High' ?'bg-red-50 border border-red-200 text-red-700'
                      : item.risk === 'Medium' ?'bg-amber-50 border border-amber-200 text-amber-700' :'bg-green-50 border border-green-200 text-green-700'
                  }`}
                >
                  {item.risk} Risk
                </span>
              </div>
              <p className="text-xs text-navy-600 mb-2">{item.description}</p>
              <p className="text-xs text-navy-500">
                <span className="font-600">Legal basis:</span> {item.basis}
              </p>
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    number: '3',
    title: 'Necessity and Proportionality',
    content: (
      <div className="space-y-3 text-sm text-navy-700">
        <p>
          CourtCraft Advocate has assessed the necessity and proportionality of each processing activity against
          the purposes pursued:
        </p>
        <div className="space-y-3">
          {[
            {
              principle: 'Data Minimisation',
              assessment:
                'Users are advised not to enter third-party personal data beyond what is strictly necessary for their own case preparation. The platform does not require users to enter health data, sexual orientation, or other sensitive data unless directly relevant to their proceedings.',
            },
            {
              principle: 'Purpose Limitation',
              assessment:
                'Data entered into the platform is used solely to provide the CourtCraft service. It is not used for AI model training, marketing profiling, or any secondary purpose without explicit consent.',
            },
            {
              principle: 'Storage Limitation',
              assessment:
                'Case and document data is retained for the duration of the subscription plus 12 months. Payment records are retained for 7 years (HMRC requirement). Security logs are retained for 12 months.',
            },
            {
              principle: 'Accuracy',
              assessment:
                'Users have the right to rectify inaccurate data via the GDPR Compliance Centre in their dashboard. AI-generated content is clearly labelled as AI-generated and must be reviewed by the user before use.',
            },
            {
              principle: 'Security',
              assessment:
                'All data is encrypted at rest and in transit (TLS 1.3). Row-level security is applied at the database level. Access controls restrict data access to the authenticated user only.',
            },
          ].map((item) => (
            <div key={item.principle} className="rounded-lg bg-gray-50 border border-gray-200 p-4">
              <p className="text-sm font-700 text-navy-900 mb-1">{item.principle}</p>
              <p className="text-xs text-navy-600">{item.assessment}</p>
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    number: '4',
    title: 'Risk Identification and Assessment',
    content: (
      <div className="space-y-4 text-sm text-navy-700">
        <p>The following risks have been identified and assessed:</p>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-navy-900 text-white">
                <th className="text-left p-3 rounded-tl-lg">Risk</th>
                <th className="text-left p-3">Likelihood</th>
                <th className="text-left p-3">Severity</th>
                <th className="text-left p-3">Residual Risk</th>
                <th className="text-left p-3 rounded-tr-lg">Mitigation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {[
                {
                  risk: 'Unauthorised access to special category data',
                  likelihood: 'Low',
                  severity: 'High',
                  residual: 'Low',
                  mitigation: 'Row-level security, encryption at rest/transit, MFA available, session fingerprinting',
                },
                {
                  risk: 'AI model generating harmful or inaccurate legal guidance',
                  likelihood: 'Medium',
                  severity: 'High',
                  residual: 'Medium',
                  mitigation: 'Clear AI disclaimers, mandatory human review before court submission, DASH gate for domestic abuse',
                },
                {
                  risk: 'Domestic abuse disclosure reaching third parties',
                  likelihood: 'Low',
                  severity: 'Critical',
                  residual: 'Low',
                  mitigation: 'DASH gate is deterministic (non-AI), no third-party transmission of abuse disclosures, audit log',
                },
                {
                  risk: 'Data transfer to non-UK processors without adequate safeguards',
                  likelihood: 'Medium',
                  severity: 'High',
                  residual: 'HIGH — UNMITIGATED',
                  mitigation: 'SCCs in place for most processors. IDTA with Anthropic and Voyage AI NOT YET EXECUTED — Article 46 violation active.',
                },
                {
                  risk: 'User enters third-party data without lawful basis',
                  likelihood: 'Medium',
                  severity: 'Medium',
                  residual: 'Medium',
                  mitigation: 'Privacy policy warns users; platform advises minimising third-party data entry',
                },
                {
                  risk: 'Data breach exposing case data',
                  likelihood: 'Low',
                  severity: 'High',
                  residual: 'Low',
                  mitigation: 'Encryption, access controls, incident response plan, ICO breach notification within 72 hours',
                },
                {
                  risk: 'AI processing creating automated decisions with legal effect',
                  likelihood: 'Low',
                  severity: 'High',
                  residual: 'Low',
                  mitigation: 'AI provides guidance only; no automated decisions are made; human review required for all outputs',
                },
                {
                  risk: 'Supabase data stored outside UK/EU without confirmation',
                  likelihood: 'Medium',
                  severity: 'High',
                  residual: 'HIGH — UNMITIGATED',
                  mitigation: 'Supabase region must be confirmed as eu-west-2 before first production data. No confirmation on record.',
                },
              ].map((row, i) => (
                <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                  <td className="p-3 text-navy-700">{row.risk}</td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-600 ${
                        row.likelihood === 'Low' ? 'bg-green-50 text-green-700'
                          : row.likelihood === 'Medium' ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-700'
                      }`}
                    >
                      {row.likelihood}
                    </span>
                  </td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-600 ${
                        row.severity === 'Critical' ? 'bg-red-100 text-red-800'
                          : row.severity === 'High' ? 'bg-orange-50 text-orange-700' : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {row.severity}
                    </span>
                  </td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-600 ${
                        row.residual.includes('UNMITIGATED') ? 'bg-red-100 text-red-800 border border-red-300'
                          : row.residual === 'Low'? 'bg-green-50 text-green-700' :'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {row.residual}
                    </span>
                  </td>
                  <td className="p-3 text-navy-600">{row.mitigation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Article 36 Prior Consultation Flag */}
        <div className="rounded-xl bg-red-50 border-2 border-red-400 p-5">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-red-100 flex items-center justify-center mt-0.5">
              <svg className="w-4 h-4 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-display font-800 text-red-800 mb-1">
                ⚠️ Article 36 Prior Consultation Required — Unmitigated High Residual Risks Identified
              </p>
              <p className="text-xs text-red-700 leading-relaxed mb-3">
                This DPIA has identified <strong>2 risks with HIGH unmitigated residual risk</strong> that cannot be
                reduced to an acceptable level without external action. Under <strong>Article 36 of the UK GDPR</strong>,
                where a DPIA indicates that processing would result in a high risk in the absence of measures taken
                by the controller to mitigate the risk, the controller must consult the ICO <strong>prior to processing</strong>.
              </p>
              <div className="space-y-2 mb-3">
                {[
                  {
                    risk: 'Data transfer to Anthropic / Voyage AI without IDTA',
                    action: 'Execute IDTA with Anthropic PBC and Voyage AI, or migrate to AWS Bedrock eu-west-2 / Azure UK South',
                    article36: true,
                  },
                  {
                    risk: 'Supabase region unconfirmed — data may be stored outside UK/EU',
                    action: 'Confirm eu-west-2 region in Supabase dashboard before first production data',
                    article36: true,
                  },
                ].map((item) => (
                  <div key={item.risk} className="rounded-lg bg-white border border-red-200 p-3">
                    <p className="text-xs font-700 text-red-800 mb-0.5">Unmitigated Risk: {item.risk}</p>
                    <p className="text-xs text-red-700">Required action: {item.action}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-lg bg-red-100 border border-red-300 p-3">
                <p className="text-xs font-700 text-red-900 mb-1">ICO Prior Consultation — Action Required</p>
                <p className="text-xs text-red-800">
                  Until these risks are mitigated, CourtCraft Advocate Ltd must either: (a) consult the ICO under
                  Article 36 before processing live user data, or (b) resolve the unmitigated risks before launch.
                  ICO prior consultation requests are submitted via:{' '}
                  <a
                    href="https://ico.org.uk/for-organisations/guide-to-data-protection/guide-to-the-general-data-protection-regulation-gdpr/accountability-and-governance/data-protection-impact-assessments/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-700"
                  >
                    ico.org.uk/dpia-consultation →
                  </a>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
  },
  {
    number: '5',
    title: 'Third-Party Processors and Article 28 Compliance',
    content: (
      <div className="space-y-4 text-sm text-navy-700">
        <p>
          Under <strong>Article 28 UK GDPR</strong>, CourtCraft Advocate must only use processors that provide
          sufficient guarantees to implement appropriate technical and organisational measures. The following
          processors are engaged:
        </p>
        <div className="space-y-3">
          {[
            {
              processor: 'Supabase Inc.',
              role: 'Database, authentication, storage',
              location: 'EU (eu-west-1)',
              mechanism: 'SCCs + UK Addendum',
              dpa: 'supabase.com/dpa',
              status: 'DPA required before launch',
            },
            {
              processor: 'Anthropic PBC',
              role: 'AI language model (Claude)',
              location: 'USA',
              mechanism: 'SCCs + UK Addendum',
              dpa: 'anthropic.com/legal/data-processing-addendum',
              status: 'DPA required before launch',
            },
            {
              processor: 'OpenAI LLC',
              role: 'AI language model, image generation',
              location: 'USA',
              mechanism: 'SCCs + UK Addendum',
              dpa: 'openai.com/policies/data-processing-addendum',
              status: 'DPA required before launch',
            },
            {
              processor: 'Stripe Inc.',
              role: 'Payment processing',
              location: 'USA / EU',
              mechanism: 'SCCs (covered by Stripe Services Agreement)',
              dpa: 'stripe.com/legal/dpa',
              status: 'Covered by Stripe Services Agreement',
            },
            {
              processor: 'Perplexity AI Inc.',
              role: 'AI-assisted legal research',
              location: 'USA',
              mechanism: 'SCCs + UK Addendum',
              dpa: 'perplexity.ai/privacy',
              status: 'DPA required before launch',
            },
            {
              processor: 'Calendly LLC',
              role: 'McKenzie Friend session scheduling',
              location: 'USA',
              mechanism: 'SCCs + UK Addendum',
              dpa: 'calendly.com/dpa',
              status: 'DPA required before launch',
            },
            {
              processor: 'Resend Inc.',
              role: 'Transactional email delivery',
              location: 'USA',
              mechanism: 'SCCs',
              dpa: 'resend.com/legal/dpa',
              status: 'DPA required before launch',
            },
            {
              processor: 'Vercel Inc.',
              role: 'Platform hosting and deployment',
              location: 'USA / EU',
              mechanism: 'SCCs',
              dpa: 'vercel.com/legal/dpa',
              status: 'Covered by Vercel DPA',
            },
          ].map((p) => (
            <div key={p.processor} className="rounded-xl bg-white border border-gray-200 p-4">
              <div className="flex items-start justify-between gap-3 mb-2">
                <p className="text-sm font-display font-700 text-navy-900">{p.processor}</p>
                <span className="flex-shrink-0 text-xs px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 font-600">
                  Art. 28
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs text-navy-600">
                <p><span className="font-600">Role:</span> {p.role}</p>
                <p><span className="font-600">Location:</span> {p.location}</p>
                <p><span className="font-600">Transfer mechanism:</span> {p.mechanism}</p>
                <p>
                  <span className="font-600">DPA:</span>{' '}
                  <a
                    href={`https://${p.dpa}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-gold-600 underline hover:text-gold-700"
                  >
                    {p.dpa}
                  </a>
                </p>
              </div>
              <div className="mt-2 pt-2 border-t border-gray-100">
                <p className="text-xs text-amber-700 font-600">⚠️ {p.status}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-xs text-amber-800">
          <p className="font-700 mb-1">Action Required Before Full Commercial Launch</p>
          <p>
            Data Processing Agreements must be formally executed with Supabase, Anthropic, OpenAI, Perplexity, and
            Calendly before processing live user data at commercial scale. Standard Contractual Clauses (SCCs) with
            the UK Addendum must be in place for all US-based processors. Contact{' '}
            <a href="mailto:privacy@courtcraftadvocate.com" className="underline">
              privacy@courtcraftadvocate.com
            </a>{' '}
            to initiate DPA execution.
          </p>
        </div>
      </div>
    ),
  },
  {
    number: '6',
    title: 'Consultation and Sign-Off',
    content: (
      <div className="space-y-3 text-sm text-navy-700">
        <p>
          Under Article 35(2) UK GDPR, the data controller must seek the advice of the Data Protection Officer (DPO)
          when carrying out a DPIA. Under Article 36, if the DPIA indicates that the processing would result in a
          high risk in the absence of measures taken to mitigate the risk, the controller must consult the ICO prior
          to processing.
        </p>
        <div className="space-y-3">
          {[
            {
              step: 'DPO Review',
              status: 'Pending',
              detail:
                'This DPIA must be reviewed and signed off by a qualified Data Protection Officer before full commercial launch. A DPO appointment or external DPO service engagement is required.',
            },
            {
              step: 'ICO Sandbox Application',
              status: 'Pending',
              detail:
                'CourtCraft Advocate should apply to the ICO Regulatory Sandbox (ico.org.uk/for-organisations/advice-for-small-organisations/ico-sandbox) to obtain regulatory guidance on the AI-assisted legal guidance use case.',
            },
            {
              step: 'ICO Prior Consultation (Article 36)',
              status: 'Under Assessment',
              detail:
                'Given the high-risk nature of processing special category data with AI, prior consultation with the ICO under Article 36 may be required. This will be determined following DPO review.',
            },
            {
              step: 'Annual DPIA Review',
              status: 'Scheduled',
              detail:
                'This DPIA will be reviewed annually (next review: May 2027) and whenever a significant change to processing activities occurs (e.g., new AI model, new data category, new processor).',
            },
          ].map((item) => (
            <div key={item.step} className="rounded-lg bg-gray-50 border border-gray-200 p-4">
              <div className="flex items-center justify-between gap-3 mb-1">
                <p className="text-sm font-700 text-navy-900">{item.step}</p>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-600 ${
                    item.status === 'Pending' ?'bg-amber-50 border border-amber-200 text-amber-700'
                      : item.status === 'Scheduled' ?'bg-blue-50 border border-blue-200 text-blue-700' :'bg-gray-100 border border-gray-200 text-navy-600'
                  }`}
                >
                  {item.status}
                </span>
              </div>
              <p className="text-xs text-navy-600">{item.detail}</p>
            </div>
          ))}
        </div>
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-xs text-navy-600">
          <p className="font-700 text-navy-900 mb-1">DPIA Document Control</p>
          <p>Version: 1.0 | Prepared: May 2026 | Next Review: May 2027</p>
          <p className="mt-1">Prepared by: CourtCraft Advocate Ltd</p>
          <p>
            Contact:{' '}
            <a href="mailto:privacy@courtcraftadvocate.com" className="text-gold-600 underline">
              privacy@courtcraftadvocate.com
            </a>
          </p>
        </div>
      </div>
    ),
  },
  {
    number: '7',
    title: 'Data Protection Officer — Appointment & Exemption Assessment',
    content: (
      <div className="space-y-4 text-sm text-navy-700">
        <p>
          Under <strong>Article 37 of the UK GDPR</strong>, a Data Protection Officer (DPO) must be appointed where
          the controller carries out large-scale processing of special category data. This section documents
          CourtCraft Advocate Ltd's assessment of the DPO obligation.
        </p>

        {/* Article 37 Trigger Assessment */}
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-5">
          <p className="text-sm font-display font-700 text-amber-900 mb-3">Article 37 Trigger Assessment</p>
          <div className="space-y-3">
            {[
              {
                trigger: 'Article 37(1)(a) — Public authority or body',
                applies: false,
                reasoning: 'CourtCraft Advocate Ltd is a private limited company. It is not a public authority or body. This trigger does not apply.',
              },
              {
                trigger: 'Article 37(1)(b) — Large-scale systematic monitoring of individuals',
                applies: false,
                reasoning: 'CourtCraft does not carry out systematic monitoring of individuals as a core activity. Analytics are limited and consent-based. This trigger does not apply.',
              },
              {
                trigger: 'Article 37(1)(c) — Large-scale processing of special category data (Article 9)',
                applies: true,
                reasoning: 'CourtCraft processes special category data (family law proceedings, domestic abuse disclosures, health information, financial vulnerability) as a core activity. The ICO guidance states that "large-scale" includes processing that covers a significant proportion of the population in a region. As a national platform, this trigger is likely to apply at commercial scale.',
              },
            ].map((item) => (
              <div key={item.trigger} className={`rounded-lg border p-4 ${item.applies ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'}`}>
                <div className="flex items-start gap-3">
                  <span className={`flex-shrink-0 text-xs px-2 py-0.5 rounded-full font-700 mt-0.5 ${item.applies ? 'bg-red-100 text-red-700 border border-red-300' : 'bg-green-100 text-green-700 border border-green-300'}`}>
                    {item.applies ? 'APPLIES' : 'N/A'}
                  </span>
                  <div>
                    <p className="text-xs font-700 text-navy-800 mb-1">{item.trigger}</p>
                    <p className="text-xs text-navy-600 leading-relaxed">{item.reasoning}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* DPO Conclusion */}
        <div className="rounded-xl bg-red-50 border border-red-200 p-5">
          <p className="text-sm font-display font-700 text-red-800 mb-2">
            Conclusion: DPO Appointment Required
          </p>
          <p className="text-xs text-navy-700 leading-relaxed mb-3">
            Based on the above assessment, CourtCraft Advocate Ltd is likely required to appoint a DPO under
            Article 37(1)(c) UK GDPR. The processing of special category data (domestic abuse disclosures, family
            law proceedings, health information) as a core platform activity at national scale triggers this
            obligation. Even if the "large-scale" threshold is not yet met at current user numbers, the ICO
            recommends appointing a DPO as best practice for any organisation processing Article 9 data.
          </p>
          <div className="rounded-lg bg-white border border-red-200 p-4 space-y-2 text-xs text-navy-700">
            <p className="font-700 text-navy-900">DPO Appointment Options:</p>
            <div className="space-y-2">
              {[
                { option: 'Internal DPO', detail: 'Appoint a qualified employee with data protection expertise. Must have no conflict of interest with their other duties. Requires CIPP/E or equivalent qualification.' },
                { option: 'External DPO Service', detail: 'Engage a specialist DPO-as-a-service provider (e.g., DPO Centre, Evalian, Protecture). Typical cost: £3,000–£8,000/year. Recommended for early-stage companies.' },
                { option: 'Voluntary DPO (if not legally required)', detail: 'If the legal threshold is not yet met, appoint a voluntary DPO as best practice. ICO recommends this for all Article 9 processors.' },
              ].map((item) => (
                <div key={item.option} className="flex items-start gap-2">
                  <span className="flex-shrink-0 w-1.5 h-1.5 rounded-full bg-navy-400 mt-1.5" />
                  <div>
                    <span className="font-700 text-navy-800">{item.option}: </span>
                    <span>{item.detail}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* DPO Responsibilities */}
        <div className="rounded-xl bg-gray-50 border border-gray-200 p-5">
          <p className="text-sm font-display font-700 text-navy-900 mb-3">DPO Responsibilities (Article 39)</p>
          <div className="space-y-2">
            {[
              { duty: 'Inform and advise', detail: 'Inform and advise the controller and employees of their obligations under UK GDPR' },
              { duty: 'Monitor compliance', detail: 'Monitor compliance with UK GDPR, DPA 2018, and other data protection provisions' },
              { duty: 'DPIA advice', detail: 'Provide advice on DPIAs and monitor their performance (Article 35)' },
              { duty: 'ICO cooperation', detail: 'Cooperate with and act as contact point for the ICO' },
              { duty: 'Data subject contact', detail: 'Act as contact point for data subjects exercising their rights' },
            ].map((item) => (
              <div key={item.duty} className="flex items-start gap-2 text-xs">
                <span className="flex-shrink-0 w-1.5 h-1.5 rounded-full bg-gold-500 mt-1.5" />
                <div>
                  <span className="font-700 text-navy-800">{item.duty}: </span>
                  <span className="text-navy-600">{item.detail}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Current Status */}
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-4">
          <p className="text-xs font-700 text-amber-900 mb-1">Current Status — May 2026</p>
          <p className="text-xs text-amber-800 leading-relaxed">
            No DPO has been appointed as of May 2026. This DPIA cannot be formally signed off until a DPO has
            reviewed and approved it. DPO appointment is a <strong>pre-launch requirement</strong>. Recommended
            action: engage an external DPO service (e.g., DPO Centre at dpocentre.com or Evalian at evalian.co.uk)
            before first production user data is processed.
          </p>
        </div>
      </div>
    ),
  },
  {
    number: '8',
    title: 'DUAA 2025 — Article 22B Automated Processing Documentation',
    content: (
      <div className="space-y-4 text-sm text-navy-700">
        <p>
          Under <strong>Article 22B of the Digital Information and Smart Data Act 2025 (DUAA 2025)</strong>,
          automated processing of Article 9 special category data — including domestic abuse case data — must be
          documented with technical and organisational safeguards. CourtCraft Advocate must maintain this
          documentation as a <strong>living document</strong>, updated on any change to automated processing activities.
        </p>

        <div className="rounded-xl bg-amber-50 border border-amber-200 p-5">
          <p className="text-sm font-display font-700 text-amber-900 mb-2">
            ⚠️ DUAA 2025 Article 22B — Living Document Obligation
          </p>
          <p className="text-xs text-amber-800 leading-relaxed">
            This section constitutes CourtCraft Advocate&apos;s Article 22B documentation. It must be reviewed and
            updated whenever any automated processing activity involving Article 9 data changes — including changes
            to AI models, processing logic, data flows, or technical safeguards.
          </p>
        </div>

        <div className="space-y-4">
          {[
            {
              activity: 'DASH Domestic Abuse Risk Gate',
              description: 'Deterministic pattern matching screen applied to all user inputs before any AI processing. Routes high-risk disclosures to crisis resources. Maintains anonymised audit log.',
              article9: true,
              lawfulBasis: 'Article 9(2)(g) — substantial public interest (Domestic Abuse Act 2021, Schedule 1, para 18)',
              technicalSafeguards: [
                'Deterministic pattern matching only — no AI inference applied to domestic abuse disclosures',
                'No personal identifiers stored in DASH audit log — anonymised events only',
                'Non-dismissible crisis modal for CRITICAL tier',
                'NSPCC (0808 800 5000) and Samaritans (116 123) displayed immediately',
              ],
              organisationalSafeguards: [
                'DASH gate operates before any AI processing — cannot be bypassed',
                'Crisis resources reviewed quarterly for accuracy',
                'DASH audit log reviewed by DPO on appointment',
              ],
            },
            {
              activity: 'AI-Assisted Legal Guidance (Live Chat)',
              description: 'AI language model (Anthropic Claude) processes user queries to generate UK family law procedural guidance. May process special category data disclosed in chat including domestic abuse details, health information, and financial vulnerability.',
              article9: true,
              lawfulBasis: 'Article 9(2)(f) — processing necessary for establishment, exercise, or defence of legal claims',
              technicalSafeguards: [
                'DASH gate pre-screening before every AI call',
                'Article 9 special category data detection with automatic enhanced audit logging',
                'No AI model training on user data (zero data retention API tier)',
                'Session-scoped processing only — no cross-session data aggregation',
                'special_category=TRUE flag on all stored session records containing Article 9 data',
              ],
              organisationalSafeguards: [
                'Mandatory session opening disclaimer on every chat session',
                'Legal advice boundary enforcement — no outcome prediction or strategy advice',
                'Safety escalation protocol with emergency contact display',
                'Purpose limitation: Article 9 data used only for active case guidance',
              ],
            },
            {
              activity: 'AI Document Generation (Document Builder)',
              description: 'AI language model generates court documents based on user-provided case data. Documents may contain special category data including domestic abuse allegations, health information, and financial vulnerability.',
              article9: true,
              lawfulBasis: 'Article 9(2)(f) — processing necessary for establishment, exercise, or defence of legal claims',
              technicalSafeguards: [
                'special_category=TRUE flag automatically set on vault records when Article 9 data detected',
                'Enhanced audit logging with special_category_flag=true and lawful_basis recorded',
                'Data minimisation: AI instructed not to include special category data beyond what is strictly necessary',
                'No cross-case data aggregation in document generation',
              ],
              organisationalSafeguards: [
                'Mandatory AI disclaimer on all generated documents',
                'Human review required before court submission',
                'Document version control — all versions retained',
                'Article 9(2)(f) basis documented in every audit log entry',
              ],
            },
            {
              activity: 'pgvector Semantic Search on Case Data',
              description: 'Vector embedding search across user case data for AI-assisted retrieval. Embeddings may encode special category data from case files.',
              article9: true,
              lawfulBasis: 'Article 9(2)(f) — processing necessary for establishment, exercise, or defence of legal claims',
              technicalSafeguards: [
                'SECURITY INVOKER RLS enforcement on all pgvector tables — user-scoped search only',
                'No cross-user embedding retrieval possible',
                'Embeddings encrypted at rest (AES-256)',
                'Embedding model (voyage-3.5) documented — no special category data used for model training',
              ],
              organisationalSafeguards: [
                'Embeddings scoped to authenticated user only — no cross-case aggregation',
                'Embedding model change requires DPIA update under DUAA 2025 Article 22B',
                'pgvector tables subject to same RLS policies as source data tables',
              ],
            },
          ].map((item) => (
            <div key={item.activity} className="rounded-2xl border border-gray-200 overflow-hidden">
              <div className="bg-navy-900 px-6 py-4 flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-white font-display font-700 text-sm">{item.activity}</h3>
                  {item.article9 && (
                    <span className="inline-block mt-1 text-xs px-2 py-0.5 rounded-full bg-red-500/20 border border-red-400/30 text-red-300 font-600">
                      Article 9 Special Category Data
                    </span>
                  )}
                </div>
              </div>
              <div className="p-5 space-y-4">
                <p className="text-xs text-navy-600 leading-relaxed">{item.description}</p>
                <div className="rounded-lg bg-blue-50 border border-blue-200 p-3">
                  <p className="text-xs font-700 text-blue-900 mb-1">Lawful Basis (Article 9)</p>
                  <p className="text-xs text-blue-800">{item.lawfulBasis}</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs font-700 text-navy-700 mb-2">Technical Safeguards</p>
                    <ul className="space-y-1.5">
                      {item.technicalSafeguards.map((s, i) => (
                        <li key={i} className="flex items-start gap-1.5 text-xs text-navy-600">
                          <span className="flex-shrink-0 w-1.5 h-1.5 rounded-full bg-green-500 mt-1.5" />
                          {s}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="text-xs font-700 text-navy-700 mb-2">Organisational Safeguards</p>
                    <ul className="space-y-1.5">
                      {item.organisationalSafeguards.map((s, i) => (
                        <li key={i} className="flex items-start gap-1.5 text-xs text-navy-600">
                          <span className="flex-shrink-0 w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5" />
                          {s}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-xl bg-gray-50 border border-gray-200 p-4">
          <p className="text-xs font-700 text-navy-900 mb-1">DUAA 2025 Article 22B — Document Control</p>
          <p className="text-xs text-navy-600">
            Version: 1.0 | Prepared: June 2026 | Status: Living Document
          </p>
          <p className="text-xs text-navy-600 mt-1">
            This section must be updated whenever: (a) a new AI model is deployed, (b) a new automated processing
            activity involving Article 9 data is introduced, (c) technical or organisational safeguards change,
            or (d) a new sub-processor processes Article 9 data.
          </p>
        </div>
      </div>
    ),
  },
  {
    number: '9',
    title: 'Regulatory Precedents — Snap My AI and DPP Law',
    content: (
      <div className="space-y-4 text-sm text-navy-700">
        <p>
          The following ICO enforcement decisions are directly relevant to CourtCraft Advocate's processing activities and must be referenced in any ICO Sandbox application or regulatory engagement. They demonstrate the ICO's
          enforcement posture on AI systems processing personal data without adequate transparency and lawful basis.
        </p>

        {/* Snap My AI Precedent */}
        <div className="rounded-xl bg-white border border-gray-200 p-5">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div>
              <p className="text-sm font-display font-700 text-navy-900">Snap My AI — ICO Enforcement (2023)</p>
              <p className="text-xs text-navy-500 mt-0.5">AI chatbot deployed without adequate DPIA for children</p>
            </div>
            <span className="flex-shrink-0 text-xs px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-700 font-600 whitespace-nowrap">
              ICO Precedent
            </span>
          </div>
          <div className="space-y-3 text-xs text-navy-600">
            <div>
              <p className="font-700 text-navy-800 mb-1">Matter</p>
              <p className="leading-relaxed">
                Snap Inc. deployed an AI chatbot ("My AI") to Snapchat users, including children, without conducting
                an adequate DPIA. The ICO issued a preliminary enforcement notice finding that Snap had failed to
                properly assess the risks to children posed by the AI feature before launch.
              </p>
            </div>
            <div>
              <p className="font-700 text-navy-800 mb-1">Relevance to CourtCraft</p>
              <p className="leading-relaxed">
                CourtCraft Advocate processes special category data (domestic abuse disclosures, family law proceedings)
                using AI. This precedent confirms the ICO will enforce Article 35 DPIA requirements against AI platforms
                processing sensitive personal data. This DPIA was prepared in direct response to this enforcement posture.
              </p>
            </div>
            <div>
              <p className="font-700 text-navy-800 mb-1">ICO Finding</p>
              <p className="leading-relaxed">
                Failure to identify and mitigate risks before deployment constitutes a breach of the UK GDPR
                accountability principle (Article 5(2)) and the DPIA obligation (Article 35). The ICO expects DPIAs
                to be completed <em>before</em> processing begins.
              </p>
            </div>
            <div className="rounded-lg bg-green-50 border border-green-200 p-3">
              <p className="font-700 text-green-800 mb-1">CourtCraft Mitigation</p>
              <p className="text-green-700 leading-relaxed">
                This DPIA was prepared prior to full commercial launch. DPO review is required before live user data
                is processed at commercial scale. DASH gate operates deterministically before any AI processing of
                domestic abuse disclosures.
              </p>
            </div>
          </div>
        </div>

        {/* DPP Law Precedent */}
        <div className="rounded-xl bg-white border border-gray-200 p-5">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div>
              <p className="text-sm font-display font-700 text-navy-900">DPP Law — ICO Fine (2024)</p>
              <p className="text-xs text-navy-500 mt-0.5">£60,000 fine for inadequate security of sensitive legal files</p>
            </div>
            <span className="flex-shrink-0 text-xs px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-700 font-600 whitespace-nowrap">
              ICO Precedent
            </span>
          </div>
          <div className="space-y-3 text-xs text-navy-600">
            <div>
              <p className="font-700 text-navy-800 mb-1">Matter</p>
              <p className="leading-relaxed">
                DPP Law Ltd, a UK law firm, was fined £60,000 by the ICO following a data breach in which client
                files — including highly sensitive personal injury and criminal matter files — were exposed due to
                inadequate security measures. The ICO found that DPP Law had failed to implement appropriate
                technical and organisational measures under Article 32 UK GDPR.
              </p>
            </div>
            <div>
              <p className="font-700 text-navy-800 mb-1">Relevance to CourtCraft</p>
              <p className="leading-relaxed">
                CourtCraft processes highly sensitive legal matter data (domestic abuse disclosures, child arrangements
                proceedings, financial remedy details) that is equivalent in sensitivity to the client files at issue
                in DPP Law. This precedent confirms the ICO will impose significant fines on legal sector organisations
                that fail to secure sensitive personal data.
              </p>
            </div>
            <div>
              <p className="font-700 text-navy-800 mb-1">ICO Finding</p>
              <p className="leading-relaxed">
                Legal sector organisations processing sensitive client data must implement security measures
                commensurate with the risk. The ICO specifically noted that legal matter data attracts the highest
                level of protection obligation under Article 32.
              </p>
            </div>
            <div className="rounded-lg bg-green-50 border border-green-200 p-3">
              <p className="font-700 text-green-800 mb-1">CourtCraft Mitigation</p>
              <p className="text-green-700 leading-relaxed">
                Row-level security (RLS) enforced via Supabase on all user data tables; pgvector embeddings protected
                by SECURITY INVOKER RLS enforcement (not SECURITY DEFINER); all data stored in EU data centres;
                Article 32 security measures documented in Section 4 of this DPIA.
              </p>
            </div>
          </div>
        </div>

        {/* ICO Sandbox Application Note */}
        <div className="rounded-xl bg-blue-50 border border-blue-200 p-4">
          <p className="text-xs font-700 text-blue-900 mb-2">
            📋 ICO Sandbox Application — Cite Both Precedents
          </p>
          <p className="text-xs text-blue-800 leading-relaxed">
            Both precedents should be cited in CourtCraft Advocate's ICO Sandbox application to demonstrate regulatory awareness and to distinguish CourtCraft's compliance posture from the deficiencies identified
            in these enforcement actions. Citing these cases demonstrates that CourtCraft has conducted a thorough
            regulatory landscape review and has implemented specific mitigations in response to ICO enforcement
            priorities.
          </p>
          <p className="text-xs text-blue-700 mt-2">
            Reference:{' '}
            <a
              href="https://ico.org.uk/for-organisations/advice-for-small-organisations/ico-sandbox"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-blue-900"
            >
              ICO Regulatory Sandbox →
            </a>
          </p>
        </div>
      </div>
    ),
  },
];

export default function DpiaPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Header />
      <main className="flex-1 py-16 sm:py-24 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto">
          <div className="mb-6">
            <BackButton />
          </div>

          {/* Page Header */}
          <div className="mb-10 sm:mb-14">
            <p className="text-xs font-display font-700 text-gold-600 tracking-widest uppercase mb-3">
              Compliance Documentation
            </p>
            <h1 className="text-3xl sm:text-4xl font-display font-900 tracking-tight mb-4 text-navy-900">
              Data Protection Impact Assessment
            </h1>
            <p className="text-sm text-navy-500 mb-2">
              Article 35 UK GDPR &nbsp;|&nbsp; Version 1.0 &nbsp;|&nbsp; Last updated: 29 May 2026
            </p>

            {/* ICO Registration Notice */}
            <div className="mt-5 flex items-start gap-3 bg-blue-50 border border-blue-200 rounded-xl p-4">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center mt-0.5">
                <svg
                  className="w-4 h-4 text-blue-600"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                  />
                </svg>
              </div>
              <div>
                <p className="text-sm font-700 text-blue-900">ICO Registered Data Controller</p>
                <p className="text-xs text-blue-700 mt-1">
                  CourtCraft Advocate Ltd — ICO Registration No. <strong>ZB812547</strong>
                </p>
                <p className="text-xs text-blue-700 mt-1">
                  <a
                    href="https://ico.org.uk/ESDWebPages/Entry/ZB812547"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-blue-900"
                  >
                    Verify on ICO Register →
                  </a>
                  &nbsp;|&nbsp;
                  <a
                    href="https://ico.org.uk/for-organisations/advice-for-small-organisations/ico-sandbox"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-blue-900"
                  >
                    ICO Sandbox →
                  </a>
                </p>
              </div>
            </div>

            {/* What is a DPIA */}
            <div className="mt-5 bg-gray-50 border border-gray-200 rounded-xl p-5">
              <h2 className="text-sm font-display font-700 text-navy-900 mb-2">What is a DPIA?</h2>
              <p className="text-xs text-navy-600 leading-relaxed">
                A Data Protection Impact Assessment (DPIA) is a process required under{' '}
                <strong>Article 35 of the UK GDPR</strong> when processing is likely to result in a high risk to
                individuals' rights and freedoms. It helps organisations identify and minimise data protection risks
                before processing begins. The ICO requires a DPIA for processing that involves systematic processing
                of special category data, use of new technologies, or large-scale processing of sensitive personal
                data.
              </p>
            </div>
          </div>

          {/* DPIA Sections */}
          <div className="space-y-10">
            {DPIA_SECTIONS.map((section) => (
              <section key={section.number}>
                <div className="flex items-center gap-3 mb-4">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-navy-900 flex items-center justify-center">
                    <span className="text-xs font-display font-700 text-white">{section.number}</span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-display font-800 text-navy-900">{section.title}</h2>
                </div>
                {section.content}
              </section>
            ))}
          </div>

          {/* Navigation links */}
          <div className="mt-12 pt-8 border-t border-gray-200 flex flex-wrap gap-6">
            <Link href="/privacy" className="text-sm text-gold-600 hover:text-gold-700 transition-colors">
              ← Privacy Policy
            </Link>
            <Link href="/terms" className="text-sm text-gold-600 hover:text-gold-700 transition-colors">
              Terms of Service →
            </Link>
            <Link href="/dashboard" className="text-sm text-gold-600 hover:text-gold-700 transition-colors">
              Dashboard →
            </Link>
          </div>

          {/* Copyright */}
          <div className="mt-8 pt-6 border-t border-gray-100">
            <p className="text-xs text-navy-400 leading-relaxed text-center">
              © 2024–2026 CourtCraft Advocate™ Ltd. All rights reserved.
              <br />
              Owner: CourtCraftAdvocate Ltd. Proprietary and confidential.
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
