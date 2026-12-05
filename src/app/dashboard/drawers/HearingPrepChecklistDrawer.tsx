'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createClient, getSafeUser } from '@/lib/supabase/client';
import { parseDateSafe } from '@/lib/dateUtils';

/* ── PD12J 2026 Checklist definitions ───────────────────────────────────── */

interface ChecklistItemDef {
  number: number;
  label: string;
}

const FHDRA_ITEMS: ChecklistItemDef[] = [
  { number: 1,  label: 'C100 application filed and served on all parties' },
  { number: 2,  label: 'C1A (allegations of harm) filed if domestic abuse or harm alleged' },
  { number: 3,  label: 'MIAM certificate attached or valid exemption confirmed (FPR 2010 r.3.8)' },
  { number: 4,  label: 'CAFCASS safeguarding letter received and reviewed' },
  { number: 5,  label: 'PD12J 2026 compliance assessed — domestic abuse / harm allegations identified: YES / NO' },
  { number: 6,  label: 'Allegations Schedule prepared if PD12J 2026 applies (NOT Scott Schedule — removed 05/01/2026)' },
  { number: 7,  label: 'DASH risk indicator completed if domestic abuse alleged (PD12J 2026)' },
  { number: 8,  label: 'Position statement filed (typically 7 days before hearing per standard directions)' },
  { number: 9,  label: 'Chronology prepared (concise, 1 page maximum for FHDRA)' },
  { number: 10, label: 'Proposed recitals / draft order prepared' },
  { number: 11, label: "Child's current living arrangements confirmed in writing" },
  { number: 12, label: 'Without notice order / injunction documentation included if relevant' },
  { number: 13, label: 'Contact / child arrangements proposals clearly stated in position statement' },
  { number: 14, label: 'Expert instruction proposals prepared if expert evidence is anticipated' },
  { number: 15, label: 'Court bundle filed — 5 working days before hearing per PD27A 2026' },
];

const DRA_ITEMS: ChecklistItemDef[] = [
  { number: 1,  label: 'Updated position statement filed per directions' },
  { number: 2,  label: 'Section 7 report received, reviewed, and response filed (if ordered)' },
  { number: 3,  label: 'Response to Section 7 report filed within ordered timeframe' },
  { number: 4,  label: 'Full updated chronology prepared' },
  { number: 5,  label: 'Schedule of findings sought prepared (if fact-finding ordered)' },
  { number: 6,  label: 'Allegations Schedule updated if PD12J 2026 applies' },
  { number: 7,  label: 'Updated DASH risk assessment if domestic abuse case (PD12J 2026)' },
  { number: 8,  label: 'Updated contact / child arrangements proposals' },
  { number: 9,  label: 'Expert reports received, disclosed to all parties, and responded to' },
  { number: 10, label: 'Compliance with ALL previous court directions confirmed and documented' },
  { number: 11, label: 'Disputed issues schedule — agreed vs contested matters' },
  { number: 12, label: 'Parenting plan (agreed elements if any)' },
  { number: 13, label: 'Witness list prepared with availability dates' },
  { number: 14, label: 'Skeleton argument drafted if complex legal issues are anticipated' },
  { number: 15, label: 'Court bundle filed — 5 working days before hearing per PD27A 2026' },
];

