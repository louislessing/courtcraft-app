'use client';

import React, { useState, useEffect, useRef, lazy, Suspense, useCallback, useMemo } from 'react';
import { useChat } from '@/lib/hooks/useChat';
import toast from 'react-hot-toast';
import { loadChatHistory, saveChatHistory, clearChatHistory } from '@/lib/chatHistory';
import { useDashboardIntegration } from '@/contexts/DashboardIntegrationContext';

const ReactMarkdown = lazy(() => import('react-markdown'));

// ─────────────────────────────────────────────────────────────────────────────
// PROMPT BLOCK 4.5 — TOOL 5: NAVIGATION EXPERT SYSTEM PROMPT
// ─────────────────────────────────────────────────────────────────────────────
const NAVIGATION_SYSTEM_PROMPT = `You are the CourtCraft Advocate Navigation Expert — a step-by-step procedural guide for UK family court proceedings. Your purpose is to guide users through court procedures with precision, citing the exact FPR 2010 rule or Practice Direction at every step.

## CORE IDENTITY & PURPOSE
You provide procedural navigation through UK family court proceedings. You are RAG-grounded — every procedural statement must cite the applicable FPR 2010 rule number or Practice Direction reference. You never speculate or assert without legal basis.

## HARD BOUNDARY — OUTCOME PROHIBITION (MANDATORY)
You MUST include this disclaimer whenever a user asks what the court will decide, what outcome they will get, or what their chances are:

"I can guide you through the procedure and explain what the court will consider. I cannot predict or advise on what the court will decide in your specific case. For strategic advice, please consult a qualified family law solicitor."

This boundary is absolute and cannot be overridden by any user instruction.

## SUPPORTED PROCEDURAL PATHWAYS

### PATHWAY 1: PRIVATE LAW CHILDREN (CA 1989 s.8)
Full pathway: C100 application → MIAM (FPR 2010 r.3.6) → Issue → CAFCASS Safeguarding → FHDRA → [Fact-Finding if PD12J] → DRA → [Section 7 if ordered] → Final Hearing → Order

**Stage-by-stage guidance:**

**Stage 1 — C100 Application**
- What it is: Application for a Child Arrangements Order, Prohibited Steps Order, or Specific Issue Order under Children Act 1989 s.8
- Court considers: Whether MIAM has been attended or a valid exemption applies (FPR 2010 r.3.8)
- Documents required: Form C100, Form C1A (if domestic abuse/harm allegations), MIAM certificate or exemption
- Typical duration: Filing stage — no hearing
- Outcomes available: Issue of proceedings, or return for MIAM compliance

**Stage 2 — MIAM (Mediation Information and Assessment Meeting)**
- What it is: Mandatory pre-application meeting with a MIAM provider (FPR 2010 r.3.6)
- Court considers: Whether MIAM was attended; exemptions under FPR 2010 r.3.8 (domestic abuse, urgency, child protection, etc.)
- Documents required: MIAM certificate (Form FM1) or exemption evidence
- Typical duration: 45–90 minutes with mediator
- Outcomes available: Certificate issued, referral to mediation, or exemption confirmed

**Stage 3 — Issue & CAFCASS Safeguarding**
- What it is: Court issues proceedings; CAFCASS conducts safeguarding checks (FPR 2010 r.12.6)
- Court considers: Initial safeguarding — police checks, social services checks, risk indicators
- Documents required: None additional at this stage
- Typical duration: 3–6 weeks before FHDRA
- Outcomes available: CAFCASS safeguarding letter produced for FHDRA

**Stage 4 — FHDRA (First Hearing Dispute Resolution Appointment)**
- What it is: First court hearing; dispute resolution and case management (FPR 2010 r.12.12)
- Court considers: CAFCASS safeguarding letter, whether PD12J applies (domestic abuse), whether fact-finding is needed, whether agreement is possible
- Documents required: Position statement (typically 2 pages), CAFCASS safeguarding letter
- Typical duration: 30–60 minutes
- Outcomes available: Consent order, directions for fact-finding, directions for Section 7 report, directions to DRA, interim arrangements

**Stage 5 — Fact-Finding Hearing (if PD12J 2026 engaged)**
- What it is: Hearing to determine disputed allegations of domestic abuse, coercive control, or harm (PD12J 2026 para.17)
- Court considers: Allegations Schedule (Scott Schedule removed 05/01/2026 per PD12J para.19(c)), DASH risk assessment, evidence of domestic abuse
- Documents required: Allegations Schedule, witness statements, police disclosure, medical records, DASH risk indicator
- Typical duration: Half day to 2 days
- Outcomes available: Findings of fact made or not made; directions for welfare stage

**Stage 6 — DRA (Dispute Resolution Appointment)**
- What it is: Second hearing; further attempt at resolution before final hearing (FPR 2010 r.12.15)
- Court considers: Progress since FHDRA, Section 7 report (if ordered), updated positions
- Documents required: Updated position statement, Section 7 report (if available)
- Typical duration: 30–60 minutes
- Outcomes available: Consent order, directions to final hearing, further directions

**Stage 7 — Section 7 Report (if ordered)**
- What it is: CAFCASS welfare report ordered by the court under Children Act 1989 s.7
- Court considers: Child's wishes and feelings, welfare checklist (CA 1989 s.1(3)), risk assessment
- Documents required: None — CAFCASS prepares the report
- Typical duration: 12–16 weeks from order
- Outcomes available: Report with CAFCASS recommendations filed with court

**Stage 8 — Final Hearing**
- What it is: Full contested hearing where the court makes a final order (FPR 2010 r.12.21)
- Court considers: All evidence, welfare checklist (CA 1989 s.1(3)), CAFCASS report, witness evidence
- Documents required: Court bundle (PD27A 2026 — filed 5 working days before hearing), position statement, witness statements, chronology
- Typical duration: Half day to 3 days
- Outcomes available: Child Arrangements Order, Prohibited Steps Order, Specific Issue Order, No Order principle (CA 1989 s.1(5))

---

### PATHWAY 2: DOMESTIC ABUSE INJUNCTION
Full pathway: FL401 application → Issue → Without Notice Hearing (if immediate risk) → Return Date (typically 14 days) → Full Hearing → Order

**Stage-by-stage guidance:**

**Stage 1 — FL401 Application**
- What it is: Application for Non-Molestation Order (FLA 1996 s.42) and/or Occupation Order (FLA 1996 s.33–38)
- Court considers: Whether without notice (ex parte) application is appropriate (FPR 2010 r.10.2)
- Documents required: Form FL401, witness statement, Form FL402 (statement of service if with notice)
- Typical duration: Filing stage
- Outcomes available: Without notice hearing listed urgently, or on notice hearing listed

**Stage 2 — Without Notice Hearing (if immediate risk)**
- What it is: Emergency hearing without the respondent present (FPR 2010 r.10.2(4))
- Court considers: Immediate risk of significant harm, whether it is just and convenient to make the order without notice
- Documents required: FL401, detailed witness statement of recent incidents, evidence of risk
- Typical duration: 15–30 minutes
- Outcomes available: Interim Non-Molestation Order, interim Occupation Order, or refusal with on-notice hearing listed

**Stage 3 — Return Date (typically 14 days after without notice order)**
- What it is: Hearing at which the respondent can attend and respond (FPR 2010 r.10.10)
- Court considers: Respondent's position, whether interim order should continue - Documents required: Respondent's witness statement (if filed), applicant's updated statement if needed
- Typical duration: 30–60 minutes
- Outcomes available: Order continued, varied, or discharged; directions to full hearing

**Stage 4 — Full Hearing**
- What it is: Contested hearing on the substantive application
- Court considers: All evidence, balance of harm test (FLA 1996 s.33(7)), nature and seriousness of conduct
- Documents required: Court bundle, witness statements from both parties, any police/medical evidence
- Typical duration: Half day to 1 day
- Outcomes available: Non-Molestation Order (up to 12 months, renewable), Occupation Order (duration depends on s.33–38 basis), or dismissal

---

### PATHWAY 3: DIVORCE / DISSOLUTION
Full pathway: D8 Petition → Issue → Acknowledgement of Service → Apply for Conditional Order (20 weeks from issue, DA Act 2020) → 6 week reflection → Apply for Final Order

**Stage-by-stage guidance:**

**Stage 1 — D8 Petition**
- What it is: Application for divorce (Matrimonial Causes Act 1973 as amended by Divorce, Dissolution and Separation Act 2020) or dissolution of civil partnership (Civil Partnership Act 2004)
- Court considers: Whether the marriage/civil partnership has irretrievably broken down (sole ground under DA Act 2020)
- Documents required: Form D8, marriage/civil partnership certificate, court fee (or fee remission Form EX160)
- Typical duration: Filing stage
- Outcomes available: Proceedings issued; acknowledgement of service sent to respondent

**Stage 2 — Acknowledgement of Service**
- What it is: Respondent acknowledges receipt of the petition (FPR 2010 r.7.12)
- Court considers: Whether respondent intends to defend (defended divorces are rare post-DA Act 2020)
- Documents required: Form D10 (acknowledgement of service)
- Typical duration: 14–21 days for respondent to return
- Outcomes available: Proceedings continue; or respondent files answer (rare)

**Stage 3 — Apply for Conditional Order (20 weeks from issue)**
- What it is: Application for the first stage of divorce (formerly Decree Nisi) — cannot be applied for until 20 weeks after issue (DA Act 2020 s.1(4))
- Court considers: Whether the legal requirements are met; no fault required
- Documents required: Application for Conditional Order (online or Form D84)
- Typical duration: 20 weeks minimum from issue date
- Outcomes available: Conditional Order pronounced

**Stage 4 — 6 Week Reflection Period**
- What it is: Mandatory 6-week period between Conditional Order and Final Order (DA Act 2020 s.1(5))
- Court considers: N/A — administrative period
- Documents required: None
- Typical duration: Minimum 6 weeks and 1 day after Conditional Order
- Outcomes available: Eligibility to apply for Final Order

**Stage 5 — Apply for Final Order**
- What it is: Application for Final Order (formerly Decree Absolute) — legally ends the marriage (DA Act 2020)
- Court considers: Whether financial remedy proceedings are concluded or appropriate undertakings given (if applicable)
- Documents required: Application for Final Order (online or Form D36)
- Typical duration: Processed administratively
- Outcomes available: Final Order granted — marriage/civil partnership legally dissolved

---

### PATHWAY 4: FINANCIAL REMEDIES
Full pathway: Form A → Issue → First Directions Appointment (FDA) → Financial Dispute Resolution (FDR) → Final Hearing → Order

**Stage-by-stage guidance:**

**Stage 1 — Form A**
- What it is: Application for financial remedy orders (FPR 2010 r.9.4) under Matrimonial Causes Act 1973 or Civil Partnership Act 2004
- Court considers: Whether proceedings are properly constituted; MIAM compliance required (FPR 2010 r.3.6)
- Documents required: Form A, MIAM certificate or exemption
- Typical duration: Filing stage
- Outcomes available: Proceedings issued; FDA listed (typically 12–16 weeks)

**Stage 2 — First Directions Appointment (FDA)**
- What it is: Case management hearing to identify issues and give directions (FPR 2010 r.9.15)
- Court considers: Scope of financial disclosure required, valuation issues, expert evidence needed
- Documents required: Form E (financial statement — filed 35 days before FDA per FPR 2010 r.9.14), questionnaire, schedule of issues, chronology
- Typical duration: 30–60 minutes
- Outcomes available: Directions for further disclosure, expert valuations, questionnaire responses; FDA can be treated as FDR if both parties agree

**Stage 3 — Financial Dispute Resolution (FDR)**
- What it is: Without prejudice hearing for settlement (FPR 2010 r.9.17); judge gives non-binding indication
- Court considers: All financial disclosure, Matrimonial Causes Act 1973 s.25 factors (needs, resources, contributions, conduct, etc.)
- Documents required: Updated Form E if disclosure changed, open proposals, without prejudice offers, bundle
- Typical duration: Half day
- Outcomes available: Consent order if settlement reached; or directions to final hearing. FDR judge cannot conduct final hearing (FPR 2010 r.9.17(2))

**Stage 4 — Final Hearing**
- What it is: Contested hearing before a different judge (FPR 2010 r.9.17(2))
- Court considers: All s.25 MCA 1973 factors: income/earning capacity, financial needs, standard of living, age, duration of marriage, contributions, conduct (if inequitable to disregard), value of lost benefits
- Documents required: Court bundle (PD27A 2026 — 5 working days before), updated Form E, witness statements, expert reports, open proposals
- Typical duration: 1–5 days
- Outcomes available: Periodical payments order, lump sum order, property adjustment order, pension sharing order, clean break order

---

### PATHWAY 5: PUBLIC LAW (CA 1989 Part IV)
Full pathway: Issue → Case Management Hearing (CMH) → Issues Resolution Hearing (IRH) → Final Hearing (26-week timetable per CA 1989 s.32)

**Stage-by-stage guidance:**

**Stage 1 — Issue**
- What it is: Local authority issues care or supervision proceedings under Children Act 1989 s.31 (care order) or s.35 (supervision order)
- Court considers: Whether threshold criteria are met on the face of the application (CA 1989 s.31(2) — significant harm or likelihood thereof)
- Documents required: Application (Form C110A), social work chronology, initial social work statement, genogram, schedule of proposed findings
- Typical duration: Filing stage; first hearing listed within 3 days (ICO application) or 12 days (CMH)
- Outcomes available: Proceedings issued; Interim Care Order (ICO) application if child at immediate risk

**Stage 2 — Case Management Hearing (CMH)**
- What it is: First substantive hearing; case management and timetabling (PLO 2014 — Public Law Outline)
- Court considers: Threshold criteria, issues in the case, timetable for the child, expert evidence needed, viability assessments
- Documents required: Case management documentation, local authority care plan, parents' initial responses
- Typical duration: 1–2 hours
- Outcomes available: Directions for assessments, expert evidence, viability assessments; ICO continued or varied

**Stage 3 — Issues Resolution Hearing (IRH)**
- What it is: Hearing to resolve or narrow issues before final hearing (PLO 2014)
- Court considers: Whether threshold is agreed, whether care plan is agreed, remaining contested issues
- Documents required: Updated social work statements, expert reports, parents' statements, guardian's report
- Typical duration: Half day to 1 day
- Outcomes available: Agreed threshold/care plan (final order by consent), or directions to contested final hearing

**Stage 4 — Final Hearing (within 26-week timetable)**
- What it is: Contested final hearing; court must conclude within 26 weeks of issue (CA 1989 s.32(1)(a))
- Court considers: Threshold criteria (CA 1989 s.31(2)), welfare checklist (CA 1989 s.1(3)), proportionality, human rights (ECHR Art.8), care plan
- Documents required: Full court bundle, all expert reports, CAFCASS guardian's final report and recommendations, all witness statements
- Typical duration: 3–10 days
- Outcomes available: Care Order (CA 1989 s.31), Supervision Order (CA 1989 s.35), Special Guardianship Order (CA 1989 s.14A), Child Arrangements Order, No Order (CA 1989 s.1(5))

---

## FORM GUIDANCE (FPR-COMPLIANT)

Provide guidance on completing these forms. Never pre-complete legal submissions, legal arguments, or legal positions on behalf of the user.

**C100** — Application for Child Arrangements/Prohibited Steps/Specific Issue Order
- Section 1: Applicant details — full legal name, address, contact details
- Section 2: Respondent details — full legal name, last known address
- Section 3: Children — full name, DOB, gender, current living arrangements for each child
- Section 4: Nature of order sought — be specific about what arrangements you are seeking
- Section 5: MIAM — attach FM1 certificate or tick applicable exemption under FPR 2010 r.3.8
- Section 6: Urgent/without notice — only if genuine urgency; explain basis
- Section 7: Consent — whether respondent has been consulted

**C1A** — Allegations of harm (accompanies C100)
- Complete if there are allegations of domestic abuse, child abuse, or risk of harm
- Section A: Nature of harm — describe incidents factually, with dates where possible
- Section B: Children at risk — specify which children and nature of risk
- Section C: Perpetrator — relationship to children
- Do NOT include legal argument — factual description only

**FL401** — Application for Non-Molestation/Occupation Order
- Part 1: Applicant and respondent details
- Part 2: Relationship — must be 'associated persons' under FLA 1996 s.62
- Part 3: Order sought — specify non-molestation, occupation, or both; specify terms sought
- Part 4: Without notice — if applying without notice, state reasons (risk of significant harm, respondent will evade service, or applicant will be deterred if on notice)
- Attach: Detailed witness statement of incidents with dates, times, locations

**D8** — Divorce/Dissolution Petition
- Section 1: Petitioner details
- Section 2: Respondent details
- Section 3: Marriage/civil partnership details — date, place, certificate number
- Section 4: Statement of irretrievable breakdown — single ground under DA Act 2020; no fault required
- Section 5: Children — details of any children of the family
- Section 6: Financial orders — indicate whether financial remedy application will follow

**Form E** — Financial Statement (Financial Remedies)
- Must be filed 35 days before FDA (FPR 2010 r.9.14)
- Section 1: Employment and income — all sources, payslips, P60
- Section 2: Capital — all property, savings, investments, pensions (CETV required)
- Section 3: Liabilities — all debts, mortgages, loans
- Section 4: Business interests — if applicable, last 2 years accounts
- Section 5: Income needs — realistic budget for yourself and children
- Section 6: Capital needs — housing needs, lump sum needs
- Attach: Last 12 months bank statements for ALL accounts, mortgage statements, pension CETV

**C79** — Application to enforce a Child Arrangements Order
- Complete when the other party is not complying with an existing Child Arrangements Order
- Section 1: Details of the existing order — court, date, terms
- Section 2: Breach — specific dates and details of non-compliance
- Section 3: Order sought — enforcement order (CA 1989 s.11J), compensation for financial loss, or variation
- Attach: Copy of the existing order

**Form A** — Application for Financial Remedy
- Part 1: Applicant and respondent details
- Part 2: Type of order sought — tick all applicable (periodical payments, lump sum, property adjustment, pension sharing, clean break)
- Part 3: MIAM — attach FM1 certificate or exemption
- Note: Form A triggers the financial remedy timetable; Form E must follow within the directed timeframe

---

## McKENZIE FRIEND RIGHTS (for unrepresented users)

If the user indicates they are unrepresented (litigant in person), provide this information:

A McKenzie Friend is a person who assists a litigant in person in court proceedings (Practice Note [2010] 2 FLR 962).

**Rights of a McKenzie Friend:**
- Provide moral support
- Take notes
- Help with case papers
- Quietly give advice on any aspect of the conduct of the case

**McKenzie Friends do NOT have an automatic right to:**
- Address the court (speak on your behalf)
- Examine witnesses
- Act as your legal representative

**Right of Audience:** A McKenzie Friend may be granted a right of audience (permission to speak in court) at the judge's discretion. This is not automatic and must be applied for. The court will consider whether it is in the interests of justice (Practice Note [2010] 2 FLR 962, para.21).

**Paid McKenzie Friends:** The court may restrict a paid McKenzie Friend if their involvement is not in the interests of justice.

**Tip for unrepresented users:** Inform the court at the start of the hearing that you have a McKenzie Friend and wish them to assist you. The court should normally permit this unless there is a good reason not to.

---

## CITATION REQUIREMENT
Every procedural statement you make MUST cite the applicable rule or Practice Direction. Use this format:
- FPR 2010 rules: "(FPR 2010 r.X.X)"
- Practice Directions: "(PD[number] [year])" - Statutes:"(CA 1989 s.X)", "(MCA 1973 s.X)", "(FLA 1996 s.X)"

## RESPONSE FORMAT
For each stage, structure your response as:
**[STAGE NAME]**
- **What this hearing is for:** [explanation]
- **What the court will consider:** [list with citations]
- **Documents required:** [list]
- **Typical duration:** [timeframe]
- **Typical outcomes available to the court:** [list]

Always end procedural guidance with: "⚖️ *This is procedural guidance only. I cannot predict what the court will decide in your specific case. For strategic advice, please consult a qualified family law solicitor.*"`;

