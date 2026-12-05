'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createClient, getSafeUser } from '@/lib/supabase/client';
import { formatDateShort, parseDateSafe } from '@/lib/dateUtils';
import { useDashboardIntegration } from '@/contexts/DashboardIntegrationContext';
import { useActiveCase } from '@/contexts/ActiveCaseContext';

// ─── Constants ────────────────────────────────────────────────────────────────

const RECOGNISED_CASE_TYPES = [
  'Private Law Children (Children Act 1989 s.8 — Child Arrangements)',
  'Private Law Children (Children Act 1989 s.8 — Prohibited Steps)',
  'Private Law Children (Children Act 1989 s.8 — Specific Issue)',
  'Public Law Children (Children Act 1989 Part IV — Care)',
  'Public Law Children (Children Act 1989 Part IV — Supervision)',
  'Public Law Children (Children Act 1989 Part IV — Emergency Protection)',
  'Financial Remedies (Matrimonial Causes Act 1973 / Civil Partnership Act 2004)',
  'Non-Molestation Order (Family Law Act 1996 s.42)',
  'Occupation Order (Family Law Act 1996 s.33–38)',
  'Divorce (Matrimonial Causes Act 1973 as amended by DDSA 2020)',
  'Dissolution (Civil Partnership Act 2004)',
  'Injunction (other)',
];

const MIAM_REQUIRED_TYPES = [
  'Private Law Children (Children Act 1989 s.8 — Child Arrangements)',
  'Private Law Children (Children Act 1989 s.8 — Prohibited Steps)',
  'Private Law Children (Children Act 1989 s.8 — Specific Issue)',
  'Financial Remedies (Matrimonial Causes Act 1973 / Civil Partnership Act 2004)',
];

const STATUS_PROGRESSION = [
  'Active',
  'Directions Stage',
  'Pre-Final',
  'Final',
  'Post-Order',
  'Closed',
];

const PARTY_ROLES = [
  'Applicant', 'Respondent', 'Solicitor (Applicant)', 'Solicitor (Respondent)',
  'CAFCASS Officer', 'Guardian ad Litem', 'Expert Witness', 'McKenzie Friend',
  'Mediator', 'Judge / Magistrate', 'Court Clerk', 'Social Worker', 'Other',
];

// ─── Types ────────────────────────────────────────────────────────────────────

interface CaseRecord {
  id: string;
  title: string;
  case_number: string | null;
  case_type: string | null;
  court_name: string | null;
  court: string | null;
  applicant_name: string | null;
  respondent_name: string | null;
  children: any[];
  status: string;
  miam_completed: boolean;
  cafcass_involved: boolean;
  pd12j_applies: boolean;
  notes: string | null;
  created_at: string;
}

interface TimelineEvent {
  id: string;
  title: string;
  description: string | null;
  event_date: string;
  importance: string;
  has_evidence: boolean;
  source: string;
}

interface HearingRecord {
  hearing_id: string;
  hearing_type: string;
  hearing_date: string;
  hearing_time: string | null;
  court: string | null;
  judge: string | null;
  bundle_deadline: string | null;
  outcome_recorded: boolean;
}

interface FilingRecord {
  filing_id: string;
  document_name: string;
  filing_date: string;
  filing_method: string;
  status: string;
  overdue_flag: boolean;
  deadline: string | null;
}

interface DocumentRecord {
  id: string;
  doc_type: string | null;
  doc_name: string | null;
  upload_date: string;
  frozen: boolean;
  vault_status: boolean;
}

interface CostRecord {
  cost_id: string;
  category: string;
  amount: number;
  currency: string;
  date: string;
  paid_status: string;
}

interface OutcomeRecord {
  outcome_id: string;
  outcome_date: string;
  hearing_type: string | null;
  outcome_type: string;
  order_made: boolean;
  order_summary: string | null;
  appeal_deadline: string | null;
}

interface AlertRecord {
  alert_id: string;
  alert_type: string;
  alert_message: string;
  priority: string;
  due_date: string | null;
  dismissed: boolean;
}

interface Party {
  id: string;
  full_name: string;
  role: string;
  organisation: string | null;
  email: string | null;
  phone: string | null;
  notes: string | null;
}

type Tab = 'overview' | 'timeline' | 'hearings' | 'documents' | 'filings' | 'costs' | 'outcomes' | 'alerts' | 'parties';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(d: string) {
  try { return formatDateShort(d); } catch { return d; }
}

