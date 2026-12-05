'use client';

/**
 * CourtCraft Advocate™ — Live Compliance Register Dashboard
 * © 2024–2026 CourtCraft Advocate Ltd. All rights reserved.
 *
 * Actionable compliance register for the 8 external action items.
 * Status fields, owner fields, and target dates — suitable for regulatory inspection.
 */

import React, { useState } from 'react';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import BackButton from '@/components/ui/BackButton';

type ActionStatus = 'not_started' | 'in_progress' | 'blocked' | 'complete';
type Priority = 'critical' | 'high' | 'medium';

interface ActionItem {
  id: string;
  ref: string;
  title: string;
  category: string;
  priority: Priority;
  status: ActionStatus;
  owner: string;
  targetDate: string;
  estimatedCost: string;
  blocker: string;
  resolution: string;
  links: { label: string; url: string }[];
}

const INITIAL_ACTIONS: ActionItem[] = [
  {
    id: 'EA-001',
    ref: 'Art. 46 UK GDPR',
    title: 'Voyage AI — IDTA / Article 46 Transfer Mechanism',
    category: 'International Data Transfers',
    priority: 'critical',
    status: 'not_started',
    owner: 'Data Controller',
    targetDate: '2026-06-14',
    estimatedCost: '£0 (IDTA) or ~£50/month (Azure UK South)',
    blocker: 'Direct API call to api.voyageai.com is an active Article 46 violation for special category data',
    resolution: 'Option A: Email legal@voyageai.com to execute IDTA. Option B: Deploy via Azure UK South (uksouth region). Option C: Self-host on AWS eu-west-2.',
    links: [
      { label: 'ICO IDTA Guidance', url: 'https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/international-transfers/international-data-transfer-agreement-and-guidance/' },
      { label: 'Azure UK South', url: 'https://portal.azure.com' },
    ],
  },
  {
    id: 'EA-002',
    ref: 'Art. 46 UK GDPR',
    title: 'Anthropic PBC — IDTA + UK-US Data Bridge Trigger Clause',
    category: 'International Data Transfers',
    priority: 'critical',
    status: 'not_started',
    owner: 'Data Controller',
    targetDate: '2026-06-28',
    estimatedCost: '£2,000–£4,000 legal fees or AWS Bedrock ~£280/month',
    blocker: 'Anthropic API used directly without IDTA — Article 46 violation active on every AI response',
    resolution: 'Option A: Email privacy@anthropic.com requesting IDTA with 4 non-standard terms (UK-US Data Bridge trigger clause, Schedule B.3 special category amendment, sub-processor notification, audit rights). Option B: Migrate to AWS Bedrock eu-west-2.',
    links: [
      { label: 'Anthropic DPA', url: 'https://anthropic.com/legal/data-processing-addendum' },
      { label: 'AWS Bedrock eu-west-2', url: 'https://aws.amazon.com/bedrock/' },
    ],
  },
  {
    id: 'EA-003',
    ref: 'UK GDPR Art. 25 / Art. 5(1)(f)',
    title: 'Tiered Data Architecture Enforcement',
    category: 'Architecture',
    priority: 'high',
    status: 'not_started',
    owner: 'Lead Developer',
    targetDate: '2026-08-31',
    estimatedCost: '~£80–150/month (Hetzner UK server for Tier 3)',
    blocker: 'All AI requests currently route through same cloud API regardless of data sensitivity — Tier 3 (domestic abuse) prohibition architecturally violated',
    resolution: 'Phase A: Add data sensitivity classifier routing Tier 3 to restricted response only. Phase B: Deploy Qwen3 8B or Llama 3.1 8B on-premise for Tier 3. Phase C: Tier 1 → AWS Bedrock eu-west-2; Tier 2 → human review gate; Tier 3 → local model only.',
    links: [
      { label: 'Hetzner UK Servers', url: 'https://www.hetzner.com/dedicated-rootserver' },
    ],
  },
  {
    id: 'EA-004',
    ref: 'UK GDPR Art. 44 / Art. 5(1)(f)',
    title: 'Supabase Region Confirmation (eu-west-2)',
    category: 'Data Residency',
    priority: 'critical',
    status: 'not_started',
    owner: 'Data Controller',
    targetDate: '2026-06-01',
    estimatedCost: '£0 (confirmation) or 1–2 days migration if wrong region',
    blocker: 'Irreversible decision — Supabase region cannot be changed after data is stored. No confirmation on record.',
    resolution: 'Log into supabase.com/dashboard → Settings → General → verify region shows eu-west-2 (London). If wrong region: create new project in eu-west-2 and migrate all data before any production user data is stored. Document as Gate Evidence G1.',
    links: [
      { label: 'Supabase Dashboard', url: 'https://supabase.com/dashboard' },
    ],
  },
  {
    id: 'EA-005',
    ref: 'Pre-Phase 2 Gate',
    title: 'Professional Indemnity & Cyber Insurance',
    category: 'Insurance',
    priority: 'high',
    status: 'not_started',
    owner: 'Data Controller',
    targetDate: '2026-07-15',
    estimatedCost: '~£1,200–£3,500/year',
    blocker: 'Hard gate before Phase 2 (first production client data) — processing client data without cover is uninsurable risk',
    resolution: 'Option A: Insure24 (insure24.co.uk) — PI + Cyber bundle, online quote. Option B: Lockton (lockton.com/en-gb) — bespoke AI liability quote. Minimum: £1M PI, £500K Cyber. Obtain Certificate of Insurance.',
    links: [
      { label: 'Insure24', url: 'https://www.insure24.co.uk' },
      { label: 'Lockton UK', url: 'https://www.lockton.com/en-gb' },
    ],
  },
  {
    id: 'EA-006',
    ref: 'LSA 2007 ss.12–18',
    title: 'LSA 2007 Written Legal Opinion',
    category: 'Legal Opinion',
    priority: 'high',
    status: 'not_started',
    owner: 'Data Controller',
    targetDate: '2026-07-31',
    estimatedCost: '~£2,500–£4,500',
    blocker: 'Required before any paid user — confirms CourtCraft activities are non-reserved under Legal Services Act 2007',
    resolution: 'Commission from: Kemp IT Law (kempitlaw.com), Bristows LLP (bristows.com), or Mishcon de Reya (mishcon.com). Opinion must address: (a) reserved legal activities boundary, (b) claims management regulation, (c) whether DASH gate constitutes regulated advice.',
    links: [
      { label: 'Kemp IT Law', url: 'https://www.kempitlaw.com' },
      { label: 'Bristows LLP', url: 'https://www.bristows.com' },
    ],
  },
  {
    id: 'EA-007',
    ref: 'TNA Licence',
    title: 'TNA Computational Analysis Licence',
    category: 'Licensing',
    priority: 'medium',
    status: 'not_started',
    owner: 'Data Controller',
    targetDate: '2026-08-15',
    estimatedCost: '£0 (licence is free)',
    blocker: 'Required before any RAG corpus construction from Find Case Law API — BAILII Terms of Service prohibit bulk downloading',
    resolution: 'Email foi@nationalarchives.gov.uk — subject: "Application for Computational Analysis Licence — Find Case Law API". Specify: purpose (RAG corpus for UK family law AI), data categories (published family court judgments), usage (embedding generation only, not republication), data residency (UK only). TNA responds within 20 working days.',
    links: [
      { label: 'TNA Licensing', url: 'https://www.nationalarchives.gov.uk/information-management/re-using-public-sector-information/uk-government-licensing-framework/' },
    ],
  },
  {
    id: 'EA-008',
    ref: 'Gate Evidence G11',
    title: 'Phase 0 Kill-Switch Test (Gate Evidence G11)',
    category: 'Technical Validation',
    priority: 'medium',
    status: 'not_started',
    owner: 'Lead Developer',
    targetDate: '2026-07-01',
    estimatedCost: '~£500–£1,000 (paralegal reviewer)',
    blocker: 'Architectural sign-off gate — cannot confirm model selection without documented benchmark results',
    resolution: 'Select 30 UK family court queries across 3 categories (procedural, substantive, edge cases). Run each against voyage-3.5, voyage-law-2, and Qwen3 8B. Score against gold-standard answers. voyage-3.5 must outperform voyage-law-2 on ≥22/30 queries to pass. Document as Gate Evidence G11.',
    links: [],
  },
];

