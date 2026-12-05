'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppLogo from '@/components/ui/AppLogo';

export default function SolicitorReviewPage() {
  const router = useRouter();
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const vaultAuth = sessionStorage.getItem('vault_authenticated');
    const adminAuth = sessionStorage.getItem('admin_authenticated');
    if (vaultAuth === 'true' || adminAuth === 'true') {
      setAuthenticated(true);
    } else {
      router?.replace('/admin/login');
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

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      {/* Header */}
      <header className="border-b border-gray-800 bg-gray-900 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <AppLogo className="h-8 w-auto" />
          <div>
            <p className="text-xs font-bold tracking-widest uppercase text-yellow-400">Admin Vault</p>
            <h1 className="text-sm font-bold text-white">Solicitor Review & Counter-Signature — Step 7</h1>
          </div>
        </div>
        <button
          onClick={() => router?.back()}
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
            <h2 className="text-2xl font-bold text-white mb-2">Solicitor Review & Counter-Signature</h2>
            <p className="text-base font-semibold text-yellow-300 mb-4">Step 7 — Trade Secrets Protection Protocol</p>
            <div className="flex items-center justify-center gap-4 text-sm text-gray-400 flex-wrap">
              <span>Timeline: 1–2 weeks</span>
              <span>·</span>
              <span>Cost: £200–£500</span>
              <span>·</span>
              <span>Solicitor: Kemp IT Law (or equivalent IP solicitor)</span>
            </div>
          </div>
          <div className="border-t border-gray-700 pt-5">
            <p className="text-gray-300 text-sm leading-relaxed">
              Send the completed Trade Secrets Register v1.0 and Confidentiality Policy v1.0 to Kemp IT Law
              (or equivalent IP solicitor) for formal review and counter-signature. The counter-signed, dated
              register is the document that goes into your investor due diligence data room as evidence of IP protection.
              Without it, an acquirer or investor&apos;s solicitor will note the absence of formal IP protection as a risk
              and discount accordingly.
            </p>
          </div>
        </div>

        {/* Why This Matters */}
        <div className="mb-8 bg-amber-950 border border-amber-700 rounded-2xl p-5 flex items-start gap-3">
          <svg className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
          <div>
            <p className="text-amber-300 text-sm font-bold mb-1">Why This Step Is Non-Negotiable</p>
            <p className="text-amber-200 text-sm leading-relaxed">
              The counter-signed, dated register is the document that goes into your investor due diligence data room
              as evidence of IP protection. Without it, an acquirer or investor&apos;s solicitor will note the absence
              of formal IP protection as a risk and discount accordingly. A self-signed register without solicitor
              counter-signature carries significantly less evidential weight in enforcement proceedings.
            </p>
          </div>
        </div>

        {/* What to Ask For */}
        <div className="mb-8">
          <h3 className="text-base font-bold text-white mb-4 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-yellow-600 flex items-center justify-center text-xs font-bold text-black">1</span>
            What to Ask Kemp IT Law For
          </h3>
          <p className="text-gray-400 text-sm mb-4">
            Send the completed register and confidentiality policy and request all four of the following deliverables:
          </p>
          <div className="space-y-4">
            {[
              {
                id: 'D1',
                title: 'SI 2018/597 "Reasonable Steps" Review',
                description: 'Review of the register against SI 2018/597 "reasonable steps" criteria — confirm all 17 assets qualify',
                detail: 'Ask the solicitor to review each of the 17 registered assets against the three statutory criteria under SI 2018/597: (1) the information is secret, (2) it has commercial value because it is secret, and (3) reasonable steps have been taken to keep it secret. Request written confirmation that all 17 assets meet these criteria.',
                critical: true,
              },
              {
                id: 'D2',
                title: 'TS-001 Specific Confirmation',
                description: 'Specific confirmation that TS-001 (12-segment Master System Prompt) meets all three statutory criteria',
                detail: 'Request specific written confirmation that TS-001 (the 12-segment Master System Prompt, approximately 111,000 characters) meets all three statutory criteria: (1) secret — not publicly available, (2) commercially valuable because secret — the AI governance architecture has commercial value precisely because it is not publicly known, and (3) reasonable steps taken — environment variable storage, private repository, NDA coverage, and this register constitute reasonable steps.',
                critical: true,
              },
              {
                id: 'D3',
                title: 'Written Counter-Signature Witnessing the Register',
                description: 'Written counter-signature witnessing the register\'s existence on a specific date',
                detail: 'Ask the solicitor to counter-sign and date the Trade Secrets Register v1.0, witnessing its existence on a specific date. This creates a dated, third-party-witnessed record that the register existed and contained these 17 assets on that date. This is the document that goes into the due diligence data room.',
                critical: true,
              },
              {
                id: 'D4',
                title: 'Brief Written Opinion on "Reasonable Steps"',
                description: 'Brief written opinion (1–2 pages) that the register constitutes "reasonable steps" under SI 2018/597',
                detail: 'Request a brief written opinion (1–2 pages is sufficient) confirming that the combination of: the Trade Secrets Register v1.0, the Confidentiality Policy v1.0, the technical access controls (private repository, environment variable storage), and the NDA programme together constitute "reasonable steps" under SI 2018/597. This opinion letter is the strongest possible evidence in enforcement proceedings.',
                critical: false,
              },
            ]?.map((item) => (
              <div key={item?.id} className="bg-gray-900 border border-gray-700 rounded-xl p-5">
                <div className="flex items-start gap-3 mb-3">
                  <span className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${
                    item?.critical ? 'bg-red-900 text-red-300 border border-red-700' : 'bg-gray-800 text-gray-300 border border-gray-600'
                  }`}>
                    {item?.id}
                  </span>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="text-sm font-bold text-white">{item?.title}</h4>
                      {item?.critical && (
                        <span className="text-xs bg-red-900 text-red-300 border border-red-700 px-1.5 py-0.5 rounded font-bold">Required</span>
                      )}
                    </div>
                    <p className="text-xs text-gray-400">{item?.description}</p>
                  </div>
                </div>
                <div className="bg-gray-950 border border-gray-700 rounded-lg p-3">
                  <p className="text-xs text-gray-300 leading-relaxed">{item?.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* What to Send */}
        <div className="mb-8">
          <h3 className="text-base font-bold text-white mb-4 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-yellow-600 flex items-center justify-center text-xs font-bold text-black">2</span>
            What to Send to the Solicitor
          </h3>
          <div className="bg-gray-900 border border-gray-700 rounded-xl p-5">
            <div className="space-y-3">
              {[
                { doc: 'Trade Secrets Register v1.0', note: 'Complete, with all 17 assets fully populated — all fields completed, no placeholders', required: true },
                { doc: 'Confidentiality Policy v1.0', note: 'Signed and dated by founder', required: true },
                { doc: 'Executed NDAs', note: 'All NDAs executed to date — or a list of signatories with execution dates', required: false },
                { doc: 'GitHub access screenshot', note: 'Screenshot confirming private repository and current collaborator list', required: false },
                { doc: 'Vercel environment variable screenshot', note: 'Screenshot confirming Production-only scope for the system prompt variable', required: false },
              ]?.map((item, i) => (
                <div key={i} className="flex items-start gap-3">
                  <div className={`flex-shrink-0 w-5 h-5 rounded border-2 flex items-center justify-center ${
                    item?.required ? 'border-red-600 bg-red-900' : 'border-gray-600'
                  }`}>
                    {item?.required && (
                      <svg className="w-3 h-3 text-red-300" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                      </svg>
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">{item?.doc}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{item?.note}</p>
                  </div>
                  {item?.required && (
                    <span className="flex-shrink-0 text-xs bg-red-900 text-red-300 border border-red-700 px-1.5 py-0.5 rounded font-bold">Required</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Suggested Instruction Letter */}
        <div className="mb-8">
          <h3 className="text-base font-bold text-white mb-4 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-yellow-600 flex items-center justify-center text-xs font-bold text-black">3</span>
            Suggested Instruction to Kemp IT Law
          </h3>
          <div className="bg-gray-900 border border-gray-700 rounded-xl p-5">
            <p className="text-xs text-gray-400 uppercase tracking-widest font-bold mb-3">Draft instruction — adapt as needed:</p>
            <div className="bg-gray-950 border border-gray-700 rounded-xl p-4 text-sm text-gray-300 leading-relaxed space-y-3">
              <p>Dear [Solicitor name],</p>
              <p>
                I am writing to add a further item to our existing scope of work. I have completed a Trade Secrets Register
                (v1.0, dated 07 June 2026) and a Confidential Information Policy (v1.0, dated 07 June 2026) for CourtCraft Advocate,
                covering 17 registered trade secret assets under the UK Trade Secrets (Enforcement, etc.) Regulations 2018 (SI 2018/597).
              </p>
              <p>I would like you to:</p>
              <ol className="list-decimal list-inside space-y-1 pl-2">
                <li>Review the register against the SI 2018/597 &quot;reasonable steps&quot; criteria and confirm in writing that all 17 assets qualify.</li>
                <li>Provide specific written confirmation that TS-001 (the 12-segment Master System Prompt) meets all three statutory criteria: secret, commercially valuable because secret, and reasonable steps taken.</li>
                <li>Counter-sign and date the register, witnessing its existence on a specific date.</li>
                <li>Provide a brief written opinion (1–2 pages) that the register, policy, and associated technical controls together constitute &quot;reasonable steps&quot; under SI 2018/597.</li>
              </ol>
              <p>
                I also require a trade secrets NDA template that I can reuse for each signatory, containing the following
                specific provisions: definition clause naming TS-001 through TS-017 by asset ID; indefinite survival clause;
                no reverse-engineering clause; no onward disclosure clause; no personal storage clause; governing law England
                and Wales; and an explicit reference to SI 2018/597.
              </p>
              <p>Please advise on your estimated fee for this additional scope.</p>
              <p>Yours sincerely,<br />[Founder name]<br />CourtCraft Advocate</p>
            </div>
          </div>
        </div>

        {/* Completion Record */}
        <div className="bg-gray-900 border border-gray-700 rounded-2xl p-6">
          <h3 className="text-sm font-bold text-white mb-4">Step 7 Completion Record</h3>
          <div className="space-y-3">
            {[
              'Register and policy sent to Kemp IT Law',
              'Solicitor confirmed receipt and agreed scope',
              'SI 2018/597 review completed — all 17 assets confirmed',
              'TS-001 specific confirmation received in writing',
              'Register counter-signed and dated by solicitor',
              'Written opinion on "reasonable steps" received',
              'NDA template received from Kemp IT Law',
              'All documents filed in due diligence data room',
            ]?.map((item, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="w-5 h-5 rounded border-2 border-gray-600 flex-shrink-0" />
                <p className="text-sm text-gray-300">{item}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 pt-4 border-t border-gray-700">
            <p className="text-xs text-gray-500">
              <strong className="text-gray-400">Estimated cost:</strong> £200–£500 ·{' '}
              <strong className="text-gray-400">Timeline:</strong> 1–2 weeks ·{' '}
              <strong className="text-gray-400">Solicitor:</strong> Kemp IT Law (or equivalent IP solicitor)
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
