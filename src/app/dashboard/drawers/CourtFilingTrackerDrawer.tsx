'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createClient, getSafeUser } from '@/lib/supabase/client';
import { useDashboardIntegration } from '@/contexts/DashboardIntegrationContext';
import { useActiveCase } from '@/contexts/ActiveCaseContext';

// ─── Types ────────────────────────────────────────────────────────────────────

interface FilingRecord {
  filing_id: string;
  case_id: string;
  document_id: string | null;
  document_name: string;
  filing_date: string;
  filing_method: string;
  confirmation_ref: string | null;
  deadline: string | null;
  status: FilingStatus;
  overdue_flag: boolean;
  hearing_date: string | null;
  hearing_type: string | null;
  created_at: string;
}

interface FilingAlert {
  alert_id: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  type: string;
  message: string;
  resolved: boolean;
  created_at: string;
}

type FilingStatus = 'Pending' | 'Submitted' | 'Confirmed' | 'Overdue' | 'Rejected' | 'Re-filed';
type Tab = 'filings' | 'deadlines' | 'history';

// ─── Constants ────────────────────────────────────────────────────────────────

const FILING_METHODS = [
  'HMCTS Online Portal',
  'Email to Court Office',
  'Personal Delivery',
  'Recorded Post',
] as const;

const STATUS_VALUES: FilingStatus[] = ['Pending', 'Submitted', 'Confirmed', 'Overdue', 'Rejected', 'Re-filed'];

const STATUS_CONFIG: Record<FilingStatus, { label: string; color: string; bg: string }> = {
  Pending:   { label: 'Pending',   color: '#b45309', bg: '#fef3c7' },
  Submitted: { label: 'Submitted', color: '#1d4ed8', bg: '#dbeafe' },
  Confirmed: { label: 'Confirmed', color: '#15803d', bg: '#dcfce7' },
  Overdue:   { label: 'OVERDUE',   color: '#dc2626', bg: '#fee2e2' },
  Rejected:  { label: 'Rejected',  color: '#7c3aed', bg: '#ede9fe' },
  'Re-filed':{ label: 'Re-filed',  color: '#0369a1', bg: '#e0f2fe' },
};

const DOCUMENT_TYPES = [
  'Court Bundle (PD27A 2026)',
  'Position Statement',
  'Witness Statement',
  'Form E (Financial Remedies)',
  'C100 Application',
  'C100 Application (Urgent/Without Notice)',
  'Expert Report',
  'Response to Section 7 Report',
  'Skeleton Argument',
  'Chronology',
  'Allegations Schedule (PD12J 2026)',
  'Consent Order',
  'Financial Schedule',
  'Other',
];

const EMPTY_FORM = {
  document_name: '',
  document_type: 'Court Bundle (PD27A 2026)',
  filing_date: new Date().toISOString().split('T')[0],
  filing_method: 'HMCTS Online Portal' as typeof FILING_METHODS[number],
  confirmation_ref: '',
  deadline: '',
  status: 'Pending' as FilingStatus,
  hearing_date: '',
  hearing_type: '',
  fda_date: '',
};

// ─── Working Days Helpers ─────────────────────────────────────────────────────

function addWorkingDays(date: Date, days: number): Date {
  const result = new Date(date);
  let added = 0;
  const direction = days >= 0 ? 1 : -1;
  const target = Math.abs(days);
  while (added < target) {
    result.setDate(result.getDate() + direction);
    const dow = result.getDay();
    if (dow !== 0 && dow !== 6) added++;
  }
  return result;
}

function workingDaysBetween(from: Date, to: Date): number {
  let count = 0;
  const current = new Date(from);
  current.setHours(0, 0, 0, 0);
  const end = new Date(to);
  end.setHours(0, 0, 0, 0);
  while (current < end) {
    current.setDate(current.getDate() + 1);
    const dow = current.getDay();
    if (dow !== 0 && dow !== 6) count++;
  }
  return count;
}

