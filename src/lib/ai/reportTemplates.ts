/**
 * CourtCraft Core AI Agent — Structured Report Templates
 *
 * Each template defines:
 *  - A fixed section skeleton (Claude fills the blanks, never free-writes)
 *  - Tiered output: 2-3 sentence headline finding + bullet-point supporting data
 *  - Case-accuracy anchoring: every section references live case facts
 */

import { DashboardToolsContext } from '@/lib/hooks/useDashboardToolsContext';

// ─── Case-type detection ────────────────────────────────────────────────────

export type CaseTypeKey =
  | 'child_arrangements' |'financial_remedy' |'divorce' |'domestic_abuse' |'general';

export function detectCaseType(caseType?: string): CaseTypeKey {
  if (!caseType) return 'general';
  const t = caseType.toLowerCase();
  if (t.includes('child') || t.includes('arrangement') || t.includes('contact') || t.includes('residence')) return 'child_arrangements';
  if (t.includes('financial') || t.includes('finance') || t.includes('remedy') || t.includes('form e') || t.includes('fdr')) return 'financial_remedy';
  if (t.includes('divorce') || t.includes('dissolution') || t.includes('separation')) return 'divorce';
  if (t.includes('domestic') || t.includes('abuse') || t.includes('non-molestation') || t.includes('occupation') || t.includes('injunction')) return 'domestic_abuse';
  return 'general';
}

// ─── Brief data summary (replaces raw JSON sent to Claude) ──────────────────

