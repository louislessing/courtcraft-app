'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppLogo from '@/components/ui/AppLogo';

interface DataRoomDocument {
  id: string;
  title: string;
  description: string;
  status: 'required' | 'screenshot' | 'confirmation';
  source: string;
  note?: string;
}

const DATA_ROOM_DOCUMENTS: DataRoomDocument[] = [
  {
    id: 'DR-001',
    title: 'Trade Secrets Register v1.0',
    description: 'Counter-signed and dated by solicitor',
    status: 'required',
    source: 'Admin Vault → Trade Secrets Register',
    note: 'Must be the counter-signed version from Kemp IT Law (Step 7). A self-signed register without solicitor counter-signature is insufficient for investor due diligence.',
  },
  {
    id: 'DR-002',
    title: 'Confidential Information Policy v1.0',
    description: 'Founder-signed and dated',
    status: 'required',
    source: 'Admin Vault → Confidentiality Policy',
    note: 'Must be signed and dated by the founder. The policy must reference all 17 TS assets by asset ID.',
  },
  {
    id: 'DR-003',
    title: 'Executed NDAs — one per signatory',
    description: 'Filed individually, one document per person',
    status: 'required',
    source: 'NDA Execution (Step 6)',
    note: 'Each NDA must be filed as a separate document named by signatory. Do not combine multiple NDAs into one file. Include: developer NDAs, legal advisor NDAs, investor NDAs, advisor NDAs.',
  },
  {
    id: 'DR-004',
    title: 'Solicitor\'s SI 2018/597 Opinion Letter',
    description: 'Written opinion that the register constitutes "reasonable steps"',
    status: 'required',
    source: 'Kemp IT Law (Step 7)',
    note: 'The 1–2 page written opinion from Kemp IT Law confirming that the register, policy, and technical controls together constitute "reasonable steps" under SI 2018/597. This is the strongest possible evidence in enforcement proceedings.',
  },
  {
    id: 'DR-005',
    title: 'GitHub Collaborator Settings Screenshot',
    description: 'Confirming private repo and confirmed access list',
    status: 'screenshot',
    source: 'GitHub → Settings → Collaborators',
    note: 'Screenshot must show: (1) repository visibility set to Private, and (2) the complete list of current collaborators. Date the screenshot. Retake quarterly.',
  },
  {
    id: 'DR-006',
    title: 'Vercel Environment Variable Settings Screenshot',
    description: 'Confirming Production-only scope for system prompt variable',
    status: 'screenshot',
    source: 'Vercel → Settings → Environment Variables',
    note: 'Screenshot must show the system prompt environment variable scoped to Production only (not Preview or Development). Date the screenshot. Retake quarterly.',
  },
  {
    id: 'DR-007',
    title: 'ICO Registration ZB812547 Confirmation',
    description: 'ICO registration confirmation document',
    status: 'confirmation',
    source: 'ICO registration portal',
    note: 'Download the ICO registration confirmation for ZB812547. This demonstrates GDPR compliance and data controller registration — required for investor due diligence on any UK data-processing business.',
  },
];