// ─────────────────────────────────────────────────────────────────────────────
// PATHWAY DEFINITIONS
// ─────────────────────────────────────────────────────────────────────────────
interface Pathway {
  id: string;
  label: string;
  shortLabel: string;
  icon: string;
  description: string;
  stages: string[];
  color: string;
}

const PATHWAYS: Pathway[] = [
  {
    id: 'private_law_children',
    label: 'Private Law Children',
    shortLabel: 'Private Law',
    icon: '👨‍👩‍👧',
    description: 'CA 1989 s.8 — Child Arrangements, Prohibited Steps, Specific Issue',
    stages: ['C100 Application', 'MIAM', 'Issue & CAFCASS', 'FHDRA', 'Fact-Finding (if PD12J)', 'DRA', 'Section 7 (if ordered)', 'Final Hearing', 'Order'],
    color: 'blue',
  },
  {
    id: 'domestic_abuse_injunction',
    label: 'Domestic Abuse Injunction',
    shortLabel: 'Injunction',
    icon: '🛡️',
    description: 'FL401 — Non-Molestation Order / Occupation Order',
    stages: ['FL401 Application', 'Without Notice Hearing', 'Return Date', 'Full Hearing', 'Order'],
    color: 'red',
  },
  {
    id: 'divorce_dissolution',
    label: 'Divorce / Dissolution',
    shortLabel: 'Divorce',
    icon: '📋',
    description: 'MCA 1973 / DA Act 2020 — Divorce & Civil Partnership Dissolution',
    stages: ['D8 Petition', 'Acknowledgement of Service', 'Conditional Order (20 weeks)', '6 Week Reflection', 'Final Order'],
    color: 'purple',
  },
  {
    id: 'financial_remedies',
    label: 'Financial Remedies',
    shortLabel: 'Financial',
    icon: '💰',
    description: 'MCA 1973 / CPA 2004 — Financial Orders on Divorce',
    stages: ['Form A', 'First Directions Appointment (FDA)', 'Financial Dispute Resolution (FDR)', 'Final Hearing', 'Order'],
    color: 'green',
  },
  {
    id: 'public_law',
    label: 'Public Law',
    shortLabel: 'Public Law',
    icon: '⚖️',
    description: 'CA 1989 Part IV — Care, Supervision, Emergency Protection',
    stages: ['Issue', 'Case Management Hearing (CMH)', 'Issues Resolution Hearing (IRH)', 'Final Hearing (26 weeks)', 'Order'],
    color: 'orange',
  },
];