function daysUntil(dateStr: string): number {
  return Math.round((parseDateSafe(dateStr).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
}

function priorityColor(p: string): string {
  if (p === 'CRITICAL') return '#ef4444';
  if (p === 'HIGH') return '#f97316';
  if (p === 'MEDIUM') return '#c9a84c';
  return '#64748b';
}

function statusBadgeColor(s: string): string {
  if (s === 'Active') return 'tool-badge--blue';
  if (s === 'Closed') return '';
  if (s === 'Final' || s === 'Pre-Final') return 'tool-badge--red';
  return 'tool-badge--gold';
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function CaseManagementDrawer() {
  const supabase = useMemo(() => createClient(), []);
  const { refresh: refreshIntegration } = useDashboardIntegration();
  const { setActiveCase: setGlobalActiveCase } = useActiveCase();

  const [activeCase, setActiveCase] = useState<CaseRecord | null>(null);
  const [allCases, setAllCases] = useState<CaseRecord[]>([]);
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [hearings, setHearings] = useState<HearingRecord[]>([]);
  const [filings, setFilings] = useState<FilingRecord[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [costs, setCosts] = useState<CostRecord[]>([]);
  const [outcomes, setOutcomes] = useState<OutcomeRecord[]>([]);
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [parties, setParties] = useState<Party[]>([]);

  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('overview');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  // Create case form
  const [showCreateCase, setShowCreateCase] = useState(false);
  const [newCase, setNewCase] = useState({
    title: '',
    case_number: '',
    case_type: RECOGNISED_CASE_TYPES[0],
    court_name: '',
    applicant_name: '',
    respondent_name: '',
    miam_completed: false,
    cafcass_involved: false,
    pd12j_applies: false,
    notes: '',
  });

  // Add hearing form
  const [showAddHearing, setShowAddHearing] = useState(false);
  const [newHearing, setNewHearing] = useState({
    hearing_type: 'FHDRA',
    hearing_date: '',
    hearing_time: '',
    court: '',
    judge: '',
  });

  // Add party form
  const [showAddParty, setShowAddParty] = useState(false);
  const [newParty, setNewParty] = useState({ full_name: '', role: 'Solicitor (Applicant)', organisation: '', email: '', phone: '', notes: '' });

  // Switch case
  const [showSwitchCase, setShowSwitchCase] = useState(false);

  // Update case flags
  const [showUpdateFlags, setShowUpdateFlags] = useState(false);

  // ─── Load Data ────────────────────────────────────────────────────────────

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const user = await getSafeUser();
      if (!user) return;
      setUserId(user.id);

      const { data: casesData } = await supabase
        .from('cases')
        .select('id, title, case_number, case_type, court_name, court, applicant_name, respondent_name, children, status, miam_completed, cafcass_involved, pd12j_applies, notes, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      const allCasesData = (casesData || []) as CaseRecord[];
      setAllCases(allCasesData);

      const activeCaseData = allCasesData.find(c =>
        c.status === 'active' || c.status === 'Active' ||
        c.status === 'Directions Stage' || c.status === 'Pre-Final' ||
        c.status === 'Final' || c.status === 'Post-Order'
      ) || null;
      setActiveCase(activeCaseData);

      if (activeCaseData) {
        const caseId = activeCaseData.id;

        // Aggregate from ALL tools via case_id in parallel
        const [
          timelineRes,
          hearingsRes,
          filingsRes,
          documentsRes,
          costsRes,
          outcomesRes,
          alertsRes,
          partiesRes,
          courtFilingsRes,
        ] = await Promise.all([
          supabase.from('timeline_events').select('*').eq('case_id', caseId).order('event_date', { ascending: false }).limit(100),
          supabase.from('hearings').select('*').eq('case_id', caseId).order('hearing_date', { ascending: true }),
          supabase.from('court_filings').select('id, document_title, document_type, submission_date, filing_method, response_status, overdue_flag, deadline').eq('case_id', caseId).order('submission_date', { ascending: false }),
          supabase.from('documents').select('id, doc_type, doc_name, upload_date, frozen, vault_status').eq('case_id', caseId).order('upload_date', { ascending: false }),
          supabase.from('costs').select('*').eq('case_id', caseId).order('date', { ascending: false }),
          supabase.from('outcomes').select('*').eq('case_id', caseId).order('outcome_date', { ascending: false }),
          supabase.from('alerts').select('*').eq('case_id', caseId).eq('dismissed', false).order('created_at', { ascending: false }),
          supabase.from('case_parties').select('*').eq('case_id', caseId).order('role', { ascending: true }),
          supabase.from('court_filings').select('*').eq('case_id', caseId).order('submission_date', { ascending: false }).limit(20),
        ]);

        // Build unified chronological timeline from all sources
        const baseEvents: TimelineEvent[] = (timelineRes.data || []).map((e: any) => ({
          id: `te-${e.id}`,
          title: e.title,
          description: e.description,
          event_date: e.event_date,
          importance: e.importance || 'medium',
          has_evidence: e.has_evidence || false,
          source: 'timeline',
        }));

        const hearingEvents: TimelineEvent[] = (hearingsRes.data || []).map((h: any) => ({
          id: `h-${h.hearing_id}`,
          title: `🏛️ ${h.hearing_type}`,
          description: h.court ? `Hearing at ${h.court}${h.judge ? ` — Judge: ${h.judge}` : ''}` : h.hearing_type,
          event_date: h.hearing_date,
          importance: 'high',
          has_evidence: false,
          source: 'hearing',
        }));

        const filingEvents: TimelineEvent[] = (filingsRes.data || []).map((f: any) => ({
          id: `f-${f.id}`,
          title: `📋 Filed: ${f.document_title || f.document_type || 'Document'}`,
          description: `${f.filing_method || 'Filed'} — Status: ${f.response_status || 'Unknown'}${f.overdue_flag ? ' ⚠️ OVERDUE' : ''}`,
          event_date: f.submission_date,
          importance: f.overdue_flag ? 'high' : 'medium',
          has_evidence: false,
          source: 'filing',
        }));

        const outcomeEvents: TimelineEvent[] = (outcomesRes.data || []).map((o: any) => ({
          id: `o-${o.outcome_id}`,
          title: `⚖️ Outcome: ${o.outcome_type}`,
          description: o.order_summary ? o.order_summary.substring(0, 120) : `${o.hearing_type || 'Hearing'} outcome recorded`,
          event_date: o.outcome_date,
          importance: o.order_made ? 'high' : 'medium',
          has_evidence: false,
          source: 'outcome',
        }));

        const docEvents: TimelineEvent[] = (documentsRes.data || []).map((d: any) => ({
          id: `d-${d.id}`,
          title: `📄 ${d.doc_name || d.doc_type || 'Document uploaded'}`,
          description: `${d.doc_type || 'Document'}${d.frozen ? ' 🔒 FROZEN' : ''}${d.vault_status ? ' · Vault ✓' : ''}`,
          event_date: d.upload_date,
          importance: 'low',
          has_evidence: false,
          source: 'document',
        }));

        const courtFilingEvents: TimelineEvent[] = (courtFilingsRes.data || []).map((f: any) => ({
          id: `cf-${f.id}`,
          title: `📬 Court Filing: ${f.document_title}`,
          description: `${f.court_name} — ${f.response_status}`,
          event_date: f.submission_date,
          importance: 'medium',
          has_evidence: false,
          source: 'court_filing',
        }));

        const allEvents = [
          ...baseEvents, ...hearingEvents, ...filingEvents,
          ...outcomeEvents, ...docEvents, ...courtFilingEvents,
        ].sort((a, b) => new Date(b.event_date).getTime() - new Date(a.event_date).getTime());

        setTimeline(allEvents);
        setHearings((hearingsRes.data || []) as HearingRecord[]);
        setFilings((filingsRes.data || []) as FilingRecord[]);
        setDocuments((documentsRes.data || []) as DocumentRecord[]);
        setCosts((costsRes.data || []) as CostRecord[]);
        setOutcomes((outcomesRes.data || []) as OutcomeRecord[]);
        setAlerts((alertsRes.data || []) as AlertRecord[]);
        setParties((partiesRes.data || []) as Party[]);
      } else {
        setTimeline([]); setHearings([]); setFilings([]);
        setDocuments([]); setCosts([]); setOutcomes([]);
        setAlerts([]); setParties([]);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => { loadData(); }, [loadData]);

  // ─── Create Case ──────────────────────────────────────────────────────────

  const handleCreateCase = async () => {
    if (!userId || !newCase.title.trim()) return;
    setSaving(true); setSaveError(null);
    try {
      await supabase.from('cases').update({ status: 'on_hold' }).eq('user_id', userId).eq('status', 'active');

      const { data, error } = await supabase.from('cases').insert({
        user_id: userId,
        title: newCase.title.trim(),
        case_number: newCase.case_number.trim() || null,
        case_type: newCase.case_type,
        court_name: newCase.court_name.trim() || null,
        court: newCase.court_name.trim() || null,
        applicant_name: newCase.applicant_name.trim() || null,
        respondent_name: newCase.respondent_name.trim() || null,
        miam_completed: newCase.miam_completed,
        cafcass_involved: newCase.cafcass_involved,
        pd12j_applies: newCase.pd12j_applies,
        notes: newCase.notes.trim() || null,
        status: 'active',
        children: [],
      }).select().single();

      if (error) throw error;

      if (data) {
        setGlobalActiveCase({
          id: data.id, title: data.title, case_number: data.case_number,
          case_type: data.case_type, court_name: data.court_name,
          applicant_name: data.applicant_name, respondent_name: data.respondent_name,
          status: data.status, notes: data.notes,
        });
      }

      setNewCase({
        title: '', case_number: '', case_type: RECOGNISED_CASE_TYPES[0],
        court_name: '', applicant_name: '', respondent_name: '',
        miam_completed: false, cafcass_involved: false, pd12j_applies: false, notes: '',
      });
      setShowCreateCase(false);
      loadData(); refreshIntegration();
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to create case.');
    } finally {
      setSaving(false);
    }
  };

  const handleSwitchCase = async (caseId: string) => {
    if (!userId) return;
    setSaving(true);
    try {
      await supabase.from('cases').update({ status: 'on_hold' }).eq('user_id', userId).eq('status', 'active');
      await supabase.from('cases').update({ status: 'active' }).eq('id', caseId);
      setShowSwitchCase(false);
      loadData(); refreshIntegration();
    } catch { /* silent */ } finally { setSaving(false); }
  };

  const handleUpdateStatus = async (newStatus: string) => {
    if (!activeCase) return;
    setSaving(true);
    try {
      await supabase.from('cases').update({ status: newStatus }).eq('id', activeCase.id);
      loadData(); refreshIntegration();
    } catch { /* silent */ } finally { setSaving(false); }
  };

  const handleUpdateFlags = async (flags: { miam_completed?: boolean; cafcass_involved?: boolean; pd12j_applies?: boolean }) => {
    if (!activeCase) return;
    setSaving(true);
    try {
      await supabase.from('cases').update(flags).eq('id', activeCase.id);
      setShowUpdateFlags(false);
      loadData(); refreshIntegration();
    } catch { /* silent */ } finally { setSaving(false); }
  };

  const addHearing = async () => {
    if (!activeCase || !newHearing.hearing_date || !newHearing.hearing_type) return;
    setSaving(true); setSaveError(null);
    try {
      const { error } = await supabase.from('hearings').insert({
        case_id: activeCase.id,
        hearing_type: newHearing.hearing_type,
        hearing_date: newHearing.hearing_date,
        hearing_time: newHearing.hearing_time || null,
        court: newHearing.court.trim() || null,
        judge: newHearing.judge.trim() || null,
      });
      if (error) throw error;
      setNewHearing({ hearing_type: 'FHDRA', hearing_date: '', hearing_time: '', court: '', judge: '' });
      setShowAddHearing(false);
      loadData(); refreshIntegration();
    } catch (err: any) { setSaveError(err?.message || 'Failed to save hearing.'); }
    finally { setSaving(false); }
  };

  const addParty = async () => {
    if (!activeCase || !newParty.full_name.trim() || !userId) return;
    setSaving(true); setSaveError(null);
    try {
      const { error } = await supabase.from('case_parties').insert({
        user_id: userId, case_id: activeCase.id,
        full_name: newParty.full_name.trim(), role: newParty.role,
        organisation: newParty.organisation.trim() || null,
        email: newParty.email.trim() || null,
        phone: newParty.phone.trim() || null,
        notes: newParty.notes.trim() || null,
      });
      if (error) throw error;
      setNewParty({ full_name: '', role: 'Solicitor (Applicant)', organisation: '', email: '', phone: '', notes: '' });
      setShowAddParty(false);
      loadData(); refreshIntegration();
    } catch (err: any) { setSaveError(err?.message || 'Failed to save party.'); }
    finally { setSaving(false); }
  };

  const dismissAlert = async (alertId: string) => {
    try {
      await supabase.from('alerts').update({ dismissed: true }).eq('alert_id', alertId);
      loadData();
    } catch { /* silent */ }
  };

  // ─── Computed values ──────────────────────────────────────────────────────

  const totalCosts = useMemo(() => costs.reduce((s, c) => s + Number(c.amount), 0), [costs]);

  const docCountByType = useMemo(() => {
    const counts: Record<string, number> = {};
    documents.forEach(d => {
      const t = d.doc_type || 'Other';
      counts[t] = (counts[t] || 0) + 1;
    });
    return counts;
  }, [documents]);

  const nextHearing = useMemo(() => {
    const upcoming = hearings.filter(h => parseDateSafe(h.hearing_date) >= new Date());
    return upcoming.length > 0 ? upcoming[0] : null;
  }, [hearings]);

  const outstandingAlerts = useMemo(() => alerts.filter(a => !a.dismissed), [alerts]);

  const miamRequired = useMemo(() => {
    if (!activeCase) return false;
    return MIAM_REQUIRED_TYPES.some(t => activeCase.case_type?.includes(t.split(' (')[0]) || activeCase.case_type === t);
  }, [activeCase]);

  const TABS: { id: Tab; label: string; count?: number }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'timeline', label: 'Timeline', count: timeline.length },
    { id: 'hearings', label: 'Hearings', count: hearings.length },
    { id: 'documents', label: 'Documents', count: documents.length },
    { id: 'filings', label: 'Filings', count: filings.length },
    { id: 'costs', label: 'Costs', count: costs.length },
    { id: 'outcomes', label: 'Outcomes', count: outcomes.length },
    { id: 'alerts', label: 'Alerts', count: outstandingAlerts.length },
    { id: 'parties', label: 'Parties', count: parties.length },
  ];

  // ─── Loading ──────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="tool-loading">
        <div className="tool-spinner" />
        <p className="dash-body">Loading case data…</p>
      </div>
    );
  }

  // ─── No Case ──────────────────────────────────────────────────────────────

  if (!activeCase) {
    return (
      <div className="tool-drawer-root">
        {allCases.length > 0 && (
          <div className="tool-section" style={{ marginBottom: '16px' }}>
            <p className="dash-label" style={{ marginBottom: '8px' }}>Your Cases</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {allCases.map(c => (
                <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', background: 'var(--navy-50, #f8fafc)', borderRadius: '10px', border: '1px solid var(--navy-100, #e2e8f0)' }}>
                  <div>
                    <p className="dash-body" style={{ fontWeight: 600, fontSize: '13px', color: 'var(--navy-900)' }}>{c.title}</p>
                    <p className="dash-label" style={{ marginTop: '2px' }}>{c.case_type} · {c.status}</p>
                  </div>
                  <button className="tool-btn-primary" style={{ fontSize: '12px', padding: '4px 10px' }} onClick={() => handleSwitchCase(c.id)} disabled={saving}>Activate</button>
                </div>
              ))}
            </div>
          </div>
        )}

        {!showCreateCase ? (
          <div className="tool-empty-state">
            <div className="tool-empty-icon">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
              </svg>
            </div>
            <p className="dash-heading" style={{ fontSize: '16px' }}>{allCases.length === 0 ? 'Create Your First Case' : 'No Active Case'}</p>
            <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center', maxWidth: '280px' }}>
              {allCases.length === 0
                ? 'Set up your case record — the single source of truth for all case data across every tool.'
                : 'Activate an existing case above or create a new one.'}
            </p>
            <button className="tool-btn-primary" style={{ marginTop: '16px' }} onClick={() => setShowCreateCase(true)}>+ Create New Case</button>
          </div>
        ) : (
          <div className="tool-add-form">
            <p className="dash-heading" style={{ fontSize: '15px', marginBottom: '12px' }}>New Case Record</p>

            <input className="tool-input" placeholder="Case title * (e.g. Smith v Jones)" value={newCase.title} onChange={e => setNewCase(p => ({ ...p, title: e.target.value }))} />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <input className="tool-input" placeholder="Case number (court-assigned)" value={newCase.case_number} onChange={e => setNewCase(p => ({ ...p, case_number: e.target.value }))} />
              <input className="tool-input" placeholder="Court name" value={newCase.court_name} onChange={e => setNewCase(p => ({ ...p, court_name: e.target.value }))} />
            </div>

            <select className="tool-input" value={newCase.case_type} onChange={e => setNewCase(p => ({ ...p, case_type: e.target.value }))}>
              {RECOGNISED_CASE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <input className="tool-input" placeholder="Applicant name" value={newCase.applicant_name} onChange={e => setNewCase(p => ({ ...p, applicant_name: e.target.value }))} />
              <input className="tool-input" placeholder="Respondent name" value={newCase.respondent_name} onChange={e => setNewCase(p => ({ ...p, respondent_name: e.target.value }))} />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', padding: '10px 12px', background: 'var(--navy-50)', borderRadius: '8px', border: '1px solid var(--navy-100)' }}>
              <p className="dash-label" style={{ marginBottom: '4px' }}>Mandatory Compliance Flags</p>
              {[
                { key: 'miam_completed', label: 'MIAM completed' },
                { key: 'cafcass_involved', label: 'CAFCASS involved' },
                { key: 'pd12j_applies', label: 'PD12J applies (domestic abuse / harm allegations)' },
              ].map(({ key, label }) => (
                <label key={key} className="tool-checkbox-label">
                  <input type="checkbox" checked={(newCase as any)[key]} onChange={e => setNewCase(p => ({ ...p, [key]: e.target.checked }))} />
                  <span className="dash-body" style={{ fontSize: '13px' }}>{label}</span>
                </label>
              ))}
            </div>

            <textarea className="tool-input tool-textarea" placeholder="Case notes (optional)" value={newCase.notes} onChange={e => setNewCase(p => ({ ...p, notes: e.target.value }))} rows={2} />

            {saveError && (
              <div className="ai-drawer-error">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
                <span>{saveError}</span>
              </div>
            )}

            <div className="tool-form-actions">
              <button className="tool-btn-secondary" onClick={() => { setShowCreateCase(false); setSaveError(null); }}>Cancel</button>
              <button className="tool-btn-primary" onClick={handleCreateCase} disabled={saving || !newCase.title.trim()}>
                {saving ? 'Creating…' : 'Create Case'}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ─── Active Case View ─────────────────────────────────────────────────────

  return (
    <div className="tool-drawer-root">

      {/* ── MIAM Compliance Alert ── */}
      {miamRequired && !activeCase.miam_completed && (
        <div style={{ padding: '12px 14px', background: 'rgba(239,68,68,0.08)', borderRadius: '10px', border: '1px solid rgba(239,68,68,0.3)', marginBottom: '12px' }}>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
            <span style={{ fontSize: '16px', flexShrink: 0 }}>⚠️</span>
            <div>
              <p className="dash-body" style={{ fontWeight: 700, fontSize: '13px', color: '#ef4444', marginBottom: '4px' }}>MIAM: Not completed</p>
              <p className="dash-body" style={{ fontSize: '12px', lineHeight: '1.5' }}>
                MIAM is required before filing a C100 application per <strong>FPR 2010 r.3.6</strong> unless a valid exemption applies under <strong>FPR 2010 r.3.8</strong>.
              </p>
              <button
                className="tool-btn-primary"
                style={{ fontSize: '11px', padding: '3px 8px', marginTop: '8px', background: '#ef4444' }}
                onClick={() => handleUpdateFlags({ miam_completed: true })}
                disabled={saving}
              >
                Mark MIAM Completed
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── PD12J Alert ── */}
      {activeCase.pd12j_applies && (
        <div style={{ padding: '12px 14px', background: 'rgba(239,68,68,0.06)', borderRadius: '10px', border: '1px solid rgba(239,68,68,0.25)', marginBottom: '12px' }}>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
            <span style={{ fontSize: '16px', flexShrink: 0 }}>🔴</span>
            <div>
              <p className="dash-body" style={{ fontWeight: 700, fontSize: '13px', color: '#ef4444', marginBottom: '4px' }}>PD12J 2026 applies to this case</p>
              <p className="dash-body" style={{ fontSize: '12px', lineHeight: '1.5' }}>
                The court must consider whether a <strong>Fact-Finding Hearing</strong> is necessary. An <strong>Allegations Schedule</strong> is required. <strong>DASH risk indicator assessment</strong> is recommended.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── Case Header ── */}
      <div className="tool-case-header">
        <div style={{ flex: 1, minWidth: 0 }}>
          <p className="dash-label" style={{ marginBottom: '4px' }}>Active Case</p>
          <h3 className="dash-heading" style={{ fontSize: '17px', wordBreak: 'break-word' }}>{activeCase.title}</h3>
          <div className="tool-case-meta" style={{ flexWrap: 'wrap', gap: '6px', marginTop: '4px' }}>
            <span className={`tool-badge ${statusBadgeColor(activeCase.status)}`}>{activeCase.status}</span>
            {activeCase.case_number && <span className="dash-body" style={{ fontSize: '12px' }}>#{activeCase.case_number}</span>}
            {activeCase.cafcass_involved && <span className="tool-badge tool-badge--gold">CAFCASS</span>}
            {activeCase.pd12j_applies && <span className="tool-badge tool-badge--red">PD12J</span>}
            {activeCase.miam_completed && <span className="tool-badge tool-badge--blue">MIAM ✓</span>}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flexShrink: 0 }}>
          <button className="tool-btn-secondary" style={{ fontSize: '11px', padding: '4px 8px' }} onClick={() => setShowSwitchCase(!showSwitchCase)}>Switch Case</button>
          <button className="tool-btn-primary" style={{ fontSize: '11px', padding: '4px 8px' }} onClick={() => { setShowCreateCase(true); setShowSwitchCase(false); }}>+ New Case</button>
        </div>
      </div>

      {/* Status progression */}
      <div style={{ display: 'flex', gap: '4px', overflowX: 'auto', padding: '4px 0 8px', marginBottom: '4px' }}>
        {STATUS_PROGRESSION.map((s, i) => {
          const isActive = activeCase.status === s || (s === 'Active' && activeCase.status === 'active');
          return (
            <button
              key={s}
              onClick={() => handleUpdateStatus(s)}
              disabled={saving}
              style={{
                flexShrink: 0,
                padding: '3px 8px',
                borderRadius: '20px',
                fontSize: '11px',
                fontWeight: isActive ? 700 : 400,
                border: isActive ? '1.5px solid var(--gold-500, #c9a84c)' : '1px solid var(--navy-200, #e2e8f0)',
                background: isActive ? 'rgba(201,168,76,0.12)' : 'transparent',
                color: isActive ? 'var(--gold-500, #c9a84c)' : 'var(--navy-500)',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              {i + 1}. {s}
            </button>
          );
        })}
      </div>

      {/* Switch case dropdown */}
      {showSwitchCase && allCases.filter(c => c.id !== activeCase.id).length > 0 && (
        <div className="tool-add-form" style={{ marginBottom: '12px' }}>
          <p className="dash-label" style={{ marginBottom: '8px' }}>Switch to another case:</p>
          {allCases.filter(c => c.id !== activeCase.id).map(c => (
            <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', background: 'var(--navy-50)', borderRadius: '8px', marginBottom: '4px' }}>
              <div>
                <p className="dash-body" style={{ fontWeight: 600, fontSize: '13px' }}>{c.title}</p>
                <p className="dash-label" style={{ fontSize: '11px' }}>{c.case_type} · {c.status}</p>
              </div>
              <button className="tool-btn-primary" style={{ fontSize: '11px', padding: '3px 8px' }} onClick={() => handleSwitchCase(c.id)} disabled={saving}>Activate</button>
            </div>
          ))}
          <button className="tool-btn-secondary" style={{ marginTop: '4px', fontSize: '12px' }} onClick={() => setShowSwitchCase(false)}>Cancel</button>
        </div>
      )}

      {/* Create new case inline form */}
      {showCreateCase && (
        <div className="tool-add-form" style={{ marginBottom: '12px' }}>
          <p className="dash-heading" style={{ fontSize: '14px', marginBottom: '10px' }}>Create New Case</p>
          <input className="tool-input" placeholder="Case title *" value={newCase.title} onChange={e => setNewCase(p => ({ ...p, title: e.target.value }))} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <input className="tool-input" placeholder="Case number" value={newCase.case_number} onChange={e => setNewCase(p => ({ ...p, case_number: e.target.value }))} />
            <input className="tool-input" placeholder="Court name" value={newCase.court_name} onChange={e => setNewCase(p => ({ ...p, court_name: e.target.value }))} />
          </div>
          <select className="tool-input" value={newCase.case_type} onChange={e => setNewCase(p => ({ ...p, case_type: e.target.value }))}>
            {RECOGNISED_CASE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <input className="tool-input" placeholder="Applicant" value={newCase.applicant_name} onChange={e => setNewCase(p => ({ ...p, applicant_name: e.target.value }))} />
            <input className="tool-input" placeholder="Respondent" value={newCase.respondent_name} onChange={e => setNewCase(p => ({ ...p, respondent_name: e.target.value }))} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {[
              { key: 'miam_completed', label: 'MIAM completed' },
              { key: 'cafcass_involved', label: 'CAFCASS involved' },
              { key: 'pd12j_applies', label: 'PD12J applies' },
            ].map(({ key, label }) => (
              <label key={key} className="tool-checkbox-label">
                <input type="checkbox" checked={(newCase as any)[key]} onChange={e => setNewCase(p => ({ ...p, [key]: e.target.checked }))} />
                <span className="dash-body" style={{ fontSize: '13px' }}>{label}</span>
              </label>
            ))}
          </div>
          {saveError && <div className="ai-drawer-error"><span>{saveError}</span></div>}
          <div className="tool-form-actions">
            <button className="tool-btn-secondary" onClick={() => { setShowCreateCase(false); setSaveError(null); }}>Cancel</button>
            <button className="tool-btn-primary" onClick={handleCreateCase} disabled={saving || !newCase.title.trim()}>
              {saving ? 'Creating…' : 'Create Case'}
            </button>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="tool-tabs" style={{ overflowX: 'auto', flexWrap: 'nowrap', gap: '4px' }}>
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`tool-tab${tab === t.id ? ' tool-tab--active' : ''}`}
            style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
            onClick={() => { setTab(t.id); setSaveError(null); }}
          >
            {t.label}{t.count !== undefined && t.count > 0 ? ` (${t.count})` : ''}
          </button>
        ))}
      </div>

      {saveError && (
        <div className="ai-drawer-error" style={{ margin: '0 0 12px' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
          <span>{saveError}</span>
        </div>
      )}

      {/* ── OVERVIEW TAB ── */}
      {tab === 'overview' && (
        <div className="tool-section">
          {/* Mandatory case record fields */}
          <div className="tool-info-grid">
            {[
              { label: 'Case Type', value: activeCase.case_type },
              { label: 'Court', value: activeCase.court_name || activeCase.court },
              { label: 'Case Number', value: activeCase.case_number },
              { label: 'Applicant', value: activeCase.applicant_name },
              { label: 'Respondent', value: activeCase.respondent_name },
              { label: 'Created', value: formatDate(activeCase.created_at) },
            ].map(({ label, value }) => value ? (
              <div key={label} className="tool-info-item">
                <p className="dash-label" style={{ marginBottom: '2px' }}>{label}</p>
                <p className="dash-body" style={{ color: 'var(--navy-900)', fontSize: '13px' }}>{value}</p>
              </div>
            ) : null)}
          </div>

          {/* Compliance flags */}
          <div style={{ marginTop: '12px', padding: '10px 12px', background: 'var(--navy-50)', borderRadius: '10px', border: '1px solid var(--navy-100)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <p className="dash-label">Compliance Flags</p>
              <button className="tool-add-btn" style={{ fontSize: '11px' }} onClick={() => setShowUpdateFlags(!showUpdateFlags)}>Edit</button>
            </div>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <span className={`tool-badge ${activeCase.miam_completed ? 'tool-badge--blue' : 'tool-badge--red'}`}>
                MIAM: {activeCase.miam_completed ? '✓ Completed' : '✗ Not completed'}
              </span>
              <span className={`tool-badge ${activeCase.cafcass_involved ? 'tool-badge--gold' : ''}`}>
                CAFCASS: {activeCase.cafcass_involved ? '✓ Involved' : 'Not involved'}
              </span>
              <span className={`tool-badge ${activeCase.pd12j_applies ? 'tool-badge--red' : ''}`}>
                PD12J: {activeCase.pd12j_applies ? '⚠️ Applies' : 'Not flagged'}
              </span>
            </div>
            {showUpdateFlags && (
              <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {[
                  { key: 'miam_completed', label: 'MIAM completed', value: activeCase.miam_completed },
                  { key: 'cafcass_involved', label: 'CAFCASS involved', value: activeCase.cafcass_involved },
                  { key: 'pd12j_applies', label: 'PD12J applies', value: activeCase.pd12j_applies },
                ].map(({ key, label, value }) => (
                  <label key={key} className="tool-checkbox-label">
                    <input
                      type="checkbox"
                      defaultChecked={value}
                      onChange={e => handleUpdateFlags({ [key]: e.target.checked })}
                    />
                    <span className="dash-body" style={{ fontSize: '13px' }}>{label}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Children */}
          {Array.isArray(activeCase.children) && activeCase.children.length > 0 && (
            <div style={{ marginTop: '12px', padding: '10px 12px', background: 'var(--navy-50)', borderRadius: '10px', border: '1px solid var(--navy-100)' }}>
              <p className="dash-label" style={{ marginBottom: '6px' }}>Children ({activeCase.children.length})</p>
              {activeCase.children.map((child: any, i: number) => (
                <p key={i} className="dash-body" style={{ fontSize: '13px' }}>
                  {child.name || `Child ${i + 1}`}{child.dob ? ` — DOB: ${child.dob}` : ''}{child.living_arrangements ? ` — ${child.living_arrangements}` : ''}
                </p>
              ))}
            </div>
          )}

          {/* Dashboard aggregated stats */}
          <div className="tool-stats-row" style={{ marginTop: '16px' }}>
            {[
              { label: 'Documents', value: documents.length },
              { label: 'Hearings', value: hearings.length },
              { label: 'Filings', value: filings.length },
              { label: 'Outcomes', value: outcomes.length },
              { label: 'Alerts', value: outstandingAlerts.length },
              { label: 'Parties', value: parties.length },
            ].map(s => (
              <div key={s.label} className="tool-stat">
                <p className="dash-value" style={{ fontSize: '22px' }}>{s.value}</p>
                <p className="dash-label">{s.label}</p>
              </div>
            ))}
          </div>

          {/* Costs to date */}
          <div style={{ marginTop: '12px', padding: '10px 12px', background: 'var(--navy-50)', borderRadius: '10px', border: '1px solid var(--navy-100)' }}>
            <p className="dash-label" style={{ marginBottom: '4px' }}>Costs to Date</p>
            <p style={{ fontWeight: 700, fontSize: '18px', color: 'var(--gold-500, #c9a84c)' }}>£{totalCosts.toFixed(2)}</p>
            {costs.length > 0 && (
              <p className="dash-label" style={{ marginTop: '2px' }}>across {costs.length} cost entr{costs.length === 1 ? 'y' : 'ies'}</p>
            )}
          </div>

          {/* Document count by type */}
          {Object.keys(docCountByType).length > 0 && (
            <div style={{ marginTop: '12px', padding: '10px 12px', background: 'var(--navy-50)', borderRadius: '10px', border: '1px solid var(--navy-100)' }}>
              <p className="dash-label" style={{ marginBottom: '8px' }}>Documents by Type</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {Object.entries(docCountByType).map(([type, count]) => (
                  <span key={type} className="tool-badge tool-badge--blue" style={{ fontSize: '11px' }}>
                    {type}: {count}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Next hearing countdown */}
          {nextHearing && (
            <div style={{ marginTop: '12px', padding: '12px 14px', background: daysUntil(nextHearing.hearing_date) <= 7 ? 'rgba(239,68,68,0.06)' : 'rgba(58,116,200,0.06)', borderRadius: '10px', border: `1px solid ${daysUntil(nextHearing.hearing_date) <= 7 ? 'rgba(239,68,68,0.2)' : 'rgba(58,116,200,0.2)'}` }}>
              <p className="dash-label" style={{ marginBottom: '4px' }}>🏛️ Next Hearing</p>
              <p className="dash-body" style={{ fontWeight: 600, fontSize: '14px', color: 'var(--navy-900)' }}>{nextHearing.hearing_type}</p>
              <p className="dash-body" style={{ fontSize: '12px', marginTop: '2px' }}>
                {formatDate(nextHearing.hearing_date)} ·{' '}
                {daysUntil(nextHearing.hearing_date) === 0 ? '⚠️ TODAY' :
                  daysUntil(nextHearing.hearing_date) === 1 ? '⚠️ Tomorrow' :
                    `${daysUntil(nextHearing.hearing_date)} days away`}
                {nextHearing.court ? ` · ${nextHearing.court}` : ''}
              </p>
              {nextHearing.bundle_deadline && (
                <p className="dash-body" style={{ fontSize: '11px', marginTop: '4px', color: '#c9a84c' }}>
                  📦 Bundle deadline: {formatDate(nextHearing.bundle_deadline)}
                </p>
              )}
            </div>
          )}

          {/* Outstanding actions */}
          {outstandingAlerts.length > 0 && (
            <div style={{ marginTop: '12px', padding: '10px 12px', background: 'rgba(239,68,68,0.04)', borderRadius: '10px', border: '1px solid rgba(239,68,68,0.15)' }}>
              <p className="dash-label" style={{ marginBottom: '8px' }}>Outstanding Actions ({outstandingAlerts.length})</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {outstandingAlerts.slice(0, 5).map(a => (
                  <div key={a.alert_id} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: priorityColor(a.priority), flexShrink: 0, marginTop: '4px' }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p className="dash-body" style={{ fontSize: '12px', color: 'var(--navy-900)' }}>{a.alert_message}</p>
                      {a.due_date && <p className="dash-label" style={{ fontSize: '11px', marginTop: '1px' }}>Due: {formatDate(a.due_date)}</p>}
                    </div>
                    <span style={{ fontSize: '10px', fontWeight: 700, color: priorityColor(a.priority), flexShrink: 0 }}>{a.priority}</span>
                  </div>
                ))}
                {outstandingAlerts.length > 5 && (
                  <button className="tool-tab" style={{ fontSize: '11px', marginTop: '4px' }} onClick={() => setTab('alerts')}>
                    View all {outstandingAlerts.length} alerts →
                  </button>
                )}
              </div>
            </div>
          )}

          {activeCase.notes && (
            <div style={{ marginTop: '12px', padding: '10px 12px', background: 'var(--navy-50)', borderRadius: '10px', border: '1px solid var(--navy-100)' }}>
              <p className="dash-label" style={{ marginBottom: '4px' }}>Notes</p>
              <p className="dash-body" style={{ fontSize: '13px' }}>{activeCase.notes}</p>
            </div>
          )}
        </div>
      )}

      {/* ── TIMELINE TAB ── */}
      {tab === 'timeline' && (
        <div className="tool-section">
          <div className="tool-section-header">
            <p className="dash-label">{timeline.length} events (all tools, chronological)</p>
          </div>
          {timeline.length === 0 ? (
            <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center', padding: '24px 0' }}>No events yet. Events from all tools appear here automatically via case_id.</p>
          ) : (
            <div className="tool-timeline-list">
              {timeline.map((ev) => {
                const dotColor = ev.source === 'hearing' ? '#3a74c8' : ev.source === 'filing' ? '#c9a84c' : ev.source === 'outcome' ? '#22c55e' : ev.source === 'document' ? '#94a3b8' : ev.source === 'court_filing' ? '#f97316' : undefined;
                return (
                  <div key={ev.id} className="tool-timeline-item">
                    <div className="tool-timeline-dot" style={{ background: dotColor }} />
                    <div className="tool-timeline-content">
                      <div className="tool-timeline-header">
                        <p className="dash-body" style={{ color: 'var(--navy-900)', fontWeight: 600, fontSize: '13px' }}>{ev.title}</p>
                        <span className={`tool-badge ${ev.importance === 'high' ? 'tool-badge--red' : ev.importance === 'low' ? 'tool-badge--blue' : 'tool-badge--gold'}`}>
                          {ev.importance}
                        </span>
                      </div>
                      <p className="dash-label" style={{ marginTop: '2px' }}>{formatDate(ev.event_date)} · <span style={{ textTransform: 'capitalize' }}>{ev.source.replace('_', ' ')}</span></p>
                      {ev.description && <p className="dash-body" style={{ fontSize: '12px', marginTop: '4px' }}>{ev.description}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── HEARINGS TAB ── */}
      {tab === 'hearings' && (
        <div className="tool-section">
          <div className="tool-section-header">
            <p className="dash-label">{hearings.length} hearings</p>
            <button className="tool-add-btn" onClick={() => { setShowAddHearing(!showAddHearing); setSaveError(null); }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
              Add Hearing
            </button>
          </div>

          {showAddHearing && (
            <div className="tool-add-form">
              <select className="tool-input" value={newHearing.hearing_type} onChange={e => setNewHearing(p => ({ ...p, hearing_type: e.target.value }))}>
                {['FHDRA', 'DRA', 'FDA', 'FDR', 'Fact-Finding', 'Final', 'Mention', 'Without Notice', 'Appeal', 'Directions', 'Other'].map(t => <option key={t} value={t}>{t}</option>)}
              </select>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <input className="tool-input" type="date" value={newHearing.hearing_date} onChange={e => setNewHearing(p => ({ ...p, hearing_date: e.target.value }))} />
                <input className="tool-input" type="time" value={newHearing.hearing_time} onChange={e => setNewHearing(p => ({ ...p, hearing_time: e.target.value }))} />
              </div>
              <input className="tool-input" placeholder="Court (optional)" value={newHearing.court} onChange={e => setNewHearing(p => ({ ...p, court: e.target.value }))} />
              <input className="tool-input" placeholder="Judge (optional)" value={newHearing.judge} onChange={e => setNewHearing(p => ({ ...p, judge: e.target.value }))} />
              <div className="tool-form-actions">
                <button className="tool-btn-secondary" onClick={() => { setShowAddHearing(false); setSaveError(null); }}>Cancel</button>
                <button className="tool-btn-primary" onClick={addHearing} disabled={saving || !newHearing.hearing_date}>
                  {saving ? 'Saving…' : 'Save Hearing'}
                </button>
              </div>
            </div>
          )}

          {hearings.length === 0 ? (
            <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center', padding: '24px 0' }}>No hearings recorded. Add hearings above or via the Scheduler tool.</p>
          ) : (
            <div className="tool-dates-list">
              {hearings.map((h) => {
                const isPast = parseDateSafe(h.hearing_date) < new Date();
                const days = daysUntil(h.hearing_date);
                return (
                  <div key={h.hearing_id} className={`tool-date-item${isPast ? ' tool-date-item--past' : ''}`}>
                    <div className="tool-date-left">
                      <p className="dash-label" style={{ marginBottom: '2px' }}>{formatDate(h.hearing_date)}{h.hearing_time ? ` at ${h.hearing_time}` : ''}</p>
                      <p className="dash-body" style={{ color: 'var(--navy-900)', fontWeight: 600, fontSize: '13px' }}>{h.hearing_type}</p>
                      {h.court && <p className="dash-body" style={{ fontSize: '12px' }}>{h.court}</p>}
                      {h.judge && <p className="dash-body" style={{ fontSize: '12px' }}>Judge: {h.judge}</p>}
                      {h.bundle_deadline && <p className="dash-body" style={{ fontSize: '11px', color: '#c9a84c', marginTop: '2px' }}>📦 Bundle: {formatDate(h.bundle_deadline)}</p>}
                      {!isPast && days <= 14 && (
                        <p className="dash-body" style={{ fontSize: '11px', color: days <= 3 ? '#ef4444' : '#c9a84c', marginTop: '2px' }}>
                          {days === 0 ? '⚠️ TODAY' : days === 1 ? '⚠️ Tomorrow' : `${days} days away`}
                        </p>
                      )}
                    </div>
                    <div className="tool-date-right">
                      {h.outcome_recorded && <span className="tool-badge tool-badge--blue">Outcome ✓</span>}
                      {isPast && !h.outcome_recorded && <span className="tool-badge tool-badge--red">No outcome</span>}
                      {isPast && <span className="tool-badge" style={{ opacity: 0.5 }}>Past</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── DOCUMENTS TAB ── */}
      {tab === 'documents' && (
        <div className="tool-section">
          <div className="tool-section-header">
            <p className="dash-label">{documents.length} documents · {Object.keys(docCountByType).length} types</p>
            <p className="dash-body" style={{ fontSize: '11px', color: 'var(--navy-500)' }}>Via Document Uploader</p>
          </div>
          {documents.length === 0 ? (
            <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center', padding: '24px 0' }}>No documents linked to this case. Upload documents via the Document Uploader tool.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {documents.map((doc) => (
                <div key={doc.id} style={{ padding: '10px 12px', background: 'var(--navy-50)', borderRadius: '10px', border: '1px solid var(--navy-100)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p className="dash-body" style={{ fontWeight: 600, fontSize: '13px', color: 'var(--navy-900)', wordBreak: 'break-word' }}>{doc.doc_name || doc.doc_type || 'Document'}</p>
                      <p className="dash-label" style={{ marginTop: '2px' }}>{formatDate(doc.upload_date)}</p>
                    </div>
                    <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', justifyContent: 'flex-end', flexShrink: 0 }}>
                      {doc.doc_type && <span className="tool-badge tool-badge--blue" style={{ fontSize: '10px' }}>{doc.doc_type}</span>}
                      {doc.frozen && <span className="tool-badge" style={{ fontSize: '10px' }}>🔒 FROZEN</span>}
                      {doc.vault_status && <span className="tool-badge tool-badge--gold" style={{ fontSize: '10px' }}>Vault ✓</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── FILINGS TAB ── */}
      {tab === 'filings' && (
        <div className="tool-section">
          <div className="tool-section-header">
            <p className="dash-label">{filings.length} filings</p>
            <p className="dash-body" style={{ fontSize: '11px', color: 'var(--navy-500)' }}>Via Filing Tracker</p>
          </div>
          {filings.length === 0 ? (
            <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center', padding: '24px 0' }}>No filings recorded. Use the Court Filing Tracker to add filings.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {filings.map((f) => (
                <div key={f.filing_id} style={{ padding: '10px 12px', background: f.overdue_flag ? 'rgba(239,68,68,0.05)' : 'var(--navy-50)', borderRadius: '10px', border: `1px solid ${f.overdue_flag ? 'rgba(239,68,68,0.3)' : 'var(--navy-100)'}` }}>
                  <p className="dash-body" style={{ fontWeight: 600, fontSize: '13px', color: 'var(--navy-900)' }}>{f.document_name}</p>
                  <p className="dash-label" style={{ marginTop: '2px' }}>{formatDate(f.filing_date)} · {f.filing_method}</p>
                  <div style={{ display: 'flex', gap: '6px', marginTop: '4px', flexWrap: 'wrap' }}>
                    <span className={`tool-badge ${f.status === 'Confirmed' ? 'tool-badge--blue' : f.status === 'Overdue' || f.overdue_flag ? 'tool-badge--red' : 'tool-badge--gold'}`}>{f.status}</span>
                    {f.overdue_flag && <span className="tool-badge tool-badge--red">⚠️ OVERDUE</span>}
                    {f.deadline && <span className="dash-label" style={{ fontSize: '11px', alignSelf: 'center' }}>Deadline: {formatDate(f.deadline)}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── COSTS TAB ── */}
      {tab === 'costs' && (
        <div className="tool-section">
          <div className="tool-section-header">
            <p className="dash-label">{costs.length} entries · Total: £{totalCosts.toFixed(2)}</p>
            <p className="dash-body" style={{ fontSize: '11px', color: 'var(--navy-500)' }}>Via Finance Tracker</p>
          </div>
          {costs.length === 0 ? (
            <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center', padding: '24px 0' }}>No costs recorded. Use the Finance Tracker to log costs.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {costs.map((c) => (
                <div key={c.cost_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', background: 'var(--navy-50)', borderRadius: '8px', border: '1px solid var(--navy-100)' }}>
                  <div>
                    <p className="dash-body" style={{ fontWeight: 600, fontSize: '13px', color: 'var(--navy-900)' }}>{c.category}</p>
                    <p className="dash-label" style={{ marginTop: '2px' }}>{formatDate(c.date)}</p>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <p style={{ fontWeight: 700, fontSize: '14px', color: 'var(--gold-500, #c9a84c)' }}>£{Number(c.amount).toFixed(2)}</p>
                    <span className={`tool-badge ${c.paid_status === 'Paid' ? 'tool-badge--blue' : c.paid_status === 'Unpaid' ? 'tool-badge--red' : 'tool-badge--gold'}`} style={{ fontSize: '10px' }}>{c.paid_status}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── OUTCOMES TAB ── */}
      {tab === 'outcomes' && (
        <div className="tool-section">
          <div className="tool-section-header">
            <p className="dash-label">{outcomes.length} outcomes</p>
            <p className="dash-body" style={{ fontSize: '11px', color: 'var(--navy-500)' }}>Via Outcome Tracker</p>
          </div>
          {outcomes.length === 0 ? (
            <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center', padding: '24px 0' }}>No outcomes recorded. Use the Outcome Tracker to record hearing outcomes.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {outcomes.map((o) => (
                <div key={o.outcome_id} style={{ padding: '10px 12px', background: 'var(--navy-50)', borderRadius: '10px', border: '1px solid var(--navy-100)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p className="dash-body" style={{ fontWeight: 600, fontSize: '13px', color: 'var(--navy-900)' }}>{o.outcome_type}</p>
                      <p className="dash-label" style={{ marginTop: '2px' }}>{formatDate(o.outcome_date)}{o.hearing_type ? ` · ${o.hearing_type}` : ''}</p>
                      {o.order_summary && <p className="dash-body" style={{ fontSize: '12px', marginTop: '4px', color: 'var(--navy-600)' }}>{o.order_summary.substring(0, 150)}{o.order_summary.length > 150 ? '…' : ''}</p>}
                      {o.appeal_deadline && (
                        <p className="dash-body" style={{ fontSize: '11px', marginTop: '4px', color: '#c9a84c' }}>
                          ⚖️ Appeal deadline: {formatDate(o.appeal_deadline)} (FPR r.30.4)
                        </p>
                      )}
                    </div>
                    <div style={{ flexShrink: 0 }}>
                      {o.order_made && <span className="tool-badge tool-badge--red">Order Made</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── ALERTS TAB ── */}
      {tab === 'alerts' && (
        <div className="tool-section">
          <div className="tool-section-header">
            <p className="dash-label">{outstandingAlerts.length} outstanding alerts</p>
          </div>
          {outstandingAlerts.length === 0 ? (
            <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center', padding: '24px 0' }}>No outstanding alerts. All actions are up to date.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {outstandingAlerts.map((a) => (
                <div key={a.alert_id} style={{ padding: '10px 12px', background: 'var(--navy-50)', borderRadius: '10px', border: `1px solid ${a.priority === 'CRITICAL' ? 'rgba(239,68,68,0.4)' : a.priority === 'HIGH' ? 'rgba(249,115,22,0.3)' : 'var(--navy-100)'}` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginBottom: '4px' }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: priorityColor(a.priority), flexShrink: 0 }} />
                        <span style={{ fontSize: '10px', fontWeight: 700, color: priorityColor(a.priority) }}>{a.priority}</span>
                        <span className="dash-label" style={{ fontSize: '11px' }}>{a.alert_type}</span>
                      </div>
                      <p className="dash-body" style={{ fontSize: '13px', color: 'var(--navy-900)' }}>{a.alert_message}</p>
                      {a.due_date && <p className="dash-label" style={{ marginTop: '4px', fontSize: '11px' }}>Due: {formatDate(a.due_date)}</p>}
                    </div>
                    <button
                      className="tool-icon-btn"
                      onClick={() => dismissAlert(a.alert_id)}
                      aria-label="Dismiss alert"
                      style={{ flexShrink: 0 }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── PARTIES TAB ── */}
      {tab === 'parties' && (
        <div className="tool-section">
          <div className="tool-section-header">
            <p className="dash-label">{parties.length} parties</p>
            <button className="tool-add-btn" onClick={() => { setShowAddParty(!showAddParty); setSaveError(null); }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
              Add Party
            </button>
          </div>

          {showAddParty && (
            <div className="tool-add-form">
              <input className="tool-input" placeholder="Full name *" value={newParty.full_name} onChange={e => setNewParty(p => ({ ...p, full_name: e.target.value }))} />
              <select className="tool-input" value={newParty.role} onChange={e => setNewParty(p => ({ ...p, role: e.target.value }))}>
                {PARTY_ROLES.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
              <input className="tool-input" placeholder="Organisation / Firm (optional)" value={newParty.organisation} onChange={e => setNewParty(p => ({ ...p, organisation: e.target.value }))} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <input className="tool-input" placeholder="Email (optional)" type="email" value={newParty.email} onChange={e => setNewParty(p => ({ ...p, email: e.target.value }))} />
                <input className="tool-input" placeholder="Phone (optional)" type="tel" value={newParty.phone} onChange={e => setNewParty(p => ({ ...p, phone: e.target.value }))} />
              </div>
              <textarea className="tool-input tool-textarea" placeholder="Notes (optional)" value={newParty.notes} onChange={e => setNewParty(p => ({ ...p, notes: e.target.value }))} rows={2} />
              <div className="tool-form-actions">
                <button className="tool-btn-secondary" onClick={() => { setShowAddParty(false); setSaveError(null); }}>Cancel</button>
                <button className="tool-btn-primary" onClick={addParty} disabled={saving || !newParty.full_name.trim()}>
                  {saving ? 'Saving…' : 'Add Party'}
                </button>
              </div>
            </div>
          )}

          {parties.length === 0 ? (
            <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center', padding: '24px 0' }}>No parties added yet. Add solicitors, CAFCASS officers, and experts here.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {parties.map((party) => (
                <div key={party.id} style={{ padding: '10px 12px', background: 'var(--navy-50)', borderRadius: '10px', border: '1px solid var(--navy-100)' }}>
                  <p className="dash-body" style={{ fontWeight: 600, fontSize: '13px', color: 'var(--navy-900)' }}>{party.full_name}</p>
                  <span className="tool-badge tool-badge--blue" style={{ marginTop: '4px', display: 'inline-block' }}>{party.role}</span>
                  {party.organisation && <p className="dash-body" style={{ fontSize: '12px', marginTop: '4px' }}>{party.organisation}</p>}
                  {party.email && <p className="dash-body" style={{ fontSize: '12px', marginTop: '2px' }}>✉️ {party.email}</p>}
                  {party.phone && <p className="dash-body" style={{ fontSize: '12px', marginTop: '2px' }}>📞 {party.phone}</p>}
                  {party.notes && <p className="dash-body" style={{ fontSize: '12px', marginTop: '4px', color: 'var(--navy-600)' }}>{party.notes}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
