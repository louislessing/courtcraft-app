'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppLogo from '@/components/ui/AppLogo';
import { createClient } from '@/lib/supabase/client';

export default function ConfidentialityPolicyPage() {
  const router = useRouter();
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [sendError, setSendError] = useState('');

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

  const handleSendCopy = async () => {
    setSending(true);
    setSendError('');
    try {
      const supabase = createClient();
      const { error } = await supabase.functions.invoke('send-email', {
        body: {
          type: 'confidentiality_policy_signed',
          to: 'Louis.lessing@gmail.com',
          fullName: 'Louis Petrus Vorster Lessing',
          signedDate: '07 June 2026',
          policyVersion: 'v1.0',
          siteUrl: 'https://courtcraftadvocate.com',
        },
      });
      if (error) throw error;
      setSent(true);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to send email';
      setSendError(message);
    } finally {
      setSending(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-yellow-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!authenticated) return null;

  return (
    <>
      <style>{`
        @media print {
          body { background: #ffffff !important; color: #000000 !important; }
          .no-print { display: none !important; }
          .print-only { display: block !important; }
          .print-page { background: #ffffff !important; color: #000000 !important; padding: 40px !important; }
          .print-section { background: #f9f9f9 !important; border: 1px solid #cccccc !important; color: #000000 !important; }
          .print-header { border-bottom: 2px solid #000000 !important; }
          .print-text { color: #000000 !important; }
          .print-muted { color: #555555 !important; }
          .print-gold { color: #8B6914 !important; }
          .print-red-banner { background: #fff0f0 !important; border: 1px solid #cc0000 !important; color: #cc0000 !important; }
          .print-sig-block { background: #f0fff0 !important; border: 1px solid #006600 !important; }
          .print-sig-line { border-top: 1px solid #000000 !important; }
          @page { margin: 20mm; size: A4; }
        }
        .print-only { display: none; }
      `}</style>

      <div className="min-h-screen bg-gray-950 text-gray-100 print-page">
        {/* Header */}
        <header className="border-b border-gray-800 bg-gray-900 px-6 py-4 flex items-center justify-between no-print">
          <div className="flex items-center gap-3">
            <AppLogo className="h-8 w-auto" />
            <div>
              <p className="text-xs font-bold tracking-widest uppercase text-yellow-400">Admin Vault</p>
              <h1 className="text-sm font-bold text-white">Confidential Information Policy v1.0</h1>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-gray-700 hover:bg-gray-600 text-gray-200 text-xs font-bold rounded-lg transition-colors"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
              </svg>
              Print / Save PDF
            </button>
            <button
              onClick={handleSendCopy}
              disabled={sending || sent}
              className={`flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                sent
                  ? 'bg-green-800 text-green-200 cursor-default' :'bg-yellow-600 hover:bg-yellow-500 text-gray-950'
              }`}
            >
              {sending ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-gray-950 border-t-transparent rounded-full animate-spin" />
                  Sending…
                </>
              ) : sent ? (
                <>
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  Sent to Louis.lessing@gmail.com
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                  Send Signed Copy
                </>
              )}
            </button>
            <button
              onClick={() => router.back()}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-medium rounded-lg transition-colors"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              Back
            </button>
          </div>
        </header>

        {/* Print-only header */}
        <div className="print-only" style={{borderBottom: '2px solid #000', paddingBottom: '16px', marginBottom: '24px'}}>
          <p style={{fontSize: '10px', fontWeight: 'bold', letterSpacing: '2px', textTransform: 'uppercase', color: '#8B6914', margin: '0 0 6px'}}>CourtCraft Advocate — Admin Vault — STRICTLY CONFIDENTIAL</p>
          <h1 style={{fontSize: '22px', fontWeight: 'bold', color: '#000', margin: '0 0 4px'}}>Confidential Information Policy v1.0</h1>
          <p style={{fontSize: '12px', color: '#555', margin: 0}}>Date: 07 June 2026 · Legal Basis: SI 2018/597 · Computer Misuse Act 1990</p>
        </div>

        {sendError && (
          <div className="bg-red-950 border-b border-red-700 px-6 py-2 text-red-300 text-xs text-center no-print">
            ⚠ Failed to send email: {sendError}
          </div>
        )}

        <main className="max-w-4xl mx-auto px-6 py-10">
          {/* Classification Banner */}
          <div className="mb-8 bg-red-950 border border-red-700 rounded-2xl px-6 py-4 flex items-center gap-3 print-red-banner">
            <svg className="w-5 h-5 text-red-400 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
            <p className="text-red-300 text-sm font-bold tracking-wide print-text">
              STRICTLY CONFIDENTIAL — OWNER USE ONLY — DO NOT DISTRIBUTE
            </p>
          </div>

          {/* Document Header */}
          <div className="bg-gray-900 border border-gray-700 rounded-2xl p-8 mb-8 print-section">
            <div className="text-center mb-8">
              <p className="text-xs font-bold tracking-widest uppercase text-yellow-400 mb-2 print-gold">CourtCraft Advocate</p>
              <h2 className="text-2xl font-bold text-white mb-2 print-text">Confidential Information Policy</h2>
              <p className="text-lg font-semibold text-yellow-300 mb-4 print-gold">Version 1.0</p>
              <div className="flex items-center justify-center gap-6 text-sm text-gray-400 print-muted">
                <span>Date: 07 June 2026</span>
                <span>·</span>
                <span>Legal Basis: SI 2018/597 · Computer Misuse Act 1990</span>
              </div>
            </div>

            <div className="border-t border-gray-700 pt-6">
              <p className="text-xs font-bold tracking-widest uppercase text-gray-500 mb-3 print-muted">Purpose</p>
              <p className="text-gray-300 text-sm leading-relaxed print-text">
                This policy establishes the confidentiality obligations applicable to all trade secret assets of CourtCraft Advocate,
                as registered in the CourtCraft Advocate — Confidential Trade Secrets Register v1.0, dated 07 June 2026.
                It is issued under the UK Trade Secrets (Enforcement, etc.) Regulations 2018 (SI 2018/597) and constitutes
                a formal record of the reasonable steps taken by CourtCraft Advocate to protect its trade secrets.
              </p>
            </div>
          </div>

          {/* Policy Sections */}
          <div className="space-y-6">

            {/* Section 1 */}
            <PolicySection number="1" title="Designation of Confidential Trade Secrets" color="yellow">
              <p className="text-gray-300 text-sm leading-relaxed print-text">
                The assets listed in the <strong className="text-white">Trade Secrets Register v1.0</strong> (dated 07 June 2026)
                are designated confidential trade secrets of CourtCraft Advocate. Each asset is identified by a unique Asset ID
                (TS-001 through TS-017). These designations are effective from the date of first creation of each asset as
                recorded in the Register.
              </p>
              <p className="text-gray-300 text-sm leading-relaxed mt-3 print-text">
                The Register constitutes the authoritative record of all trade secret assets. Any asset added to the Register
                by the founder is automatically subject to this Policy from the date of registration.
              </p>
            </PolicySection>

            {/* Section 2 */}
            <PolicySection number="2" title="Access Conditions — NDA Requirement" color="red">
              <p className="text-gray-300 text-sm leading-relaxed print-text">
                <strong className="text-white">No person may access any asset listed in the Trade Secrets Register v1.0
                without first executing a written Non-Disclosure Agreement (NDA)</strong> that names the relevant assets
                by their TS Asset ID. Access granted before execution of a compliant NDA constitutes an unauthorised
                disclosure and will be treated as a breach of this Policy.
              </p>
              <p className="text-gray-300 text-sm leading-relaxed mt-3 print-text">
                NDAs must be signed, dated, and retained by the founder before any access is granted. The NDA must
                explicitly reference the Asset IDs of all assets to which access is being granted.
              </p>
            </PolicySection>

            {/* Section 3 */}
            <PolicySection number="3" title="Prohibited Conduct" color="red">
              <p className="text-gray-300 text-sm leading-relaxed mb-4 print-text">
                The following conduct is <strong className="text-white">strictly prohibited</strong> in relation to all
                TS-registered assets:
              </p>
              <ul className="space-y-3">
                {[
                  { id: 'a', text: 'Sharing any TS-registered asset via personal email accounts (including but not limited to Gmail, Outlook personal, Yahoo, or any non-business email service).' },
                  { id: 'b', text: 'Storing any TS-registered asset on personal devices, including personal laptops, mobile phones, tablets, or any device not subject to organisational security controls.' },
                  { id: 'c', text: 'Discussing the content of any TS-registered asset in unsecured channels, including but not limited to Slack (free tier), WhatsApp, iMessage, Telegram, Discord, or any consumer messaging platform.' },
                  { id: 'd', text: 'Demonstrating, presenting, or referencing any TS-registered asset in any investor pitch, technical demonstration, due diligence session, or commercial negotiation without prior written authorisation from the founder.' },
                  { id: 'e', text: 'Disclosing any TS-registered asset to any third party for any reason without the prior written consent of the founder, regardless of the purpose or the identity of the recipient.' },
                  { id: 'f', text: 'Committing any TS-registered asset to a version control system (including Git) as a readable, unencrypted file.' },
                  { id: 'g', text: 'Reproducing, copying, or extracting any TS-registered asset in whole or in part for any purpose not expressly authorised in writing by the founder.' },
                ].map((item) => (
                  <li key={item.id} className="flex items-start gap-3">
                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-red-900 border border-red-700 flex items-center justify-center text-xs font-bold text-red-300">
                      {item.id.toUpperCase()}
                    </span>
                    <p className="text-gray-300 text-sm leading-relaxed print-text">{item.text}</p>
                  </li>
                ))}
              </ul>
            </PolicySection>

            {/* Section 4 */}
            <PolicySection number="4" title="Access Logging and Quarterly Review" color="blue">
              <p className="text-gray-300 text-sm leading-relaxed print-text">
                Access to all TS-registered assets is logged and reviewed on a quarterly basis by the founder.
                The access log records the identity of the person accessing the asset, the date and time of access,
                the purpose of access, and the Asset ID accessed. Any unexplained or unauthorised access identified
                during a quarterly review will be treated as a potential breach and investigated accordingly.
              </p>
              <p className="text-gray-300 text-sm leading-relaxed mt-3 print-text">
                The founder is responsible for maintaining the access log and conducting quarterly reviews.
                The first quarterly review is due no later than 07 September 2026.
              </p>
            </PolicySection>

            {/* Section 5 */}
            <PolicySection number="5" title="Enforcement and Legal Consequences" color="red">
              <p className="text-gray-300 text-sm leading-relaxed print-text">
                Violations of this Policy are subject to legal action. CourtCraft Advocate will pursue all available
                legal remedies, including but not limited to:
              </p>
              <ul className="mt-3 space-y-2">
                <li className="flex items-start gap-2 text-sm text-gray-300">
                  <span className="text-red-400 font-bold flex-shrink-0">·</span>
                  Civil enforcement under the <strong className="text-white">UK Trade Secrets (Enforcement, etc.) Regulations 2018 (SI 2018/597)</strong>,
                  including injunctive relief, damages, and account of profits.
                </li>
                <li className="flex items-start gap-2 text-sm text-gray-300">
                  <span className="text-red-400 font-bold flex-shrink-0">·</span>
                  Criminal prosecution under the <strong className="text-white">Computer Misuse Act 1990</strong> where
                  unauthorised access to computer systems is involved.
                </li>
                <li className="flex items-start gap-2 text-sm text-gray-300">
                  <span className="text-red-400 font-bold flex-shrink-0">·</span>
                  Breach of contract claims where an NDA has been executed.
                </li>
                <li className="flex items-start gap-2 text-sm text-gray-300">
                  <span className="text-red-400 font-bold flex-shrink-0">·</span>
                  Any other civil or criminal remedy available under English law.
                </li>
              </ul>
            </PolicySection>

            {/* Section 6 */}
            <PolicySection number="6" title="Scope of Application" color="yellow">
              <p className="text-gray-300 text-sm leading-relaxed print-text">
                This Policy applies to all persons who have accessed, or who may in future access, any TS-registered
                asset of CourtCraft Advocate, including but not limited to: employees, contractors, consultants,
                advisors, co-founders, investors, and any other person who has received access to any TS-registered
                asset in any form.
              </p>
              <p className="text-gray-300 text-sm leading-relaxed mt-3 print-text">
                This Policy applies regardless of the form in which the asset was accessed — whether in writing,
                verbally, electronically, or by demonstration. It applies to partial access as well as full access.
              </p>
            </PolicySection>

            {/* Section 7 */}
            <PolicySection number="7" title="Constructive Notice — Segment Files" color="gray">
              <p className="text-gray-300 text-sm leading-relaxed print-text">
                Assets TS-002 through TS-014 and TS-017 are segment files that form part of the Master System Prompt
                (TS-001). These assets exist within the production environment variable{' '}
                <code className="bg-gray-800 text-yellow-300 px-1.5 py-0.5 rounded text-xs font-mono">COURTCRAFT_CORE_SYSTEM_PROMPT</code>{' '}
                and are not accessible as standalone files. This Policy, together with the Trade Secrets Register v1.0,
                constitutes constructive notice of the confidential status of all segment files. Any person who has
                accessed TS-001 in any form is deemed to have received notice of the confidential status of all
                constituent segments.
              </p>
            </PolicySection>

          </div>

          {/* Signature Block */}
          <div className="mt-10 bg-gray-900 border border-gray-700 rounded-2xl p-8 print-section print-sig-block">
            <p className="text-xs font-bold tracking-widest uppercase text-green-400 mb-6">Founder Declaration and Signature</p>
            <p className="text-gray-300 text-sm leading-relaxed mb-8 print-text">
              I, <strong className="text-white">Louis Petrus Vorster Lessing</strong>, founder of CourtCraft Advocate,
              hereby adopt this Confidential Information Policy v1.0 as the governing policy for the protection of all
              trade secret assets registered in the Trade Secrets Register v1.0. I confirm that this Policy represents
              the reasonable steps taken by CourtCraft Advocate to maintain the secrecy of its trade secrets for the
              purposes of the UK Trade Secrets (Enforcement, etc.) Regulations 2018 (SI 2018/597).
            </p>

            <div className="grid grid-cols-2 gap-8 border-t border-gray-700 pt-8 print-sig-line">
              <div>
                <p className="text-xs font-bold tracking-widest uppercase text-gray-500 mb-4 print-muted">Signature</p>
                <div className="h-20 flex items-end pb-2 border-b border-gray-600">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/assets/images/Signature-1780860128153.jpg"
                    alt="Louis Petrus Vorster Lessing signature"
                    className="max-h-16 max-w-full object-contain"
                  />
                </div>
                <p className="text-white text-sm font-semibold mt-2 print-text">Louis Petrus Vorster Lessing</p>
                <p className="text-gray-500 text-xs mt-0.5 print-muted">Founder, CourtCraft Advocate</p>
              </div>
              <div>
                <p className="text-xs font-bold tracking-widest uppercase text-gray-500 mb-4 print-muted">Date</p>
                <div className="h-20 flex items-end pb-2 border-b border-gray-600">
                  <p className="text-white text-xl font-bold print-text">07 June 2026</p>
                </div>
                <p className="text-gray-500 text-xs mt-2 print-muted">Policy Version 1.0</p>
                <p className="text-gray-500 text-xs mt-0.5 print-muted">Legal basis: SI 2018/597</p>
              </div>
            </div>

            {/* Send button in signature block */}
            <div className="mt-8 pt-6 border-t border-gray-700 flex items-center justify-between no-print">
              <p className="text-xs text-gray-500">
                Send a signed copy to your personal email for your records.
              </p>
              <button
                onClick={handleSendCopy}
                disabled={sending || sent}
                className={`flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg transition-colors ${
                  sent
                    ? 'bg-green-800 text-green-200 cursor-default' :'bg-yellow-600 hover:bg-yellow-500 text-gray-950'
                }`}
              >
                {sending ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-gray-950 border-t-transparent rounded-full animate-spin" />
                    Sending…
                  </>
                ) : sent ? (
                  <>
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    Sent to Louis.lessing@gmail.com
                  </>
                ) : (
                  <>
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                    Send Signed Copy
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Print footer */}
          <div className="print-only mt-8" style={{borderTop: '1px solid #ccc', paddingTop: '12px'}}>
            <p style={{fontSize: '10px', color: '#555', margin: 0}}>
              CourtCraft Advocate — Confidential Information Policy v1.0 — Dated 07 June 2026 — Signed: Louis Petrus Vorster Lessing — Legal basis: UK Trade Secrets (Enforcement, etc.) Regulations 2018 (SI 2018/597) — STRICTLY CONFIDENTIAL
            </p>
          </div>

        </main>
      </div>
    </>
  );
}

function PolicySection({
  number,
  title,
  color,
  children,
}: {
  number: string;
  title: string;
  color: 'yellow' | 'red' | 'blue' | 'gray';
  children: React.ReactNode;
}) {
  const colorMap = {
    yellow: { border: 'border-yellow-700', badge: 'bg-yellow-900 border-yellow-700 text-yellow-300', title: 'text-yellow-300' },
    red: { border: 'border-red-800', badge: 'bg-red-900 border-red-700 text-red-300', title: 'text-red-300' },
    blue: { border: 'border-blue-800', badge: 'bg-blue-900 border-blue-700 text-blue-300', title: 'text-blue-300' },
    gray: { border: 'border-gray-700', badge: 'bg-gray-800 border-gray-600 text-gray-300', title: 'text-gray-300' },
  };
  const c = colorMap[color];

  return (
    <div className={`bg-gray-900 border ${c.border} rounded-2xl p-6 print-section`}>
      <div className="flex items-center gap-3 mb-4">
        <span className={`flex-shrink-0 w-7 h-7 rounded-full border flex items-center justify-center text-xs font-bold ${c.badge}`}>
          {number}
        </span>
        <h3 className={`text-sm font-bold ${c.title}`}>{title}</h3>
      </div>
      {children}
    </div>
  );
}
