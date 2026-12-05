'use client';

/**
 * DashboardIntegrationContext
 * ─────────────────────────────
 * The unified data spine connecting all 18 dashboard tools.
 *
 * Every upload, log, date, cost, document, and outcome written by any tool
 * triggers a global refresh so every other tool sees the change immediately.
 *
 * Generates all 16 alert types across 4 priority levels and pushes them
 * to the alerts table for the Intelligence Bar to consume.
 *
 * Usage:
 *   const { data, refresh, refreshTool, badgeCounts } = useDashboardIntegration();
 */

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
  useMemo,
} from 'react';
import { createClient } from '@/lib/supabase/client';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface IntegrationCase {
  id: string;
  title: string;
  case_type: string | null;
  court_name: string | null;
  case_number: string | null;
  applicant_name: string | null;
  respondent_name: string | null;
  status: string;
  notes: string | null;
}

export interface IntegrationTimelineEvent {
  id: string;
  case_id: string;
  event_date: string;
  title: string;
  description: string | null;
  importance: string;
  has_evidence: boolean;
  created_at: string;
}

export interface IntegrationCourtDate {
  id: string;
  case_id: string | null;
  event_date: string;
  event_title: string;
  event_type: string | null;
  location: string | null;
  is_urgent: boolean;
}

export interface IntegrationFinanceEntry {
  id: string;
  case_id: string;
  entry_date: string;
  description: string;
  amount: number;
  entry_type: 'income' | 'expense';
  category: string | null;
  has_receipt: boolean;
}

export interface IntegrationCommunication {
  id: string;
  case_id: string;
  comm_date: string;
  channel: string;
  message: string;
  sentiment: string;
  is_flagged: boolean;
  created_at: string;
}

export interface IntegrationDocument {
  id: string;
  title: string;
  template_name: string | null;
  status: string;
  created_at: string;
  case_id?: string | null;
}

export interface IntegrationFiling {
  id: string;
  document_title: string;
  document_type: string;
  submission_date: string;
  court_name: string;
  hearing_date: string | null;
  response_status: string;
  case_number: string;
}

export interface IntegrationUploadedDoc {
  id: string;
  file_name: string;
  category: string | null;
  ai_summary: string | null;
  ai_document_type: string | null;
  ai_key_facts: string[] | null;
  ai_parties: string[] | null;
  ai_dates: string[] | null;
  ai_legal_significance: string | null;
  ai_processed_at: string | null;
  storage_path: string | null;
  created_at: string;
  case_id?: string | null;
}

export interface IntegrationVaultFile {
  id: string;
  file_name: string;
  category: string | null;
  description: string | null;
  mime_type: string | null;
  file_size: number | null;
  storage_path: string | null;
  created_at: string;
  case_id?: string | null;
}

export interface IntegrationOutcome {
  id: string;
  case_id: string;
  outcome_type: string;
  outcome_date: string | null;
  notes: string | null;
  created_at: string;
}

export interface IntegrationContactLog {
  id: string;
  case_id: string;
  contact_date: string;
  contact_type: string;
  child_name: string | null;
  location: string | null;
  mood: string | null;
  notes: string | null;
  sentiment: string;
}

/** Legacy alert type — kept for backward compat with any consumers */
export interface DashboardAlert {
  id: string;
  type: 'warning' | 'info' | 'urgent' | 'success';
  message: string;
  tool: string;
  toolId: string;
}

export interface IntegrationData {
  userId: string | null;
  activeCaseId: string | null;
  activeCase: IntegrationCase | null;
  allCases: IntegrationCase[];
  timelineEvents: IntegrationTimelineEvent[];
  courtDates: IntegrationCourtDate[];
  financeEntries: IntegrationFinanceEntry[];
  communications: IntegrationCommunication[];
  documents: IntegrationDocument[];
  filings: IntegrationFiling[];
  uploadedDocs: IntegrationUploadedDoc[];
  vaultFiles: IntegrationVaultFile[];
  outcomes: IntegrationOutcome[];
  contactLogs: IntegrationContactLog[];
  alerts: DashboardAlert[];
  // Computed summaries
  totalIncome: number;
  totalExpenses: number;
  netBalance: number;
  upcomingHearingsCount: number;
  nextHearing: IntegrationCourtDate | null;
  flaggedCommsCount: number;
  pendingFilingsCount: number;
  isLoaded: boolean;
  lastRefreshed: Date | null;
}

interface DashboardIntegrationContextValue {
  data: IntegrationData;
  isLoading: boolean;
  /** Badge counts per tool_id from alerts table */
  badgeCounts: Record<string, number>;
  /** Refresh all tool data */
  refresh: () => Promise<void>;
  /** Refresh a specific tool's data and trigger global re-render */
  refreshTool: (tool: string) => Promise<void>;
}