const STATUS_CONFIG: Record<ActionStatus, { label: string; color: string; dot: string; bg: string }> = {
  not_started: { label: 'Not Started', color: 'text-gray-600 border-gray-300', dot: 'bg-gray-400', bg: 'bg-gray-50' },
  in_progress: { label: 'In Progress', color: 'text-blue-700 border-blue-300', dot: 'bg-blue-500', bg: 'bg-blue-50' },
  blocked: { label: 'Blocked', color: 'text-red-700 border-red-300', dot: 'bg-red-500', bg: 'bg-red-50' },
  complete: { label: 'Complete', color: 'text-green-700 border-green-300', dot: 'bg-green-500', bg: 'bg-green-50' },
};

const PRIORITY_CONFIG: Record<Priority, { label: string; color: string }> = {
  critical: { label: 'Critical', color: 'bg-red-100 text-red-800 border-red-300' },
  high: { label: 'High', color: 'bg-amber-100 text-amber-800 border-amber-300' },
  medium: { label: 'Medium', color: 'bg-blue-100 text-blue-800 border-blue-300' },
};

export default function ComplianceRegisterPage() {
  const [actions, setActions] = useState<ActionItem[]>(INITIAL_ACTIONS);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Partial<ActionItem>>({});

  const updateAction = (id: string, updates: Partial<ActionItem>) => {
    setActions((prev) => prev.map((a) => (a.id === id ? { ...a, ...updates } : a)));
  };

  const startEdit = (action: ActionItem) => {
    setEditingId(action.id);
    setEditDraft({ status: action.status, owner: action.owner, targetDate: action.targetDate });
  };

  const saveEdit = (id: string) => {
    updateAction(id, editDraft);
    setEditingId(null);
    setEditDraft({});
  };

  const completeCount = actions.filter((a) => a.status === 'complete').length;
  const inProgressCount = actions.filter((a) => a.status === 'in_progress').length;
  const blockedCount = actions.filter((a) => a.status === 'blocked').length;
  const notStartedCount = actions.filter((a) => a.status === 'not_started').length;
  const completionPct = Math.round((completeCount / actions.length) * 100);

  const isOverdue = (targetDate: string, status: ActionStatus) => {
    if (status === 'complete') return false;
    return new Date(targetDate) < new Date();
  };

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
              Live Compliance Register
            </p>
            <h1 className="text-3xl sm:text-4xl font-display font-900 tracking-tight mb-4 text-navy-900">
              External Action Items Register
            </h1>
            <p className="text-sm text-navy-500 mb-1">
              8 external actions required before full commercial launch — CourtCraft Advocate Ltd
            </p>
            <p className="text-xs text-navy-400">ICO Registration No. <strong>ZB812547</strong> | Last updated: May 2026</p>
          </div>

          {/* Lawful Basis Declarations Panel — Prompt Block 10.1 */}
          <div className="rounded-2xl border border-gray-200 overflow-hidden mb-8">
            <div className="bg-navy-900 px-6 py-4">
              <h2 className="text-white font-display font-700 text-base">Lawful Basis Declarations — UK GDPR</h2>
              <p className="text-white/60 text-xs mt-0.5">Article 6 &amp; Article 9 lawful bases for all processing activities</p>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  {
                    article: 'Article 6(1)(b)',
                    title: 'Contract Performance',
                    description: 'Primary basis for all core platform processing — account management, case data storage, document generation, AI-assisted legal guidance, and McKenzie Friend session booking.',
                    applies: 'Account data, case data, document generation, AI guidance, session booking',
                    color: 'bg-blue-50 border-blue-200',
                    badge: 'bg-blue-100 text-blue-800 border-blue-300',
                  },
                  {
                    article: 'Article 6(1)(c)',
                    title: 'Legal Obligation',
                    description: 'Secondary basis for processing required by law — GDPR compliance obligations, ICO breach notification, HMRC financial record retention, and security logging.',
                    applies: 'Security logs, breach notification, financial records, GDPR compliance',
                    color: 'bg-purple-50 border-purple-200',
                    badge: 'bg-purple-100 text-purple-800 border-purple-300',
                  },
                  {
                    article: 'Article 9(2)(f)',
                    title: 'Legal Claims (Special Category)',
                    description: 'Basis for processing Article 9 special category data — domestic abuse disclosures, health information, mental health data, and financial vulnerability data in the context of family law proceedings.',
                    applies: 'Domestic abuse data, health data, mental health data, financial vulnerability',
                    color: 'bg-red-50 border-red-200',
                    badge: 'bg-red-100 text-red-800 border-red-300',
                  },
                ].map((basis) => (
                  <div key={basis.article} className={`rounded-xl border p-4 ${basis.color}`}>
                    <div className="flex items-center gap-2 mb-2">
                      <span className={`text-xs px-2 py-0.5 rounded-full border font-700 ${basis.badge}`}>
                        {basis.article}
                      </span>
                    </div>
                    <p className="text-sm font-display font-700 text-navy-900 mb-1">{basis.title}</p>
                    <p className="text-xs text-navy-600 leading-relaxed mb-2">{basis.description}</p>
                    <p className="text-xs text-navy-500"><span className="font-600">Applies to:</span> {basis.applies}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-4">
                <p className="text-xs font-700 text-amber-900 mb-1">Data Minimisation Enforcement</p>
                <p className="text-xs text-amber-800 leading-relaxed">
                  Under UK GDPR Article 5(1)(c), CourtCraft Advocate collects and processes only the data strictly
                  necessary for the identified purpose. Users are not prompted to provide data not required for the
                  active tool. Special category data (Article 9) is processed only when directly relevant to the
                  active legal proceedings.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { path: '/dpia', label: 'DPIA', desc: 'Article 35 UK GDPR' },
                  { path: '/ropa', label: 'RoPA', desc: 'Article 30 UK GDPR' },
                  { path: '/processor-register', label: 'Processor Register', desc: 'Article 28 UK GDPR' },
                ].map((link) => (
                  <a
                    key={link.path}
                    href={link.path}
                    className="flex items-center justify-between p-3 rounded-xl bg-white border border-gray-200 hover:border-gold-300 hover:shadow-sm transition-all group"
                  >
                    <div>
                      <p className="text-sm font-700 text-navy-900 group-hover:text-gold-700 transition-colors">{link.label}</p>
                      <p className="text-xs text-navy-500">{link.desc}</p>
                    </div>
                    <svg className="w-4 h-4 text-navy-400 group-hover:text-gold-600 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Dashboard Summary */}
          <div className="rounded-2xl bg-navy-900 p-6 sm:p-8 mb-10 text-white">
            <div className="flex items-start gap-4 mb-6">
              <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-gold-500/20 border border-gold-500/30 flex items-center justify-center">
                <svg className="w-6 h-6 text-gold-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
              </div>
              <div>
                <h2 className="text-xl font-display font-800 text-white mb-1">Compliance Register Dashboard</h2>
                <p className="text-white/60 text-sm">Click any row to expand details. Use the edit button to update status, owner, and target date.</p>
              </div>
            </div>

            <div className="mb-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-700 text-white/80">Overall Completion</span>
                <span className="text-2xl font-display font-900 text-gold-400">{completionPct}%</span>
              </div>
              <div className="h-3 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-gold-500 to-gold-400 transition-all duration-500"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Complete', value: completeCount, color: 'text-green-400' },
                { label: 'In Progress', value: inProgressCount, color: 'text-blue-400' },
                { label: 'Blocked', value: blockedCount, color: 'text-red-400' },
                { label: 'Not Started', value: notStartedCount, color: 'text-gray-400' },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl bg-white/5 border border-white/10 p-4 text-center">
                  <p className={`text-2xl font-display font-900 ${stat.color}`}>{stat.value}</p>
                  <p className="text-xs text-white/60 mt-0.5">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Action Items Table */}
          <div className="space-y-3">
            {actions.map((action) => {
              const statusCfg = STATUS_CONFIG[action.status];
              const priorityCfg = PRIORITY_CONFIG[action.priority];
              const overdue = isOverdue(action.targetDate, action.status);
              const isExpanded = expandedId === action.id;
              const isEditing = editingId === action.id;

              return (
                <div
                  key={action.id}
                  className={`rounded-2xl border overflow-hidden transition-all ${
                    action.status === 'complete' ? 'border-green-200' :
                    overdue ? 'border-red-300': 'border-gray-200'
                  }`}
                >
                  {/* Row Header */}
                  <div
                    className={`px-5 py-4 cursor-pointer hover:bg-gray-50 transition-colors ${statusCfg.bg}`}
                    onClick={() => setExpandedId(isExpanded ? null : action.id)}
                  >
                    <div className="flex items-start gap-3">
                      {/* Status dot */}
                      <div className={`flex-shrink-0 w-2.5 h-2.5 rounded-full mt-1.5 ${statusCfg.dot}`} />

                      {/* Main content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-start gap-2 mb-1">
                          <span className="text-xs font-700 text-navy-400 font-mono">{action.id}</span>
                          <span className={`text-xs px-2 py-0.5 rounded-full border font-600 ${priorityCfg.color}`}>
                            {priorityCfg.label}
                          </span>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-white border border-gray-200 text-navy-500">
                            {action.category}
                          </span>
                          {overdue && (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 border border-red-300 text-red-700 font-700">
                              ⚠ OVERDUE
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-display font-700 text-navy-900 leading-tight">{action.title}</p>
                        <p className="text-xs text-navy-500 mt-0.5">{action.ref}</p>
                      </div>

                      {/* Status + Date + Owner summary */}
                      <div className="flex-shrink-0 text-right hidden sm:block">
                        <span className={`inline-block text-xs px-2 py-0.5 rounded-full border font-600 ${statusCfg.color} ${statusCfg.bg}`}>
                          {statusCfg.label}
                        </span>
                        <p className="text-xs text-navy-500 mt-1">
                          Target: <span className={overdue ? 'text-red-600 font-700' : 'text-navy-700'}>
                            {new Date(action.targetDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                          </span>
                        </p>
                        <p className="text-xs text-navy-400 mt-0.5">{action.owner}</p>
                      </div>

                      {/* Expand chevron */}
                      <svg
                        className={`flex-shrink-0 w-4 h-4 text-navy-400 transition-transform mt-1 ${isExpanded ? 'rotate-180' : ''}`}
                        fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>
                  </div>

                  {/* Expanded Detail */}
                  {isExpanded && (
                    <div className="border-t border-gray-200 bg-white p-5 space-y-4">
                      {/* Edit Controls */}
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-700 text-navy-500 uppercase tracking-wider">Action Details</p>
                        {isEditing ? (
                          <div className="flex gap-2">
                            <button
                              onClick={() => saveEdit(action.id)}
                              className="text-xs px-3 py-1.5 rounded-lg bg-green-600 text-white font-600 hover:bg-green-700 transition-colors"
                            >
                              Save Changes
                            </button>
                            <button
                              onClick={() => { setEditingId(null); setEditDraft({}); }}
                              className="text-xs px-3 py-1.5 rounded-lg bg-gray-100 text-navy-600 font-600 hover:bg-gray-200 transition-colors"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={(e) => { e.stopPropagation(); startEdit(action); }}
                            className="text-xs px-3 py-1.5 rounded-lg bg-navy-900 text-white font-600 hover:bg-navy-800 transition-colors"
                          >
                            Edit Status / Owner / Date
                          </button>
                        )}
                      </div>

                      {/* Editable Fields */}
                      {isEditing ? (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-xs font-700 text-navy-600 mb-1">Status</label>
                            <select
                              value={editDraft.status || action.status}
                              onChange={(e) => setEditDraft((p) => ({ ...p, status: e.target.value as ActionStatus }))}
                              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-navy-900 focus:outline-none focus:ring-2 focus:ring-gold-400"
                            >
                              <option value="not_started">Not Started</option>
                              <option value="in_progress">In Progress</option>
                              <option value="blocked">Blocked</option>
                              <option value="complete">Complete</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-700 text-navy-600 mb-1">Owner</label>
                            <input
                              type="text"
                              value={editDraft.owner ?? action.owner}
                              onChange={(e) => setEditDraft((p) => ({ ...p, owner: e.target.value }))}
                              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-navy-900 focus:outline-none focus:ring-2 focus:ring-gold-400"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-700 text-navy-600 mb-1">Target Date</label>
                            <input
                              type="date"
                              value={editDraft.targetDate ?? action.targetDate}
                              onChange={(e) => setEditDraft((p) => ({ ...p, targetDate: e.target.value }))}
                              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-navy-900 focus:outline-none focus:ring-2 focus:ring-gold-400"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          {[
                            { label: 'Status', value: statusCfg.label },
                            { label: 'Owner', value: action.owner },
                            { label: 'Target Date', value: new Date(action.targetDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) },
                            { label: 'Estimated Cost', value: action.estimatedCost },
                            { label: 'Reference', value: action.ref },
                            { label: 'Category', value: action.category },
                          ].map((item) => (
                            <div key={item.label} className="rounded-xl bg-gray-50 border border-gray-200 p-3">
                              <p className="text-xs font-700 text-navy-500 uppercase tracking-wider mb-1">{item.label}</p>
                              <p className="text-sm text-navy-900">{item.value}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Blocker */}
                      <div className="rounded-xl bg-red-50 border border-red-200 p-4">
                        <p className="text-xs font-700 text-red-800 uppercase tracking-wider mb-1">Blocker / Risk</p>
                        <p className="text-xs text-red-700 leading-relaxed">{action.blocker}</p>
                      </div>

                      {/* Resolution */}
                      <div className="rounded-xl bg-blue-50 border border-blue-200 p-4">
                        <p className="text-xs font-700 text-blue-800 uppercase tracking-wider mb-1">Resolution Steps</p>
                        <p className="text-xs text-blue-700 leading-relaxed">{action.resolution}</p>
                      </div>

                      {/* Links */}
                      {action.links.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {action.links.map((link) => (
                            <a
                              key={link.label}
                              href={link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs px-3 py-1.5 rounded-lg bg-navy-900 text-white font-600 hover:bg-navy-800 transition-colors"
                            >
                              {link.label} →
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Priority Order Reference */}
          <section className="rounded-2xl border border-gray-200 overflow-hidden mt-8">
            <div className="bg-navy-900 px-6 py-4">
              <h2 className="text-white font-display font-700 text-base">Priority Order & Blockers</h2>
            </div>
            <div className="p-6">
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200">
                      <th className="text-left p-3 font-700 text-navy-700">Ref</th>
                      <th className="text-left p-3 font-700 text-navy-700">Item</th>
                      <th className="text-left p-3 font-700 text-navy-700">Blocks</th>
                      <th className="text-left p-3 font-700 text-navy-700">Target</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {[
                      { ref: 'EA-004', item: 'Supabase region confirmation', blocks: 'All data storage', target: 'Day 1' },
                      { ref: 'EA-001', item: 'Voyage AI IDTA', blocks: 'Embeddings / RAG', target: 'Week 1' },
                      { ref: 'EA-002', item: 'Anthropic IDTA / AWS Bedrock', blocks: 'AI responses', target: 'Week 2' },
                      { ref: 'EA-008', item: 'Phase 0 kill-switch test (G11)', blocks: 'Architecture sign-off', target: 'Week 2' },
                      { ref: 'EA-005', item: 'E&O + Cyber insurance', blocks: 'Phase 2 launch', target: 'Week 3' },
                      { ref: 'EA-007', item: 'TNA Computational Analysis Licence', blocks: 'RAG corpus construction', target: 'Week 4' },
                      { ref: 'EA-006', item: 'LSA 2007 legal opinion', blocks: 'Investor credibility / paid users', target: 'Month 2' },
                      { ref: 'EA-003', item: 'Tiered data architecture rebuild', blocks: 'Full GDPR compliance', target: 'Month 3' },
                    ].map((row) => (
                      <tr key={row.ref} className="hover:bg-gray-50">
                        <td className="p-3 font-mono font-700 text-navy-500">{row.ref}</td>
                        <td className="p-3 text-navy-700">{row.item}</td>
                        <td className="p-3 text-navy-600">{row.blocks}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-full font-600 ${
                            row.target === 'Day 1' ? 'bg-red-100 text-red-700' : row.target.startsWith('Week') ? 'bg-amber-100 text-amber-700' :
                            'bg-blue-100 text-blue-700'
                          }`}>
                            {row.target}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Navigation */}
          <div className="mt-10 pt-8 border-t border-gray-200 flex flex-wrap gap-6">
            <Link href="/compliance" className="text-sm text-gold-600 hover:text-gold-700 transition-colors">← Compliance Summary</Link>
            <Link href="/dpia" className="text-sm text-gold-600 hover:text-gold-700 transition-colors">DPIA (Article 35) →</Link>
            <Link href="/ropa" className="text-sm text-gold-600 hover:text-gold-700 transition-colors">Records of Processing (Article 30) →</Link>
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