function autoDeadline(documentName: string, hearingDate: string, fdaDate: string): string {
  const name = documentName.toLowerCase();
  if (!name) return '';

  // Court bundle: 5 working days before hearing (PD27A 2026) — NEVER 2 days
  if (name.includes('bundle')) {
    if (!hearingDate) return '';
    const d = addWorkingDays(new Date(hearingDate), -5);
    return d.toISOString().split('T')[0];
  }

  // Form E: 28 days from FDA date (FPR 2010 r.9.14)
  if (name.includes('form e')) {
    if (!fdaDate) return '';
    const d = new Date(fdaDate);
    d.setDate(d.getDate() + 28);
    return d.toISOString().split('T')[0];
  }

  // C100 urgent: same day
  if (name.includes('c100') && name.includes('urgent')) {
    return new Date().toISOString().split('T')[0];
  }

  // Position statements: 7 working days before hearing
  if (name.includes('position statement')) {
    if (!hearingDate) return '';
    const d = addWorkingDays(new Date(hearingDate), -7);
    return d.toISOString().split('T')[0];
  }

  return '';
}

function formatDate(d: string | null): string {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return d;
  }
}

function deadlineUrgency(deadline: string | null, status: FilingStatus): 'overdue' | 'critical' | 'warning' | 'safe' | 'none' {
  if (!deadline || status === 'Confirmed') return 'none';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dl = new Date(deadline);
  dl.setHours(0, 0, 0, 0);
  const diff = Math.round((dl.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diff < 0) return 'overdue';
  if (diff <= 2) return 'critical';
  if (diff <= 5) return 'warning';
  return 'safe';
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function CourtFilingTrackerDrawer() {
  const supabase = useMemo(() => createClient(), []);
  const { refresh: refreshIntegration } = useDashboardIntegration();
  const { activeCase } = useActiveCase();

  const [tab, setTab] = useState<Tab>('filings');
  const [filings, setFilings] = useState<FilingRecord[]>([]);
  const [alerts, setAlerts] = useState<FilingAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [confirmingRef, setConfirmingRef] = useState<string | null>(null);
  const [confirmRefInput, setConfirmRefInput] = useState('');
  const [confirmRefSaving, setConfirmRefSaving] = useState(false);

  // Auto-populate deadline when document type or hearing date changes
  useEffect(() => {
    const auto = autoDeadline(formData.document_name || formData.document_type, formData.hearing_date, formData.fda_date);
    if (auto && !formData.deadline) {
      setFormData(p => ({ ...p, deadline: auto }));
    }
  }, [formData.document_name, formData.document_type, formData.hearing_date, formData.fda_date]);

  const loadFilings = useCallback(async (uid: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/ai/court-filing-tracker?user_id=${uid}${activeCase?.id ? `&case_id=${activeCase.id}` : ''}`);
      const json = await res.json();
      setFilings(json.filings || []);
      setAlerts(json.alerts || []);
    } catch {
      // Fallback: direct Supabase query
      try {
        const { data: cases } = await supabase.from('cases').select('id').eq('user_id', uid);
        const caseIds = (cases || []).map((c: { id: string }) => c.id);
        if (caseIds.length > 0) {
          const { data } = await supabase
            .from('filings')
            .select('*')
            .in('case_id', caseIds)
            .order('filing_date', { ascending: false });
          setFilings(data || []);
        }
      } catch {
        setFilings([]);
      }
    } finally {
      setLoading(false);
    }
  }, [supabase, activeCase?.id]);

  useEffect(() => {
    const init = async () => {
      const user = await getSafeUser();
      if (user) {
        setUserId(user.id);
        loadFilings(user.id);
      }
    };
    init();
  }, [loadFilings]);

  // Auto-populate hearing dates from Scheduler (Governing Rule 3)
  useEffect(() => {
    if (!activeCase?.id) return;
    const fetchHearings = async () => {
      const { data } = await supabase
        .from('hearings')
        .select('hearing_id, hearing_type, hearing_date, bundle_deadline')
        .eq('case_id', activeCase.id)
        .order('hearing_date', { ascending: true })
        .limit(1);
      if (data && data.length > 0) {
        const next = data[0];
        setFormData(p => ({
          ...p,
          hearing_date: p.hearing_date || next.hearing_date || '',
          hearing_type: p.hearing_type || next.hearing_type || '',
          deadline: p.deadline || next.bundle_deadline || '',
        }));
      }
    };
    fetchHearings();
  }, [activeCase?.id, supabase]);

  const handleSave = async () => {
    if (!userId || !formData.document_name.trim() || !formData.filing_date || !formData.filing_method) {
      setSaveError('Document name, filing date, and filing method are required.');
      return;
    }
    if (!activeCase?.id) {
      setSaveError('Please select an active case before adding a filing.');
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const res = await fetch('/api/ai/court-filing-tracker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          case_id: activeCase.id,
          document_name: formData.document_name.trim() || formData.document_type,
          filing_date: formData.filing_date,
          filing_method: formData.filing_method,
          confirmation_ref: formData.confirmation_ref.trim() || undefined,
          deadline: formData.deadline || undefined,
          status: formData.status,
          hearing_date: formData.hearing_date || undefined,
          hearing_type: formData.hearing_type || undefined,
          fda_date: formData.fda_date || undefined,
          user_id: userId,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save filing');
      setShowAddForm(false);
      setFormData(EMPTY_FORM);
      loadFilings(userId);
      refreshIntegration();
    } catch (err: unknown) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save filing. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddConfirmation = async (filingId: string) => {
    if (!confirmRefInput.trim() || !userId || !activeCase?.id) return;
    setConfirmRefSaving(true);
    try {
      const res = await fetch('/api/ai/court-filing-tracker', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filing_id: filingId,
          status: 'Confirmed',
          confirmation_ref: confirmRefInput.trim(),
          user_id: userId,
          case_id: activeCase.id,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save confirmation');
      setConfirmingRef(null);
      setConfirmRefInput('');
      loadFilings(userId);
      refreshIntegration();
    } catch (err: unknown) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save confirmation');
    } finally {
      setConfirmRefSaving(false);
    }
  };

  const handleStatusUpdate = async (filingId: string, newStatus: FilingStatus) => {
    if (!userId || !activeCase?.id) return;
    try {
      await fetch('/api/ai/court-filing-tracker', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filing_id: filingId,
          status: newStatus,
          user_id: userId,
          case_id: activeCase.id,
        }),
      });
      loadFilings(userId);
      refreshIntegration();
    } catch {
      // silent
    }
  };

  const filtered = filings.filter(f => filterStatus === 'all' || f.status === filterStatus);

  const stats = {
    total: filings.length,
    pending: filings.filter(f => f.status === 'Pending').length,
    overdue: filings.filter(f => f.overdue_flag || f.status === 'Overdue').length,
    confirmed: filings.filter(f => f.status === 'Confirmed').length,
  };

  const criticalAlerts = alerts.filter(a => a.priority === 'CRITICAL' && !a.resolved);
  const highAlerts = alerts.filter(a => a.priority === 'HIGH' && !a.resolved);

  if (loading) {
    return (
      <div className="tool-loading">
        <div className="tool-spinner" />
        <p className="dash-body">Loading filing tracker…</p>
      </div>
    );
  }

  return (
    <div className="tool-drawer-root">

      {/* CRITICAL Overdue Alerts */}
      {criticalAlerts.length > 0 && (
        <div style={{
          background: '#fee2e2',
          border: '2px solid #dc2626',
          borderRadius: '8px',
          padding: '12px 14px',
          marginBottom: '16px',
        }}>
          <p style={{ color: '#dc2626', fontWeight: 700, fontSize: '12px', marginBottom: '6px', letterSpacing: '0.05em' }}>
            ⚠ CRITICAL — OVERDUE FILINGS
          </p>
          {criticalAlerts.map(a => (
            <p key={a.alert_id} style={{ color: '#991b1b', fontSize: '12px', marginBottom: '4px' }}>
              {a.message}
            </p>
          ))}
        </div>
      )}

      {/* HIGH Priority Alerts */}
      {highAlerts.length > 0 && (
        <div style={{
          background: '#fef3c7',
          border: '1px solid #d97706',
          borderRadius: '8px',
          padding: '10px 14px',
          marginBottom: '16px',
        }}>
          {highAlerts.map(a => (
            <p key={a.alert_id} style={{ color: '#92400e', fontSize: '12px', marginBottom: '2px' }}>
              {a.message}
            </p>
          ))}
        </div>
      )}

      {/* Stats */}
      <div className="tool-stats-row" style={{ marginBottom: '16px' }}>
        <div className="tool-stat">
          <p className="dash-value" style={{ fontSize: '22px' }}>{stats.total}</p>
          <p className="dash-label">Total</p>
        </div>
        <div className="tool-stat">
          <p className="dash-value" style={{ fontSize: '22px', color: '#b45309' }}>{stats.pending}</p>
          <p className="dash-label">Pending</p>
        </div>
        <div className="tool-stat">
          <p className="dash-value" style={{ fontSize: '22px', color: '#dc2626' }}>{stats.overdue}</p>
          <p className="dash-label">Overdue</p>
        </div>
        <div className="tool-stat">
          <p className="dash-value" style={{ fontSize: '22px', color: '#15803d' }}>{stats.confirmed}</p>
          <p className="dash-label">Confirmed</p>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '4px', marginBottom: '16px', borderBottom: '1px solid var(--border)' }}>
        {(['filings', 'deadlines', 'history'] as Tab[]).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              padding: '8px 14px',
              fontSize: '12px',
              fontWeight: tab === t ? 700 : 400,
              color: tab === t ? 'var(--navy-900)' : 'var(--muted)',
              borderBottom: tab === t ? '2px solid var(--navy-900)' : '2px solid transparent',
              background: 'none',
              border: 'none',
              borderBottom: tab === t ? '2px solid var(--navy-900)' : '2px solid transparent',
              cursor: 'pointer',
              textTransform: 'capitalize',
            }}
          >
            {t === 'filings' ? 'Filings' : t === 'deadlines' ? 'Deadlines' : 'History'}
          </button>
        ))}
      </div>

      {/* ── TAB: FILINGS ── */}
      {tab === 'filings' && (
        <>
          {/* Filter + Add */}
          <div className="tool-section-header" style={{ marginBottom: '12px' }}>
            <select
              className="tool-input"
              style={{ width: 'auto', fontSize: '12px', padding: '6px 10px' }}
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value)}
            >
              <option value="all">All statuses</option>
              {STATUS_VALUES.map(s => (
                <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>
              ))}
            </select>
            <button className="tool-add-btn" onClick={() => { setShowAddForm(true); setSaveError(null); setFormData(EMPTY_FORM); }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Add Filing
            </button>
          </div>

          {/* Add Form */}
          {showAddForm && (
            <div className="tool-add-form" style={{ marginBottom: '16px' }}>
              <p style={{ fontSize: '11px', color: 'var(--muted)', marginBottom: '8px', fontWeight: 600, letterSpacing: '0.05em' }}>
                NEW FILING RECORD
              </p>

              {/* Document Name */}
              <input
                className="tool-input"
                placeholder="Document name *"
                value={formData.document_name}
                onChange={e => setFormData(p => ({ ...p, document_name: e.target.value, deadline: '' }))}
              />

              {/* Document Type */}
              <select
                className="tool-input"
                value={formData.document_type}
                onChange={e => setFormData(p => ({ ...p, document_type: e.target.value, document_name: p.document_name || e.target.value, deadline: '' }))}
              >
                {DOCUMENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>

              {/* Filing Date + Filing Method */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <p className="dash-label" style={{ marginBottom: '4px' }}>Filing Date *</p>
                  <input
                    className="tool-input"
                    type="date"
                    value={formData.filing_date}
                    onChange={e => setFormData(p => ({ ...p, filing_date: e.target.value }))}
                  />
                </div>
                <div>
                  <p className="dash-label" style={{ marginBottom: '4px' }}>Filing Method *</p>
                  <select
                    className="tool-input"
                    value={formData.filing_method}
                    onChange={e => setFormData(p => ({ ...p, filing_method: e.target.value as typeof FILING_METHODS[number] }))}
                  >
                    {FILING_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
              </div>

              {/* Hearing Date + Hearing Type */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <p className="dash-label" style={{ marginBottom: '4px' }}>Hearing Date</p>
                  <input
                    className="tool-input"
                    type="date"
                    value={formData.hearing_date}
                    onChange={e => setFormData(p => ({ ...p, hearing_date: e.target.value, deadline: '' }))}
                  />
                </div>
                <div>
                  <p className="dash-label" style={{ marginBottom: '4px' }}>Hearing Type</p>
                  <input
                    className="tool-input"
                    placeholder="e.g. FDA, FDR, Final"
                    value={formData.hearing_type}
                    onChange={e => setFormData(p => ({ ...p, hearing_type: e.target.value }))}
                  />
                </div>
              </div>

              {/* FDA Date (for Form E) */}
              {(formData.document_name.toLowerCase().includes('form e') || formData.document_type.toLowerCase().includes('form e')) && (
                <div>
                  <p className="dash-label" style={{ marginBottom: '4px' }}>FDA Date (for Form E 28-day deadline — FPR 2010 r.9.14)</p>
                  <input
                    className="tool-input"
                    type="date"
                    value={formData.fda_date}
                    onChange={e => setFormData(p => ({ ...p, fda_date: e.target.value, deadline: '' }))}
                  />
                </div>
              )}

              {/* Deadline (auto-populated) */}
              <div>
                <p className="dash-label" style={{ marginBottom: '4px' }}>
                  Deadline
                  {formData.deadline && (
                    <span style={{ color: '#15803d', marginLeft: '6px', fontSize: '11px' }}>
                      ✓ Auto-calculated
                    </span>
                  )}
                </p>
                <input
                  className="tool-input"
                  type="date"
                  value={formData.deadline}
                  onChange={e => setFormData(p => ({ ...p, deadline: e.target.value }))}
                />
                {(formData.document_name.toLowerCase().includes('bundle') || formData.document_type.toLowerCase().includes('bundle')) && (
                  <p style={{ fontSize: '11px', color: '#1d4ed8', marginTop: '3px' }}>
                    PD27A 2026: Court bundle deadline = 5 working days before hearing
                  </p>
                )}
              </div>

              {/* Status */}
              <div>
                <p className="dash-label" style={{ marginBottom: '4px' }}>Status</p>
                <select
                  className="tool-input"
                  value={formData.status}
                  onChange={e => setFormData(p => ({ ...p, status: e.target.value as FilingStatus }))}
                >
                  {STATUS_VALUES.map(s => <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>)}
                </select>
              </div>

              {/* Confirmation Reference */}
              <div>
                <p className="dash-label" style={{ marginBottom: '4px' }}>
                  Confirmation Reference
                  <span style={{ color: '#dc2626', marginLeft: '6px', fontSize: '11px' }}>
                    ⚠ Immutable once saved — stored in Secure Vault
                  </span>
                </p>
                <input
                  className="tool-input"
                  placeholder="HMCTS portal ref / email receipt ref"
                  value={formData.confirmation_ref}
                  onChange={e => setFormData(p => ({ ...p, confirmation_ref: e.target.value }))}
                />
              </div>

              {saveError && (
                <div className="ai-drawer-error">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                  <span>{saveError}</span>
                </div>
              )}

              <div className="tool-form-actions">
                <button
                  className="tool-btn-secondary"
                  onClick={() => { setShowAddForm(false); setSaveError(null); setFormData(EMPTY_FORM); }}
                >
                  Cancel
                </button>
                <button className="tool-btn-primary" onClick={handleSave} disabled={saving}>
                  {saving ? 'Saving…' : 'Add Filing'}
                </button>
              </div>
            </div>
          )}

          {/* Filings List */}
          {filtered.length === 0 ? (
            <div className="tool-empty-state">
              <div className="tool-empty-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
              </div>
              <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center' }}>
                No filings yet. Track your first court document submission.
              </p>
            </div>
          ) : (
            <div className="tool-filing-list">
              {filtered.map(filing => {
                const sc = STATUS_CONFIG[filing.status] || { label: filing.status, color: '#6b7280', bg: '#f3f4f6' };
                const urgency = deadlineUrgency(filing.deadline, filing.status);
                const isConfirmingThis = confirmingRef === filing.filing_id;

                return (
                  <div
                    key={filing.filing_id}
                    className="tool-filing-item"
                    style={{
                      borderLeft: urgency === 'overdue' ? '3px solid #dc2626'
                        : urgency === 'critical' ? '3px solid #ea580c'
                        : urgency === 'warning'? '3px solid #d97706' :'3px solid transparent',
                    }}
                  >
                    <div style={{ flex: 1 }}>
                      {/* Header row */}
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                        <p className="dash-body" style={{ color: 'var(--navy-900)', fontWeight: 600, fontSize: '13px' }}>
                          {filing.document_name}
                        </p>
                        <span style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: '4px',
                          background: sc.bg,
                          color: sc.color,
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                        }}>
                          {sc.label}
                        </span>
                      </div>

                      {/* Meta row */}
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
                        <span className="dash-label">Filed: {formatDate(filing.filing_date)}</span>
                        <span className="dash-label">via {filing.filing_method}</span>
                        {filing.hearing_date && <span className="dash-label">Hearing: {formatDate(filing.hearing_date)}</span>}
                      </div>

                      {/* Deadline row */}
                      {filing.deadline && (
                        <div style={{ marginTop: '4px' }}>
                          <span style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            color: urgency === 'overdue' ? '#dc2626'
                              : urgency === 'critical' ? '#ea580c'
                              : urgency === 'warning'? '#d97706' :'#15803d',
                          }}>
                            {urgency === 'overdue' ? '⚠ OVERDUE — ' : ''}
                            Deadline: {formatDate(filing.deadline)}
                          </span>
                        </div>
                      )}

                      {/* Confirmation ref */}
                      {filing.confirmation_ref && (
                        <div style={{ marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#15803d" strokeWidth="2.5" aria-hidden="true">
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                          <span style={{ fontSize: '11px', color: '#15803d', fontWeight: 600 }}>
                            Ref: {filing.confirmation_ref}
                            {filing.confirmation_locked && (
                              <span style={{ marginLeft: '4px', color: '#6b7280' }}>🔒 Locked</span>
                            )}
                          </span>
                        </div>
                      )}

                      {/* Add confirmation ref (if not yet set) */}
                      {!filing.confirmation_ref && filing.status !== 'Pending' && (
                        <>
                          {isConfirmingThis ? (
                            <div style={{ marginTop: '8px', display: 'flex', gap: '6px' }}>
                              <input
                                className="tool-input"
                                style={{ flex: 1, fontSize: '12px', padding: '5px 8px' }}
                                placeholder="Enter confirmation reference…"
                                value={confirmRefInput}
                                onChange={e => setConfirmRefInput(e.target.value)}
                              />
                              <button
                                className="tool-btn-primary"
                                style={{ fontSize: '11px', padding: '5px 10px' }}
                                onClick={() => handleAddConfirmation(filing.filing_id)}
                                disabled={confirmRefSaving || !confirmRefInput.trim()}
                              >
                                {confirmRefSaving ? '…' : 'Save'}
                              </button>
                              <button
                                className="tool-btn-secondary"
                                style={{ fontSize: '11px', padding: '5px 8px' }}
                                onClick={() => { setConfirmingRef(null); setConfirmRefInput(''); }}
                              >
                                ✕
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => { setConfirmingRef(filing.filing_id); setConfirmRefInput(''); }}
                              style={{
                                marginTop: '6px',
                                fontSize: '11px',
                                color: '#1d4ed8',
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                padding: 0,
                                textDecoration: 'underline',
                              }}
                            >
                              + Add confirmation reference
                            </button>
                          )}
                        </>
                      )}

                      {/* Status update buttons */}
                      {filing.status === 'Pending' && (
                        <div style={{ marginTop: '8px', display: 'flex', gap: '6px' }}>
                          <button
                            className="tool-btn-secondary"
                            style={{ fontSize: '11px', padding: '4px 10px' }}
                            onClick={() => handleStatusUpdate(filing.filing_id, 'Submitted')}
                          >
                            Mark Submitted
                          </button>
                        </div>
                      )}
                      {filing.status === 'Submitted' && (
                        <div style={{ marginTop: '8px', display: 'flex', gap: '6px' }}>
                          <button
                            className="tool-btn-primary"
                            style={{ fontSize: '11px', padding: '4px 10px' }}
                            onClick={() => { setConfirmingRef(filing.filing_id); setConfirmRefInput(''); }}
                          >
                            Mark Confirmed
                          </button>
                        </div>
                      )}
                      {filing.status === 'Rejected' && (
                        <div style={{ marginTop: '8px' }}>
                          <button
                            className="tool-btn-secondary"
                            style={{ fontSize: '11px', padding: '4px 10px' }}
                            onClick={() => handleStatusUpdate(filing.filing_id, 'Re-filed')}
                          >
                            Mark Re-filed
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ── TAB: DEADLINES ── */}
      {tab === 'deadlines' && (
        <div>
          <p style={{ fontSize: '11px', color: 'var(--muted)', marginBottom: '12px', fontWeight: 600, letterSpacing: '0.05em' }}>
            DEADLINE RULES — PROMPT BLOCK 5.5
          </p>

          {/* Deadline rules reference */}
          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '8px', padding: '12px', marginBottom: '16px' }}>
            <p style={{ fontSize: '12px', fontWeight: 700, color: 'var(--navy-900)', marginBottom: '8px' }}>
              Governing Deadline Rules
            </p>
            {[
              { doc: 'Court Bundle', rule: '5 working days before hearing (PD27A 2026) — NEVER 2 days', urgent: true },
              { doc: 'Position Statements', rule: 'Per directions order (typically 7 days before hearing)', urgent: false },
              { doc: 'Witness Statements', rule: 'Per directions order', urgent: false },
              { doc: 'Form E', rule: '28 days from FDA date (FPR 2010 r.9.14)', urgent: false },
              { doc: 'C100 Urgent', rule: 'Same day as application if without notice', urgent: true },
              { doc: 'Expert Reports', rule: 'Per court timetable direction', urgent: false },
              { doc: 'Response to S7', rule: 'Per directions order', urgent: false },
            ].map(item => (
              <div key={item.doc} style={{ display: 'flex', gap: '8px', marginBottom: '6px', alignItems: 'flex-start' }}>
                <span style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  padding: '2px 6px',
                  borderRadius: '3px',
                  background: item.urgent ? '#fee2e2' : '#f3f4f6',
                  color: item.urgent ? '#dc2626' : '#374151',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}>
                  {item.doc}
                </span>
                <span style={{ fontSize: '12px', color: 'var(--navy-900)' }}>{item.rule}</span>
              </div>
            ))}
          </div>

          {/* Upcoming deadlines from filings */}
          <p style={{ fontSize: '11px', color: 'var(--muted)', marginBottom: '8px', fontWeight: 600, letterSpacing: '0.05em' }}>
            UPCOMING DEADLINES
          </p>
          {filings
            .filter(f => f.deadline && f.status !== 'Confirmed')
            .sort((a, b) => (a.deadline || '').localeCompare(b.deadline || ''))
            .map(f => {
              const urgency = deadlineUrgency(f.deadline, f.status);
              const today = new Date();
              today.setHours(0, 0, 0, 0);
              const dl = f.deadline ? new Date(f.deadline) : null;
              const daysLeft = dl ? Math.round((dl.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)) : null;

              return (
                <div
                  key={f.filing_id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '6px',
                    marginBottom: '8px',
                    background: urgency === 'overdue' ? '#fee2e2'
                      : urgency === 'critical' ? '#fff7ed'
                      : urgency === 'warning'? '#fefce8' :'var(--surface)',
                    border: `1px solid ${urgency === 'overdue' ? '#fca5a5'
                      : urgency === 'critical' ? '#fed7aa'
                      : urgency === 'warning'? '#fde68a' :'var(--border)'}`,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--navy-900)' }}>{f.document_name}</p>
                    <span style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      color: urgency === 'overdue' ? '#dc2626'
                        : urgency === 'critical' ? '#ea580c'
                        : urgency === 'warning'? '#d97706' :'#15803d',
                    }}>
                      {urgency === 'overdue' ? 'OVERDUE'
                        : daysLeft === 0 ? 'TODAY'
                        : daysLeft === 1 ? '1 day left'
                        : `${daysLeft} days left`}
                    </span>
                  </div>
                  <p style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '2px' }}>
                    Deadline: {formatDate(f.deadline)} · Status: {f.status}
                  </p>
                </div>
              );
            })}

          {filings.filter(f => f.deadline && f.status !== 'Confirmed').length === 0 && (
            <p className="dash-body" style={{ fontSize: '13px', color: 'var(--muted)', textAlign: 'center', padding: '20px 0' }}>
              No pending deadlines.
            </p>
          )}
        </div>
      )}

      {/* ── TAB: HISTORY ── */}
      {tab === 'history' && (
        <div>
          <p style={{ fontSize: '11px', color: 'var(--muted)', marginBottom: '12px', fontWeight: 600, letterSpacing: '0.05em' }}>
            ALL FILING RECORDS — IMMUTABLE AUDIT TRAIL
          </p>
          <p style={{ fontSize: '11px', color: '#6b7280', marginBottom: '12px', fontStyle: 'italic' }}>
            Every filing record is written to the filings table and audit_log. Confirmation references are stored immutably in Secure Vault and cannot be modified once entered.
          </p>

          {filings.length === 0 ? (
            <p className="dash-body" style={{ fontSize: '13px', color: 'var(--muted)', textAlign: 'center', padding: '20px 0' }}>
              No filing history yet.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {filings.map(f => {
                const sc = STATUS_CONFIG[f.status] || { label: f.status, color: '#6b7280', bg: '#f3f4f6' };
                return (
                  <div
                    key={f.filing_id}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '6px',
                      background: 'var(--surface)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                      <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--navy-900)' }}>{f.document_name}</p>
                      <span style={{
                        fontSize: '10px',
                        fontWeight: 700,
                        padding: '2px 6px',
                        borderRadius: '3px',
                        background: sc.bg,
                        color: sc.color,
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                      }}>
                        {sc.label}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
                      <span className="dash-label">Filed: {formatDate(f.filing_date)}</span>
                      <span className="dash-label">{f.filing_method}</span>
                      {f.deadline && <span className="dash-label">Deadline: {formatDate(f.deadline)}</span>}
                    </div>
                    {f.confirmation_ref && (
                      <p style={{ fontSize: '11px', color: '#15803d', marginTop: '4px', fontWeight: 600 }}>
                        🔒 Confirmation Ref: {f.confirmation_ref} (Stored in Secure Vault)
                      </p>
                    )}
                    <p style={{ fontSize: '10px', color: 'var(--muted)', marginTop: '4px' }}>
                      Record ID: {f.filing_id} · Created: {formatDate(f.created_at)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
