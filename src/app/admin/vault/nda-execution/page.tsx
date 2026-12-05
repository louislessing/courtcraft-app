'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppLogo from '@/components/ui/AppLogo';

interface SignatoryCategory {
  category: string;
  description: string;
  examples: string[];
  priority: 'immediate' | 'this-week' | 'before-meeting';
}

const SIGNATORY_CATEGORIES: SignatoryCategory[] = [
  {
    category: 'Developers',
    description: 'Any developer — employed, contracted, or collaborated with',
    examples: [
      'Any developer who has had access to the codebase',
      'Any contractor who worked on any part of the system',
      'Any collaborator who reviewed or contributed to the repository',
    ],
    priority: 'immediate',
  },
  {
    category: 'Legal Advisors',
    description: 'Any legal advisor who reviewed the system prompt or knowledge base',
    examples: [
      'Kemp IT Law — any solicitor who reviewed the system prompt',
      'Any other IP solicitor who has seen the architecture',
      'Any barrister or counsel who received technical briefings',
    ],
    priority: 'immediate',
  },
  {
    category: 'Technical Demo Recipients',
    description: 'Any person who received a technical demo where prompt outputs were visible',
    examples: [
      'Anyone who attended a live demonstration of the AI tools',
      'Anyone who received a screen recording showing prompt outputs',
      'Anyone who tested the system in any capacity',
    ],
    priority: 'this-week',
  },
  {
    category: 'Investors & Advisors',
    description: 'Any investor or advisor who has seen the architecture in detail',
    examples: [
      'Any angel investor who received a technical briefing',
      'Any advisor who reviewed the system architecture',
      'Any accelerator or incubator mentor with technical access',
    ],
    priority: 'before-meeting',
  },
  {
    category: 'McKenzie Friends',
    description: 'Any McKenzie Friend briefed on how the AI responses are structured',
    examples: [
      'Any McKenzie Friend who received a briefing on AI output structure',
      'Any McKenzie Friend who used the system in a live case context',
    ],
    priority: 'this-week',
  },
  {
    category: 'Founder (Self)',
    description: 'You, as founder — execute and self-sign your own policy',
    examples: [
      'Sign and date the Confidential Information Policy v1.0 as founder',
      'Execute a self-declaration confirming awareness of all TS assets',
    ],
    priority: 'immediate',
  },
];

const NDA_PROVISIONS = [
  {
    id: 'P1',
    title: 'Definition Clause',
    description: 'Explicitly names TS-001 through TS-017 by asset ID and description',
    detail: 'The NDA must contain a definition clause that lists each asset by its Asset ID (TS-001 through TS-017) and includes a brief description of each asset. Generic "confidential information" definitions are insufficient — the assets must be named.',
    critical: true,
  },
  {
    id: 'P2',
    title: 'Survival Clause',
    description: 'Confidentiality obligation survives termination of any relationship indefinitely',
    detail: 'The NDA must state that the confidentiality obligations survive the termination of any employment, contract, advisory, or investor relationship — indefinitely, with no time limit. A 2-year or 5-year survival clause is insufficient for trade secrets.',
    critical: true,
  },
  {
    id: 'P3',
    title: 'No Reverse-Engineering Clause',
    description: 'Prohibits reconstruction of any TS-registered asset from outputs or demonstrations',
    detail: 'The NDA must explicitly prohibit the reconstruction, reverse-engineering, or derivation of any TS-registered asset from its outputs, demonstrations, or any other indirect means. This is critical because AI outputs can reveal architectural details.',
    critical: true,
  },
  {
    id: 'P4',
    title: 'No Onward Disclosure',
    description: 'Prohibits disclosure to any third party without written consent',
    detail: 'The NDA must prohibit the signatory from disclosing any TS-registered asset to any third party for any reason without the prior written consent of the founder. This includes disclosure to the signatory\'s own employer, legal advisors, or family members.',
    critical: true,
  },
  {
    id: 'P5',
    title: 'No Personal Storage Clause',
    description: 'Prohibits copying to personal devices or unsecured storage',
    detail: 'The NDA must explicitly prohibit copying, storing, or retaining any TS-registered asset on personal devices, personal cloud storage (Google Drive, Dropbox, iCloud), personal email accounts, or any storage not subject to organisational security controls.',
    critical: true,
  },
  {
    id: 'P6',
    title: 'Governing Law',
    description: 'England and Wales',
    detail: 'The NDA must specify that it is governed by the laws of England and Wales, and that the courts of England and Wales have exclusive jurisdiction over any disputes arising from the NDA.',
    critical: false,
  },
  {
    id: 'P7',
    title: 'Enforcement Reference',
    description: 'Explicitly cites SI 2018/597 as the applicable legal framework',
    detail: 'The NDA must explicitly reference the UK Trade Secrets (Enforcement, etc.) Regulations 2018 (SI 2018/597) as the applicable legal framework for the protection of the assets. This strengthens the enforceability of the NDA under UK trade secrets law.',
    critical: false,
  },
];

