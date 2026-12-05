'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppLogo from '@/components/ui/AppLogo';

interface FileEntry {
  assetId: string;
  fileName: string;
  filePath: string;
  isStandalone: boolean;
  status: 'standalone' | 'env-variable';
}

const REGISTERED_FILES: FileEntry[] = [
  {
    assetId: 'TS-001',
    fileName: 'proprietaryPrompts.ts',
    filePath: 'src/lib/ai/proprietaryPrompts.ts',
    isStandalone: true,
    status: 'standalone',
  },
  {
    assetId: 'TS-002',
    fileName: 'Segment 2 — Hallucination Prevention Protocol',
    filePath: 'Environment variable (master prompt)',
    isStandalone: false,
    status: 'env-variable',
  },
  {
    assetId: 'TS-003',
    fileName: 'familyCourtKnowledge.ts',
    filePath: 'src/lib/ai/familyCourtKnowledge.ts',
    isStandalone: true,
    status: 'standalone',
  },
  {
    assetId: 'TS-004',
    fileName: 'Segment 3 — Document Integrity Protocol',
    filePath: 'Environment variable (master prompt)',
    isStandalone: false,
    status: 'env-variable',
  },
  {
    assetId: 'TS-005',
    fileName: 'Segment 4 — 18-Tool Operational Specification Matrix',
    filePath: 'Environment variable (master prompt)',
    isStandalone: false,
    status: 'env-variable',
  },
  {
    assetId: 'TS-006',
    fileName: 'dashRiskGate.ts',
    filePath: 'src/lib/ai/dashRiskGate.ts',
    isStandalone: true,
    status: 'standalone',
  },
  {
    assetId: 'TS-007',
    fileName: 'dataSensitivityClassifier.ts',
    filePath: 'src/lib/ai/dataSensitivityClassifier.ts',
    isStandalone: true,
    status: 'standalone',
  },
  {
    assetId: 'TS-008',
    fileName: 'Segment 5 — Supabase Data Spine Integration Rules',
    filePath: 'Environment variable (master prompt)',
    isStandalone: false,
    status: 'env-variable',
  },
  {
    assetId: 'TS-009',
    fileName: 'Segment 6 — Court Report Continuation & Checkpoint Logic',
    filePath: 'Environment variable (master prompt)',
    isStandalone: false,
    status: 'env-variable',
  },
  {
    assetId: 'TS-010',
    fileName: 'Segment 7 — PD27A 2026 Complete Formatting Encoding',
    filePath: 'Environment variable (master prompt)',
    isStandalone: false,
    status: 'env-variable',
  },
  {
    assetId: 'TS-011',
    fileName: 'Segment 8 — GDPR + DUAA 2025 Compliance Architecture',
    filePath: 'Environment variable (master prompt)',
    isStandalone: false,
    status: 'env-variable',
  },
  {
    assetId: 'TS-012',
    fileName: 'Segment 9 — PD12J 2026 Hearing Checklists',
    filePath: 'Environment variable (master prompt)',
    isStandalone: false,
    status: 'env-variable',
  },
  {
    assetId: 'TS-013',
    fileName: 'Segment 11 — Dashboard Intelligence Bar Alert Logic',
    filePath: 'Environment variable (master prompt)',
    isStandalone: false,
    status: 'env-variable',
  },
  {
    assetId: 'TS-014',
    fileName: 'Segment 12 — Document Push System Routing Matrix',
    filePath: 'Environment variable (master prompt)',
    isStandalone: false,
    status: 'env-variable',
  },
  {
    assetId: 'TS-015',
    fileName: 'tier2ReviewGate.ts',
    filePath: 'src/lib/ai/tier2ReviewGate.ts',
    isStandalone: true,
    status: 'standalone',
  },
  {
    assetId: 'TS-016',
    fileName: 'pgvectorService.ts',
    filePath: 'src/lib/ai/pgvectorService.ts',
    isStandalone: true,
    status: 'standalone',
  },
  {
    assetId: 'TS-017',
    fileName: 'Segment 10 — Chronology Builder',
    filePath: 'Environment variable (master prompt)',
    isStandalone: false,
    status: 'env-variable',
  },
];

