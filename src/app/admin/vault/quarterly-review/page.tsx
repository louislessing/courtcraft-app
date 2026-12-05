'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppLogo from '@/components/ui/AppLogo';

interface ReviewTask {
  id: string;
  title: string;
  description: string;
  detail: string;
  category: 'register' | 'access' | 'technical' | 'data-room';
}

const REVIEW_TASKS: ReviewTask[] = [
  {
    id: 'R1',
    title: 'Open the Trade Secrets Register',
    description: 'Add any new assets, update version number and date',
    detail: 'Review the register for completeness. If any new trade secret assets have been created since the last review, add them with a new Asset ID (continuing the TS-XXX sequence). Update the version number (e.g., v1.0 → v1.1) and the date. If no new assets, confirm the register is current and update the "Last Reviewed" date.',
    category: 'register',
  },
  {
    id: 'R2',
    title: 'Review the Access List',
    description: 'Confirm all NDA-covered parties are still bound; check for ended relationships',
    detail: 'Go through every person listed in the access log. For each person: (1) confirm their NDA is still in force, (2) check whether the relationship has ended (employment terminated, contract expired, advisory relationship concluded), and (3) if a relationship has ended, verify whether a termination clause was activated in the NDA. If a relationship ended without a termination clause being activated, seek legal advice on whether the confidentiality obligation remains enforceable.',
    category: 'access',
  },
  {
    id: 'R3',
    title: 'Rotate or Audit Environment Variable Access',
    description: 'Required if any team changes occurred since last review',
    detail: 'If any team member has joined or left since the last quarterly review: (1) log into Vercel → Settings → Members and confirm the access list is current, (2) if any person has left, rotate the environment variable values they had access to, (3) confirm the system prompt variable is still scoped to Production only, (4) take a new screenshot for the data room.',
    category: 'technical',
  },
  {
    id: 'R4',
    title: 'Audit GitHub Collaborator List',
    description: 'Confirm access list matches current active team only',
    detail: 'Log into GitHub → Settings → Collaborators. Confirm every listed collaborator is still active on the project. Remove anyone who is no longer active. Take a new screenshot for the data room. If any collaborator was removed, confirm their NDA termination clause was activated.',
    category: 'technical',
  },
  {
    id: 'R5',
    title: 'Update the Due Diligence Data Room',
    description: 'Upload the revised register and any new NDAs to the IP Protection Documentation folder',
    detail: 'Upload the updated Trade Secrets Register (with new version number and date) to the IP Protection Documentation folder in your data room. Add any newly executed NDAs. Replace the GitHub and Vercel screenshots with the new ones taken during this review. If the solicitor counter-signature is due for renewal, initiate that process.',
    category: 'data-room',
  },
  {
    id: 'R6',
    title: 'Check for New NDA Signatories',
    description: 'Identify anyone who has accessed TS assets since the last review without an NDA',
    detail: 'Review all activity since the last quarterly review. Has anyone new accessed any TS-registered asset? This includes: new developers, new advisors, investors who received a technical briefing, anyone who attended a demo. If yes, execute an NDA with them immediately and file it in the data room.',
    category: 'access',
  },
  {
    id: 'R7',
    title: 'Verify ICO Registration is Current',
    description: 'Confirm ICO registration ZB812547 is still active and up to date',
    detail: 'Log into the ICO registration portal and confirm registration ZB812547 is current and not due for renewal. If renewal is due within the next quarter, initiate the renewal process now. Download a fresh confirmation document and update the data room.',
    category: 'data-room',
  },
];

const REVIEW_DATES = [
  { quarter: 'Q3 2026', date: '07 September 2026', status: 'upcoming' },
  { quarter: 'Q4 2026', date: '07 December 2026', status: 'future' },
  { quarter: 'Q1 2027', date: '07 March 2027', status: 'future' },
  { quarter: 'Q2 2027', date: '07 June 2027', status: 'future' },
];