export default function DueDiligenceDataRoomPage() {
  const router = useRouter();
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [checkedItems, setCheckedItems] = useState<Set<string>>(new Set());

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

  useEffect(() => {
    const saved = sessionStorage.getItem('dr_checked_items');
    if (saved) {
      try {
        setCheckedItems(new Set(JSON.parse(saved)));
      } catch {
        // ignore
      }
    }
  }, []);

  const toggleItem = (id: string) => {
    setCheckedItems((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      sessionStorage.setItem('dr_checked_items', JSON.stringify([...next]));
      return next;
    });
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-yellow-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!authenticated) return null;

  const completedCount = checkedItems.size;
  const totalCount = DATA_ROOM_DOCUMENTS.length;
  const progressPct = Math.round((completedCount / totalCount) * 100);

  const statusColor = (s: string) => {
    if (s === 'required') return 'bg-red-900 text-red-300 border-red-700';
    if (s === 'screenshot') return 'bg-blue-900 text-blue-300 border-blue-700';
    return 'bg-green-900 text-green-300 border-green-700';
  };

  const statusLabel = (s: string) => {
    if (s === 'required') return 'Legal Document';
    if (s === 'screenshot') return 'Screenshot';
    return 'Confirmation';
  };

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      {/* Header */}
      <header className="border-b border-gray-800 bg-gray-900 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <AppLogo className="h-8 w-auto" />
          <div>
            <p className="text-xs font-bold tracking-widest uppercase text-yellow-400">Admin Vault</p>
            <h1 className="text-sm font-bold text-white">Due Diligence Data Room — Step 8</h1>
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
            <h2 className="text-2xl font-bold text-white mb-2">Due Diligence Data Room</h2>
            <p className="text-base font-semibold text-yellow-300 mb-4">Step 8 — Trade Secrets Protection Protocol</p>
            <div className="flex items-center justify-center gap-4 text-sm text-gray-400 flex-wrap">
              <span>Time: 1 hour (once all prior steps complete)</span>
              <span>·</span>
              <span>Cost: £0</span>
            </div>
          </div>
          <div className="border-t border-gray-700 pt-5">
            <p className="text-gray-300 text-sm leading-relaxed">
              In your data room (Notion, Google Drive, Capdesk, or Seedlegals), create a folder titled:
              <strong className="text-white"> IP Protection Documentation</strong>. This folder answers the investor
              question &quot;how is your IP protected?&quot; in one click, with no gaps.
            </p>
          </div>
        </div>

        {/* Folder Name */}
        <div className="mb-8 bg-gray-900 border border-yellow-700 rounded-2xl p-5">
          <p className="text-xs font-bold text-yellow-400 uppercase tracking-widest mb-2">Folder Name (exact)</p>
          <div className="flex items-center gap-3">
            <svg className="w-5 h-5 text-yellow-400 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" />
            </svg>
            <code className="text-lg font-bold text-yellow-300 font-mono">IP Protection Documentation</code>
          </div>
          <p className="text-xs text-gray-400 mt-2">
            Use this exact folder name. Investors and their solicitors will look for this folder during due diligence.
            A different name creates friction and may be missed.
          </p>
        </div>

        {/* Progress */}
        <div className="mb-8 bg-gray-900 border border-gray-700 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-bold text-white">Data Room Completion</p>
            <p className="text-sm font-bold text-yellow-300">{completedCount} / {totalCount} documents</p>
          </div>
          <div className="w-full bg-gray-800 rounded-full h-2">
            <div
              className="bg-yellow-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-xs text-gray-400 mt-2">
            {progressPct === 100
              ? '✓ Data room complete — ready for investor due diligence'
              : `${totalCount - completedCount} document${totalCount - completedCount !== 1 ? 's' : ''} remaining`}
          </p>
        </div>

        {/* Document List */}
        <div className="mb-8">
          <h3 className="text-base font-bold text-white mb-4 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-yellow-600 flex items-center justify-center text-xs font-bold text-black">1</span>
            Required Documents — IP Protection Documentation Folder
          </h3>
          <div className="space-y-4">
            {DATA_ROOM_DOCUMENTS.map((doc) => (
              <div
                key={doc.id}
                className={`rounded-2xl border p-5 transition-all ${
                  checkedItems.has(doc.id)
                    ? 'bg-green-950 border-green-700' :'bg-gray-900 border-gray-700'
                }`}
              >
                <div className="flex items-start gap-4">
                  <button
                    onClick={() => toggleItem(doc.id)}
                    className={`flex-shrink-0 w-6 h-6 rounded border-2 flex items-center justify-center transition-all mt-0.5 ${
                      checkedItems.has(doc.id)
                        ? 'bg-green-600 border-green-500' :'border-gray-500 hover:border-yellow-500'
                    }`}
                  >
                    {checkedItems.has(doc.id) && (
                      <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                      </svg>
                    )}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-bold text-gray-500 font-mono">{doc.id}</span>
                          <span className={`text-xs px-2 py-0.5 rounded border font-bold ${statusColor(doc.status)}`}>
                            {statusLabel(doc.status)}
                          </span>
                        </div>
                        <h4 className={`text-sm font-bold ${checkedItems.has(doc.id) ? 'text-green-300 line-through' : 'text-white'}`}>
                          {doc.title}
                        </h4>
                        <p className="text-xs text-gray-400 mt-0.5">{doc.description}</p>
                      </div>
                    </div>
                    <div className="bg-gray-950 border border-gray-700 rounded-lg p-3 mb-2">
                      <p className="text-xs text-gray-300 leading-relaxed">{doc.note}</p>
                    </div>
                    <p className="text-xs text-gray-500">
                      <strong className="text-gray-400">Source:</strong> {doc.source}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Data Room Platforms */}
        <div className="mb-8">
          <h3 className="text-base font-bold text-white mb-4 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-yellow-600 flex items-center justify-center text-xs font-bold text-black">2</span>
            Recommended Data Room Platforms
          </h3>
          <div className="grid grid-cols-2 gap-4">
            {[
              { name: 'Notion', note: 'Simple, shareable. Good for early-stage. Create a private page and share with specific investors.' },
              { name: 'Google Drive', note: 'Familiar to investors. Create a shared folder with view-only access. Easy to audit who has viewed.' },
              { name: 'Capdesk', note: 'Purpose-built for UK startup cap tables and due diligence. Preferred by institutional investors.' },
              { name: 'Seedlegals', note: 'UK-specific. Integrates with funding rounds. Good if using Seedlegals for investment documentation.' },
            ].map((platform) => (
              <div key={platform.name} className="bg-gray-900 border border-gray-700 rounded-xl p-4">
                <p className="text-sm font-bold text-white mb-1">{platform.name}</p>
                <p className="text-xs text-gray-400 leading-relaxed">{platform.note}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Investor Answer */}
        <div className="bg-green-950 border border-green-700 rounded-2xl p-6">
          <div className="flex items-start gap-3">
            <svg className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <p className="text-green-300 text-sm font-bold mb-2">What This Folder Achieves</p>
              <p className="text-green-200 text-sm leading-relaxed">
                This folder answers the investor question <strong>&quot;how is your IP protected?&quot;</strong> in one click,
                with no gaps. When an investor&apos;s solicitor conducts due diligence, they will look for exactly these
                7 documents. A complete, organised IP Protection Documentation folder signals IP discipline and
                significantly reduces the risk of an investor discounting the valuation due to perceived IP risk.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