export function buildBriefDataSummary(
  ctx: DashboardToolsContext,
  caseCtx: {
    caseTitle?: string;
    caseNumber?: string;
    caseType?: string;
    courtName?: string;
    applicantName?: string;
    respondentName?: string;
    caseStatus?: string;
  } | null
): string {
  const today = new Date();
  const lines: string[] = [];

  // Case header
  if (caseCtx?.caseTitle) {
    lines.push(`CASE: "${caseCtx.caseTitle}"${caseCtx.caseNumber ? ` (Ref: ${caseCtx.caseNumber})` : ''}`);
    if (caseCtx.caseType) lines.push(`Type: ${caseCtx.caseType}`);
    if (caseCtx.courtName) lines.push(`Court: ${caseCtx.courtName}`);
    if (caseCtx.applicantName) lines.push(`Applicant: ${caseCtx.applicantName}`);
    if (caseCtx.respondentName) lines.push(`Respondent: ${caseCtx.respondentName}`);
    if (caseCtx.caseStatus) lines.push(`Status: ${caseCtx.caseStatus}`);
  } else if (ctx.cases.length > 0) {
    const c = ctx.cases[0];
    lines.push(`CASE: "${c.title}"${c.case_number ? ` (Ref: ${c.case_number})` : ''}`);
    if (c.case_type) lines.push(`Type: ${c.case_type}`);
    if (c.court_name) lines.push(`Court: ${c.court_name}`);
    if (c.applicant_name) lines.push(`Applicant: ${c.applicant_name}`);
    if (c.respondent_name) lines.push(`Respondent: ${c.respondent_name}`);
  }

  // Court dates — next 3 only
  const upcomingDates = ctx.courtDates
    .filter(d => new Date(d.event_date) >= today)
    .slice(0, 3);
  if (upcomingDates.length > 0) {
    lines.push(`\nUPCOMING HEARINGS (${upcomingDates.length}):`);
    upcomingDates.forEach(d => {
      const dateStr = new Date(d.event_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
      const daysUntil = Math.ceil((new Date(d.event_date).getTime() - today.getTime()) / 86400000);
      lines.push(`  • ${dateStr} (in ${daysUntil} days): ${d.event_title}${d.is_urgent ? ' ⚠️ URGENT' : ''}`);
    });
  }

  // Timeline — key stats + most recent 5 events
  if (ctx.timelineEvents.length > 0) {
    const withEvidence = ctx.timelineEvents.filter(e => e.has_evidence).length;
    lines.push(`\nTIMELINE: ${ctx.timelineEvents.length} events (${withEvidence} with evidence, ${ctx.timelineEvents.length - withEvidence} without)`);
    ctx.timelineEvents.slice(0, 5).forEach(e => {
      const dateStr = new Date(e.event_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      lines.push(`  • ${dateStr}: ${e.event_title}${e.has_evidence ? ' [evidence]' : ' [no evidence]'}`);
    });
    if (ctx.timelineEvents.length > 5) lines.push(`  … and ${ctx.timelineEvents.length - 5} more events`);
  }

  // Finance — totals only
  if (ctx.financeEntries.length > 0) {
    const income = ctx.financeEntries.filter(f => f.entry_type === 'income').reduce((s, f) => s + (f.amount || 0), 0);
    const expenses = ctx.financeEntries.filter(f => f.entry_type === 'expense').reduce((s, f) => s + (f.amount || 0), 0);
    lines.push(`\nFINANCE: ${ctx.financeEntries.length} entries | Income: £${income.toFixed(2)} | Expenses: £${expenses.toFixed(2)} | Net: £${(income - expenses).toFixed(2)}`);
    // Top 3 entries
    ctx.financeEntries.slice(0, 3).forEach(f => {
      lines.push(`  • ${f.entry_type === 'income' ? 'IN' : 'OUT'} £${f.amount?.toFixed(2)}: ${f.description}${f.category ? ` [${f.category}]` : ''}`);
    });
  }

  // Child contacts — summary
  if (ctx.childContacts.length > 0) {
    const upcoming = ctx.childContacts.filter(c => c.status === 'scheduled' && new Date(c.contact_date) >= today).length;
    const missed = ctx.childContacts.filter(c => c.status === 'missed').length;
    const completed = ctx.childContacts.filter(c => c.status === 'completed').length;
    lines.push(`\nCHILD CONTACT: ${upcoming} upcoming | ${completed} completed | ${missed} missed`);
    ctx.childContacts.slice(0, 3).forEach(c => {
      const dateStr = new Date(c.contact_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      lines.push(`  • ${dateStr}: ${c.child_name} — ${c.contact_type.replace('_', ' ')} [${c.status.toUpperCase()}]${c.location ? ` @ ${c.location}` : ''}`);
    });
  }

  // Communications — count + last 3
  if (ctx.communications.length > 0) {
    lines.push(`\nCOMMUNICATIONS: ${ctx.communications.length} logged entries`);
    ctx.communications.slice(0, 3).forEach(c => {
      const dateStr = new Date(c.comm_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      lines.push(`  • ${dateStr}: [${c.comm_type?.toUpperCase() || 'COMM'}]${c.subject ? ` "${c.subject}"` : ''}${c.summary ? ` — ${c.summary.slice(0, 100)}` : ''}`);
    });
  }

  // Vault & documents — counts only
  if (ctx.vaultFiles.length > 0) {
    lines.push(`\nVAULT FILES: ${ctx.vaultFiles.length} secure files`);
    ctx.vaultFiles.slice(0, 4).forEach(f => lines.push(`  • ${f.file_name}`));
  }
  // AI-processed uploaded documents
  if (ctx.uploadedDocuments && ctx.uploadedDocuments.length > 0) {
    lines.push(`\nAI-ANALYSED UPLOADED DOCUMENTS: ${ctx.uploadedDocuments.length} processed`);
    ctx.uploadedDocuments.slice(0, 5).forEach(d => {
      lines.push(`  • ${d.file_name}${d.ai_document_type ? ` [${d.ai_document_type}]` : ''}`);
      if (d.ai_summary) lines.push(`    Summary: ${d.ai_summary.slice(0, 120)}`);
      if (d.ai_key_facts?.length) lines.push(`    Key Facts: ${(d.ai_key_facts as string[]).slice(0, 2).join('; ')}`);
    });
  }
  if (ctx.documents.length > 0) {
    lines.push(`DOCUMENTS BUILT: ${ctx.documents.length}`);
    ctx.documents.slice(0, 3).forEach(d => lines.push(`  • ${d.title || 'Untitled'}${d.document_type ? ` [${d.document_type}]` : ''}`));
  }
  if (ctx.courtFilings.length > 0) {
    lines.push(`COURT FILINGS: ${ctx.courtFilings.length} filed`);
  }

  return lines.join('\n');
}

// ─── Structured report templates ────────────────────────────────────────────

interface ReportSection {
  id: string;
  title: string;
  instruction: string; // What Claude must produce for this section
}

interface ReportTemplate {
  name: string;
  legislation: string[];
  sections: ReportSection[];
}

// ─── Executive Summary builder ───────────────────────────────────────────────

export function buildExecutiveSummaryInstruction(ctx: DashboardToolsContext, caseCtx: {
  caseTitle?: string;
  caseType?: string;
  courtName?: string;
} | null): string {
  const today = new Date();
  const upcomingDates = ctx.courtDates
    .filter(d => new Date(d.event_date) >= today)
    .slice(0, 1);
  const urgentDate = upcomingDates[0];
  const missedContacts = ctx.childContacts.filter(c => c.status === 'missed').length;
  const eventsWithoutEvidence = ctx.timelineEvents.filter(e => !e.has_evidence).length;

  const hints: string[] = [];
  if (urgentDate) {
    const daysUntil = Math.ceil((new Date(urgentDate.event_date).getTime() - today.getTime()) / 86400000);
    hints.push(`Next hearing: "${urgentDate.event_title}" in ${daysUntil} days`);
  }
  if (missedContacts > 0) hints.push(`${missedContacts} missed contact visit(s) on record`);
  if (eventsWithoutEvidence > 0) hints.push(`${eventsWithoutEvidence} timeline event(s) lack evidence`);
  if (ctx.courtFilings.length > 0) hints.push(`${ctx.courtFilings.length} court filing(s) on record`);
  if (ctx.vaultFiles.length > 0) hints.push(`${ctx.vaultFiles.length} vault file(s) available`);

  return [
    'Generate an EXECUTIVE SUMMARY with exactly 5 bullet points. Each bullet MUST:',
    '  • Be anchored to a specific fact from the case data (exact date, name, amount, or document title)',
    '  • Be no longer than 2 lines',
    '  • Follow this format: • [Finding] — [Case fact reference] — [Legal significance]',
    'Cover these 5 areas in order:',
    '  1. Current case status and stage of proceedings',
    '  2. Most urgent issue or imminent deadline',
    '  3. Strongest evidence point or most significant document',
    '  4. Key legal position (cite one statute or case)',
    '  5. Single most critical next step',
    hints.length > 0 ? `\nData anchors to use: ${hints.join(' | ')}` : '',
  ].filter(Boolean).join('\n');
}

const TEMPLATES: Record<CaseTypeKey, ReportTemplate> = {
  child_arrangements: {
    name: 'Child Arrangements Report',
    legislation: ['Children Act 1989 s.1 (paramountcy principle)', 'Children Act 1989 s.8 (child arrangements orders)', 'Practice Direction 12J', 'Family Procedure Rules 2010'],
    sections: [
      {
        id: 'executive_summary',
        title: 'EXECUTIVE SUMMARY',
        instruction: 'Generate an EXECUTIVE SUMMARY with exactly 5 bullet points. Each bullet: anchor to a specific case fact (date, name, event), max 2 lines, format: • [Finding] — [Case fact] — [Legal significance]. Cover: (1) case status, (2) most urgent issue/next hearing, (3) strongest evidence point, (4) key legal position with statute citation, (5) critical next step.',
      },
      {
        id: 'case_header',
        title: 'CASE HEADER',
        instruction: 'State: parties, case reference, court, hearing type, date prepared. One paragraph only.',
      },
      {
        id: 'background',
        title: 'BACKGROUND & CURRENT STATUS',
        instruction: 'HEADLINE (2-3 sentences): summarise the case history and current status using the case data — cite specific dates and events.\nSUPPORTING DATA bullets: key dates, case type, current orders in place, any CAFCASS involvement. Every bullet must reference a specific fact from the data.',
      },
      {
        id: 'child_welfare',
        title: 'CHILD WELFARE CONSIDERATIONS',
        instruction: 'HEADLINE (2-3 sentences): state the welfare position under the paramountcy principle (Children Act 1989 s.1) — reference specific children by name from the data.\nSUPPORTING DATA bullets: each child by name, contact schedule (completed/missed/upcoming from data), welfare concerns, any safeguarding issues. LEGAL ANCHOR: cite CA 1989 s.1(3) welfare checklist factors that apply.',
      },
      {
        id: 'contact_record',
        title: 'CONTACT RECORD',
        instruction: 'HEADLINE (2-3 sentences): state the contact compliance rate — use exact numbers from the data (X completed, Y missed, Z upcoming).\nSUPPORTING DATA bullets: list each contact visit with exact date, type, status, location. Flag missed contacts with ⚠️. LEGAL ANCHOR: CA 1989 s.11J enforcement provisions if missed contacts are present.',
      },
      {
        id: 'evidence',
        title: 'EVIDENCE & DOCUMENTS',
        instruction: 'HEADLINE (2-3 sentences): summarise the evidence position — state how many events have evidence vs. gaps.\nSUPPORTING DATA bullets: list timeline events with evidence by name and date, vault files by exact file name, documents built, court filings. Flag evidence gaps with ✗. LEGAL ANCHOR: note the standard of proof (balance of probabilities — Re B [2009] UKSC 5).',
      },
      {
        id: 'position',
        title: 'POSITION & RELIEF SOUGHT',
        instruction: 'HEADLINE (2-3 sentences): state the applicant\'s position clearly — reference their name from the case data.\nSUPPORTING DATA bullets: specific orders sought, proposed contact arrangements, any prohibited steps or specific issue orders needed. LEGAL ANCHOR: cite CA 1989 s.8 for each order type sought.',
      },
      {
        id: 'next_steps',
        title: 'NEXT STEPS & DIRECTIONS',
        instruction: 'HEADLINE (2-3 sentences): summarise what must happen before the next hearing — reference the exact hearing date from the data.\nSUPPORTING DATA bullets: numbered, prioritised actions with specific forms (C100, C79, FL401), deadlines anchored to the next court date, evidence to gather. Every step must be actionable and specific.',
      },
    ],
  },

  financial_remedy: {
    name: 'Financial Remedy Report',
    legislation: ['Matrimonial Causes Act 1973 s.25', 'Family Procedure Rules 2010 Part 9', 'Practice Direction 9A', 'Matrimonial and Family Proceedings Act 1984'],
    sections: [
      {
        id: 'executive_summary',
        title: 'EXECUTIVE SUMMARY',
        instruction: 'Generate an EXECUTIVE SUMMARY with exactly 5 bullet points. Each bullet: anchor to a specific case fact (date, amount, document name), max 2 lines, format: • [Finding] — [Case fact] — [Legal significance]. Cover: (1) case status and hearing stage, (2) total financial position (income/expenses/net from data), (3) strongest financial evidence, (4) key MCA 1973 s.25 factor that applies, (5) critical next step.',
      },
      {
        id: 'case_header',
        title: 'CASE HEADER',
        instruction: 'State: parties, case reference, court, hearing type (FDR/First Appointment/Final), date prepared. One paragraph.',
      },
      {
        id: 'background',
        title: 'BACKGROUND',
        instruction: 'HEADLINE (2-3 sentences): summarise the financial remedy proceedings — cite specific dates.\nSUPPORTING DATA bullets: marriage/relationship dates, separation date, current stage of proceedings, any interim orders. Every bullet anchored to a specific fact.',
      },
      {
        id: 'financial_position',
        title: 'FINANCIAL POSITION STATEMENT',
        instruction: 'HEADLINE (2-3 sentences): state the overall financial position using exact figures from the data (total income £X, total expenses £X, net £X).\nSUPPORTING DATA bullets: key assets and liabilities from finance entries with exact amounts and dates. LEGAL ANCHOR: MCA 1973 s.25(2)(a) — income, earning capacity, property, and other financial resources.',
      },
      {
        id: 'income',
        title: 'INCOME',
        instruction: 'HEADLINE (2-3 sentences): summarise all income sources with total figure.\nSUPPORTING DATA bullets: each income entry with exact date, amount (£X), description, category. Total at end.',
      },
      {
        id: 'expenditure',
        title: 'EXPENDITURE',
        instruction: 'HEADLINE (2-3 sentences): summarise all expenditure with total figure.\nSUPPORTING DATA bullets: each expense entry with exact date, amount (£X), description, category. Total at end.',
      },
      {
        id: 'section25',
        title: 'SECTION 25 FACTORS (MCA 1973)',
        instruction: 'HEADLINE (2-3 sentences): address the s.25 factors most relevant to this case — cite White v White [2001] and Miller/McFarlane [2006] where applicable.\nSUPPORTING DATA bullets: income/earning capacity (s.25(2)(a)), financial needs (s.25(2)(b)), standard of living (s.25(2)(c)), age/duration (s.25(2)(d)), contributions (s.25(2)(f)), children\'s welfare (s.25(1)). Anchor each factor to a specific case fact.',
      },
      {
        id: 'position',
        title: 'FINANCIAL POSITION & PROPOSALS',
        instruction: 'HEADLINE (2-3 sentences): state the proposed financial settlement with specific figures.\nSUPPORTING DATA bullets: specific orders sought, proposed division of assets with amounts, maintenance proposals, pension sharing if applicable. LEGAL ANCHOR: cite MCA 1973 s.23/s.24 for each order type.',
      },
    ],
  },

  divorce: {
    name: 'Divorce Proceedings Report',
    legislation: ['Divorce, Dissolution and Separation Act 2020', 'Matrimonial Causes Act 1973', 'Family Procedure Rules 2010 Part 7'],
    sections: [
      {
        id: 'executive_summary',
        title: 'EXECUTIVE SUMMARY',
        instruction: 'Generate an EXECUTIVE SUMMARY with exactly 5 bullet points. Each bullet: anchor to a specific case fact, max 2 lines, format: • [Finding] — [Case fact] — [Legal significance]. Cover: (1) current stage of divorce proceedings, (2) most urgent deadline, (3) financial position summary, (4) children arrangements status, (5) critical next step.',
      },
      {
        id: 'case_header',
        title: 'CASE HEADER',
        instruction: 'State: parties, case reference, court, stage of proceedings, date prepared. One paragraph.',
      },
      {
        id: 'background',
        title: 'BACKGROUND',
        instruction: 'HEADLINE (2-3 sentences): summarise the divorce proceedings under the no-fault divorce regime (Divorce, Dissolution and Separation Act 2020).\nSUPPORTING DATA bullets: application date, conditional order date, final order date (if applicable), current stage. Anchor every date to the case data.',
      },
      {
        id: 'timeline',
        title: 'CHRONOLOGY',
        instruction: 'HEADLINE (2-3 sentences): summarise the key events — state total events and evidence coverage rate.\nSUPPORTING DATA bullets: each timeline event with exact date, description, evidence status (✓ or ✗). Flag events without evidence.',
      },
      {
        id: 'financial',
        title: 'FINANCIAL MATTERS',
        instruction: 'HEADLINE (2-3 sentences): summarise the financial position with exact totals from the data.\nSUPPORTING DATA bullets: income (£X), expenses (£X), net (£X), key assets. Note any financial remedy proceedings. LEGAL ANCHOR: MCA 1973 s.25.',
      },
      {
        id: 'children',
        title: 'CHILDREN & ARRANGEMENTS',
        instruction: 'HEADLINE (2-3 sentences): summarise arrangements for any children — reference children by name.\nSUPPORTING DATA bullets: child contact record with exact dates and statuses, any child arrangements orders, welfare considerations. LEGAL ANCHOR: CA 1989 s.1 paramountcy principle.',
      },
      {
        id: 'position',
        title: 'POSITION & NEXT STEPS',
        instruction: 'HEADLINE (2-3 sentences): state the current position and what is needed — reference the next court date.\nSUPPORTING DATA bullets: outstanding steps to final order, any ancillary relief needed, upcoming court dates with exact dates from the data.',
      },
    ],
  },

  domestic_abuse: {
    name: 'Domestic Abuse Proceedings Report',
    legislation: ['Family Law Act 1996 Part IV', 'Domestic Abuse Act 2021', 'Practice Direction 12J', 'Children Act 1989 s.1'],
    sections: [
      {
        id: 'executive_summary',
        title: 'EXECUTIVE SUMMARY',
        instruction: 'Generate an EXECUTIVE SUMMARY with exactly 5 bullet points. Each bullet: anchor to a specific case fact, max 2 lines, format: • [Finding] — [Case fact] — [Legal significance]. Cover: (1) nature of proceedings and orders sought, (2) most serious incident from timeline, (3) strongest evidence point (vault file or timeline event), (4) key legal basis (FLA 1996 s.42/s.33), (5) most urgent protective step.',
      },
      {
        id: 'case_header',
        title: 'CASE HEADER',
        instruction: 'State: parties (use initials for respondent if safety concern), case reference, court, hearing type, date prepared. One paragraph.',
      },
      {
        id: 'background',
        title: 'BACKGROUND & SAFETY CONCERNS',
        instruction: 'HEADLINE (2-3 sentences): state the nature of the proceedings and any immediate safety concerns — reference specific incidents from the timeline.\nSUPPORTING DATA bullets: type of order sought (non-molestation/occupation), incidents from timeline with exact dates, any existing orders, police involvement. LEGAL ANCHOR: FLA 1996 s.42 (non-molestation) and/or s.33 (occupation).',
      },
      {
        id: 'evidence',
        title: 'EVIDENCE OF ABUSE',
        instruction: 'HEADLINE (2-3 sentences): summarise the evidence base — state how many incidents are evidenced vs. unevidenced.\nSUPPORTING DATA bullets: timeline events with exact dates and evidence status (✓/✗), vault files by exact name, communications log entries, any third-party evidence. LEGAL ANCHOR: Re H-N [2021] EWCA Civ 448 — pattern of behaviour approach.',
      },
      {
        id: 'impact',
        title: 'IMPACT ON APPLICANT & CHILDREN',
        instruction: 'HEADLINE (2-3 sentences): describe the impact on the applicant and any children — reference specific data.\nSUPPORTING DATA bullets: welfare concerns for children from contact data (missed contacts, status), impact on housing/finances from finance data, any CAFCASS involvement. LEGAL ANCHOR: Domestic Abuse Act 2021 s.1 definition of domestic abuse.',
      },
      {
        id: 'orders_sought',
        title: 'ORDERS SOUGHT',
        instruction: 'HEADLINE (2-3 sentences): state clearly what orders are being sought and the legal basis.\nSUPPORTING DATA bullets: specific terms of non-molestation order, occupation order terms, duration sought, power of arrest application (FLA 1996 s.47), any undertakings offered. LEGAL ANCHOR: cite FLA 1996 s.42A (breach is criminal offence).',
      },
      {
        id: 'next_steps',
        title: 'NEXT STEPS',
        instruction: 'HEADLINE (2-3 sentences): summarise urgent actions — reference the next court date from the data.\nSUPPORTING DATA bullets: upcoming court dates with exact dates, evidence to file (FL401, C1A), safety planning steps, support services. Every step must be specific and actionable.',
      },
    ],
  },

  general: {
    name: 'General Family Law Report',
    legislation: ['Children Act 1989', 'Family Law Act 1996', 'Matrimonial Causes Act 1973', 'Family Procedure Rules 2010'],
    sections: [
      {
        id: 'executive_summary',
        title: 'EXECUTIVE SUMMARY',
        instruction: 'Generate an EXECUTIVE SUMMARY with exactly 5 bullet points. Each bullet: anchor to a specific case fact, max 2 lines, format: • [Finding] — [Case fact] — [Legal significance]. Cover: (1) case status, (2) most urgent issue, (3) strongest evidence point, (4) key legal position, (5) critical next step.',
      },
      {
        id: 'case_header',
        title: 'CASE HEADER',
        instruction: 'State: parties, case reference, court, hearing type, date prepared. One paragraph.',
      },
      {
        id: 'background',
        title: 'BACKGROUND & CURRENT STATUS',
        instruction: 'HEADLINE (2-3 sentences): summarise the case and current status — reference specific dates and events.\nSUPPORTING DATA bullets: case type, key parties, current stage, any existing orders. Every bullet anchored to a specific fact.',
      },
      {
        id: 'chronology',
        title: 'CHRONOLOGY OF EVENTS',
        instruction: 'HEADLINE (2-3 sentences): summarise the timeline — state total events and evidence coverage.\nSUPPORTING DATA bullets: each event in date order with exact date, description, evidence status (✓/✗). Flag events without evidence.',
      },
      {
        id: 'evidence',
        title: 'EVIDENCE & DOCUMENTS',
        instruction: 'HEADLINE (2-3 sentences): summarise the evidence position — reference specific files and documents.\nSUPPORTING DATA bullets: vault files by exact name, documents built, court filings with reference numbers, timeline events with evidence.',
      },
      {
        id: 'financial',
        title: 'FINANCIAL POSITION',
        instruction: 'HEADLINE (2-3 sentences): summarise the financial position with exact figures if relevant.\nSUPPORTING DATA bullets: income (£X), expenses (£X), net (£X) from finance data. Write "No financial data recorded" if absent.',
      },
      {
        id: 'position',
        title: 'POSITION & RELIEF SOUGHT',
        instruction: 'HEADLINE (2-3 sentences): state the applicant\'s position — reference their name and case.\nSUPPORTING DATA bullets: specific orders sought, key arguments, supporting legislation with citations.',
      },
      {
        id: 'next_steps',
        title: 'NEXT STEPS & DIRECTIONS',
        instruction: 'HEADLINE (2-3 sentences): summarise what must happen — reference the next court date from the data.\nSUPPORTING DATA bullets: numbered, prioritised actions with specific forms, deadlines, evidence to gather.',
      },
    ],
  },
};

// ─── Prompt builder using templates ─────────────────────────────────────────

export function buildStructuredReportPrompt(
  ctx: DashboardToolsContext,
  config: {
    reportType: 'full' | 'chronology' | 'position_statement' | 'financial';
    hearingType: string;
    caseTypeOverride?: CaseTypeKey;
  },
  caseCtx: {
    caseTitle?: string;
    caseNumber?: string;
    caseType?: string;
    courtName?: string;
    applicantName?: string;
    respondentName?: string;
    caseStatus?: string;
  } | null
): string {
  const today = new Date();
  const todayStr = today.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  // Detect case type
  const detectedType = config.caseTypeOverride || detectCaseType(caseCtx?.caseType || ctx.cases[0]?.case_type);
  const template = TEMPLATES[detectedType];

  // Build brief data summary (not raw JSON)
  const dataSummary = buildBriefDataSummary(ctx, caseCtx);

  const lines: string[] = [];

  lines.push(`Today is ${todayStr}.`);
  lines.push(`You are CourtCraft Advocate's CourtCraft Core AI Agent — a senior UK family law specialist generating a formal, court-ready report.`);
  lines.push('');
  lines.push(`REPORT: ${template.name}`);
  lines.push(`HEARING: ${config.hearingType}`);
  lines.push(`RELEVANT LEGISLATION: ${template.legislation.join(' | ')}`);
  lines.push('');
  lines.push('FORMATTING RULES (follow exactly):');
  lines.push('1. Use formal UK family court language throughout.');
  lines.push('2. START with the EXECUTIVE SUMMARY section — 5 bullets, each anchored to a specific case fact.');
  lines.push('3. For EVERY subsequent section: write a 2-3 sentence HEADLINE FINDING first, then bullet-point supporting data.');
  lines.push('4. Every bullet must reference a specific fact from the case data below (exact date, name, amount, document title, or event).');
  lines.push('5. Use **SECTION TITLE** on its own line before each section.');
  lines.push('6. Keep the report concise — no padding, no generic legal statements without case-specific anchoring.');
  lines.push('7. If data is absent for a section, write "No data recorded" and move on — do not pad.');
  lines.push('8. Reference legislation where directly relevant to the facts.');
  lines.push('9. Every finding must be traceable to a real data point — never invent facts.');
  lines.push('10. CRITICAL: You MUST complete every section fully. Do NOT stop mid-section or mid-sentence. Write all sections through to the final "NEXT STEPS & DIRECTIONS" section before ending your response.');
  lines.push('');
  lines.push('--- LIVE CASE DATA (anchor every finding to these facts) ---');
  lines.push(dataSummary);
  lines.push('--- END CASE DATA ---');
  lines.push('');
  lines.push('Now generate the report. Follow this exact section structure:');
  lines.push('');

  // Select sections based on report type
  let sectionsToGenerate = template.sections;
  if (config.reportType === 'chronology') {
    sectionsToGenerate = template.sections.filter(s => ['executive_summary', 'case_header', 'background', 'timeline', 'chronology', 'evidence'].includes(s.id));
  } else if (config.reportType === 'position_statement') {
    sectionsToGenerate = template.sections.filter(s => ['executive_summary', 'case_header', 'background', 'evidence', 'position', 'orders_sought', 'next_steps'].includes(s.id));
  } else if (config.reportType === 'financial') {
    sectionsToGenerate = template.sections.filter(s => ['executive_summary', 'case_header', 'background', 'financial_position', 'income', 'expenditure', 'section25', 'position', 'financial'].includes(s.id));
  }

  sectionsToGenerate.forEach((section, idx) => {
    lines.push(`**${idx + 1}. ${section.title}**`);
    lines.push(section.instruction);
    lines.push('');
  });

  return lines.join('\n');
}

// ─── Chunked section prompts for full reports ────────────────────────────────

export function buildChunkedSectionPrompts(
  ctx: DashboardToolsContext,
  config: {
    reportType: 'full' | 'chronology' | 'position_statement' | 'financial';
    hearingType: string;
  },
  caseCtx: {
    caseTitle?: string;
    caseNumber?: string;
    caseType?: string;
    courtName?: string;
    applicantName?: string;
    respondentName?: string;
    caseStatus?: string;
  } | null
): { label: string; prompt: string }[] {
  const today = new Date();
  const todayStr = today.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const detectedType = detectCaseType(caseCtx?.caseType || ctx.cases[0]?.case_type);
  const template = TEMPLATES[detectedType];
  const dataSummary = buildBriefDataSummary(ctx, caseCtx);

  const baseHeader = [
    `Today is ${todayStr}. You are CourtCraft Advocate's CourtCraft Core AI Agent — a senior UK family law specialist.`,
    `REPORT: ${template.name} | HEARING: ${config.hearingType}`,
    `LEGISLATION: ${template.legislation.join(' | ')}`,
    '','FORMATTING RULES: For each section write a 2-3 sentence HEADLINE FINDING, then bullet-point supporting data anchored to the case facts below. Use **SECTION TITLE** on its own line. Every bullet must reference a specific fact (date, name, amount, document title). Be concise — no padding, no invented facts. CRITICAL: You MUST complete every section in this chunk fully and completely. Do NOT stop mid-section or mid-sentence under any circumstances. Write every section through to its final bullet point before ending your response.','','--- LIVE CASE DATA ---',dataSummary,'--- END CASE DATA ---',
  ].join('\n');

  // Group sections into chunks of 2-3 for efficiency
  const allSections = template.sections;
  const chunks: { label: string; sections: typeof allSections }[] = [];

  for (let i = 0; i < allSections.length; i += 2) {
    chunks.push({
      label: allSections.slice(i, i + 2).map(s => s.title).join(' & '),
      sections: allSections.slice(i, i + 2),
    });
  }

  return chunks.map(chunk => ({
    label: chunk.label,
    prompt: [
      baseHeader,
      '',
      'Generate ONLY the following sections (do not repeat previously generated sections):',
      '',
      ...chunk.sections.flatMap((section) => [
        `**${section.title}**`,
        section.instruction,
        '',
      ]),
    ].join('\n'),
  }));
}