// ─── Defaults ─────────────────────────────────────────────────────────────────

const DEFAULT_DATA: IntegrationData = {
  userId: null,
  activeCaseId: null,
  activeCase: null,
  allCases: [],
  timelineEvents: [],
  courtDates: [],
  financeEntries: [],
  communications: [],
  documents: [],
  filings: [],
  uploadedDocs: [],
  vaultFiles: [],
  outcomes: [],
  contactLogs: [],
  alerts: [],
  totalIncome: 0,
  totalExpenses: 0,
  netBalance: 0,
  upcomingHearingsCount: 0,
  nextHearing: null,
  flaggedCommsCount: 0,
  pendingFilingsCount: 0,
  isLoaded: false,
  lastRefreshed: null,
};

// ─── Context ──────────────────────────────────────────────────────────────────

const DashboardIntegrationContext = createContext<DashboardIntegrationContextValue | null>(null);

// ─── Working days helper ──────────────────────────────────────────────────────

function workingDaysBetween(from: Date, to: Date): number {
  let count = 0;
  const cur = new Date(from);
  cur.setHours(0, 0, 0, 0);
  const end = new Date(to);
  end.setHours(0, 0, 0, 0);
  while (cur < end) {
    const day = cur.getDay();
    if (day !== 0 && day !== 6) count++;
    cur.setDate(cur.getDate() + 1);
  }
  return count;
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

// ─── Alert Generator — all 16 types across 4 priority levels ─────────────────

interface GeneratedAlert {
  alert_id: string;
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  alert_type: string;
  message: string;
  case_number?: string | null;
  days_remaining?: number | null;
  tool_id: string;
  tool_name: string;
  record_id?: string | null;
  due_date?: string | null;
  case_id?: string | null;
  metadata?: Record<string, unknown>;
}

function generateStructuredAlerts(
  data: Omit<IntegrationData, 'alerts'>,
  hearingPrepAlerts: Array<{
    checklist_id: string;
    hearing_id: string;
    hearing_type: string;
    hearing_date: string;
    incomplete_count: number;
    total_count: number;
    working_days_remaining: number;
  }>,
  activeCase: IntegrationCase | null
): GeneratedAlert[] {
  const alerts: GeneratedAlert[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const caseNumber = activeCase?.case_number || null;

  // ══════════════════════════════════════════════════════════════════════════
  // PRIORITY: CRITICAL (red — immediate action required)
  // ══════════════════════════════════════════════════════════════════════════

  // 1. Hearing within 48 hours — checklist incomplete items
  hearingPrepAlerts.forEach(cl => {
    const hearingDate = new Date(cl.hearing_date);
    hearingDate.setHours(0, 0, 0, 0);
    const hoursUntil = Math.round((hearingDate.getTime() - today.getTime()) / (1000 * 60 * 60));
    if (hoursUntil >= 0 && hoursUntil <= 48 && cl.incomplete_count > 0) {
      alerts.push({
        alert_id: `checklist-48h-${cl.checklist_id}`,
        priority: 'CRITICAL',
        alert_type: 'hearing_checklist_incomplete',
        message: `${cl.incomplete_count} item${cl.incomplete_count !== 1 ? 's' : ''} not completed — ${cl.hearing_type} in ${hoursUntil} hour${hoursUntil !== 1 ? 's' : ''}`,
        case_number: caseNumber,
        days_remaining: Math.ceil(hoursUntil / 24),
        tool_id: 'hearing-prep-checklist',
        tool_name: 'Hearing Prep Checklist',
        record_id: cl.checklist_id,
        due_date: cl.hearing_date,
        case_id: activeCase?.id || null,
      });
    }
  });

  // 2. Bundle filing deadline is TODAY or has passed
  data.courtDates.forEach(d => {
    const hearingDate = new Date(d.event_date);
    hearingDate.setHours(0, 0, 0, 0);
    const daysUntil = Math.round((hearingDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    // Bundle due 5 working days before — if today is the hearing day or past
    if (daysUntil <= 0) {
      const bundleDue = (d as unknown as { bundle_filed?: boolean }).bundle_filed;
      if (!bundleDue) {
        alerts.push({
          alert_id: `bundle-due-today-${d.id}`,
          priority: 'CRITICAL',
          alert_type: 'bundle_due_today',
          message: `⚠ BUNDLE DUE TODAY — ${d.event_title} ${formatDate(d.event_date)} — File immediately per PD27A 2026`,
          case_number: caseNumber,
          days_remaining: daysUntil,
          tool_id: 'court-filing',
          tool_name: 'Court Filing Tracker',
          record_id: d.id,
          due_date: d.event_date,
          case_id: d.case_id,
        });
      }
    }
  });

  // 3. Court filing OVERDUE
  data.filings.forEach(f => {
    const isOverdue = (f as unknown as { overdue_flag?: boolean }).overdue_flag;
    const status = f.response_status || (f as unknown as { status?: string }).status;
    if (isOverdue || status === 'Overdue') {
      const submissionDate = new Date(f.submission_date);
      const daysPast = Math.round((today.getTime() - submissionDate.getTime()) / (1000 * 60 * 60 * 24));
      alerts.push({
        alert_id: `filing-overdue-${f.id}`,
        priority: 'CRITICAL',
        alert_type: 'filing_overdue',
        message: `⚠ FILING OVERDUE — ${f.document_title} — ${daysPast} day${daysPast !== 1 ? 's' : ''} past deadline`,
        case_number: f.case_number || caseNumber,
        days_remaining: -daysPast,
        tool_id: 'court-filing',
        tool_name: 'Court Filing Tracker',
        record_id: f.id,
        due_date: f.submission_date,
      });
    }
  });

  // 4. Court order appeal deadline within 24 hours
  (data.outcomes as Array<{ appeal_deadline?: string; outcome_date?: string; outcome_id?: string; outcome_type?: string; case_id?: string }>)
    .filter(o => o.appeal_deadline)
    .forEach(o => {
      const appealDate = new Date(o.appeal_deadline!);
      appealDate.setHours(0, 0, 0, 0);
      const hoursLeft = Math.round((appealDate.getTime() - today.getTime()) / (1000 * 60 * 60));
      if (hoursLeft >= 0 && hoursLeft <= 24) {
        alerts.push({
          alert_id: `appeal-24h-${o.outcome_id || o.appeal_deadline}`,
          priority: 'CRITICAL',
          alert_type: 'appeal_deadline_24h',
          message: `⚠ APPEAL DEADLINE TOMORROW — Order of ${o.outcome_date ? formatDate(o.outcome_date) : 'unknown'} — 21 days per FPR 2010 r.30.4`,
          case_number: caseNumber,
          days_remaining: Math.ceil(hoursLeft / 24),
          tool_id: 'outcome-tracker',
          tool_name: 'Outcome Tracker',
          record_id: o.outcome_id || null,
          due_date: o.appeal_deadline,
          case_id: o.case_id || null,
        });
      }
    });

  // ── Penal notice — CRITICAL platform-wide ─────────────────────────────────
  const penalNoticeOutcomes = (data.outcomes as Array<{ penal_notice?: boolean; outcome_id?: string; outcome_type?: string; case_id?: string }>)
    .filter(o => o.penal_notice);
  if (penalNoticeOutcomes.length > 0) {
    alerts.push({
      alert_id: 'penal-notice-active',
      priority: 'CRITICAL',
      alert_type: 'penal_notice_active',
      message: `⚠ PENAL NOTICE — ${penalNoticeOutcomes.length} order${penalNoticeOutcomes.length > 1 ? 's carry' : ' carries'} a penal notice. Non-compliance may result in committal proceedings for contempt of court.`,
      case_number: caseNumber,
      tool_id: 'outcome-tracker',
      tool_name: 'Outcome Tracker',
      record_id: penalNoticeOutcomes[0]?.outcome_id || null,
    });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // PRIORITY: HIGH (amber)
  // ══════════════════════════════════════════════════════════════════════════

  // 5. Hearing within 5 working days — bundle not yet filed
  data.courtDates.forEach(d => {
    const hearingDate = new Date(d.event_date);
    hearingDate.setHours(0, 0, 0, 0);
    const workingDays = workingDaysBetween(today, hearingDate);
    const bundleFiled = (d as unknown as { bundle_filed?: boolean }).bundle_filed;
    if (workingDays > 0 && workingDays <= 5 && !bundleFiled) {
      alerts.push({
        alert_id: `bundle-not-filed-${d.id}`,
        priority: 'HIGH',
        alert_type: 'bundle_not_filed',
        message: `Bundle not filed — ${d.event_title} on ${formatDate(d.event_date)} — ${workingDays} working day${workingDays !== 1 ? 's' : ''} remaining`,
        case_number: caseNumber,
        days_remaining: workingDays,
        tool_id: 'court-filing',
        tool_name: 'Court Filing Tracker',
        record_id: d.id,
        due_date: d.event_date,
        case_id: d.case_id,
      });
    }
  });

  // 6. Appeal deadline within 7 days
  (data.outcomes as Array<{ appeal_deadline?: string; outcome_date?: string; outcome_id?: string; outcome_type?: string; case_id?: string }>)
    .filter(o => o.appeal_deadline)
    .forEach(o => {
      const appealDate = new Date(o.appeal_deadline!);
      appealDate.setHours(0, 0, 0, 0);
      const daysLeft = Math.round((appealDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      if (daysLeft > 1 && daysLeft <= 7) {
        alerts.push({
          alert_id: `appeal-7d-${o.outcome_id || o.appeal_deadline}`,
          priority: 'HIGH',
          alert_type: 'appeal_deadline_7d',
          message: `Appeal deadline: ${formatDate(o.appeal_deadline!)} — ${daysLeft} day${daysLeft !== 1 ? 's' : ''} remaining — order of ${o.outcome_date ? formatDate(o.outcome_date) : 'unknown'}`,
          case_number: caseNumber,
          days_remaining: daysLeft,
          tool_id: 'outcome-tracker',
          tool_name: 'Outcome Tracker',
          record_id: o.outcome_id || null,
          due_date: o.appeal_deadline,
          case_id: o.case_id || null,
        });
      }
    });

  // 7. Flagged unanswered communication — 14+ days no response
  data.communications.forEach(c => {
    const isFlagged = (c as unknown as { flagged?: boolean; is_flagged?: boolean }).flagged || c.is_flagged;
    const responded = (c as unknown as { responded?: boolean; response_date?: string }).responded;
    const responseDate = (c as unknown as { response_date?: string }).response_date;
    const requiresResponse = (c as unknown as { response_required?: boolean; requires_response?: boolean }).response_required
      || (c as unknown as { requires_response?: boolean }).requires_response;

    if (isFlagged && requiresResponse && !responded && !responseDate) {
      const commDate = new Date(c.comm_date);
      const daysSince = Math.round((today.getTime() - commDate.getTime()) / (1000 * 60 * 60 * 24));
      if (daysSince >= 14) {
        const party = (c as unknown as { party?: string; from_party?: string }).party
          || (c as unknown as { from_party?: string }).from_party
          || c.channel;
        alerts.push({
          alert_id: `unanswered-comm-${c.id}`,
          priority: 'HIGH',
          alert_type: 'unanswered_communication',
          message: `Unanswered communication flagged — ${daysSince} days — from ${party} — ${formatDate(c.comm_date)}`,
          case_number: caseNumber,
          days_remaining: daysSince,
          tool_id: 'communications',
          tool_name: 'Communications Logger',
          record_id: c.id,
          due_date: c.comm_date,
          case_id: c.case_id,
        });
      }
    }
  });

  // 8. Penal notice order — compliance deadline approaching
  (data.outcomes as Array<{ penal_notice?: boolean; outcome_id?: string; outcome_type?: string; compliance_deadline?: string; case_id?: string }>)
    .filter(o => o.penal_notice && o.compliance_deadline)
    .forEach(o => {
      const compDate = new Date(o.compliance_deadline!);
      compDate.setHours(0, 0, 0, 0);
      const daysLeft = Math.round((compDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      if (daysLeft >= 0 && daysLeft <= 14) {
        alerts.push({
          alert_id: `penal-compliance-${o.outcome_id}`,
          priority: 'HIGH',
          alert_type: 'penal_notice_compliance',
          message: `⚠ PENAL NOTICE — Compliance due ${formatDate(o.compliance_deadline!)}`,
          case_number: caseNumber,
          days_remaining: daysLeft,
          tool_id: 'outcome-tracker',
          tool_name: 'Outcome Tracker',
          record_id: o.outcome_id || null,
          due_date: o.compliance_deadline,
          case_id: o.case_id || null,
        });
      }
    });

  // ══════════════════════════════════════════════════════════════════════════
  // PRIORITY: MEDIUM (blue)
  // ══════════════════════════════════════════════════════════════════════════

  // 9. Upcoming hearing in [X] days — [X] checklist items outstanding
  hearingPrepAlerts.forEach(cl => {
    const hearingDate = new Date(cl.hearing_date);
    hearingDate.setHours(0, 0, 0, 0);
    const daysUntil = Math.round((hearingDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    // Only MEDIUM if > 2 days away (otherwise already CRITICAL above)
    if (daysUntil > 2 && daysUntil <= 14 && cl.incomplete_count > 0) {
      alerts.push({
        alert_id: `checklist-medium-${cl.checklist_id}`,
        priority: 'MEDIUM',
        alert_type: 'upcoming_hearing_outstanding',
        message: `Upcoming hearing in ${daysUntil} day${daysUntil !== 1 ? 's' : ''} — ${cl.incomplete_count} checklist item${cl.incomplete_count !== 1 ? 's' : ''} outstanding`,
        case_number: caseNumber,
        days_remaining: daysUntil,
        tool_id: 'hearing-prep-checklist',
        tool_name: 'Hearing Prep Checklist',
        record_id: cl.checklist_id,
        due_date: cl.hearing_date,
        case_id: activeCase?.id || null,
      });
    }
  });

  // 10. Finance deficit — costs exceeding budget threshold
  if (data.netBalance < -500) {
    alerts.push({
      alert_id: 'finance-deficit',
      priority: 'MEDIUM',
      alert_type: 'finance_deficit',
      message: `Finance deficit — legal costs exceed income by £${Math.abs(data.netBalance).toFixed(0)}`,
      case_number: caseNumber,
      tool_id: 'finance-tracker',
      tool_name: 'Finance Tracker',
      case_id: activeCase?.id || null,
    });
  }

  // 11. CAFCASS safeguarding letter not yet received — hearing within 10 days
  data.courtDates.forEach(d => {
    const hearingDate = new Date(d.event_date);
    hearingDate.setHours(0, 0, 0, 0);
    const daysUntil = Math.round((hearingDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    const cafcassReceived = (d as unknown as { cafcass_letter_received?: boolean }).cafcass_letter_received;
    const isFHDRA = d.event_type === 'FHDRA' || d.event_title?.toLowerCase().includes('fhdra');
    if (daysUntil >= 0 && daysUntil <= 10 && !cafcassReceived && isFHDRA) {
      alerts.push({
        alert_id: `cafcass-missing-${d.id}`,
        priority: 'MEDIUM',
        alert_type: 'cafcass_letter_missing',
        message: `CAFCASS safeguarding letter not yet received — ${d.event_title} in ${daysUntil} day${daysUntil !== 1 ? 's' : ''}`,
        case_number: caseNumber,
        days_remaining: daysUntil,
        tool_id: 'scheduler',
        tool_name: 'Scheduler',
        record_id: d.id,
        due_date: d.event_date,
        case_id: d.case_id,
      });
    }
  });

  // 12. Pre-hearing briefing available (72 hours before hearing)
  data.courtDates.forEach(d => {
    const hearingDate = new Date(d.event_date);
    hearingDate.setHours(0, 0, 0, 0);
    const hoursUntil = Math.round((hearingDate.getTime() - today.getTime()) / (1000 * 60 * 60));
    if (hoursUntil >= 0 && hoursUntil <= 72) {
      alerts.push({
        alert_id: `pre-hearing-briefing-${d.id}`,
        priority: 'MEDIUM',
        alert_type: 'pre_hearing_briefing',
        message: `Pre-hearing briefing available — ${d.event_title} in ${Math.ceil(hoursUntil / 24)} day${Math.ceil(hoursUntil / 24) !== 1 ? 's' : ''}`,
        case_number: caseNumber,
        days_remaining: Math.ceil(hoursUntil / 24),
        tool_id: 'case-insights',
        tool_name: 'Case Insights',
        record_id: d.id,
        due_date: d.event_date,
        case_id: d.case_id,
      });
    }
  });

  // 13. GDPR request deadline approaching — [X] days remaining
  // (Pulled from gdpr_requests table via metadata if available)
  const gdprRequests = (data as unknown as { gdprRequests?: Array<{ id: string; deadline?: string; request_type?: string; case_id?: string }> }).gdprRequests || [];
  gdprRequests.forEach(req => {
    if (!req.deadline) return;
    const deadlineDate = new Date(req.deadline);
    deadlineDate.setHours(0, 0, 0, 0);
    const daysLeft = Math.round((deadlineDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (daysLeft >= 0 && daysLeft <= 14) {
      alerts.push({
        alert_id: `gdpr-deadline-${req.id}`,
        priority: 'MEDIUM',
        alert_type: 'gdpr_deadline',
        message: `GDPR request deadline approaching — ${daysLeft} day${daysLeft !== 1 ? 's' : ''} remaining`,
        case_number: caseNumber,
        days_remaining: daysLeft,
        tool_id: 'gdpr',
        tool_name: 'GDPR Tool',
        record_id: req.id,
        due_date: req.deadline,
        case_id: req.case_id || null,
      });
    }
  });

  // ══════════════════════════════════════════════════════════════════════════
  // PRIORITY: LOW (grey)
  // ══════════════════════════════════════════════════════════════════════════

  // 14. Document uploaded but not yet investigated by Document Investigator
  const uninvestigatedDocs = data.uploadedDocs.filter(d => !d.ai_processed_at && !d.ai_summary);
  if (uninvestigatedDocs.length > 0) {
    alerts.push({
      alert_id: 'docs-not-investigated',
      priority: 'LOW',
      alert_type: 'document_not_investigated',
      message: `${uninvestigatedDocs.length} document${uninvestigatedDocs.length !== 1 ? 's' : ''} uploaded but not yet investigated by Document Investigator`,
      case_number: caseNumber,
      tool_id: 'document-investigator',
      tool_name: 'Document Investigator',
      case_id: activeCase?.id || null,
    });
  }

  // 15. Draft document saved — generation paused — continuation available
  const draftDocs = data.documents.filter(d => d.status === 'draft' || d.status === 'draft_partial');
  if (draftDocs.length > 0) {
    alerts.push({
      alert_id: 'draft-docs-saved',
      priority: 'LOW',
      alert_type: 'draft_document_saved',
      message: `${draftDocs.length} draft document${draftDocs.length !== 1 ? 's' : ''} saved — generation paused — continuation available`,
      case_number: caseNumber,
      tool_id: 'document-builder',
      tool_name: 'Document Builder',
      record_id: draftDocs[0]?.id || null,
      case_id: activeCase?.id || null,
    });
  }

  // 16. Weekly case summary available
  // Triggered once per week — check if last refresh is Monday or first load of week
  const dayOfWeek = today.getDay();
  if (dayOfWeek === 1 && activeCase) { // Monday
    alerts.push({
      alert_id: `weekly-summary-${today.toISOString().split('T')[0]}`,
      priority: 'LOW',
      alert_type: 'weekly_case_summary',
      message: 'Weekly case summary available — review your case progress for the week',
      case_number: caseNumber,
      tool_id: 'case-insights',
      tool_name: 'Case Insights',
      case_id: activeCase.id,
    });
  }

  return alerts;
}

// ─── Legacy alert generator (backward compat) ─────────────────────────────────

function generateAlerts(data: Omit<IntegrationData, 'alerts'>): DashboardAlert[] {
  // Minimal legacy alerts for any consumers still using data.alerts
  const alerts: DashboardAlert[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  data.courtDates.forEach((d) => {
    const hearingDate = new Date(d.event_date);
    hearingDate.setHours(0, 0, 0, 0);
    const daysUntil = Math.round((hearingDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (daysUntil >= 0 && daysUntil <= 7) {
      alerts.push({
        id: `hearing-${d.id}`,
        type: daysUntil <= 2 ? 'urgent' : 'warning',
        message: `${d.event_title} in ${daysUntil === 0 ? 'TODAY' : daysUntil === 1 ? '1 day' : `${daysUntil} days`}`,
        tool: 'Scheduler',
        toolId: 'scheduler',
      });
    }
  });

  if (data.flaggedCommsCount > 0) {
    alerts.push({
      id: 'flagged-comms',
      type: 'warning',
      message: `${data.flaggedCommsCount} flagged communication${data.flaggedCommsCount > 1 ? 's' : ''} need attention`,
      tool: 'Communications Logger',
      toolId: 'communications',
    });
  }

  return alerts;
}

// ─── Provider ─────────────────────────────────────────────────────────────────

export function DashboardIntegrationProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<IntegrationData>(DEFAULT_DATA);
  const [isLoading, setIsLoading] = useState(false);
  const [badgeCounts, setBadgeCounts] = useState<Record<string, number>>({});
  const supabase = useMemo(() => createClient(), []);
  const fetchingRef = useRef(false);

  const fetchAll = useCallback(async () => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    setIsLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setData({ ...DEFAULT_DATA, isLoaded: true });
        return;
      }

      const uid = user.id;
      const today = new Date().toISOString().split('T')[0];

      // Get active case first
      const { data: activeCaseData } = await supabase
        .from('cases')
        .select('id, title, case_type, court_name, case_number, applicant_name, respondent_name, status, notes')
        .eq('user_id', uid)
        .eq('status', 'active')
        .limit(1)
        .maybeSingle();

      const activeCaseId = activeCaseData?.id ?? null;

      // Fetch all data in parallel
      const [
        allCasesRes,
        timelineRes,
        courtDatesRes,
        financeRes,
        commsRes,
        documentsRes,
        filingsRes,
        uploadedDocsRes,
        vaultRes,
        outcomesRes,
        contactLogsRes,
      ] = await Promise.all([
        supabase.from('cases').select('id, title, case_type, court_name, case_number, applicant_name, respondent_name, status, notes').eq('user_id', uid).order('created_at', { ascending: false }),
        activeCaseId
          ? supabase.from('timeline_events').select('id, case_id, event_date, title, description, importance, has_evidence, created_at').eq('case_id', activeCaseId).order('event_date', { ascending: false }).limit(50)
          : Promise.resolve({ data: [] }),
        activeCaseId
          ? supabase.from('court_dates').select('id, case_id, event_date, event_title, event_type, location, is_urgent').eq('user_id', uid).eq('case_id', activeCaseId).order('event_date', { ascending: true })
          : supabase.from('court_dates').select('id, case_id, event_date, event_title, event_type, location, is_urgent').eq('user_id', uid).order('event_date', { ascending: true }),
        activeCaseId
          ? supabase.from('costs').select('cost_id, case_id, entry_date:date, description:notes, amount, paid_status, category').eq('case_id', activeCaseId).order('date', { ascending: false })
          : Promise.resolve({ data: [] }),
        activeCaseId
          ? supabase.from('communications').select('id, case_id, comm_date, channel, comm_type, message, summary, sentiment, is_flagged, flagged, flag_reasons, response_required, response_deadline, response_date, responded, created_at').eq('case_id', activeCaseId).order('comm_date', { ascending: false }).limit(50)
          : Promise.resolve({ data: [] }),
        activeCaseId
          ? supabase.from('documents').select('id, title, template_name, status, created_at, case_id').eq('user_id', uid).eq('case_id', activeCaseId).order('created_at', { ascending: false }).limit(30)
          : supabase.from('documents').select('id, title, template_name, status, created_at, case_id').eq('user_id', uid).order('created_at', { ascending: false }).limit(30),
        supabase.from('court_filings').select('id, document_title, document_type, submission_date, court_name, hearing_date, response_status, case_number').eq('user_id', uid).order('submission_date', { ascending: false }),
        activeCaseId
          ? supabase.from('file_uploads').select('id, file_name, category, ai_summary, ai_document_type, ai_key_facts, ai_parties, ai_dates, ai_legal_significance, ai_processed_at, storage_path, created_at, case_id').eq('user_id', uid).eq('context', 'document-uploader').eq('case_id', activeCaseId).order('created_at', { ascending: false })
          : supabase.from('file_uploads').select('id, file_name, category, ai_summary, ai_document_type, ai_key_facts, ai_parties, ai_dates, ai_legal_significance, ai_processed_at, storage_path, created_at, case_id').eq('user_id', uid).eq('context', 'document-uploader').order('created_at', { ascending: false }),
        activeCaseId
          ? supabase.from('file_uploads').select('id, file_name, category, description, mime_type, file_size, storage_path, created_at, case_id').eq('user_id', uid).eq('context', 'vault').or(`case_id.eq.${activeCaseId},case_id.is.null`).order('created_at', { ascending: false })
          : supabase.from('file_uploads').select('id, file_name, category, description, mime_type, file_size, storage_path, created_at, case_id').eq('user_id', uid).eq('context', 'vault').order('created_at', { ascending: false }),
        activeCaseId
          ? supabase.from('outcomes').select('outcome_id, case_id, outcome_type, outcome_date, penal_notice, appeal_deadline, order_summary, created_at').eq('user_id', uid).eq('case_id', activeCaseId).order('outcome_date', { ascending: false })
          : supabase.from('outcomes').select('outcome_id, case_id, outcome_type, outcome_date, penal_notice, appeal_deadline, order_summary, created_at').eq('user_id', uid).order('outcome_date', { ascending: false }),
        activeCaseId
          ? supabase.from('contact_logs').select('id, case_id, contact_date, contact_type, child_name, location, mood, notes, sentiment').eq('case_id', activeCaseId).order('contact_date', { ascending: false }).limit(30)
          : Promise.resolve({ data: [] }),
      ]);

      const financeEntries = (financeRes.data || []) as any[];
      const totalIncome = financeEntries.reduce((s: number, e: any) => {
        // costs table uses paid_status — treat Paid entries as expenses (outgoings)
        // There is no income concept in costs — income is 0 unless explicitly tracked
        return s;
      }, 0);
      const totalExpenses = financeEntries.reduce((s: number, e: any) => s + Number(e.amount || 0), 0);
      const netBalance = totalIncome - totalExpenses;

      const courtDates = (courtDatesRes.data || []) as IntegrationCourtDate[];
      const upcomingDates = courtDates.filter(d => d.event_date >= today);
      const nextHearing = upcomingDates[0] ?? null;
      const upcomingHearingsCount = upcomingDates.length;

      const communications = (commsRes.data || []) as IntegrationCommunication[];
      const flaggedCommsCount = communications.filter(c => c.is_flagged || (c as unknown as { flagged?: boolean }).flagged).length;

      // Filings have case_number (not always case_id) — keep only active-case matches when known
      const activeCaseNumber = (activeCaseData?.case_number || '').trim().toLowerCase();
      const filingsAll = (filingsRes.data || []) as IntegrationFiling[];
      const filings = activeCaseNumber
        ? filingsAll.filter(f => (f.case_number || '').trim().toLowerCase() === activeCaseNumber)
        : filingsAll;
      const pendingFilingsCount = filings.filter(f => f.response_status === 'pending' || f.response_status === 'awaiting_hearing').length;

      // ── Tool 18: Fetch hearing prep incomplete alerts ──────────────────────
      let hearingPrepAlerts: Array<{
        checklist_id: string;
        hearing_id: string;
        hearing_type: string;
        hearing_date: string;
        incomplete_count: number;
        total_count: number;
        working_days_remaining: number;
      }> = [];
      try {
        const hpcRes = await fetch('/api/ai/hearing-prep-checklist?action=get_incomplete_alerts');
        if (hpcRes.ok) {
          const hpcJson = await hpcRes.json();
          hearingPrepAlerts = hpcJson.alerts || [];
        }
      } catch { /* silent */ }

      const outcomesRaw = (outcomesRes.data || []).map((o: Record<string, unknown>) => ({
        id: o.outcome_id as string,
        case_id: o.case_id as string,
        outcome_type: o.outcome_type as string,
        outcome_date: o.outcome_date as string | null,
        notes: null,
        created_at: o.created_at as string,
        penal_notice: o.penal_notice as boolean,
        appeal_deadline: o.appeal_deadline as string | null,
        compliance_deadline: o.compliance_deadline as string | null,
        outcome_id: o.outcome_id as string,
      }));

      const partial: Omit<IntegrationData, 'alerts'> = {
        userId: uid,
        activeCaseId,
        activeCase: activeCaseData ?? null,
        allCases: (allCasesRes.data || []) as IntegrationCase[],
        timelineEvents: (timelineRes.data || []) as IntegrationTimelineEvent[],
        courtDates,
        financeEntries,
        communications,
        documents: (documentsRes.data || []) as IntegrationDocument[],
        filings,
        uploadedDocs: (uploadedDocsRes.data || []) as IntegrationUploadedDoc[],
        vaultFiles: (vaultRes.data || []) as IntegrationVaultFile[],
        outcomes: outcomesRaw as IntegrationOutcome[],
        contactLogs: (contactLogsRes.data || []) as IntegrationContactLog[],
        totalIncome,
        totalExpenses,
        netBalance,
        upcomingHearingsCount,
        nextHearing,
        flaggedCommsCount,
        pendingFilingsCount,
        isLoaded: true,
        lastRefreshed: new Date(),
      };

      // Generate legacy alerts (backward compat)
      const legacyAlerts = generateAlerts(partial);
      setData({ ...partial, alerts: legacyAlerts });

      // ── Generate all 16 structured alerts and push to alerts table ────────
      const structuredAlerts = generateStructuredAlerts(
        { ...partial, hearingPrepAlerts } as unknown as Omit<IntegrationData, 'alerts'>,
        hearingPrepAlerts,
        activeCaseData ?? null
      );

      if (structuredAlerts.length > 0) {
        try {
          await fetch('/api/ai/intelligence-bar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'bulk_upsert_alerts',
              alerts: structuredAlerts.map(a => ({
                ...a,
                dismissed: false,
              })),
            }),
          });
        } catch { /* silent — non-critical */ }
      }

      // ── Fetch badge counts ─────────────────────────────────────────────────
      try {
        const countsRes = await fetch('/api/ai/intelligence-bar?action=get_badge_counts');
        if (countsRes.ok) {
          const countsJson = await countsRes.json();
          setBadgeCounts(countsJson.counts || {});
        }
      } catch { /* silent */ }

    } catch {
      setData(prev => ({ ...prev, isLoaded: true }));
    } finally {
      setIsLoading(false);
      fetchingRef.current = false;
    }
  }, [supabase]);

  const refresh = useCallback(async () => {
    fetchingRef.current = false;
    await fetchAll();
  }, [fetchAll]);

  const refreshTool = useCallback(async (_tool: string) => {
    await refresh();
  }, [refresh]);

  // Initial load
  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  return (
    <DashboardIntegrationContext.Provider value={{ data, isLoading, badgeCounts, refresh, refreshTool }}>
      {children}
    </DashboardIntegrationContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useDashboardIntegration(): DashboardIntegrationContextValue {
  const ctx = useContext(DashboardIntegrationContext);
  if (!ctx) throw new Error('useDashboardIntegration must be used inside <DashboardIntegrationProvider>');
  return ctx;
}

/**
 * Non-throwing variant — returns null when used outside the provider.
 * Useful for shared presentational components (e.g. CaseIdBadge) that may be
 * rendered both inside and outside the dashboard integration tree.
 */
export function useDashboardIntegrationOptional(): DashboardIntegrationContextValue | null {
  return useContext(DashboardIntegrationContext);
}