const NOTICE_TEMPLATE = `/**
 * ⚠️  TRADE SECRET — CONFIDENTIAL
 * CourtCraft Advocate
 * Asset ID: {ASSET_ID} (per Trade Secrets Register v1.0, dated 07 June 2026)
 * Legal basis: UK Trade Secrets (Enforcement, etc.) Regulations 2018 (SI 2018/597)
 * Unauthorised access, copying, or disclosure is prohibited.
 * See Confidential Information Policy v1.0 for full terms.
 */`;

export default function LegalNoticeHeadersPage() {
  const router = useRouter();
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [copied, setCopied] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'standalone' | 'env-variable'>('all');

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

  const handleCopy = (assetId: string, text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(assetId);
      setTimeout(() => setCopied(null), 2000);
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

  const filtered = REGISTERED_FILES.filter((f) => filter === 'all' || f.status === filter);
  const standaloneCount = REGISTERED_FILES.filter((f) => f.status === 'standalone').length;
  const envCount = REGISTERED_FILES.filter((f) => f.status === 'env-variable').length;

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      {/* Header */}
      <header className="border-b border-gray-800 bg-gray-900 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <AppLogo className="h-8 w-auto" />
          <div>
            <p className="text-xs font-bold tracking-widest uppercase text-yellow-400">Admin Vault</p>
            <h1 className="text-sm font-bold text-white">Legal Notice Headers — Step 5</h1>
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

      <main className="max-w-5xl mx-auto px-6 py-10">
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
            <h2 className="text-2xl font-bold text-white mb-2">Legal Notice Headers</h2>
            <p className="text-base font-semibold text-yellow-300 mb-4">Step 5 — Trade Secrets Protection Protocol</p>
            <div className="flex items-center justify-center gap-6 text-sm text-gray-400 flex-wrap">
              <span>Date: 07 June 2026</span>
              <span>·</span>
              <span>Time: 30 minutes</span>
              <span>·</span>
              <span>Cost: £0</span>
              <span>·</span>
              <span>Do this week</span>
            </div>
          </div>
          <div className="border-t border-gray-700 pt-5">
            <p className="text-gray-300 text-sm leading-relaxed">
              At the top of every standalone file listed in the Trade Secrets Register v1.0, add the legal notice block below —
              updating the Asset ID for each file. For Segment files that live inside the master prompt environment variable,
              constructive notice is provided by the Confidentiality Policy v1.0 and the Register entry itself.
            </p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          <div className="bg-gray-900 border border-gray-700 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-white">17</p>
            <p className="text-xs text-gray-400 mt-1">Total TS Assets</p>
          </div>
          <div className="bg-green-950 border border-green-800 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-green-300">{standaloneCount}</p>
            <p className="text-xs text-green-400 mt-1">Standalone Files — Add Header</p>
          </div>
          <div className="bg-blue-950 border border-blue-800 rounded-xl p-4 text-center">
            <p className="text-2xl font-bold text-blue-300">{envCount}</p>
            <p className="text-xs text-blue-400 mt-1">Env Variable Segments — Constructive Notice</p>
          </div>
        </div>

        {/* Notice Template */}
        <div className="bg-gray-900 border border-gray-700 rounded-2xl p-6 mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-white">Standard Legal Notice Block</h3>
              <p className="text-xs text-gray-400 mt-0.5">Copy this template and update the Asset ID for each file</p>
            </div>
            <button
              onClick={() => handleCopy('template', NOTICE_TEMPLATE)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-yellow-600 hover:bg-yellow-500 text-black text-xs font-bold rounded-lg transition-colors"
            >
              {copied === 'template' ? (
                <>
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                  Copied
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" />
                  </svg>
                  Copy Template
                </>
              )}
            </button>
          </div>
          <pre className="bg-gray-950 border border-gray-700 rounded-xl p-4 text-xs text-green-300 font-mono leading-relaxed overflow-x-auto whitespace-pre-wrap">
{NOTICE_TEMPLATE}
          </pre>
        </div>

        {/* Filter */}
        <div className="flex items-center gap-2 mb-6">
          <span className="text-xs text-gray-400 font-bold uppercase tracking-widest mr-2">Filter:</span>
          {(['all', 'standalone', 'env-variable'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                filter === f
                  ? 'bg-yellow-500 text-black' :'bg-gray-800 text-gray-400 hover:bg-gray-700'
              }`}
            >
              {f === 'all' ? 'All (17)' : f === 'standalone' ? `Standalone Files (${standaloneCount})` : `Env Variable Segments (${envCount})`}
            </button>
          ))}
        </div>

        {/* File List */}
        <div className="space-y-3">
          {filtered.map((file) => {
            const noticeForFile = NOTICE_TEMPLATE.replace('{ASSET_ID}', file.assetId);
            return (
              <div
                key={file.assetId}
                className={`rounded-2xl border p-5 ${
                  file.status === 'standalone' ?'bg-gray-900 border-gray-700' :'bg-blue-950 border-blue-800'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <span className={`flex-shrink-0 inline-flex items-center justify-center px-2.5 py-1 rounded-lg text-xs font-bold ${
                      file.status === 'standalone' ?'bg-green-900 text-green-300 border border-green-700' :'bg-blue-900 text-blue-300 border border-blue-700'
                    }`}>
                      {file.assetId}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">{file.fileName}</p>
                      <p className="text-xs text-gray-400 mt-0.5 font-mono">{file.filePath}</p>
                      {file.status === 'env-variable' && (
                        <div className="mt-2 flex items-start gap-2 bg-blue-900 border border-blue-700 rounded-lg px-3 py-2">
                          <svg className="w-3.5 h-3.5 text-blue-300 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
                          </svg>
                          <p className="text-xs text-blue-200 leading-relaxed">
                            <strong>Constructive Notice:</strong> This segment lives inside the master prompt environment variable.
                            Legal notice is contained in the Confidentiality Policy v1.0 and the Register entry for {file.assetId}
                            serves as constructive notice of its trade secret status.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {file.status === 'standalone' ? (
                      <button
                        onClick={() => handleCopy(file.assetId, noticeForFile)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-green-700 hover:bg-green-600 text-white text-xs font-bold rounded-lg transition-colors"
                      >
                        {copied === file.assetId ? (
                          <>
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                            </svg>
                            Copied
                          </>
                        ) : (
                          <>
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" />
                            </svg>
                            Copy Notice
                          </>
                        )}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-900 border border-blue-700 text-blue-300 text-xs font-bold rounded-lg">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                        </svg>
                        Constructive Notice
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Constructive Notice Explanation */}
        <div className="mt-8 bg-gray-900 border border-gray-700 rounded-2xl p-6">
          <h3 className="text-sm font-bold text-white mb-3">Constructive Notice — Segment Files in Environment Variables</h3>
          <p className="text-gray-300 text-sm leading-relaxed mb-3">
            For TS-registered assets that reside exclusively within the master system prompt environment variable
            (TS-002, TS-004 through TS-014, TS-017) rather than as standalone source files, the legal notice
            required under Step 5 is provided by two documents:
          </p>
          <ol className="space-y-2 mb-4">
            <li className="flex items-start gap-2 text-sm text-gray-300">
              <span className="flex-shrink-0 w-5 h-5 rounded-full bg-yellow-900 border border-yellow-700 flex items-center justify-center text-xs font-bold text-yellow-300">1</span>
              <span>The <strong className="text-white">Confidentiality Policy v1.0</strong> — Section 7 explicitly covers all segment files and states that the policy constitutes legal notice for all environment variable-resident assets.</span>
            </li>
            <li className="flex items-start gap-2 text-sm text-gray-300">
              <span className="flex-shrink-0 w-5 h-5 rounded-full bg-yellow-900 border border-yellow-700 flex items-center justify-center text-xs font-bold text-yellow-300">2</span>
              <span>The <strong className="text-white">Trade Secrets Register v1.0</strong> — each Register entry for a segment file serves as constructive notice of its trade secret status, dated 07 June 2026.</span>
            </li>
          </ol>
          <div className="bg-yellow-950 border border-yellow-800 rounded-xl p-4">
            <p className="text-yellow-300 text-xs font-bold mb-1">Register Entry Note (add to each segment entry in the Register):</p>
            <p className="text-yellow-200 text-xs leading-relaxed font-mono">
              &quot;Legal notice for this asset is contained in the Confidentiality Policy v1.0 (Section 7) and this
              Register entry serves as constructive notice of its trade secret status under SI 2018/597.
              No standalone file header is applicable as this asset resides exclusively in an encrypted
              environment variable.&quot;
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