const NDA_PROVIDERS = [
  {
    name: 'Kemp IT Law',
    type: 'Solicitor',
    cost: '£300–£500',
    timeline: 'This week',
    recommended: true,
    description: 'Already engaged. Add trade secrets NDA to your existing scope. Ask for a template you can reuse for each signatory.',
    action: 'Contact your existing Kemp IT Law solicitor and request: "Please add a trade secrets NDA to our existing scope. I need a template NDA that explicitly names TS-001 through TS-017 by asset ID, with a survival clause, no reverse-engineering clause, no onward disclosure clause, no personal storage clause, governing law England and Wales, and an explicit reference to SI 2018/597."',
    bestFor: 'Investors, co-founders, senior advisors — anyone with significant access',
  },
  {
    name: 'Docue',
    type: 'Online Builder',
    cost: '£25–£49',
    timeline: 'Same day',
    recommended: false,
    description: 'UK-specific NDA builder. Adequate for contractors. Use Kemp IT Law for investors.',
    action: 'Visit docue.com → NDA template → UK jurisdiction → Customise with TS asset IDs and required provisions.',
    bestFor: 'Contractors, developers, technical collaborators',
  },
  {
    name: 'Rocket Lawyer UK',
    type: 'Online Template',
    cost: '~£35',
    timeline: 'Same day',
    recommended: false,
    description: 'Minimum viable option only. Use for low-risk signatories where Kemp IT Law is disproportionate.',
    action: 'Visit rocketlawyer.com/gb → NDA → Customise → Add TS asset IDs and required provisions manually.',
    bestFor: 'Low-risk signatories only — not for investors or advisors',
  },
];