export default function QuarterlyReviewPage() {
  const router = useRouter();
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [expandedTask, setExpandedTask] = useState<string | null>(null);
  const [checkedTasks, setCheckedTasks] = useState<Set<string>>(new Set());
  const [activeQuarter, setActiveQuarter] = useState('Q3 2026');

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
    const saved = sessionStorage.getItem(`qr_checked_${activeQuarter}`);
    if (saved) {
      try {
        setCheckedTasks(new Set(JSON.parse(saved)));
      } catch {
        // ignore
      }
    } else {
      setCheckedTasks(new Set());
    }
  }, [activeQuarter]);

  const toggleTask = (id: string) => {
    setCheckedTasks((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      sessionStorage.setItem(`qr_checked_${activeQuarter}`, JSON.stringify([...next]));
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

  const categoryColor = (c: string) => {
    if (c === 'register') return 'bg-amber-900 text-amber-300 border-amber-700';
    if (c === 'access') return 'bg-red-900 text-red-300 border-red-700';
    if (c === 'technical') return 'bg-blue-900 text-blue-300 border-blue-700';
    return 'bg-green-900 text-green-300 border-green-700';
  };

  const categoryLabel = (c: string) => {
    if (c === 'register') return 'Register';
    if (c === 'access') return 'Access Control';
    if (c === 'technical') return 'Technical';
    return 'Data Room';
  };

  const completedCount = checkedTasks.size;
  const totalCount = REVIEW_TASKS.length;
  const progressPct = Math.round((completedCount / totalCount) * 100);

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      {/* Header */}
      <header className="border-b border-gray-800 bg-gray-900 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <AppLogo className="h-8 w-auto" />
          <div>
            <p className="text-xs font-bold tracking-widest uppercase text-yellow-400">Admin Vault</p>
            <h1 className="text-sm font-bold text-white">Quarterly Review Process — Step 9</h1>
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
            <h2 className="text-2xl font-bold text-white mb-2">Quarterly Review Process</h2>
            <p className="text-base font-semibold text-yellow-300 mb-4">Step 9 — Trade Secrets Protection Protocol</p>
            <div className="flex items-center justify-center gap-4 text-sm text-gray-400 flex-wrap">
              <span>Frequency: Every 90 days</span>
              <span>·</span>
              <span>Time: 1 hour per quarter</span>
              <span>·</span>
              <span>Cost: £0</span>
            </div>
          </div>
          <div className="border-t border-gray-700 pt-5">
            <p className="text-gray-300 text-sm leading-relaxed">
              Every 90 days, complete all 7 review tasks below. This quarterly review is what maintains the
              &quot;reasonable steps&quot; standard under SI 2018/597 over time. A register that was created once
              but never reviewed is weaker evidence than one that is actively maintained. Use the checklist
              below to track completion for each quarter.
            </p>
          </div>
        </div>

        {/* Quarter Selector */}
        <div className="mb-8">
          <h3 className="text-sm font-bold text-white mb-3">Select Quarter</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {REVIEW_DATES.map((q) => (
              <button
                key={q.quarter}
                onClick={() => setActiveQuarter(q.quarter)}
                className={`rounded-xl border p-3 text-left transition-all ${
                  activeQuarter === q.quarter
                    ? 'bg-yellow-600 border-yellow-500 text-black'
                    : q.status === 'upcoming' ?'bg-amber-950 border-amber-700 text-amber-300 hover:bg-amber-900' :'bg-gray-900 border-gray-700 text-gray-400 hover:bg-gray-800'
                }`}
              >
                <p className={`text-xs font-bold uppercase tracking-widest ${activeQuarter === q.quarter ? 'text-black' : ''}`}>
                  {q.quarter}
                </p>
                <p className={`text-xs mt-0.5 ${activeQuarter === q.quarter ? 'text-black opacity-80' : ''}`}>
                  {q.date}
                </p>
                {q.status === 'upcoming' && activeQuarter !== q.quarter && (
                  <span className="inline-block mt-1 text-xs bg-amber-800 text-amber-200 px-1.5 py-0.5 rounded font-bold">Next due</span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Progress */}
        <div className="mb-8 bg-gray-900 border border-gray-700 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-bold text-white">{activeQuarter} Review Progress</p>
            <p className="text-sm font-bold text-yellow-300">{completedCount} / {totalCount} tasks</p>
          </div>
          <div className="w-full bg-gray-800 rounded-full h-2">
            <div
              className="bg-yellow-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-xs text-gray-400 mt-2">
            {progressPct === 100
              ? `✓ ${activeQuarter} review complete — register is current`
              : `${totalCount - completedCount} task${totalCount - completedCount !== 1 ? 's' : ''} remaining for ${activeQuarter}`}
          </p>
        </div>

        {/* Review Tasks */}
        <div className="mb-8">
          <h3 className="text-base font-bold text-white mb-4 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-yellow-600 flex items-center justify-center text-xs font-bold text-black">1</span>
            Quarterly Review Tasks
          </h3>
          <div className="space-y-3">
            {REVIEW_TASKS.map((task) => (
              <div
                key={task.id}
                className={`rounded-xl border overflow-hidden transition-all ${
                  checkedTasks.has(task.id)
                    ? 'bg-green-950 border-green-700' :'bg-gray-900 border-gray-700'
                }`}
              >
                <div className="flex items-start gap-3 p-4">
                  <button
                    onClick={() => toggleTask(task.id)}
                    className={`flex-shrink-0 w-5 h-5 rounded border-2 flex items-center justify-center transition-all mt-0.5 ${
                      checkedTasks.has(task.id)
                        ? 'bg-green-600 border-green-500' :'border-gray-500 hover:border-yellow-500'
                    }`}
                  >
                    {checkedTasks.has(task.id) && (
                      <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                      </svg>
                    )}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-bold text-gray-500 font-mono">{task.id}</span>
                          <span className={`text-xs px-2 py-0.5 rounded border font-bold ${categoryColor(task.category)}`}>
                            {categoryLabel(task.category)}
                          </span>
                        </div>
                        <p className={`text-sm font-bold ${checkedTasks.has(task.id) ? 'text-green-300 line-through' : 'text-white'}`}>
                          {task.title}
                        </p>
                        <p className="text-xs text-gray-400 mt-0.5">{task.description}</p>
                      </div>
                      <button
                        onClick={() => setExpandedTask(expandedTask === task.id ? null : task.id)}
                        className="flex-shrink-0 p-1 hover:bg-gray-700 rounded transition-colors"
                      >
                        <svg
                          className={`w-4 h-4 text-gray-400 transition-transform ${expandedTask === task.id ? 'rotate-180' : ''}`}
                          fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                        </svg>
                      </button>
                    </div>
                    {expandedTask === task.id && (
                      <div className="mt-3 bg-gray-950 border border-gray-700 rounded-lg p-3">
                        <p className="text-xs text-gray-300 leading-relaxed">{task.detail}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Review Schedule */}
        <div className="mb-8">
          <h3 className="text-base font-bold text-white mb-4 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-yellow-600 flex items-center justify-center text-xs font-bold text-black">2</span>
            Review Schedule — All Quarters
          </h3>
          <div className="bg-gray-900 border border-gray-700 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-700">
                  <th className="text-left px-4 py-3 text-xs font-bold text-gray-400 uppercase tracking-widest">Quarter</th>
                  <th className="text-left px-4 py-3 text-xs font-bold text-gray-400 uppercase tracking-widest">Due Date</th>
                  <th className="text-left px-4 py-3 text-xs font-bold text-gray-400 uppercase tracking-widest">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-bold text-gray-400 uppercase tracking-widest">Register Version</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { quarter: 'Q2 2026 (Initial)', date: '07 June 2026', status: 'Complete', version: 'v1.0', complete: true },
                  { quarter: 'Q3 2026', date: '07 September 2026', status: 'Upcoming', version: 'v1.1 (expected)', complete: false },
                  { quarter: 'Q4 2026', date: '07 December 2026', status: 'Scheduled', version: 'v1.2 (expected)', complete: false },
                  { quarter: 'Q1 2027', date: '07 March 2027', status: 'Scheduled', version: 'v1.3 (expected)', complete: false },
                  { quarter: 'Q2 2027', date: '07 June 2027', status: 'Scheduled', version: 'v1.4 (expected)', complete: false },
                ].map((row, i) => (
                  <tr key={i} className={`border-b border-gray-800 last:border-0 ${row.complete ? 'bg-green-950' : ''}`}>
                    <td className="px-4 py-3 text-sm font-medium text-white">{row.quarter}</td>
                    <td className="px-4 py-3 text-sm text-gray-300">{row.date}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded border font-bold ${
                        row.complete
                          ? 'bg-green-900 text-green-300 border-green-700'
                          : row.status === 'Upcoming' ?'bg-amber-900 text-amber-300 border-amber-700' :'bg-gray-800 text-gray-400 border-gray-600'
                      }`}>
                        {row.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-400 font-mono">{row.version}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Total Cost and Timeline Summary */}
        <div className="bg-gray-900 border border-gray-700 rounded-2xl p-6">
          <h3 className="text-sm font-bold text-white mb-4">Complete Trade Secrets Protection — Cost & Timeline Summary</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-700">
                  <th className="text-left pb-3 text-xs font-bold text-gray-400 uppercase tracking-widest">Action</th>
                  <th className="text-left pb-3 text-xs font-bold text-gray-400 uppercase tracking-widest">Cost</th>
                  <th className="text-left pb-3 text-xs font-bold text-gray-400 uppercase tracking-widest">Timeline</th>
                </tr>
              </thead>
              <tbody className="space-y-2">
                {[
                  { action: 'Register + policy creation', cost: '£0', timeline: 'Today ✓' },
                  { action: 'File header notices (17 files)', cost: '£0', timeline: 'This week' },
                  { action: 'GitHub + Vercel access audit', cost: '£0', timeline: 'Today ✓' },
                  { action: 'Git history audit for prompt leakage', cost: '£0', timeline: 'Today ✓' },
                  { action: 'Identify all NDA signatories', cost: '£0', timeline: 'Today' },
                  { action: 'NDA drafting (Kemp IT Law)', cost: '£300–£500', timeline: 'This week' },
                  { action: 'NDA execution (all signatories)', cost: '£0', timeline: 'This week' },
                  { action: 'Register solicitor review + counter-signature', cost: '£200–£500', timeline: '1–2 weeks' },
                  { action: 'Quarterly review (ongoing)', cost: '£0', timeline: 'Every 90 days' },
                ].map((row, i) => (
                  <tr key={i} className="border-b border-gray-800 last:border-0">
                    <td className="py-2.5 text-sm text-gray-300">{row.action}</td>
                    <td className="py-2.5 text-sm font-bold text-yellow-300">{row.cost}</td>
                    <td className="py-2.5 text-sm text-gray-400">{row.timeline}</td>
                  </tr>
                ))}
                <tr className="border-t-2 border-gray-600">
                  <td className="pt-3 text-sm font-bold text-white">Total</td>
                  <td className="pt-3 text-sm font-bold text-yellow-300">£500–£1,000</td>
                  <td className="pt-3 text-sm font-bold text-white">Complete before first investor meeting</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