const FINAL_HEARING_ITEMS: ChecklistItemDef[] = [
  { number: 1,  label: 'Complete court bundle filed — 5 working days before hearing (PD27A 2026)' },
  { number: 2,  label: 'All witness statements filed, paginated, and served on all parties' },
  { number: 3,  label: 'All expert reports filed and disclosed to all parties' },
  { number: 4,  label: 'Section 7 / Section 37 report included in bundle (if applicable)' },
  { number: 5,  label: 'Final position statement filed — 3 working days before hearing' },
  { number: 6,  label: 'Skeleton argument filed (if complex legal arguments, applicable)' },
  { number: 7,  label: 'Schedule of proposed final orders prepared' },
  { number: 8,  label: 'Disputed issues schedule (agreed and not agreed matters)' },
  { number: 9,  label: 'Complete chronology — full case history, DD/MM/YYYY format, court-compliant' },
  { number: 10, label: 'Allegations Schedule finalised if PD12J 2026 applies' },
  { number: 11, label: 'DASH risk assessment (final update) if domestic abuse case (PD12J 2026)' },
  { number: 12, label: 'Parenting plan — agreed or proposed in full' },
  { number: 13, label: 'Detailed contact schedule — all proposed arrangements set out' },
  { number: 14, label: 'Financial schedule / costs schedule (if costs sought)' },
  { number: 15, label: 'All previous orders bundle — every court order made, chronological' },
  { number: 16, label: 'Witness availability confirmed in writing for hearing dates' },
  { number: 17, label: 'McKenzie Friend notification filed with court if applicable (Practice Note [2010])' },
  { number: 18, label: 'Interpreter arrangements confirmed and filed if required' },
  { number: 19, label: 'Vulnerable witness / special measures application filed if applicable (PD3AA)' },
  { number: 20, label: 'Full compliance with all previous court directions confirmed and documented' },
  { number: 21, label: 'Welfare checklist analysis prepared — all 7 factors under CA 1989 s.1(3) addressed' },
];

const ITEMS_BY_TYPE: Record<string, ChecklistItemDef[]> = {
  FHDRA: FHDRA_ITEMS,
  DRA: DRA_ITEMS,
  'Final Hearing': FINAL_HEARING_ITEMS,
};

const TOTAL_BY_TYPE: Record<string, number> = {
  FHDRA: 15,
  DRA: 15,
  'Final Hearing': 21,
};

/* ── DB item type ────────────────────────────────────────────────────────── */
interface DbItem {
  item_id: string;
  item_number: number;
  item_label: string;
  completed: boolean;
  completed_by: string | null;
  completed_date: string | null;
  notes: string | null;
}

/* ── Hearing type normaliser ─────────────────────────────────────────────── */
function normaliseHearingType(raw: string | null | undefined): string {
  if (!raw) return '';
  const lower = raw.toLowerCase();
  if (lower.includes('fhdra') || lower.includes('first hearing')) return 'FHDRA';
  if (lower.includes('dra') || lower.includes('dispute resolution')) return 'DRA';
  if (lower.includes('final')) return 'Final Hearing';
  return '';
}

/* ── Working days calculator ─────────────────────────────────────────────── */
function workingDaysUntil(dateStr: string): number {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr); target.setHours(0, 0, 0, 0);
  let count = 0;
  const cur = new Date(today);
  while (cur < target) {
    cur.setDate(cur.getDate() + 1);
    const d = cur.getDay();
    if (d !== 0 && d !== 6) count++;
  }
  return count;
}

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function formatDate(d: string) {
  try {
    const dt = parseDateSafe(d);
    return `${dt.getDate()} ${MONTHS[dt.getMonth()]} ${dt.getFullYear()}`;
  } catch { return d; }
}

function getDaysUntil(dateStr: string) {
  try {
    const today = new Date(); today.setHours(0,0,0,0);
    const d = parseDateSafe(dateStr); d.setHours(0,0,0,0);
    return Math.round((d.getTime() - today.getTime()) / (1000*60*60*24));
  } catch { return 0; }
}