export default function NdaExecutionPage() {
  const router = useRouter();
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [expandedProvision, setExpandedProvision] = useState<string | null>(null);
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);

  useEffect(() => {
    const vaultAuth = sessionStorage.getItem('vault_authenticated');
    const adminAuth = sessionStorage.getItem('admin_authenticated');
    if (vaultAuth === 'true' || adminAuth === 'true') {
      setAuthenticated(true);
    } else {
      router.replace('/admin/login');
    }
    setChecking(false);
  }, [router]);

  if (checking) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-yellow-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!authenticated) return null;

  const priorityColor = (p: string) => {
    if (p === 'immediate') return 'bg-red-900 text-red-300 border-red-700';
    if (p === 'this-week') return 'bg-amber-900 text-amber-300 border-amber-700';
    return 'bg-blue-900 text-blue-300 border-blue-700';
  };

  const priorityLabel = (p: string) => {
    if (p === 'immediate') return 'Immediate';
    if (p === 'this-week') return 'This Week';
    return 'Before Investor Meeting';
  };

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      {/* Header */}
      <header className="border-b border-gray-800 bg-gray-900 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <AppLogo className="h-8 w-auto" />
          <div>
            <p className="text-xs font-bold tracking-widest uppercase text-yellow-400">Admin Vault</p>
            <h1 className="text-sm font-bold text-white">NDA Execution — Step 6</h1>
          </div>
        </div>
        <button
          onClick={() => router.back()}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-medium rounded-lg transition-colors"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back
        </button>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-10">
        {/* Classification Banner */}
        <div className="mb-8 bg-red-950 border border-red-700 rounded-2xl px-6 py-4 flex items-center gap-3">
          <svg className="w-5 h-5 text-red-400 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
          <p className="text-red-300 text-sm font-bold tracking-wide">
            STRICTLY CONFIDENTIAL — OWNER USE ONLY — DO NOT DISTRIBUTE
          </p>
        </div>

        {/* Document Header */}
        <div className="bg-gray-900 border border-gray-700 rounded-2xl p-8 mb-8">
          <div className="text-center mb-6">
            <p className="text-xs font-bold tracking-widest uppercase text-yellow-400 mb-2">CourtCraft Advocate</p>
            <h2 className="text-2xl font-bold text-white mb-2">NDA Execution — All Access Holders</h2>
            <p className="text-base font-semibold text-yellow-300 mb-4">Step 6 — Trade Secrets Protection Protocol</p>
            <div className="flex items-center justify-center gap-4 text-sm text-gray-400 flex-wrap">
              <span>Identify: 1 day</span>
              <span>·</span>
              <span>Execute: 3–5 days</span>
              <span>·</span>
              <span>Cost: £300–£600 legal drafting</span>
            </div>
          </div>
          <div className="border-t border-gray-700 pt-5">
            <p className="text-gray-300 text-sm leading-relaxed">
              Identify everyone who has accessed any TS-registered asset and execute a compliant NDA with each person.
              The NDA must contain all 7 required provisions listed below. For investor meetings specifically:
              send the NDA 48 hours before any meeting at which architecture, codebase, or prompt outputs will be shown.
              Make execution a condition of the meeting proceeding.
            </p>
          </div>
        </div>

        {/* Investor Meeting Note */}
        <div className="mb-8 bg-amber-950 border border-amber-700 rounded-2xl p-5 flex items-start gap-3">
          <svg className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
          <div>
            <p className="text-amber-300 text-sm font-bold mb-1">Investor Meeting Protocol</p>
            <p className="text-amber-200 text-sm leading-relaxed">
              For investor meetings specifically: send the NDA <strong>48 hours before</strong> any meeting at which
              architecture, codebase, or prompt outputs will be shown. Make execution a condition of the meeting proceeding.
              Professional investors expect this — it signals IP discipline, not paranoia.
            </p>
          </div>
        </div>

        {/* Section 1: Who to Identify */}
        <div className="mb-8">
          <h3 className="text-base font-bold text-white mb-4 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-yellow-600 flex items-center justify-center text-xs font-bold text-black">1</span>
            Identify All Signatories
          </h3>
          <div className="space-y-3">
            {SIGNATORY_CATEGORIES.map((cat) => (
              <div key={cat.category} className="bg-gray-900 border border-gray-700 rounded-xl overflow-hidden">
                <button
                  onClick={() => setExpandedCategory(expandedCategory === cat.category ? null : cat.category)}
                  className="w-full flex items-center justify-between p-4 text-left hover:bg-gray-800 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold border ${priorityColor(cat.priority)}`}>
                      {priorityLabel(cat.priority)}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-white">{cat.category}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{cat.description}</p>
                    </div>
                  </div>
                  <svg
                    className={`w-4 h-4 text-gray-400 transition-transform flex-shrink-0 ${expandedCategory === cat.category ? 'rotate-180' : ''}`}
                    fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {expandedCategory === cat.category && (
                  <div className="border-t border-gray-700 p-4 bg-gray-950">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Examples — who to identify:</p>
                    <ul className="space-y-2">
                      {cat.examples.map((ex, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-gray-300">
                          <svg className="w-3.5 h-3.5 text-yellow-400 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                          </svg>
                          {ex}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Section 2: Required NDA Provisions */}
        <div className="mb-8">
          <h3 className="text-base font-bold text-white mb-4 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-yellow-600 flex items-center justify-center text-xs font-bold text-black">2</span>
            Required NDA Provisions
          </h3>
          <p className="text-gray-400 text-sm mb-4">
            Every NDA executed must contain all 7 of these provisions. A generic NDA without these specific clauses
            is insufficient for trade secrets protection under SI 2018/597.
          </p>
          <div className="space-y-3">
            {NDA_PROVISIONS.map((provision) => (
              <div key={provision.id} className="bg-gray-900 border border-gray-700 rounded-xl overflow-hidden">
                <button
                  onClick={() => setExpandedProvision(expandedProvision === provision.id ? null : provision.id)}
                  className="w-full flex items-center justify-between p-4 text-left hover:bg-gray-800 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${
                      provision.critical ? 'bg-red-900 text-red-300 border border-red-700' : 'bg-gray-800 text-gray-300 border border-gray-600'
                    }`}>
                      {provision.id}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-white">{provision.title}</p>
                        {provision.critical && (
                          <span className="text-xs bg-red-900 text-red-300 border border-red-700 px-1.5 py-0.5 rounded font-bold">Required</span>
                        )}
                      </div>
                      <p className="text-xs text-gray-400 mt-0.5">{provision.description}</p>
                    </div>
                  </div>
                  <svg
                    className={`w-4 h-4 text-gray-400 transition-transform flex-shrink-0 ${expandedProvision === provision.id ? 'rotate-180' : ''}`}
                    fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {expandedProvision === provision.id && (
                  <div className="border-t border-gray-700 p-4 bg-gray-950">
                    <p className="text-sm text-gray-300 leading-relaxed">{provision.detail}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Section 3: Where to Get the NDA */}
        <div className="mb-8">
          <h3 className="text-base font-bold text-white mb-4 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-yellow-600 flex items-center justify-center text-xs font-bold text-black">3</span>
            Where to Get the NDA
          </h3>
          <div className="space-y-4">
            {NDA_PROVIDERS.map((provider) => (
              <div
                key={provider.name}
                className={`rounded-2xl border p-5 ${
                  provider.recommended
                    ? 'bg-green-950 border-green-700' :'bg-gray-900 border-gray-700'
                }`}
              >
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="text-sm font-bold text-white">{provider.name}</h4>
                      {provider.recommended && (
                        <span className="text-xs bg-green-800 text-green-300 border border-green-600 px-2 py-0.5 rounded-full font-bold">Recommended</span>
                      )}
                      <span className="text-xs bg-gray-800 text-gray-400 border border-gray-600 px-2 py-0.5 rounded font-medium">{provider.type}</span>
                    </div>
                    <p className="text-xs text-gray-400">{provider.description}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-sm font-bold text-yellow-300">{provider.cost}</p>
                    <p className="text-xs text-gray-400">{provider.timeline}</p>
                  </div>
                </div>
                <div className="bg-gray-900 border border-gray-700 rounded-xl p-3 mb-3">
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1.5">Action:</p>
                  <p className="text-xs text-gray-300 leading-relaxed">{provider.action}</p>
                </div>
                <p className="text-xs text-gray-500">
                  <strong className="text-gray-400">Best for:</strong> {provider.bestFor}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Execution Checklist */}
        <div className="bg-gray-900 border border-gray-700 rounded-2xl p-6">
          <h3 className="text-sm font-bold text-white mb-4">NDA Execution Checklist</h3>
          <div className="space-y-3">
            {[
              { text: 'Identify all persons who have accessed any TS-registered asset', priority: 'immediate' },
              { text: 'Contact Kemp IT Law — add trade secrets NDA template to existing scope', priority: 'immediate' },
              { text: 'Self-sign Confidential Information Policy v1.0 as founder', priority: 'immediate' },
              { text: 'Execute NDA with all developers and contractors', priority: 'this-week' },
              { text: 'Execute NDA with all legal advisors (Kemp IT Law or others)', priority: 'this-week' },
              { text: 'Execute NDA with all technical demo recipients', priority: 'this-week' },
              { text: 'Execute NDA with all McKenzie Friends briefed on AI structure', priority: 'this-week' },
              { text: 'Send NDA to investors 48 hours before any architecture meeting', priority: 'before-meeting' },
              { text: 'File all executed NDAs individually in the due diligence data room', priority: 'before-meeting' },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="w-5 h-5 rounded border-2 border-gray-600 flex-shrink-0" />
                <div className="flex items-center gap-2 flex-1">
                  <p className="text-sm text-gray-300">{item.text}</p>
                  <span className={`flex-shrink-0 text-xs px-2 py-0.5 rounded border font-bold ${priorityColor(item.priority)}`}>
                    {priorityLabel(item.priority)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