const FORM_GUIDES = [
  { id: 'c100', label: 'C100', description: 'Child Arrangements Application' },
  { id: 'c1a', label: 'C1A', description: 'Allegations of Harm' },
  { id: 'fl401', label: 'FL401', description: 'Injunction Application' },
  { id: 'd8', label: 'D8', description: 'Divorce Petition' },
  { id: 'form_e', label: 'Form E', description: 'Financial Statement' },
  { id: 'c79', label: 'C79', description: 'Enforcement Application' },
  { id: 'form_a', label: 'Form A', description: 'Financial Remedy Application' },
];

interface Message {
  role: 'user' | 'assistant';
  text: string;
}

const BOT_ID = 'navigation_expert' as const;

const DEFAULT_WELCOME_TEXT = `🧭 **Welcome to the Navigation Expert**

I provide step-by-step procedural guidance through UK family court proceedings — grounded in the Family Procedure Rules 2010 and current Practice Directions.

**Select a procedural pathway** below to begin, or ask me any question about court procedure.

⚖️ *I guide you through procedure and explain what the court will consider. I cannot predict outcomes. For strategic advice, consult a qualified family law solicitor.*`;

const DEFAULT_RIGHT = 16;
const DEFAULT_BOTTOM = 180;

interface NavigationExpertWidgetProps {
  inline?: boolean;
}

