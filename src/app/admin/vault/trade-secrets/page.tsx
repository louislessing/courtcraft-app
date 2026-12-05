'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppLogo from '@/components/ui/AppLogo';

// ─── Types ────────────────────────────────────────────────────────────────────

interface TradeSecretAsset {
  assetId: string;
  assetName: string;
  fileLocation: string;
  natureOfSecret: string;
  commercialValueStatement: string;
  whoHasAccess: string;
  accessControlMethod: string;
  dateFirstCreated: string;
  ndaCoverage: string;
  priority: 'register-today' | 'register-this-week' | 'register-this-month';
}

// ─── Register Data ────────────────────────────────────────────────────────────

const TRADE_SECRETS: TradeSecretAsset[] = [
  // ── Register Today ──────────────────────────────────────────────────────────
  {
    assetId: 'TS-001',
    assetName: '12-Segment Master System Prompt (~111,000 chars)',
    fileLocation: 'src/lib/ai/proprietaryPrompts.ts (or equivalent env variable)',
    natureOfSecret:
      'Encodes entire AI governance architecture across 18 tools — months of UK family law intelligence; impossible to reconstruct without practitioner expertise combined with AI architecture knowledge. Not derived from any public source. Represents a unique synthesis of legal domain knowledge and AI prompt engineering.',
    commercialValueStatement:
      'The master prompt is the core differentiator of CourtCraft Advocate. Its value derives entirely from its secrecy: competitors cannot replicate the AI governance architecture, constitutional constraints, or UK family law calibration without access to this document. Loss of secrecy would eliminate the competitive moat and enable direct replication of the product.',
    whoHasAccess: 'Louis Petrus Vorster Lessing',
    accessControlMethod:
      'Stored in environment variable (not committed to repository); access restricted to production environment secrets manager; repository access controlled via private GitHub with 2FA enforced.',
    dateFirstCreated: 'Approximately January 2026',
    ndaCoverage: 'England and Wales',
    priority: 'register-today',
  },
  {
    assetId: 'TS-002',
    assetName: 'Hallucination Prevention Protocol — confidence thresholds (≥0.75/0.60/0.45) + 3-stage RAG',
    fileLocation: 'Segment 2 of master prompt (src/lib/ai/proprietaryPrompts.ts)',
    natureOfSecret:
      'Domain-specific confidence sufficiency thresholds not derived from any public source. The three-tier threshold system (≥0.75 high confidence, ≥0.60 medium, ≥0.45 low) combined with the 3-stage Retrieval-Augmented Generation pipeline represents original research into AI reliability for legal applications. No published methodology uses these specific thresholds for UK family law contexts.',
    commercialValueStatement:
      'The hallucination prevention protocol is a direct safety and liability differentiator. Its value is that it enables CourtCraft Advocate to make reliability claims that competitors cannot match. Disclosure would allow competitors to replicate the safety architecture without the investment required to develop and validate it.',
    whoHasAccess: 'Louis Petrus Vorster Lessing',
    accessControlMethod:
      'Embedded within master prompt environment variable; not separately accessible; same access controls as TS-001.',
    dateFirstCreated: 'Approximately February 2026',
    ndaCoverage: 'England and Wales',
    priority: 'register-today',
  },
  {
    assetId: 'TS-003',
    assetName: 'Family Court Knowledge Base — PD12J 2026 (5 amendments), DASH methodology, welfare checklist calibration',
    fileLocation: 'src/lib/ai/familyCourtKnowledge.ts',
    natureOfSecret:
      'Embedded 2026 legal standards at production accuracy; requires practitioner knowledge to encode correctly. The knowledge base incorporates 5 amendments to PD12J 2026 not yet widely published, DASH risk assessment methodology calibrated for AI application, and welfare checklist weightings derived from case law analysis. The encoding methodology — not merely the underlying law — is the secret.',
    commercialValueStatement:
      'The knowledge base enables legally accurate AI outputs that competitors using generic LLMs cannot produce. Its value is that it converts public legal information into a proprietary AI-ready format that took months of practitioner expertise to develop. The encoding methodology and calibration are not reproducible from public sources alone.',
    whoHasAccess: 'Louis Petrus Vorster Lessing',
    accessControlMethod:
      'TypeScript source file in private repository; access restricted to authorised developers with repository access; 2FA enforced on all repository accounts.',
    dateFirstCreated: 'Approximately March 2026',
    ndaCoverage: 'England and Wales',
    priority: 'register-today',
  },
  // ── Register This Week ───────────────────────────────────────────────────────
  {
    assetId: 'TS-004',
    assetName: 'Document Integrity Protocol — 4-zone architecture + 15 failure modes (P1–P15) + SHA-256 hash integrity',
    fileLocation: 'Segment 3 of master prompt (src/lib/ai/proprietaryPrompts.ts)',
    natureOfSecret:
      'A proprietary 4-zone document architecture combined with an exhaustive taxonomy of 15 failure modes (P1–P15) specific to AI-generated legal documents, plus SHA-256 hash integrity verification. The failure mode taxonomy was developed through empirical testing of AI document generation failures in UK family court contexts and is not available in any published source.',
    commercialValueStatement:
      'The Document Integrity Protocol enables CourtCraft Advocate to guarantee document reliability in a way no competitor can replicate without access to the failure mode taxonomy. Its commercial value lies in enabling liability-grade document generation claims.',
    whoHasAccess: 'Louis Petrus Vorster Lessing',
    accessControlMethod:
      'Embedded within master prompt environment variable; same access controls as TS-001.',
    dateFirstCreated: 'Approximately February 2026',
    ndaCoverage: 'England and Wales',
    priority: 'register-this-week',
  },
  {
    assetId: 'TS-005',
    assetName: '18-Tool Operational Specification Matrix — constitutional constraint preamble on every tool',
    fileLocation: 'Segment 4 of master prompt (src/lib/ai/proprietaryPrompts.ts)',
    natureOfSecret:
      'A complete operational specification for 18 AI tools, each with a constitutional constraint preamble that governs AI behaviour within legal and ethical boundaries. The constitutional constraint architecture — the specific combination of constraints, their ordering, and their interaction — is original and not derived from any published AI safety framework.',
    commercialValueStatement:
      'The 18-tool matrix represents the complete product architecture. Its value is that it defines the entire scope of CourtCraft Advocate\'s capabilities in a form that competitors could directly replicate if disclosed. The constitutional constraint preamble is the safety architecture that enables deployment in a regulated legal context.',
    whoHasAccess: 'Louis Petrus Vorster Lessing',
    accessControlMethod:
      'Embedded within master prompt environment variable; same access controls as TS-001.',
    dateFirstCreated: 'Approximately January 2026',
    ndaCoverage: 'England and Wales',
    priority: 'register-this-week',
  },
  {
    assetId: 'TS-006',
    assetName: 'DASH Gate — 40+ deterministic patterns',
    fileLocation: 'src/lib/ai/dashRiskGate.ts',
    natureOfSecret:
      'A deterministic risk gate implementing 40+ specific patterns for identifying domestic abuse, stalking, and harassment risk indicators in family court contexts. The pattern set was developed through analysis of DASH risk assessment methodology combined with AI-specific detection requirements. The specific patterns, their weighting, and their combination are not available in any public DASH implementation.',
    commercialValueStatement:
      'The DASH Gate is a safety-critical component that enables CourtCraft Advocate to operate responsibly in domestic abuse contexts. Its commercial value is that it enables a safety claim that competitors cannot replicate without the same pattern development investment. Disclosure would enable competitors to replicate the safety architecture.',
    whoHasAccess: 'Louis Petrus Vorster Lessing',
    accessControlMethod:
      'TypeScript source file in private repository; same access controls as TS-003.',
    dateFirstCreated: 'Approximately March 2026',
    ndaCoverage: 'England and Wales',
    priority: 'register-this-week',
  },
  {
    assetId: 'TS-007',
    assetName: 'Data Sensitivity Tier Classifier — three-tier architecture',
    fileLocation: 'src/lib/ai/dataSensitivityClassifier.ts',
    natureOfSecret:
      'A three-tier data sensitivity classification system calibrated for UK family court data, incorporating GDPR Article 9 special category data requirements, DUAA 2025 provisions, and family court-specific sensitivity considerations. The tier boundaries, classification criteria, and their application to family court data types are original and not derived from any published classification framework.',
    commercialValueStatement:
      'The Data Sensitivity Tier Classifier enables GDPR-compliant AI processing of family court data. Its value is that it enables compliance claims that competitors cannot make without equivalent development. Disclosure would allow competitors to replicate the compliance architecture.',
    whoHasAccess: 'Louis Petrus Vorster Lessing',
    accessControlMethod:
      'TypeScript source file in private repository; same access controls as TS-003.',
    dateFirstCreated: 'Approximately April 2026',
    ndaCoverage: 'England and Wales',
    priority: 'register-this-week',
  },
  {
    assetId: 'TS-008',
    assetName: 'Supabase Data Spine Integration Rules + Singapore TRA risk assessment',
    fileLocation: 'Segment 5 of master prompt (src/lib/ai/proprietaryPrompts.ts)',
    natureOfSecret:
      'Proprietary rules governing AI interaction with the Supabase data spine, combined with a Singapore Technology Risk Assessment (TRA) framework applied to UK family court data. The integration rules define how AI tools access, modify, and protect case data. The TRA risk assessment methodology applied to this specific data architecture is original.',
    commercialValueStatement:
      'The data spine integration rules are the security architecture of CourtCraft Advocate. Their value is that they enable a security posture that competitors cannot replicate without access to the specific rules. The Singapore TRA assessment provides a compliance framework that adds commercial credibility.',
    whoHasAccess: 'Louis Petrus Vorster Lessing',
    accessControlMethod:
      'Embedded within master prompt environment variable; same access controls as TS-001.',
    dateFirstCreated: 'Approximately March 2026',
    ndaCoverage: 'England and Wales',
    priority: 'register-this-week',
  },
  {
    assetId: 'TS-009',
    assetName: 'Court Report Continuation & Checkpoint Logic — 10-step checkpoint + 3-layer context stack + resumption protocol R1–R8',
    fileLocation: 'Segment 6 of master prompt (src/lib/ai/proprietaryPrompts.ts)',
    natureOfSecret:
      'A proprietary session continuity architecture for long-form AI document generation, comprising a 10-step checkpoint system, a 3-layer context stack (case context, document context, generation context), and an 8-protocol resumption system (R1–R8). The architecture solves the specific problem of AI context window limitations in long family court report generation and is not available in any published AI document generation framework.',
    commercialValueStatement:
      'The checkpoint and resumption architecture enables CourtCraft Advocate to generate court reports that exceed AI context window limits — a capability competitors cannot replicate without this specific architecture. Its commercial value is the ability to generate complete, coherent court reports that competitors cannot produce.',
    whoHasAccess: 'Louis Petrus Vorster Lessing',
    accessControlMethod:
      'Embedded within master prompt environment variable; same access controls as TS-001.',
    dateFirstCreated: 'Approximately February 2026',
    ndaCoverage: 'England and Wales',
    priority: 'register-this-week',
  },
  {
    assetId: 'TS-010',
    assetName: 'PD27A 2026 Complete Formatting Encoding — per-document page limits + e-bundle specs + prohibited fabrications list',
    fileLocation: 'Segment 7 of master prompt (src/lib/ai/proprietaryPrompts.ts)',
    natureOfSecret:
      'A complete encoding of PD27A 2026 formatting requirements for AI document generation, including per-document page limits, e-bundle specifications, and a proprietary list of prohibited AI fabrications specific to family court documents. The prohibited fabrications list was developed through empirical testing of AI failure modes in court document generation and is not available in any published source.',
    commercialValueStatement:
      'The PD27A encoding enables CourtCraft Advocate to generate court-compliant documents that meet current Practice Direction requirements. The prohibited fabrications list is a safety asset that enables liability-grade claims. Competitors cannot replicate this without equivalent empirical testing.',
    whoHasAccess: 'Louis Petrus Vorster Lessing',
    accessControlMethod:
      'Embedded within master prompt environment variable; same access controls as TS-001.',
    dateFirstCreated: 'Approximately March 2026',
    ndaCoverage: 'England and Wales',
    priority: 'register-this-week',
  },
  {
    assetId: 'TS-011',
    assetName: 'GDPR + DUAA 2025 Compliance Architecture — Arts 22A–22D + Art. 9(2)(f) + 8 data subject rights + retention schedule',
    fileLocation: 'Segment 8 of master prompt (src/lib/ai/proprietaryPrompts.ts)',
    natureOfSecret:
      'A proprietary compliance architecture encoding GDPR Articles 22A–22D (automated decision-making), Article 9(2)(f) (legal proceedings exemption), all 8 data subject rights, and a retention schedule calibrated for family court data. The DUAA 2025 provisions (Arts 22A–22D) are newly enacted and the encoding methodology for AI application is original. The retention schedule for family court AI data is not available in any published guidance.',
    commercialValueStatement:
      'The compliance architecture enables CourtCraft Advocate to operate lawfully under GDPR and DUAA 2025 in a way that competitors without equivalent legal expertise cannot replicate. Its commercial value is that it enables regulatory compliance claims that are a prerequisite for enterprise and professional market entry.',
    whoHasAccess: 'Louis Petrus Vorster Lessing',
    accessControlMethod:
      'Embedded within master prompt environment variable; same access controls as TS-001.',
    dateFirstCreated: 'Approximately April 2026',
    ndaCoverage: 'England and Wales',
    priority: 'register-this-week',
  },
  // ── Register This Month ──────────────────────────────────────────────────────
  {
    assetId: 'TS-012',
    assetName: 'PD12J 2026 Hearing Checklists — FHDRA/DRA/Final (51 items total)',
    fileLocation: 'Segment 9 of master prompt (src/lib/ai/proprietaryPrompts.ts)',
    natureOfSecret:
      'A complete set of 51 hearing preparation checklist items across three hearing types (First Hearing Dispute Resolution Appointment, Dispute Resolution Appointment, Final Hearing), calibrated to PD12J 2026 requirements. The specific items, their categorisation, and their AI-application methodology are original and not available in any published checklist or practice guide.',
    commercialValueStatement:
      'The hearing checklists enable CourtCraft Advocate to provide hearing preparation support that is current to 2026 Practice Direction requirements. Their value is that they represent a significant investment in legal research and AI calibration that competitors cannot replicate without equivalent expertise.',
    whoHasAccess: 'Louis Petrus Vorster Lessing',
    accessControlMethod:
      'Embedded within master prompt environment variable; same access controls as TS-001.',
    dateFirstCreated: 'Approximately April 2026',
    ndaCoverage: 'England and Wales',
    priority: 'register-this-month',
  },
  {
    assetId: 'TS-013',
    assetName: 'Dashboard Intelligence Bar Alert Logic — 13 alert types + 4-tier severity + CRITICAL escalation T+0 to T+240m',
    fileLocation: 'Segment 11 of master prompt (src/lib/ai/proprietaryPrompts.ts)',
    natureOfSecret:
      'A proprietary alert logic system defining 13 alert types, a 4-tier severity classification (INFO/WARNING/HIGH/CRITICAL), and a time-based CRITICAL escalation protocol from T+0 to T+240 minutes. The alert taxonomy was developed through analysis of family court case management failure modes and is not available in any published case management system specification.',
    commercialValueStatement:
      'The alert logic system is the intelligence layer of CourtCraft Advocate\'s dashboard. Its commercial value is that it enables proactive case management support that competitors cannot replicate without the same failure mode analysis. The CRITICAL escalation protocol is a safety feature that enables liability-grade claims.',
    whoHasAccess: 'Louis Petrus Vorster Lessing',
    accessControlMethod:
      'Embedded within master prompt environment variable; same access controls as TS-001.',
    dateFirstCreated: 'Approximately May 2026',
    ndaCoverage: 'England and Wales',
    priority: 'register-this-month',
  },
  {
    assetId: 'TS-014',
    assetName: 'Document Push System Routing Matrix — 14 document types + conflict resolution priority order',
    fileLocation: 'Segment 12 of master prompt (src/lib/ai/proprietaryPrompts.ts)',
    natureOfSecret:
      'A routing matrix defining how 14 document types are processed, stored, and distributed within the CourtCraft Advocate system, including a conflict resolution priority order for competing routing rules. The routing logic and conflict resolution methodology are original and not available in any published document management specification.',
    commercialValueStatement:
      'The document routing matrix is the operational backbone of CourtCraft Advocate\'s document management system. Its commercial value is that it enables reliable document processing that competitors cannot replicate without access to the routing logic.',
    whoHasAccess: 'Louis Petrus Vorster Lessing',
    accessControlMethod:
      'Embedded within master prompt environment variable; same access controls as TS-001.',
    dateFirstCreated: 'Approximately May 2026',
    ndaCoverage: 'England and Wales',
    priority: 'register-this-month',
  },
  {
    assetId: 'TS-015',
    assetName: 'Tier 2 Human Review Gate',
    fileLocation: 'src/lib/ai/tier2ReviewGate.ts',
    natureOfSecret:
      'A proprietary human review gate that determines when AI outputs require mandatory human review before being presented to users. The gate criteria, threshold values, and escalation logic are original and calibrated for UK family court AI applications. The specific combination of triggers and their weighting is not available in any published AI safety framework.',
    commercialValueStatement:
      'The Tier 2 Human Review Gate is a safety-critical component that enables CourtCraft Advocate to operate responsibly in a regulated legal context. Its commercial value is that it enables a safety posture that competitors cannot replicate without equivalent development. Disclosure would allow competitors to replicate the safety architecture.',
    whoHasAccess: 'Louis Petrus Vorster Lessing',
    accessControlMethod:
      'TypeScript source file in private repository; same access controls as TS-003.',
    dateFirstCreated: 'Approximately April 2026',
    ndaCoverage: 'England and Wales',
    priority: 'register-this-month',
  },
  {
    assetId: 'TS-016',
    assetName: 'pgvector Pipeline + G11 Benchmark Framework',
    fileLocation: 'src/lib/ai/pgvectorService.ts and relevant pipeline files',
    natureOfSecret:
      'A proprietary vector embedding pipeline for UK family law documents combined with a G11 benchmark framework for evaluating AI output quality in legal contexts. The G11 benchmark criteria, their weighting, and their application to family court AI outputs are original and not available in any published AI evaluation framework.',
    commercialValueStatement:
      'The pgvector pipeline enables semantic search and retrieval across family court knowledge that competitors using standard search cannot replicate. The G11 benchmark framework enables quality claims that are a prerequisite for professional market entry. Disclosure would allow competitors to replicate both capabilities.',
    whoHasAccess: 'Louis Petrus Vorster Lessing',
    accessControlMethod:
      'TypeScript source file in private repository; same access controls as TS-003.',
    dateFirstCreated: 'Approximately March 2026',
    ndaCoverage: 'England and Wales',
    priority: 'register-this-month',
  },
  {
    assetId: 'TS-017',
    assetName: 'Chronology Builder — structured chronological event logic',
    fileLocation: 'Segment 10 of master prompt (src/lib/ai/proprietaryPrompts.ts)',
    natureOfSecret:
      'A proprietary structured chronological event logic system for building family court chronologies from case data. The event taxonomy, temporal ordering rules, and significance weighting methodology are original and calibrated for UK family court requirements. The specific logic for identifying legally significant events and their chronological relationships is not available in any published chronology building framework.',
    commercialValueStatement:
      'The Chronology Builder enables CourtCraft Advocate to generate court-ready chronologies that meet judicial expectations. Its commercial value is that it represents a significant investment in legal research and AI calibration that competitors cannot replicate without equivalent expertise.',
    whoHasAccess: 'Louis Petrus Vorster Lessing',
    accessControlMethod:
      'Embedded within master prompt environment variable; same access controls as TS-001.',
    dateFirstCreated: 'Approximately April 2026',
    ndaCoverage: 'England and Wales',
    priority: 'register-this-month',
  },
];