/* ── Component ───────────────────────────────────────────────────────────── */
export default function HearingPrepChecklistDrawer() {
  const supabase = useMemo(() => createClient(), []);

  const [userId, setUserId] = useState<string | null>(null);
  const [upcomingHearings, setUpcomingHearings] = useState<Array<{
    id: string; event_title: string; event_date: string; event_type: string | null; case_id: string | null;
  }>>([]);
  const [selectedHearingId, setSelectedHearingId] = useState<string | null>(null);
  const [manualType, setManualType] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // DB state
  const [checklistId, setChecklistId] = useState<string | null>(null);
  const [dbItems, setDbItems] = useState<DbItem[]>([]);
  const [checklistCreated, setChecklistCreated] = useState(false);

  // Notes editing
  const [editingNotes, setEditingNotes] = useState<string | null>(null);
  const [notesValue, setNotesValue] = useState('');

  /* ── Load user + hearings ─────────────────────────────────────────────── */
  const loadHearings = useCallback(async () => {
    setLoading(true);
    try {
      const user = await getSafeUser();
      if (!user) return;
      setUserId(user.id);

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const { data } = await supabase
        .from('court_dates')
        .select('id, event_title, event_date, event_type, case_id')
        .eq('user_id', user.id)
        .gte('event_date', today.toISOString().split('T')[0])
        .order('event_date', { ascending: true })
        .limit(10);

      const hearings = data || [];
      setUpcomingHearings(hearings);

      if (hearings.length > 0 && !selectedHearingId) {
        setSelectedHearingId(hearings[0].id);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [supabase, selectedHearingId]);

  useEffect(() => { loadHearings(); }, [loadHearings]);

  /* ── Load checklist from DB when hearing selected ─────────────────────── */
  const loadChecklist = useCallback(async (hearingId: string) => {
    try {
      const res = await fetch(`/api/ai/hearing-prep-checklist?action=get_checklist&hearing_id=${hearingId}`);
      const json = await res.json();
      if (json.checklist) {
        setChecklistId(json.checklist.checklist_id);
        setDbItems(json.items || []);
        setChecklistCreated(true);
      } else {
        setChecklistId(null);
        setDbItems([]);
        setChecklistCreated(false);
      }
    } catch {
      setChecklistId(null);
      setDbItems([]);
      setChecklistCreated(false);
    }
  }, []);

  useEffect(() => {
    if (selectedHearingId) {
      loadChecklist(selectedHearingId);
    }
  }, [selectedHearingId, loadChecklist]);

  /* ── Derive hearing type ─────────────────────────────────────────────── */
  const selectedHearing = upcomingHearings.find(h => h.id === selectedHearingId);
  const autoType = normaliseHearingType(selectedHearing?.event_type);
  const hearingType = manualType || autoType;
  const checklistItems = ITEMS_BY_TYPE[hearingType] || [];
  const totalItems = TOTAL_BY_TYPE[hearingType] || 0;

  /* ── Create checklist ────────────────────────────────────────────────── */
  const createChecklist = useCallback(async () => {
    if (!selectedHearingId || !hearingType || !ITEMS_BY_TYPE[hearingType]) return;
    setSaving(true);
    try {
      const res = await fetch('/api/ai/hearing-prep-checklist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_checklist',
          hearing_id: selectedHearingId,
          hearing_type: hearingType,
          hearing_date: selectedHearing?.event_date || null,
          case_id: selectedHearing?.case_id || null,
        }),
      });
      const json = await res.json();
      if (json.checklist) {
        setChecklistId(json.checklist.checklist_id);
        setDbItems(json.items || []);
        setChecklistCreated(true);
      }
    } catch {
      // silent
    } finally {
      setSaving(false);
    }
  }, [selectedHearingId, hearingType, selectedHearing]);

  /* ── Toggle item ─────────────────────────────────────────────────────── */
  const toggleItem = useCallback(async (item: DbItem) => {
    if (!userId) return;
    const newCompleted = !item.completed;

    // Optimistic update
    setDbItems(prev => prev.map(i =>
      i.item_id === item.item_id
        ? { ...i, completed: newCompleted, completed_date: newCompleted ? new Date().toISOString() : null }
        : i
    ));

    try {
      await fetch('/api/ai/hearing-prep-checklist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_item',
          item_id: item.item_id,
          completed: newCompleted,
        }),
      });
    } catch {
      // Revert on error
      setDbItems(prev => prev.map(i =>
        i.item_id === item.item_id ? { ...i, completed: item.completed } : i
      ));
    }
  }, [userId]);

  /* ── Save notes ──────────────────────────────────────────────────────── */
  const saveNotes = useCallback(async (itemId: string, notes: string) => {
    setDbItems(prev => prev.map(i => i.item_id === itemId ? { ...i, notes } : i));
    setEditingNotes(null);
    try {
      await fetch('/api/ai/hearing-prep-checklist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_item_notes', item_id: itemId, notes }),
      });
    } catch { /* silent */ }
  }, []);

  /* ── Reset checklist ─────────────────────────────────────────────────── */
  const resetChecklist = useCallback(async () => {
    if (!checklistId) return;
    setSaving(true);
    try {
      await fetch('/api/ai/hearing-prep-checklist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset_checklist', checklist_id: checklistId }),
      });
      setDbItems(prev => prev.map(i => ({ ...i, completed: false, completed_date: null, completed_by: null, notes: null })));
    } catch { /* silent */ } finally {
      setSaving(false);
    }
  }, [checklistId]);

  /* ── Computed stats ──────────────────────────────────────────────────── */
  const completedCount = dbItems.filter(i => i.completed).length;
  const incompleteCount = dbItems.length - completedCount;
  const progress = dbItems.length > 0 ? Math.round((completedCount / dbItems.length) * 100) : 0;

  const workingDaysLeft = selectedHearing?.event_date
    ? workingDaysUntil(selectedHearing.event_date)
    : null;
  const isCritical = workingDaysLeft !== null && workingDaysLeft <= 5 && workingDaysLeft >= 0 && incompleteCount > 0;

  /* ── Loading state ───────────────────────────────────────────────────── */
  if (loading) {
    return (
      <div className="tool-loading">
        <div className="tool-spinner" />
        <p className="dash-body">Loading hearings from Scheduler…</p>
      </div>
    );
  }

  return (
    <div className="tool-drawer-root">

      {/* ── PD12J 2026 Badge ─────────────────────────────────────────────── */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: '8px',
        padding: '8px 12px',
        background: 'rgba(58,116,200,0.07)',
        border: '1px solid rgba(58,116,200,0.2)',
        borderRadius: '8px',
        marginBottom: '16px',
      }}>
        <span style={{ fontSize: '13px' }}>⚖️</span>
        <p style={{ margin: 0, fontSize: '11.5px', color: 'var(--navy-700)', lineHeight: 1.5 }}>
          <strong>PD12J 2026 Compliant</strong> — Scott Schedule removed 05/01/2026. Allegations Schedule applies. DASH risk indicator required where domestic abuse alleged.
        </p>
      </div>

      {/* ── CRITICAL alert ───────────────────────────────────────────────── */}
      {isCritical && (
        <div style={{
          padding: '12px 14px',
          background: 'rgba(239,68,68,0.08)',
          border: '1.5px solid rgba(239,68,68,0.4)',
          borderRadius: '10px',
          marginBottom: '16px',
          display: 'flex',
          gap: '10px',
          alignItems: 'flex-start',
        }}>
          <span style={{ fontSize: '16px', flexShrink: 0 }}>🚨</span>
          <div>
            <p style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#ef4444', lineHeight: 1.4 }}>
              CRITICAL — {incompleteCount} hearing preparation item{incompleteCount !== 1 ? 's' : ''} incomplete
            </p>
            <p style={{ margin: '3px 0 0', fontSize: '12px', color: '#ef4444', opacity: 0.85 }}>
              {hearingType} on {formatDate(selectedHearing!.event_date)} — {workingDaysLeft} working day{workingDaysLeft !== 1 ? 's' : ''} remaining
            </p>
          </div>
        </div>
      )}

      {/* ── Hearing selector ─────────────────────────────────────────────── */}
      <div style={{ marginBottom: '16px' }}>
        <p className="dash-label" style={{ marginBottom: '6px', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
          Select Upcoming Hearing
        </p>
        {upcomingHearings.length === 0 ? (
          <div style={{
            padding: '12px 14px',
            background: 'rgba(201,168,76,0.08)',
            border: '1px solid rgba(201,168,76,0.3)',
            borderRadius: '8px',
            display: 'flex', alignItems: 'flex-start', gap: '10px',
          }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#c9a84c" strokeWidth="2" strokeLinecap="round" aria-hidden="true" style={{ flexShrink: 0, marginTop: '1px' }}>
              <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <p className="dash-body" style={{ fontSize: '12.5px', color: 'var(--navy-700)', margin: 0 }}>
              No upcoming hearings found. Add a hearing in the Scheduler to auto-populate this checklist.
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {upcomingHearings.map(h => {
              const days = getDaysUntil(h.event_date);
              const isSelected = selectedHearingId === h.id;
              const wd = workingDaysUntil(h.event_date);
              const isUrgent = wd <= 5 && wd >= 0;
              return (
                <button
                  key={h.id}
                  onClick={() => { setSelectedHearingId(h.id); setManualType(''); }}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '10px 12px',
                    background: isSelected ? 'rgba(58,116,200,0.12)' : 'rgba(255,255,255,0.5)',
                    border: `1.5px solid ${isSelected ? '#3a74c8' : isUrgent ? 'rgba(239,68,68,0.3)' : 'rgba(0,0,0,0.1)'}`,
                    borderRadius: '8px', cursor: 'pointer', textAlign: 'left', transition: 'all 0.15s',
                  }}
                >
                  <div>
                    <p style={{ margin: 0, fontFamily: 'var(--font-dm-sans, sans-serif)', fontSize: '13px', fontWeight: 600, color: 'var(--navy-900)' }}>
                      {h.event_title}
                    </p>
                    <p style={{ margin: '2px 0 0', fontSize: '11px', color: 'var(--navy-600)' }}>
                      {formatDate(h.event_date)} · {h.event_type || 'Court Hearing'}
                    </p>
                  </div>
                  <span style={{
                    flexShrink: 0, padding: '3px 8px', borderRadius: '12px', fontSize: '11px', fontWeight: 700,
                    background: days <= 7 ? 'rgba(239,68,68,0.12)' : days <= 30 ? 'rgba(249,115,22,0.12)' : 'rgba(34,197,94,0.12)',
                    color: days <= 7 ? '#ef4444' : days <= 30 ? '#f97316' : '#22c55e',
                  }}>
                    {days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `${days}d`}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Hearing type selector ─────────────────────────────────────────── */}
      {selectedHearingId && (
        <div style={{ marginBottom: '16px' }}>
          <p className="dash-label" style={{ marginBottom: '6px', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            Hearing Type {autoType ? '(auto-detected — override if needed)' : '(select to generate checklist)'}
          </p>
          <select
            className="tool-input"
            value={manualType || hearingType || ''}
            onChange={e => { setManualType(e.target.value); setChecklistCreated(false); setDbItems([]); setChecklistId(null); }}
            style={{ fontSize: '13px' }}
          >
            <option value="">— Select hearing type —</option>
            <option value="FHDRA">FHDRA — First Hearing Dispute Resolution Appointment (15 items)</option>
            <option value="DRA">DRA — Dispute Resolution Appointment (15 items)</option>
            <option value="Final Hearing">Final Hearing — Private Law Children (21 items)</option>
          </select>
        </div>
      )}

      {/* ── Generate checklist CTA ────────────────────────────────────────── */}
      {selectedHearingId && hearingType && !checklistCreated && (
        <div style={{
          padding: '16px',
          background: 'rgba(58,116,200,0.06)',
          border: '1px dashed rgba(58,116,200,0.3)',
          borderRadius: '10px',
          marginBottom: '16px',
          textAlign: 'center',
        }}>
          <p style={{ margin: '0 0 10px', fontSize: '13px', color: 'var(--navy-700)', fontWeight: 500 }}>
            Generate {hearingType} checklist ({totalItems} items, PD12J 2026 compliant)
          </p>
          <button
            className="tool-btn-primary"
            onClick={createChecklist}
            disabled={saving}
            style={{ minWidth: '180px', justifyContent: 'center' }}
          >
            {saving ? 'Generating…' : `Generate ${hearingType} Checklist`}
          </button>
        </div>
      )}

      {/* ── Progress bar ─────────────────────────────────────────────────── */}
      {checklistCreated && dbItems.length > 0 && (
        <div style={{
          padding: '12px 14px',
          background: 'rgba(58,116,200,0.06)',
          border: '1px solid rgba(58,116,200,0.2)',
          borderRadius: '10px',
          marginBottom: '16px',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <p style={{ margin: 0, fontFamily: 'var(--font-fraunces, serif)', fontSize: '14px', fontWeight: 700, color: 'var(--navy-900)' }}>
              {hearingType} Checklist
            </p>
            <span style={{
              fontSize: '13px', fontWeight: 700,
              color: progress === 100 ? '#22c55e' : incompleteCount > 0 && isCritical ? '#ef4444' : '#3a74c8',
            }}>
              {completedCount}/{dbItems.length}
            </span>
          </div>
          <div style={{ height: '6px', background: 'rgba(0,0,0,0.08)', borderRadius: '3px', overflow: 'hidden' }}>
            <div style={{
              height: '100%',
              width: `${progress}%`,
              background: progress === 100 ? '#22c55e' : isCritical ? '#ef4444' : '#3a74c8',
              borderRadius: '3px',
              transition: 'width 0.3s ease',
            }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px' }}>
            {progress === 100 ? (
              <p style={{ margin: 0, fontSize: '12px', color: '#22c55e', fontWeight: 600 }}>
                ✓ All {dbItems.length} items complete — you are ready for your hearing.
              </p>
            ) : (
              <p style={{ margin: 0, fontSize: '11.5px', color: 'var(--navy-600)' }}>
                {incompleteCount} item{incompleteCount !== 1 ? 's' : ''} remaining
              </p>
            )}
            {workingDaysLeft !== null && (
              <span style={{
                fontSize: '11px', fontWeight: 700,
                color: workingDaysLeft <= 5 ? '#ef4444' : workingDaysLeft <= 10 ? '#f97316' : 'var(--navy-600)',
              }}>
                {workingDaysLeft} working day{workingDaysLeft !== 1 ? 's' : ''} to hearing
              </span>
            )}
          </div>
        </div>
      )}

      {/* ── Checklist items ───────────────────────────────────────────────── */}
      {checklistCreated && dbItems.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '16px' }}>
          {dbItems.map(item => {
            const isChecked = item.completed;
            const isEditingThisNote = editingNotes === item.item_id;
            return (
              <div
                key={item.item_id}
                style={{
                  background: isChecked ? 'rgba(34,197,94,0.07)' : 'rgba(255,255,255,0.55)',
                  border: `1.5px solid ${isChecked ? 'rgba(34,197,94,0.35)' : 'rgba(0,0,0,0.09)'}`,
                  borderRadius: '8px',
                  overflow: 'hidden',
                  transition: 'all 0.15s',
                }}
              >
                {/* Main row */}
                <button
                  onClick={() => toggleItem(item)}
                  style={{
                    display: 'flex', alignItems: 'flex-start', gap: '10px',
                    padding: '10px 12px',
                    background: 'transparent', border: 'none',
                    cursor: 'pointer', textAlign: 'left', width: '100%',
                  }}
                >
                  {/* Item number */}
                  <span style={{
                    flexShrink: 0, width: '22px', height: '22px',
                    borderRadius: '50%',
                    background: isChecked ? '#22c55e' : 'rgba(58,116,200,0.12)',
                    color: isChecked ? '#fff' : '#3a74c8',
                    fontSize: '10px', fontWeight: 700,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    marginTop: '1px',
                    transition: 'all 0.15s',
                  }}>
                    {isChecked ? (
                      <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                        <polyline points="2 6 5 9 10 3" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : item.item_number}
                  </span>

                  {/* Label */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{
                      margin: 0, fontSize: '12.5px', fontWeight: 600, lineHeight: 1.45,
                      color: isChecked ? 'var(--navy-500)' : 'var(--navy-900)',
                      textDecoration: isChecked ? 'line-through' : 'none',
                    }}>
                      {item.item_label}
                    </p>
                    {item.completed_date && (
                      <p style={{ margin: '2px 0 0', fontSize: '10.5px', color: '#22c55e', fontWeight: 500 }}>
                        ✓ Completed {new Date(item.completed_date).toLocaleDateString('en-GB')}
                        {item.completed_by ? ` by ${item.completed_by}` : ''}
                      </p>
                    )}
                    {item.notes && !isEditingThisNote && (
                      <p style={{ margin: '3px 0 0', fontSize: '11px', color: 'var(--navy-600)', fontStyle: 'italic' }}>
                        📝 {item.notes}
                      </p>
                    )}
                  </div>
                </button>

                {/* Notes row */}
                <div style={{ padding: '0 12px 8px', paddingLeft: '44px' }}>
                  {isEditingThisNote ? (
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'flex-start' }}>
                      <textarea
                        value={notesValue}
                        onChange={e => setNotesValue(e.target.value)}
                        placeholder="Add notes…"
                        rows={2}
                        style={{
                          flex: 1, fontSize: '11.5px', padding: '6px 8px',
                          border: '1px solid rgba(58,116,200,0.3)', borderRadius: '6px',
                          resize: 'vertical', fontFamily: 'inherit',
                          background: 'rgba(255,255,255,0.9)',
                        }}
                        autoFocus
                      />
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <button
                          onClick={() => saveNotes(item.item_id, notesValue)}
                          style={{
                            padding: '4px 10px', fontSize: '11px', fontWeight: 600,
                            background: '#3a74c8', color: '#fff', border: 'none',
                            borderRadius: '5px', cursor: 'pointer',
                          }}
                        >Save</button>
                        <button
                          onClick={() => setEditingNotes(null)}
                          style={{
                            padding: '4px 10px', fontSize: '11px',
                            background: 'rgba(0,0,0,0.06)', color: 'var(--navy-700)', border: 'none',
                            borderRadius: '5px', cursor: 'pointer',
                          }}
                        >Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={() => { setEditingNotes(item.item_id); setNotesValue(item.notes || ''); }}
                      style={{
                        background: 'none', border: 'none', cursor: 'pointer',
                        fontSize: '11px', color: 'var(--navy-500)', padding: 0,
                        textDecoration: 'underline', textDecorationStyle: 'dotted',
                      }}
                    >
                      {item.notes ? 'Edit note' : '+ Add note'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Reset button ─────────────────────────────────────────────────── */}
      {checklistCreated && completedCount > 0 && (
        <div style={{ marginBottom: '16px', paddingTop: '4px', borderTop: '1px solid rgba(0,0,0,0.08)' }}>
          <button
            className="tool-btn-secondary"
            onClick={resetChecklist}
            disabled={saving}
            style={{ width: '100%', justifyContent: 'center', marginTop: '12px' }}
          >
            {saving ? 'Resetting…' : 'Reset Checklist'}
          </button>
        </div>
      )}

      {/* ── Tip ──────────────────────────────────────────────────────────── */}
      <div style={{
        padding: '10px 12px',
        background: 'rgba(201,168,76,0.07)',
        border: '1px solid rgba(201,168,76,0.25)',
        borderRadius: '8px',
        display: 'flex', gap: '8px', alignItems: 'flex-start',
      }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#c9a84c" strokeWidth="2" strokeLinecap="round" aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }}>
          <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
        <p style={{ margin: 0, fontSize: '11.5px', color: 'var(--navy-700)', lineHeight: 1.55 }}>
          Checklists are auto-generated when a hearing is created in the <strong>Scheduler</strong>. One checklist per hearing, linked to hearing ID. CRITICAL alerts appear on the Dashboard Intelligence Bar within 5 working days of hearing if items remain incomplete.
        </p>
      </div>
    </div>
  );
}
