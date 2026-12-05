'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createClient, getSafeUser } from '@/lib/supabase/client';
import { parseDateSafe, formatDateShort } from '@/lib/dateUtils';
import { useDashboardIntegration } from '@/contexts/DashboardIntegrationContext';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Hearing {
  hearing_id: string;
  case_id: string;
  hearing_type: string;
  hearing_date: string;
  hearing_time: string | null;
  court: string | null;
  judge: string | null;
  bundle_deadline: string | null;
  checklist_id: string | null;
  outcome_recorded: boolean;
  created_at: string;
}

interface DeadlineItem {
  deadline_id: string;
  case_id: string;
  hearing_id: string | null;
  deadline_type: string;
  due_date: string;
  description: string | null;
  completed: boolean;
}

interface CaseOption {
  id: string;
  title: string;
  case_number: string | null;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const HEARING_TYPES = [
  'FHDRA',
  'DRA',
  'FDA',
  'FDR',
  'Fact-Finding Hearing',
  'Final Hearing',
  'Mention / Review',
  'Urgent Without Notice Application',
  'Return Date',
  'Appeal Hearing',
  'CAFCASS Review',
] as const;

const DEADLINE_TYPES = [
  'Position Statement',
  'Witness Statement',
  'Form E',
  'Expert Report',
  'CAFCASS Section 7',
] as const;

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

// English public holidays 2025–2027 (client-side mirror for bundle deadline preview)
const ENGLISH_PUBLIC_HOLIDAYS = new Set([
  '2025-01-01','2025-04-18','2025-04-21','2025-05-05','2025-05-26',
  '2025-08-25','2025-12-25','2025-12-26',
  '2026-01-01','2026-04-03','2026-04-06','2026-05-04','2026-05-25',
  '2026-08-31','2026-12-25','2026-12-28',
  '2027-01-01','2027-03-26','2027-03-29','2027-05-03','2027-05-31',
  '2027-08-30','2027-12-27','2027-12-28',
]);

// ─── Helpers ──────────────────────────────────────────────────────────────────

function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * PD27A 2026 — 5 working days before hearing_date
 * Excludes weekends and English public holidays.
 * Non-negotiable. Never 2 days. Never pre-2026 rules.
 */
function calculateBundleDeadline(hearingDateStr: string): string {
  const hearing = parseDateSafe(hearingDateStr);
  let workingDaysRemaining = 5;
  const check = new Date(hearing);
  check.setDate(check.getDate() - 1);

  while (workingDaysRemaining > 0) {
    const dow = check.getDay(); // 0=Sun, 6=Sat
    const iso = toISODate(check);
    if (dow !== 0 && dow !== 6 && !ENGLISH_PUBLIC_HOLIDAYS.has(iso)) {
      workingDaysRemaining--;
    }
    if (workingDaysRemaining > 0) {
      check.setDate(check.getDate() - 1);
    }
  }
  return toISODate(check);
}

/**
 * Calculate a date N working days before a given date
 * (used for 10-working-day bundle preparation alert)
 */
function subtractWorkingDays(fromDateStr: string, days: number): string {
  const from = parseDateSafe(fromDateStr);
  let remaining = days;
  const check = new Date(from);
  check.setDate(check.getDate() - 1);

  while (remaining > 0) {
    const dow = check.getDay();
    const iso = toISODate(check);
    if (dow !== 0 && dow !== 6 && !ENGLISH_PUBLIC_HOLIDAYS.has(iso)) {
      remaining--;
    }
    if (remaining > 0) {
      check.setDate(check.getDate() - 1);
    }
  }
  return toISODate(check);
}

function getDaysUntil(dateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = parseDateSafe(dateStr);
  d.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function getDaysLabel(days: number): string {
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  if (days < 0) return `${Math.abs(days)}d ago`;
  return `${days}d`;
}

function urgencyColor(days: number): string {
  if (days <= 0) return 'var(--danger)';
  if (days <= 7) return 'var(--danger)';
  if (days <= 21) return 'var(--warning)';
  return 'var(--gold-400)';
}

function priorityBadgeClass(days: number): string {
  if (days <= 7) return 'tool-badge--red';
  if (days <= 21) return 'tool-badge--warning';
  return 'tool-badge--gold';
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function SchedulerDrawer() {
  const supabase = useMemo(() => createClient(), []);
  const { refresh: refreshIntegration } = useDashboardIntegration();

  const [userId, setUserId] = useState<string | null>(null);
  const [cases, setCases] = useState<CaseOption[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [hearings, setHearings] = useState<Hearing[]>([]);
  const [deadlines, setDeadlines] = useState<DeadlineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'calendar' | 'deadlines' | 'add'>('calendar');
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  // Add hearing form
  const [form, setForm] = useState({
    hearing_type: 'FHDRA' as typeof HEARING_TYPES[number],
    hearing_date: '',
    hearing_time: '',
    court: '',
    judge: '',
  });

  // Add deadline form
  const [deadlineForm, setDeadlineForm] = useState({
    deadline_type: 'Position Statement' as typeof DEADLINE_TYPES[number],
    due_date: '',
    description: '',
    hearing_id: '',
  });
  const [addingDeadline, setAddingDeadline] = useState(false);

  // Computed bundle deadline preview
  const bundleDeadlinePreview = useMemo(() => {
    if (!form.hearing_date) return null;
    try { return calculateBundleDeadline(form.hearing_date); } catch { return null; }
  }, [form.hearing_date]);

  // ─── Data loading ──────────────────────────────────────────────────────────

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const user = await getSafeUser();
      if (!user) return;
      setUserId(user.id);

      const { data: casesData } = await supabase
        .from('cases')
        .select('id, title, case_number')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      const caseList = casesData || [];
      setCases(caseList);

      const activeCaseId = selectedCaseId || caseList[0]?.id || null;
      if (!selectedCaseId && caseList[0]?.id) setSelectedCaseId(caseList[0].id);

      if (activeCaseId) {
        const res = await Promise.all([
          supabase
            .from('hearings')
            .select('*')
            .eq('case_id', activeCaseId)
            .order('hearing_date', { ascending: true }),
          supabase
            .from('deadline_items')
            .select('*')
            .eq('case_id', activeCaseId)
            .order('due_date', { ascending: true }),
        ]);
        const hearingData = res[0].data;
        const deadlineData = res[1].data;
        setHearings(hearingData || []);
        setDeadlines(deadlineData || []);
      }
    } catch {
      // silent — empty state shown
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => { loadData(); }, [loadData]);

  // ─── Write alerts helper ───────────────────────────────────────────────────

  const writeAlerts = useCallback(async (
    caseId: string,
    hearingType: string,
    hearingDate: string,
    bundleDeadline: string,
    hearingId: string,
  ) => {
    const currentUserId = userId;
    const daysToHearing = getDaysUntil(hearingDate);
    const bundlePrepDate = subtractWorkingDays(hearingDate, 10);

    const alerts = [
      {
        case_id: caseId,
        user_id: currentUserId,
        alert_type: 'hearing_countdown',
        priority: 'HIGH',
        due_date: hearingDate,
        alert_message: `${hearingType} on ${formatDateShort(hearingDate)} — ${daysToHearing} days remaining`,
        tool_link: 'scheduler',
        dismissed: false,
      },
      {
        case_id: caseId,
        user_id: currentUserId,
        alert_type: 'bundle_deadline',
        priority: 'CRITICAL',
        due_date: bundleDeadline,
        alert_message: `Court bundle due by ${formatDateShort(bundleDeadline)} per PD27A 2026 — 5 working days before hearing`,
        tool_link: 'scheduler',
        dismissed: false,
      },
      {
        case_id: caseId,
        user_id: currentUserId,
        alert_type: 'bundle_preparation',
        priority: 'MEDIUM',
        due_date: bundlePrepDate,
        alert_message: `Bundle preparation should begin — hearing in 10 working days (${hearingType} on ${formatDateShort(hearingDate)})`,
        tool_link: 'scheduler',
        dismissed: false,
      },
    ];

    await supabase.from('alerts').insert(alerts);
  }, [supabase, userId]);

  // ─── Add hearing ───────────────────────────────────────────────────────────

  const handleAddHearing = async () => {
    if (!selectedCaseId || !form.hearing_date || !form.hearing_type) return;
    setSaving(true);
    setSaveError(null);

    try {
      const bundleDeadline = calculateBundleDeadline(form.hearing_date);

      const { data: inserted, error } = await supabase
        .from('hearings')
        .insert({
          case_id: selectedCaseId,
          hearing_type: form.hearing_type,
          hearing_date: form.hearing_date,
          hearing_time: form.hearing_time || null,
          court: form.court.trim() || null,
          judge: form.judge.trim() || null,
          bundle_deadline: bundleDeadline,
          outcome_recorded: false,
        })
        .select()
        .single();

      if (error) throw error;

      // Automatic triggers on hearing creation
      await writeAlerts(
        selectedCaseId,
        form.hearing_type,
        form.hearing_date,
        bundleDeadline,
        inserted.hearing_id,
      );

      // Reset form
      setForm({ hearing_type: 'FHDRA', hearing_date: '', hearing_time: '', court: '', judge: '' });
      setActiveTab('calendar');
      await loadData();
      refreshIntegration();
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to save hearing. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // ─── Add deadline ──────────────────────────────────────────────────────────

  const handleAddDeadline = async () => {
    if (!selectedCaseId || !deadlineForm.due_date || !deadlineForm.deadline_type) return;
    setSaving(true);
    setSaveError(null);

    try {
      const { error } = await supabase.from('deadline_items').insert({
        case_id: selectedCaseId,
        user_id: userId,
        hearing_id: deadlineForm.hearing_id || null,
        deadline_type: deadlineForm.deadline_type,
        due_date: deadlineForm.due_date,
        description: deadlineForm.description.trim() || null,
        completed: false,
      });
      if (error) throw error;

      // Write alert for deadline
      await supabase.from('alerts').insert({
        case_id: selectedCaseId,
        user_id: userId,
        alert_type: 'deadline',
        priority: 'HIGH',
        due_date: deadlineForm.due_date,
        alert_message: `${deadlineForm.deadline_type} due by ${formatDateShort(deadlineForm.due_date)}${deadlineForm.description ? ` — ${deadlineForm.description}` : ''}`,
        tool_link: 'scheduler',
        dismissed: false,
      });

      setDeadlineForm({ deadline_type: 'Position Statement', due_date: '', description: '', hearing_id: '' });
      setAddingDeadline(false);
      await loadData();
      refreshIntegration();
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to save deadline.');
    } finally {
      setSaving(false);
    }
  };

  // ─── Delete hearing ────────────────────────────────────────────────────────

  const handleDeleteHearing = async (hearingId: string) => {
    try {
      await supabase.from('hearings').delete().eq('hearing_id', hearingId);
      setDeleteConfirm(null);
      await loadData();
      refreshIntegration();
    } catch { /* silent */ }
  };

  // ─── Toggle deadline complete ──────────────────────────────────────────────

  const toggleDeadlineComplete = async (deadlineId: string, current: boolean) => {
    await supabase.from('deadline_items').update({ completed: !current }).eq('deadline_id', deadlineId);
    await loadData();
  };

  // ─── Render ────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="tool-loading">
        <div className="tool-spinner" />
        <p className="dash-body">Loading scheduler…</p>
      </div>
    );
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const upcomingHearings = hearings.filter(h => getDaysUntil(h.hearing_date) >= 0);
  const pastHearings = hearings.filter(h => getDaysUntil(h.hearing_date) < 0);
  const nextHearing = upcomingHearings[0] || null;
  const pendingDeadlines = deadlines.filter(d => !d.completed && getDaysUntil(d.due_date) >= 0);

  return (
    <div className="tool-drawer-root">

      {/* Case selector */}
      {cases.length > 1 && (
        <div style={{ marginBottom: '16px' }}>
          <select
            className="tool-input"
            value={selectedCaseId || ''}
            onChange={e => setSelectedCaseId(e.target.value)}
          >
            {cases.map(c => (
              <option key={c.id} value={c.id}>
                {c.title}{c.case_number ? ` — ${c.case_number}` : ''}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Next hearing banner */}
      {nextHearing && (
        <div className="tool-next-event" style={{ marginBottom: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p className="dash-label" style={{ marginBottom: '4px' }}>Next Hearing</p>
              <h3 className="dash-heading" style={{ fontSize: '15px' }}>{nextHearing.hearing_type}</h3>
              {nextHearing.court && (
                <p className="dash-body" style={{ fontSize: '12px', marginTop: '3px' }}>
                  📍 {nextHearing.court}
                </p>
              )}
              {nextHearing.judge && (
                <p className="dash-body" style={{ fontSize: '12px', marginTop: '2px' }}>
                  ⚖️ {nextHearing.judge}
                </p>
              )}
            </div>
            <div style={{ textAlign: 'center', flexShrink: 0 }}>
              <p style={{
                fontFamily: 'Fraunces, serif',
                fontWeight: 800,
                fontSize: '28px',
                lineHeight: 1,
                color: urgencyColor(getDaysUntil(nextHearing.hearing_date)),
              }}>
                {getDaysUntil(nextHearing.hearing_date) === 0 ? '!' : getDaysUntil(nextHearing.hearing_date)}
              </p>
              <p className="dash-label">{getDaysUntil(nextHearing.hearing_date) === 0 ? 'TODAY' : 'days'}</p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '6px', marginTop: '10px', flexWrap: 'wrap' }}>
            <span className="tool-badge tool-badge--gold">{formatDateShort(nextHearing.hearing_date)}</span>
            {nextHearing.hearing_time && (
              <span className="tool-badge tool-badge--blue">{nextHearing.hearing_time.slice(0, 5)}</span>
            )}
            {nextHearing.bundle_deadline && (
              <span className="tool-badge tool-badge--red">
                Bundle: {formatDateShort(nextHearing.bundle_deadline)}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Stats row */}
      <div className="tool-stats-row" style={{ margin: '0 0 16px' }}>
        <div className="tool-stat">
          <p className="dash-value" style={{ fontSize: '22px' }}>{hearings.length}</p>
          <p className="dash-label">Hearings</p>
        </div>
        <div className="tool-stat">
          <p className="dash-value" style={{ fontSize: '22px', color: 'var(--gold-400)' }}>{upcomingHearings.length}</p>
          <p className="dash-label">Upcoming</p>
        </div>
        <div className="tool-stat">
          <p className="dash-value" style={{ fontSize: '22px', color: pendingDeadlines.length > 0 ? 'var(--danger)' : 'var(--gold-400)' }}>
            {pendingDeadlines.length}
          </p>
          <p className="dash-label">Deadlines</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="tool-section-header" style={{ marginBottom: '14px' }}>
        <div style={{ display: 'flex', gap: '6px' }}>
          {(['calendar', 'deadlines', 'add'] as const).map(tab => (
            <button
              key={tab}
              className={`tool-filter-chip${activeTab === tab ? ' tool-filter-chip--active' : ''}`}
              onClick={() => { setActiveTab(tab); setSaveError(null); }}
            >
              {tab === 'calendar' ? 'Court Calendar' : tab === 'deadlines' ? 'Deadlines' : '+ Add Hearing'}
            </button>
          ))}
        </div>
      </div>

      {/* ── COURT CALENDAR TAB ── */}
      {activeTab === 'calendar' && (
        <div>
          {hearings.length === 0 ? (
            <div className="tool-empty-state">
              <div className="tool-empty-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              </div>
              <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center' }}>
                No hearings scheduled. Use &ldquo;+ Add Hearing&rdquo; to schedule your first hearing.
              </p>
            </div>
          ) : (
            <div className="tool-scheduler-list">
              {/* Upcoming */}
              {upcomingHearings.length > 0 && (
                <>
                  <p className="dash-label" style={{ marginBottom: '8px', fontSize: '11px', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                    Upcoming ({upcomingHearings.length})
                  </p>
                  {upcomingHearings.map(h => (
                    <HearingCard
                      key={h.hearing_id}
                      hearing={h}
                      isPast={false}
                      deleteConfirm={deleteConfirm}
                      setDeleteConfirm={setDeleteConfirm}
                      onDelete={handleDeleteHearing}
                    />
                  ))}
                </>
              )}

              {/* Past */}
              {pastHearings.length > 0 && (
                <>
                  <p className="dash-label" style={{ margin: '16px 0 8px', fontSize: '11px', letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.6 }}>
                    Past ({pastHearings.length})
                  </p>
                  {pastHearings.map(h => (
                    <HearingCard
                      key={h.hearing_id}
                      hearing={h}
                      isPast={true}
                      deleteConfirm={deleteConfirm}
                      setDeleteConfirm={setDeleteConfirm}
                      onDelete={handleDeleteHearing}
                    />
                  ))}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── DEADLINES TAB ── */}
      {activeTab === 'deadlines' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <p className="dash-label" style={{ fontSize: '12px' }}>Procedural Deadlines</p>
            <button
              className="tool-add-btn"
              onClick={() => { setAddingDeadline(!addingDeadline); setSaveError(null); }}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Add Deadline
            </button>
          </div>

          {/* Add deadline form */}
          {addingDeadline && (
            <div className="tool-add-form" style={{ marginBottom: '14px' }}>
              <select
                className="tool-input"
                value={deadlineForm.deadline_type}
                onChange={e => setDeadlineForm(p => ({ ...p, deadline_type: e.target.value as typeof DEADLINE_TYPES[number] }))}
              >
                {DEADLINE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
              <input
                className="tool-input"
                type="date"
                value={deadlineForm.due_date}
                onChange={e => setDeadlineForm(p => ({ ...p, due_date: e.target.value }))}
              />
              <input
                className="tool-input"
                placeholder="Description / court direction (optional)"
                value={deadlineForm.description}
                onChange={e => setDeadlineForm(p => ({ ...p, description: e.target.value }))}
              />
              {hearings.length > 0 && (
                <select
                  className="tool-input"
                  value={deadlineForm.hearing_id}
                  onChange={e => setDeadlineForm(p => ({ ...p, hearing_id: e.target.value }))}
                >
                  <option value="">Link to hearing (optional)</option>
                  {hearings.map(h => (
                    <option key={h.hearing_id} value={h.hearing_id}>
                      {h.hearing_type} — {formatDateShort(h.hearing_date)}
                    </option>
                  ))}
                </select>
              )}
              {saveError && (
                <div className="ai-drawer-error">
                  <span>{saveError}</span>
                </div>
              )}
              <div className="tool-form-actions">
                <button className="tool-btn-secondary" onClick={() => { setAddingDeadline(false); setSaveError(null); }}>Cancel</button>
                <button className="tool-btn-primary" onClick={handleAddDeadline} disabled={saving}>
                  {saving ? 'Saving…' : 'Add Deadline'}
                </button>
              </div>
            </div>
          )}

          {/* Deadline info boxes */}
          <div style={{ marginBottom: '12px', padding: '10px 12px', background: 'rgba(26,53,96,0.04)', borderRadius: '8px', borderLeft: '3px solid var(--gold-400)' }}>
            <p className="dash-body" style={{ fontSize: '11px', color: 'var(--navy-900)', opacity: 0.75 }}>
              <strong>Form E</strong>: 28 days from FDA date (FPR 2010 r.9.14) &nbsp;·&nbsp;
              <strong>CAFCASS Section 7</strong>: per court order (typically 12–16 weeks) &nbsp;·&nbsp;
              <strong>Position statements</strong>: typically 7 days before hearing unless ordered otherwise
            </p>
          </div>

          {deadlines.length === 0 ? (
            <div className="tool-empty-state">
              <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center' }}>
                No deadlines recorded. Add position statements, witness statements, Form E, expert reports, or CAFCASS Section 7 deadlines.
              </p>
            </div>
          ) : (
            <div className="tool-scheduler-list">
              {/* Pending */}
              {pendingDeadlines.length > 0 && (
                <>
                  <p className="dash-label" style={{ marginBottom: '8px', fontSize: '11px', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                    Outstanding ({pendingDeadlines.length})
                  </p>
                  {pendingDeadlines.map(d => (
                    <DeadlineCard key={d.deadline_id} item={d} hearings={hearings} onToggle={toggleDeadlineComplete} />
                  ))}
                </>
              )}
              {/* Completed */}
              {deadlines.filter(d => d.completed).length > 0 && (
                <>
                  <p className="dash-label" style={{ margin: '14px 0 8px', fontSize: '11px', letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.5 }}>
                    Completed
                  </p>
                  {deadlines.filter(d => d.completed).map(d => (
                    <DeadlineCard key={d.deadline_id} item={d} hearings={hearings} onToggle={toggleDeadlineComplete} />
                  ))}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── ADD HEARING TAB ── */}
      {activeTab === 'add' && (
        <div className="tool-add-form">
          <div>
            <label className="dash-label" style={{ display: 'block', marginBottom: '6px', fontSize: '11px' }}>
              Hearing Type *
            </label>
            <select
              className="tool-input"
              value={form.hearing_type}
              onChange={e => setForm(p => ({ ...p, hearing_type: e.target.value as typeof HEARING_TYPES[number] }))}
            >
              {HEARING_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>

          <div>
            <label className="dash-label" style={{ display: 'block', marginBottom: '6px', fontSize: '11px' }}>
              Hearing Date *
            </label>
            <input
              className="tool-input"
              type="date"
              value={form.hearing_date}
              onChange={e => setForm(p => ({ ...p, hearing_date: e.target.value }))}
            />
          </div>

          {/* PD27A 2026 bundle deadline preview */}
          {bundleDeadlinePreview && (
            <div style={{
              padding: '10px 12px',
              background: 'rgba(220,38,38,0.06)',
              border: '1px solid rgba(220,38,38,0.25)',
              borderRadius: '8px',
            }}>
              <p className="dash-label" style={{ fontSize: '11px', color: 'var(--danger)', marginBottom: '2px' }}>
                ⚠ PD27A 2026 — Bundle Deadline (auto-calculated)
              </p>
              <p className="dash-body" style={{ fontSize: '13px', fontWeight: 700, color: 'var(--danger)' }}>
                {formatDateShort(bundleDeadlinePreview)}
              </p>
              <p className="dash-body" style={{ fontSize: '11px', opacity: 0.7, marginTop: '2px' }}>
                5 working days before hearing, excluding weekends and English public holidays
              </p>
            </div>
          )}

          <div>
            <label className="dash-label" style={{ display: 'block', marginBottom: '6px', fontSize: '11px' }}>
              Hearing Time
            </label>
            <input
              className="tool-input"
              type="time"
              value={form.hearing_time}
              onChange={e => setForm(p => ({ ...p, hearing_time: e.target.value }))}
            />
          </div>

          <div>
            <label className="dash-label" style={{ display: 'block', marginBottom: '6px', fontSize: '11px' }}>
              Court
            </label>
            <input
              className="tool-input"
              placeholder="e.g. Central Family Court, London"
              value={form.court}
              onChange={e => setForm(p => ({ ...p, court: e.target.value }))}
            />
          </div>

          <div>
            <label className="dash-label" style={{ display: 'block', marginBottom: '6px', fontSize: '11px' }}>
              Judge
            </label>
            <input
              className="tool-input"
              placeholder="e.g. HHJ Smith"
              value={form.judge}
              onChange={e => setForm(p => ({ ...p, judge: e.target.value }))}
            />
          </div>

          {/* Automatic triggers notice */}
          <div style={{
            padding: '10px 12px',
            background: 'rgba(26,53,96,0.04)',
            borderRadius: '8px',
            borderLeft: '3px solid var(--gold-400)',
          }}>
            <p className="dash-label" style={{ fontSize: '11px', marginBottom: '4px' }}>On creation, the following will be triggered automatically:</p>
            <ul style={{ margin: 0, paddingLeft: '14px' }}>
              {[
                'Hearing Preparation Checklist generated',
                'Hearing countdown alert (HIGH priority)',
                'CRITICAL bundle deadline alert (PD27A 2026)',
                'Bundle preparation alert — 10 working days before hearing',
              ].map((item, i) => (
                <li key={i} className="dash-body" style={{ fontSize: '11px', marginBottom: '2px' }}>
                  {item}
                </li>
              ))}
            </ul>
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
              onClick={() => { setActiveTab('calendar'); setSaveError(null); }}
            >
              Cancel
            </button>
            <button
              className="tool-btn-primary"
              onClick={handleAddHearing}
              disabled={saving || !form.hearing_date || !form.hearing_type}
            >
              {saving ? 'Scheduling…' : 'Schedule Hearing'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

interface HearingCardProps {
  hearing: Hearing;
  isPast: boolean;
  deleteConfirm: string | null;
  setDeleteConfirm: (id: string | null) => void;
  onDelete: (id: string) => void;
}

function HearingCard({ hearing, isPast, deleteConfirm, setDeleteConfirm, onDelete }: HearingCardProps) {
  const days = getDaysUntil(hearing.hearing_date);
  const date = parseDateSafe(hearing.hearing_date);

  return (
    <div className={`tool-scheduler-item${isPast ? ' tool-scheduler-item--past' : ''}`}>
      <div className="tool-scheduler-date">
        <p style={{
          fontFamily: 'Fraunces, serif',
          fontWeight: 800,
          fontSize: '20px',
          lineHeight: 1,
          color: isPast ? 'var(--white-40)' : urgencyColor(days),
        }}>
          {date.getDate()}
        </p>
        <p className="dash-label">{MONTHS[date.getMonth()]}</p>
        <p className="dash-label">{date.getFullYear()}</p>
      </div>

      <div className="tool-scheduler-content" style={{ flex: 1, minWidth: 0 }}>
        <p className="dash-body" style={{
          fontWeight: 600,
          fontSize: '13px',
          color: isPast ? 'rgba(26,53,96,0.45)' : 'var(--navy-900)',
        }}>
          {hearing.hearing_type}
        </p>

        <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginTop: '4px' }}>
          <span className={`tool-badge ${isPast ? '' : priorityBadgeClass(days)}`} style={isPast ? { opacity: 0.5 } : {}}>
            {getDaysLabel(days)}
          </span>
          {hearing.hearing_time && (
            <span className="tool-badge tool-badge--blue">{hearing.hearing_time.slice(0, 5)}</span>
          )}
          {hearing.outcome_recorded && (
            <span className="tool-badge" style={{ background: 'rgba(34,197,94,0.15)', color: '#15803d' }}>Outcome recorded</span>
          )}
        </div>

        {hearing.court && (
          <p className="dash-body" style={{ fontSize: '11px', marginTop: '4px', opacity: isPast ? 0.5 : 0.8 }}>
            📍 {hearing.court}
          </p>
        )}
        {hearing.judge && (
          <p className="dash-body" style={{ fontSize: '11px', marginTop: '2px', opacity: isPast ? 0.5 : 0.8 }}>
            ⚖️ {hearing.judge}
          </p>
        )}

        {/* Bundle deadline — always shown */}
        {hearing.bundle_deadline && !isPast && (
          <div style={{
            marginTop: '6px',
            padding: '5px 8px',
            background: getDaysUntil(hearing.bundle_deadline) <= 3 ? 'rgba(220,38,38,0.08)' : 'rgba(26,53,96,0.04)',
            borderRadius: '6px',
            borderLeft: `2px solid ${getDaysUntil(hearing.bundle_deadline) <= 3 ? 'var(--danger)' : 'var(--gold-400)'}`,
          }}>
            <p className="dash-body" style={{
              fontSize: '11px',
              fontWeight: 600,
              color: getDaysUntil(hearing.bundle_deadline) <= 3 ? 'var(--danger)' : 'var(--navy-900)',
            }}>
              Bundle deadline: {formatDateShort(hearing.bundle_deadline)}
              {' '}
              <span style={{ fontWeight: 400, opacity: 0.7 }}>
                ({getDaysLabel(getDaysUntil(hearing.bundle_deadline))}) · PD27A 2026
              </span>
            </p>
          </div>
        )}
      </div>

      <div style={{ flexShrink: 0 }}>
        {deleteConfirm === hearing.hearing_id ? (
          <div style={{ display: 'flex', gap: '4px' }}>
            <button
              className="tool-icon-btn tool-icon-btn--danger"
              onClick={() => onDelete(hearing.hearing_id)}
              aria-label="Confirm delete"
            >✓</button>
            <button
              className="tool-icon-btn"
              onClick={() => setDeleteConfirm(null)}
              aria-label="Cancel"
            >✕</button>
          </div>
        ) : (
          <button
            className="tool-icon-btn"
            onClick={() => setDeleteConfirm(hearing.hearing_id)}
            aria-label="Delete hearing"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}

interface DeadlineCardProps {
  item: DeadlineItem;
  hearings: Hearing[];
  onToggle: (id: string, current: boolean) => void;
}

function DeadlineCard({ item, hearings, onToggle }: DeadlineCardProps) {
  const days = getDaysUntil(item.due_date);
  const linkedHearing = item.hearing_id ? hearings.find(h => h.hearing_id === item.hearing_id) : null;

  return (
    <div className={`tool-scheduler-item${item.completed ? ' tool-scheduler-item--past' : ''}`}
      style={{ cursor: 'default' }}
    >
      <div style={{ flexShrink: 0, paddingTop: '2px' }}>
        <button
          onClick={() => onToggle(item.deadline_id, item.completed)}
          style={{
            width: '18px',
            height: '18px',
            borderRadius: '4px',
            border: `2px solid ${item.completed ? 'var(--gold-400)' : 'rgba(26,53,96,0.3)'}`,
            background: item.completed ? 'var(--gold-400)' : 'transparent',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
          aria-label={item.completed ? 'Mark incomplete' : 'Mark complete'}
        >
          {item.completed && (
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          )}
        </button>
      </div>

      <div className="tool-scheduler-content" style={{ flex: 1, minWidth: 0 }}>
        <p className="dash-body" style={{
          fontWeight: 600,
          fontSize: '13px',
          color: item.completed ? 'rgba(26,53,96,0.4)' : 'var(--navy-900)',
          textDecoration: item.completed ? 'line-through' : 'none',
        }}>
          {item.deadline_type}
        </p>
        {item.description && (
          <p className="dash-body" style={{ fontSize: '11px', marginTop: '2px', opacity: 0.7 }}>
            {item.description}
          </p>
        )}
        <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginTop: '4px' }}>
          <span className="tool-badge tool-badge--gold">{formatDateShort(item.due_date)}</span>
          {!item.completed && (
            <span className={`tool-badge ${days <= 7 ? 'tool-badge--red' : days <= 21 ? 'tool-badge--warning' : 'tool-badge--blue'}`}>
              {getDaysLabel(days)}
            </span>
          )}
          {linkedHearing && (
            <span className="tool-badge" style={{ background: 'rgba(26,53,96,0.08)', color: 'var(--navy-900)' }}>
              {linkedHearing.hearing_type}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