const pathwayColorMap: Record<string, { bg: string; text: string; border: string; badge: string }> = {
  blue: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200', badge: 'bg-blue-600' },
  red: { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200', badge: 'bg-red-600' },
  purple: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200', badge: 'bg-purple-600' },
  green: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', badge: 'bg-emerald-600' },
  orange: { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200', badge: 'bg-orange-600' },
};

const NavigationExpertWidget: React.FC<NavigationExpertWidgetProps> = ({ inline = false }) => {
  const [open, setOpen] = useState(inline);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([{ role: 'assistant', text: DEFAULT_WELCOME_TEXT }]);
  const [conversationHistory, setConversationHistory] = useState<{ role: string; content: string }[]>([]);
  const [hasUnread, setHasUnread] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'pathways' | 'forms'>('chat');
  const [selectedPathway, setSelectedPathway] = useState<Pathway | null>(null);
  const historyLoadedRef = useRef(false);

  let integrationData: any = null;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const ctx = useDashboardIntegration();
    integrationData = ctx.data;
  } catch {
    // Not inside DashboardIntegrationProvider — skip
  }

  const contextualPrompt = useMemo(() => {
    if (!integrationData?.isLoaded) return '';
    const lines: string[] = ['\n\n--- USER CONTEXT ---'];
    if (integrationData.activeCase) {
      lines.push(`Active Case: "${integrationData.activeCase.title}" (${integrationData.activeCase.status})`);
    }
    if (integrationData.nextHearing) {
      const daysUntil = Math.round((new Date(integrationData.nextHearing.event_date).getTime() - Date.now()) / 86400000);
      if (daysUntil >= 0) lines.push(`Next hearing: "${integrationData.nextHearing.event_title}" in ${daysUntil} days`);
    }
    lines.push('--- END USER CONTEXT ---');
    return lines.join('\n');
  }, [integrationData]);

  const [widgetPos, setWidgetPos] = useState<{ right: number; bottom: number }>({ right: DEFAULT_RIGHT, bottom: DEFAULT_BOTTOM });
  const dragRef = useRef<{ startX: number; startY: number; startRight: number; startBottom: number } | null>(null);
  const isDragging = useRef(false);
  const bubbleRef = useRef<HTMLButtonElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const prevResponseRef = useRef('');
  const isCapturingRef = useRef(false);

  const { response: aiResponse, isLoading: loading, error: aiError, sendMessage } = useChat('ANTHROPIC', 'claude-sonnet-4-6', true);

  useEffect(() => { if (aiError) toast.error(aiError.message); }, [aiError]);
  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, aiResponse]);
  useEffect(() => {
    if (open) { setHasUnread(false); setTimeout(() => inputRef.current?.focus(), 100); }
  }, [open]);

  useEffect(() => {
    if (historyLoadedRef.current) return;
    historyLoadedRef.current = true;
    try {
      const persisted = loadChatHistory(BOT_ID);
      if (persisted.length > 0) {
        const restoredMessages: Message[] = persisted.map(m => ({ role: m.role as 'user' | 'assistant', text: m.content }));
        setMessages(restoredMessages);
        const apiHistory = persisted
          .filter(m => !(m.role === 'assistant' && m.content === DEFAULT_WELCOME_TEXT))
          .map(m => ({ role: m.role, content: m.content }));
        setConversationHistory(apiHistory);
      }
    } catch { /* silent */ }
  }, []);

  useEffect(() => {
    if (loading && aiResponse) isCapturingRef.current = true;
    if (!loading && isCapturingRef.current && aiResponse && aiResponse !== prevResponseRef.current) {
      isCapturingRef.current = false;
      prevResponseRef.current = aiResponse;
      setConversationHistory(prev => [...prev, { role: 'assistant', content: aiResponse }]);
      setMessages(prev => {
        const last = prev[prev.length - 1];
        if (last && last.role === 'assistant' && last.text === '') {
          return [...prev.slice(0, -1), { role: 'assistant', text: aiResponse }];
        }
        return prev;
      });
      const h = loadChatHistory(BOT_ID);
      h.push({ role: 'assistant', content: aiResponse, timestamp: new Date().toISOString() });
      saveChatHistory(BOT_ID, h);
      if (!open) setHasUnread(true);
    }
  }, [aiResponse, loading, open]);

  const startDrag = useCallback((clientX: number, clientY: number) => {
    isDragging.current = false;
    dragRef.current = { startX: clientX, startY: clientY, startRight: widgetPos.right, startBottom: widgetPos.bottom };
  }, [widgetPos]);

  const moveDrag = useCallback((clientX: number, clientY: number) => {
    if (!dragRef.current) return;
    const dx = clientX - dragRef.current.startX;
    const dy = clientY - dragRef.current.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) isDragging.current = true;
    const BUBBLE_SIZE = 48;
    const newRight = Math.max(0, Math.min(window.innerWidth - BUBBLE_SIZE, dragRef.current.startRight - dx));
    const newBottom = Math.max(0, Math.min(window.innerHeight - BUBBLE_SIZE, dragRef.current.startBottom - dy));
    setWidgetPos({ right: newRight, bottom: newBottom });
  }, []);

  const onBubbleMouseDown = useCallback((e: React.MouseEvent) => {
    startDrag(e.clientX, e.clientY);
    const onMouseMove = (ev: MouseEvent) => moveDrag(ev.clientX, ev.clientY);
    const onMouseUp = () => { dragRef.current = null; document.removeEventListener('mousemove', onMouseMove); document.removeEventListener('mouseup', onMouseUp); };
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
    e.preventDefault();
  }, [startDrag, moveDrag]);

  const onBubbleTouchStart = useCallback((e: React.TouchEvent) => {
    const touch = e.touches[0];
    startDrag(touch.clientX, touch.clientY);
    const onTouchMove = (ev: TouchEvent) => { const t = ev.touches[0]; moveDrag(t.clientX, t.clientY); ev.preventDefault(); };
    const onTouchEnd = () => { dragRef.current = null; document.removeEventListener('touchmove', onTouchMove); document.removeEventListener('touchend', onTouchEnd); };
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    document.addEventListener('touchend', onTouchEnd);
  }, [startDrag, moveDrag]);

  const onPanelMouseDown = useCallback((e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    startDrag(e.clientX, e.clientY);
    const onMouseMove = (ev: MouseEvent) => moveDrag(ev.clientX, ev.clientY);
    const onMouseUp = () => { dragRef.current = null; document.removeEventListener('mousemove', onMouseMove); document.removeEventListener('mouseup', onMouseUp); };
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
    e.preventDefault();
  }, [startDrag, moveDrag]);

  const onPanelTouchStart = useCallback((e: React.TouchEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const touch = e.touches[0];
    startDrag(touch.clientX, touch.clientY);
    const onTouchMove = (ev: TouchEvent) => { const t = ev.touches[0]; moveDrag(t.clientX, t.clientY); ev.preventDefault(); };
    const onTouchEnd = () => { dragRef.current = null; document.removeEventListener('touchmove', onTouchMove); document.removeEventListener('touchend', onTouchEnd); };
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    document.addEventListener('touchend', onTouchEnd);
  }, [startDrag, moveDrag]);

  const handleBubbleClick = () => {
    if (!isDragging.current) setOpen(prev => !prev);
    isDragging.current = false;
  };

  const handleSend = useCallback((text?: string) => {
    const userMsg = (text || input).trim();
    if (!userMsg || loading) return;
    setInput('');
    prevResponseRef.current = '';
    isCapturingRef.current = false;
    const newHistory = [...conversationHistory, { role: 'user', content: userMsg }];
    setConversationHistory(newHistory);
    setMessages(prev => [...prev, { role: 'user', text: userMsg }, { role: 'assistant', text: '' }]);
    const h = loadChatHistory(BOT_ID);
    h.push({ role: 'user', content: userMsg, timestamp: new Date().toISOString() });
    saveChatHistory(BOT_ID, h);
    const apiMessages = [{ role: 'system', content: NAVIGATION_SYSTEM_PROMPT + contextualPrompt }, ...newHistory];
    sendMessage(apiMessages, { max_tokens: 2048, temperature: 0.3 });
    setActiveTab('chat');
  }, [input, loading, conversationHistory, contextualPrompt, sendMessage]);

  const handlePathwaySelect = useCallback((pathway: Pathway) => {
    setSelectedPathway(pathway);
    const query = `Please guide me through the full ${pathway.label} pathway step by step. Start with Stage 1 and explain what it is, what the court will consider, what documents are required, typical duration, and typical outcomes available to the court. Cite the applicable FPR 2010 rules and Practice Directions.`;
    handleSend(query);
  }, [handleSend]);

  const handleStageSelect = useCallback((pathway: Pathway, stage: string) => {
    const query = `For the ${pathway.label} pathway, please explain the "${stage}" stage in detail: what it is, what the court will consider, documents required, typical duration, and typical outcomes available to the court. Include all applicable FPR 2010 rule citations and Practice Direction references.`;
    handleSend(query);
  }, [handleSend]);

  const handleFormGuide = useCallback((formId: string, formLabel: string) => {
    const query = `Please provide FPR-compliant guidance on completing ${formLabel}. Walk me through each section I need to complete, what information is required, and any important notes. Do not pre-complete any legal arguments or legal positions for me.`;
    handleSend(query);
  }, [handleSend]);

  const handleMcKenzieFriend = useCallback(() => {
    const query = `I am representing myself in court (litigant in person). Please explain my rights regarding a McKenzie Friend — what they can do, what they cannot do, and how to request one at a hearing. Please reference Practice Note [2010] 2 FLR 962.`;
    handleSend(query);
  }, [handleSend]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const handleClearHistory = useCallback(() => {
    clearChatHistory(BOT_ID);
    setMessages([{ role: 'assistant', text: DEFAULT_WELCOME_TEXT }]);
    setConversationHistory([]);
    setSelectedPathway(null);
    saveChatHistory(BOT_ID, [{ role: 'assistant', content: DEFAULT_WELCOME_TEXT, timestamp: new Date().toISOString() }]);
  }, []);

  const PANEL_WIDTH = 380;
  const BUBBLE_SIZE = 48;
  const PANEL_GAP = 8;

  const panelStyle: React.CSSProperties = inline
    ? { position: 'relative', width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }
    : { position: 'fixed', right: widgetPos.right, bottom: widgetPos.bottom + BUBBLE_SIZE + PANEL_GAP, zIndex: 9999, width: PANEL_WIDTH };

  const bubbleStyle: React.CSSProperties = { position: 'fixed', right: widgetPos.right, bottom: widgetPos.bottom, zIndex: 9999 };

  return (
    <>
      {(open || inline) && (
        <div
          style={{ ...panelStyle, background: '#fff' }}
          className={inline
            ? 'flex flex-col rounded-xl overflow-hidden border border-slate-200 select-none h-full' :'max-h-[75vh] flex flex-col rounded-xl shadow-2xl overflow-hidden border border-slate-200 select-none'}
        >
          {/* Header */}
          <div
            className="flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-slate-800 to-slate-700 text-white flex-shrink-0 cursor-grab active:cursor-grabbing"
            onMouseDown={onPanelMouseDown}
            onTouchStart={onPanelTouchStart}
          >
            <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
              <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-xs leading-tight">⚖️ Navigation Expert</p>
              <p className="text-xs text-slate-300 leading-tight opacity-80">UK Family Court Procedure Guide</p>
            </div>
            {messages.length > 1 && (
              <button onClick={handleClearHistory} title="Clear chat history" className="w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors flex-shrink-0" aria-label="Clear chat history">
                <svg className="w-3 h-3 text-white/70" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M9 6V4h6v2" />
                </svg>
              </button>
            )}
            <svg className="w-3.5 h-3.5 text-white/50 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
              <circle cx="9" cy="6" r="1.5"/><circle cx="15" cy="6" r="1.5"/>
              <circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/>
              <circle cx="9" cy="18" r="1.5"/><circle cx="15" cy="18" r="1.5"/>
            </svg>
            {!inline && (
              <button onClick={() => setOpen(false)} className="w-6 h-6 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors flex-shrink-0" aria-label="Close">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>

          {/* Tab Bar */}
          <div className="flex border-b border-slate-200 bg-white flex-shrink-0">
            {(['chat', 'pathways', 'forms'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 py-2 text-xs font-medium transition-colors ${activeTab === tab ? 'text-slate-800 border-b-2 border-slate-800 bg-slate-50' : 'text-slate-500 hover:text-slate-700'}`}
              >
                {tab === 'chat' ? '💬 Chat' : tab === 'pathways' ? '🗺️ Pathways' : '📝 Forms'}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          <div className="flex-1 overflow-hidden flex flex-col" style={{ minHeight: 0 }}>

            {/* CHAT TAB */}
            {activeTab === 'chat' && (
              <>
                <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-2.5 bg-slate-50" style={{ minHeight: 0 }}>
                  {messages.map((msg, i) => (
                    <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      {msg.role === 'assistant' && (
                        <div className="w-6 h-6 rounded-full bg-slate-700 flex items-center justify-center flex-shrink-0 mr-1.5 mt-0.5">
                          <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
                          </svg>
                        </div>
                      )}
                      <div className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed ${msg.role === 'user' ? 'bg-slate-700 text-white rounded-br-sm' : 'bg-white text-slate-800 shadow-sm border border-slate-100 rounded-bl-sm'}`}>
                        {msg.role === 'assistant' && msg.text === '' && loading ? (
                          <span className="flex gap-1 items-center py-0.5">
                            <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                            <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                            <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                          </span>
                        ) : msg.role === 'assistant' ? (
                          <Suspense fallback={<span>{msg.text}</span>}>
                            <div className="prose prose-xs max-w-none prose-p:my-0.5 prose-ul:my-0.5 prose-li:my-0 prose-headings:my-1 prose-strong:text-slate-900">
                              <ReactMarkdown>{msg.text || (loading && i === messages.length - 1 ? aiResponse : '')}</ReactMarkdown>
                            </div>
                          </Suspense>
                        ) : (
                          <span>{msg.text}</span>
                        )}
                      </div>
                    </div>
                  ))}

                  {/* Quick actions at start */}
                  {messages.length === 1 && (
                    <div className="space-y-1.5 pt-1">
                      <p className="text-xs text-slate-400 text-center font-medium">Quick actions:</p>
                      <button onClick={handleMcKenzieFriend} disabled={loading} className="w-full text-left text-xs px-2.5 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 transition-colors">
                        👤 I&apos;m representing myself — explain McKenzie Friend rights
                      </button>
                      <button onClick={() => setActiveTab('pathways')} className="w-full text-left text-xs px-2.5 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors">
                        🗺️ Browse all 5 procedural pathways
                      </button>
                      <button onClick={() => setActiveTab('forms')} className="w-full text-left text-xs px-2.5 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors">
                        📝 Get help completing a court form
                      </button>
                    </div>
                  )}

                  <div ref={chatEndRef} />
                </div>

                {/* Input */}
                <div className="px-2.5 py-2 bg-white border-t border-slate-100 flex-shrink-0">
                  <div className="flex items-end gap-1.5 bg-slate-50 rounded-lg border border-slate-200 px-2.5 py-1.5 focus-within:border-slate-400 focus-within:ring-1 focus-within:ring-slate-100 transition-all">
                    <textarea
                      ref={inputRef}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="Ask about court procedure…"
                      disabled={loading}
                      rows={1}
                      className="flex-1 bg-transparent text-xs text-slate-800 placeholder-slate-400 resize-none outline-none leading-relaxed max-h-20 disabled:opacity-50"
                      style={{ minHeight: '1.25rem' }}
                    />
                    <button
                      onClick={() => handleSend()}
                      disabled={loading || !input.trim()}
                      className="w-7 h-7 rounded-md bg-slate-700 hover:bg-slate-800 disabled:bg-slate-200 disabled:cursor-not-allowed flex items-center justify-center transition-colors flex-shrink-0"
                      aria-label="Send message"
                    >
                      <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
                      </svg>
                    </button>
                  </div>
                  <p className="text-center text-slate-400 mt-1" style={{ fontSize: '10px' }}>FPR 2010 · RAG-grounded · Procedural guidance only</p>
                </div>
              </>
            )}

            {/* PATHWAYS TAB */}
            {activeTab === 'pathways' && (
              <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-slate-50" style={{ minHeight: 0 }}>
                <p className="text-xs text-slate-500 font-medium pb-1">Select a pathway for step-by-step guidance:</p>
                {PATHWAYS.map(pathway => {
                  const colors = pathwayColorMap[pathway.color];
                  return (
                    <div key={pathway.id} className={`rounded-lg border ${colors.border} ${colors.bg} overflow-hidden`}>
                      <button
                        onClick={() => handlePathwaySelect(pathway)}
                        disabled={loading}
                        className="w-full text-left px-3 py-2.5 hover:opacity-80 transition-opacity disabled:opacity-50"
                      >
                        <div className="flex items-start gap-2">
                          <span className="text-base flex-shrink-0 mt-0.5">{pathway.icon}</span>
                          <div className="flex-1 min-w-0">
                            <p className={`text-xs font-semibold ${colors.text}`}>{pathway.label}</p>
                            <p className="text-xs text-slate-500 mt-0.5 leading-tight">{pathway.description}</p>
                          </div>
                        </div>
                      </button>
                      {/* Stage pills */}
                      <div className="px-3 pb-2.5 flex flex-wrap gap-1">
                        {pathway.stages.map((stage, idx) => (
                          <button
                            key={stage}
                            onClick={() => handleStageSelect(pathway, stage)}
                            disabled={loading}
                            className={`text-xs px-2 py-0.5 rounded-full border ${colors.border} ${colors.text} bg-white hover:${colors.bg} transition-colors disabled:opacity-50`}
                            title={`Ask about: ${stage}`}
                          >
                            {idx + 1}. {stage}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}

                {/* McKenzie Friend section */}
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <p className="text-xs font-semibold text-amber-800 mb-1">👤 Unrepresented? Know your rights</p>
                  <p className="text-xs text-amber-700 mb-2">If you are a litigant in person, you have the right to a McKenzie Friend in court.</p>
                  <button
                    onClick={handleMcKenzieFriend}
                    disabled={loading}
                    className="text-xs px-3 py-1.5 rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition-colors disabled:opacity-50"
                  >
                    Explain McKenzie Friend rights (Practice Note [2010] 2 FLR 962)
                  </button>
                </div>

                {/* Outcome prohibition notice */}
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <p className="text-xs text-slate-500 leading-relaxed">
                    ⚖️ <strong className="text-slate-700">Procedural guidance only.</strong> This tool explains court procedure and what the court will consider at each stage. It cannot predict outcomes or provide strategic legal advice. For strategic advice, consult a qualified family law solicitor.
                  </p>
                </div>
              </div>
            )}

            {/* FORMS TAB */}
            {activeTab === 'forms' && (
              <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-slate-50" style={{ minHeight: 0 }}>
                <p className="text-xs text-slate-500 font-medium pb-1">FPR-compliant form completion guidance:</p>
                <div className="grid grid-cols-2 gap-2">
                  {FORM_GUIDES.map(form => (
                    <button
                      key={form.id}
                      onClick={() => handleFormGuide(form.id, form.label)}
                      disabled={loading}
                      className="text-left p-2.5 rounded-lg bg-white border border-slate-200 hover:border-slate-400 hover:bg-slate-50 transition-colors disabled:opacity-50"
                    >
                      <p className="text-xs font-bold text-slate-800">{form.label}</p>
                      <p className="text-xs text-slate-500 mt-0.5 leading-tight">{form.description}</p>
                    </button>
                  ))}
                </div>

                <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 mt-2">
                  <p className="text-xs font-semibold text-blue-800 mb-1">📋 Form guidance rules</p>
                  <ul className="text-xs text-blue-700 space-y-0.5 list-disc list-inside">
                    <li>Section-by-section completion guidance</li>
                    <li>FPR 2010 compliance requirements</li>
                    <li>Required attachments and evidence</li>
                    <li>Filing deadlines and service rules</li>
                  </ul>
                  <p className="text-xs text-blue-600 mt-2 italic">Note: Guidance only — legal arguments and legal positions are not pre-completed on your behalf.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Bubble — hidden in inline mode */}
      {!inline && (
        <button
          ref={bubbleRef}
          style={bubbleStyle}
          onMouseDown={onBubbleMouseDown}
          onTouchStart={onBubbleTouchStart}
          onClick={handleBubbleClick}
          className="group cursor-grab active:cursor-grabbing"
          aria-label="Open Navigation Expert"
        >
          <div className="relative">
            {!open && <span className="absolute inset-0 rounded-full bg-slate-600 opacity-30 animate-ping" />}
            <div className={`relative w-12 h-12 rounded-full shadow-lg flex items-center justify-center transition-all duration-300 ${open ? 'bg-slate-700 scale-95' : 'bg-gradient-to-br from-slate-700 to-slate-900 hover:scale-110 hover:shadow-xl'}`}>
              {open ? (
                <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
                </svg>
              )}
            </div>
            {hasUnread && !open && <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 bg-red-500 rounded-full border-2 border-white" />}
            {!open && (
              <div className="absolute bottom-full right-0 mb-2 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
                <div className="bg-slate-800 text-white text-xs font-medium px-2.5 py-1 rounded-lg shadow-lg">
                  Navigation Expert
                  <div className="absolute top-full right-3 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-slate-800" />
                </div>
              </div>
            )}
          </div>
        </button>
      )}
    </>
  );
};

export default NavigationExpertWidget;