// ─── Priority Labels ──────────────────────────────────────────────────────────

const PRIORITY_CONFIG = {
  'register-today': {
    label: 'Register Today',
    color: 'bg-red-100 text-red-800 border border-red-200',
    dot: 'bg-red-500',
  },
  'register-this-week': {
    label: 'Register This Week',
    color: 'bg-amber-100 text-amber-800 border border-amber-200',
    dot: 'bg-amber-500',
  },
  'register-this-month': {
    label: 'Register This Month',
    color: 'bg-blue-100 text-blue-800 border border-blue-200',
    dot: 'bg-blue-500',
  },
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function TradeSecretsRegisterPage() {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // ── Auth check ──────────────────────────────────────────────────────────────
  useEffect(() => {
    async function checkAuth() {
      try {
        const res = await fetch('/api/admin/vault-auth');
        if (res.ok) {
          const data = await res.json();
          if (data.authenticated) {
            setIsAuthenticated(true);
          } else {
            router.replace('/admin/login');
          }
        } else {
          router.replace('/admin/login');
        }
      } catch {
        router.replace('/admin/login');
      } finally {
        setIsLoading(false);
      }
    }
    checkAuth();
  }, [router]);

  // ── Filtering ───────────────────────────────────────────────────────────────
  const filtered = TRADE_SECRETS.filter((asset) => {
    const matchesPriority = filterPriority === 'all' || asset.priority === filterPriority;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      asset.assetId.toLowerCase().includes(q) ||
      asset.assetName.toLowerCase().includes(q) ||
      asset.fileLocation.toLowerCase().includes(q);
    return matchesPriority && matchesSearch;
  });

  // ── Loading ─────────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-slate-400 text-sm">Verifying vault access…</div>
      </div>
    );
  }

  if (!isAuthenticated) return null;

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* ── Header ── */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.push('/admin/dashboard')}
              className="text-slate-400 hover:text-slate-200 transition-colors text-sm flex items-center gap-1.5"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Admin Dashboard
            </button>
            <span className="text-slate-700">|</span>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              <span className="text-xs font-semibold text-amber-400 uppercase tracking-widest">
                Confidential — Admin Vault
              </span>
            </div>
          </div>
          <AppLogo className="h-7 w-auto opacity-70" />
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-10">
        {/* ── Title Block ── */}
        <div className="mb-10">
          <div className="flex items-start justify-between flex-wrap gap-4">
            <div>
              <h1 className="text-2xl font-bold text-white tracking-tight">
                CourtCraft Advocate — Confidential Trade Secrets Register
              </h1>
              <p className="text-slate-400 text-sm mt-1 font-mono">Version 1.0 &nbsp;·&nbsp; Dated: 07 June 2026</p>
            </div>
            <div className="text-right">
              <div className="inline-flex items-center gap-2 bg-slate-800 border border-slate-700 rounded-lg px-4 py-2">
                <svg className="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
                <span className="text-xs text-slate-300 font-medium">RESTRICTED ACCESS</span>
              </div>
            </div>
          </div>

          {/* Legal basis notice */}
          <div className="mt-6 bg-slate-800/60 border border-slate-700 rounded-xl p-5">
            <div className="flex items-start gap-3">
              <div className="w-5 h-5 rounded-full bg-blue-500/20 border border-blue-500/40 flex items-center justify-center flex-shrink-0 mt-0.5">
                <svg className="w-3 h-3 text-blue-400" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-200 mb-1">Legal Basis</p>
                <p className="text-sm text-slate-400 leading-relaxed">
                  This register is maintained pursuant to the{' '}
                  <span className="text-slate-200 font-medium">
                    UK Trade Secrets (Enforcement, etc.) Regulations 2018 (SI 2018/597)
                  </span>
                  . It constitutes evidence of "reasonable steps" taken to keep the listed information secret, as required to establish trade secret status under Regulation 2(1). This document is itself a trade secret and must not be disclosed outside the organisation without prior written authorisation.
                </p>
                <p className="text-xs text-slate-500 mt-2">
                  Deadline: Must be completed before any investor meeting, due diligence data room, or commercial negotiation.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* ── Stats Bar ── */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          {Object.entries(PRIORITY_CONFIG).map(([key, cfg]) => {
            const count = TRADE_SECRETS.filter((a) => a.priority === key).length;
            return (
              <div key={key} className="bg-slate-800/50 border border-slate-700 rounded-xl p-4 flex items-center gap-3">
                <div className={`w-3 h-3 rounded-full ${cfg.dot}`} />
                <div>
                  <p className="text-xs text-slate-400">{cfg.label}</p>
                  <p className="text-xl font-bold text-white">{count} assets</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* ── Filters ── */}
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <div className="flex-1 min-w-48">
            <input
              type="text"
              placeholder="Search by ID, name, or file location…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2.5 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-slate-500 transition-colors"
            />
          </div>
          <div className="flex items-center gap-2">
            {['all', 'register-today', 'register-this-week', 'register-this-month'].map((p) => (
              <button
                key={p}
                onClick={() => setFilterPriority(p)}
                className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  filterPriority === p
                    ? 'bg-slate-600 text-white' :'bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-700'
                }`}
              >
                {p === 'all' ? 'All Assets' : PRIORITY_CONFIG[p as keyof typeof PRIORITY_CONFIG].label}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-500 ml-auto">
            {filtered.length} of {TRADE_SECRETS.length} assets
          </span>
        </div>

        {/* ── Asset List ── */}
        <div className="space-y-3">
          {filtered.map((asset) => {
            const isExpanded = expandedId === asset.assetId;
            const priorityCfg = PRIORITY_CONFIG[asset.priority];

            return (
              <div
                key={asset.assetId}
                className="bg-slate-800/50 border border-slate-700 rounded-xl overflow-hidden transition-all"
              >
                {/* Row header */}
                <button
                  onClick={() => setExpandedId(isExpanded ? null : asset.assetId)}
                  className="w-full text-left px-6 py-4 flex items-center gap-4 hover:bg-slate-800/80 transition-colors"
                >
                  <span className="font-mono text-xs font-bold text-slate-400 w-16 flex-shrink-0">
                    {asset.assetId}
                  </span>
                  <span className="flex-1 text-sm font-medium text-slate-100 text-left">
                    {asset.assetName}
                  </span>
                  <span
                    className={`text-xs font-medium px-2.5 py-1 rounded-full flex-shrink-0 ${priorityCfg.color}`}
                  >
                    {priorityCfg.label}
                  </span>
                  <svg
                    className={`w-4 h-4 text-slate-500 flex-shrink-0 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {/* Expanded detail */}
                {isExpanded && (
                  <div className="border-t border-slate-700 px-6 py-5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
                      <Field label="Asset ID" value={asset.assetId} mono />
                      <Field label="File Location" value={asset.fileLocation} mono />
                      <div className="md:col-span-2">
                        <Field label="Asset Name" value={asset.assetName} />
                      </div>
                      <div className="md:col-span-2">
                        <Field label="Nature of the Secret" value={asset.natureOfSecret} multiline />
                      </div>
                      <div className="md:col-span-2">
                        <Field label="Commercial Value Statement" value={asset.commercialValueStatement} multiline />
                      </div>
                      <Field label="Who Has Access" value={asset.whoHasAccess} highlight />
                      <Field label="Access Control Method" value={asset.accessControlMethod} multiline />
                      <Field label="Date First Created" value={asset.dateFirstCreated} />
                      <div className="md:col-span-2">
                        <Field label="NDA Coverage" value={asset.ndaCoverage} highlight />
                      </div>
                    </div>

                    {/* Action note */}
                    {(asset.whoHasAccess.includes('[') || asset.ndaCoverage.includes('[')) && (
                      <div className="mt-5 flex items-start gap-2 bg-amber-900/20 border border-amber-700/40 rounded-lg px-4 py-3">
                        <svg className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                        <p className="text-xs text-amber-300">
                          <span className="font-semibold">Action required:</span> Replace placeholder fields (shown in brackets) with actual named individuals and NDA signatories before this register is used as legal evidence.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* ── Footer ── */}
        <div className="mt-12 border-t border-slate-800 pt-8 text-center">
          <p className="text-xs text-slate-600">
            CourtCraft Advocate — Confidential Trade Secrets Register v1.0 &nbsp;·&nbsp; 07 June 2026
          </p>
          <p className="text-xs text-slate-700 mt-1">
            UK Trade Secrets (Enforcement, etc.) Regulations 2018 (SI 2018/597) &nbsp;·&nbsp; RESTRICTED — Do not distribute
          </p>
        </div>
      </main>
    </div>
  );
}

// ─── Field Component ──────────────────────────────────────────────────────────

function Field({
  label,
  value,
  mono = false,
  multiline = false,
  highlight = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
  multiline?: boolean;
  highlight?: boolean;
}) {
  return (
    <div>
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">{label}</p>
      <p
        className={`text-sm leading-relaxed ${
          mono
            ? 'font-mono text-emerald-400 bg-slate-900/60 px-2 py-1 rounded'
            : highlight
            ? 'text-amber-300' :'text-slate-300'
        } ${multiline ? 'whitespace-pre-wrap' : ''}`}
      >
        {value}
      </p>
    </div>
  );
}
