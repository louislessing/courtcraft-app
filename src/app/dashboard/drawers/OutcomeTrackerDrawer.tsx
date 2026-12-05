'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createClient, getSafeUser } from '@/lib/supabase/client';
import { useDashboardIntegration } from '@/contexts/DashboardIntegrationContext';

// ── Types ─────────────────────────────────────────────────────────────────────

interface Case {
  id: string;
  title: string;
  case_type: string | null;
  case_number: string | null;
}

interface Hearing {
  hearing_id: string;
  case_id: string;
  hearing_date: string;
  hearing_type: string | null;
  court: string | null;
}

interface Outcome {
  outcome_id: string;
  case_id: string;
  hearing_id: string | null;
  outcome_date: string;
  hearing_type: string | null;
  outcome_type: string;
  order_made: boolean;
  order_summary: string | null;
  specific_orders: string[];
  conditions: string | null;
  undertakings: string | null;
  penal_notice: boolean;
  next_steps: string | null;
  appeal_deadline: string | null;
  compliance_items: Record<string, unknown>;
  created_at: string;
}

interface ComplianceRequirement {
  requirement_id: string;
  outcome_id: string;
  case_id: string;
  requirement_description: string;
  deadline: string;
  status: 'Pending' | 'Complied' | 'Non-Complied';
  notes: string | null;
  created_at: string;
}

interface ComplianceItem {
  requirement_description: string;
  deadline: string;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const OUTCOME_TYPES = [
  'Directions Made',
  'Fact-Finding Determination',
  'Interim Order',
  'Final Child Arrangements Order',
  'Final Order',
  'Consent Order',
  'Costs Order',
  'Adjournment',
  'Strike Out',
  'Without Notice Order',
  'Return Date Set',
  'Permission to Appeal',
  'Appeal Allowed',
  'Appeal Dismissed',
];

const OUTCOME_COLORS: Record<string, string> = {
  'Directions Made': '#3a74c8',
  'Fact-Finding Determination': '#c9a84c',
  'Interim Order': '#8b5cf6',
  'Final Child Arrangements Order': '#22c55e',
  'Final Order': '#22c55e',
  'Consent Order': '#16a34a',
  'Costs Order': '#f59e0b',
  'Adjournment': '#6b7280',
  'Strike Out': '#ef4444',
  'Without Notice Order': '#dc2626',
  'Return Date Set': '#3a74c8',
  'Permission to Appeal': '#f97316',
  'Appeal Allowed': '#22c55e',
  'Appeal Dismissed': '#ef4444',
};

const STATUS_COLORS: Record<string, string> = {
  Pending: '#c9a84c',
  Complied: '#22c55e',
  'Non-Complied': '#ef4444',
};

const TABS = ['Record', 'Outcomes', 'Compliance', 'Appeals'] as const;
type Tab = typeof TABS[number];

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatDate(d: string | null): string {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch { return d; }
}

function daysUntil(dateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

// ── Penal Notice Banner ───────────────────────────────────────────────────────

function PenalNoticeBanner() {
  return (
    <div style={{
      background: 'rgba(220,38,38,0.12)',
      border: '2px solid #dc2626',
      borderRadius: '10px',
      padding: '14px 16px',
      marginBottom: '16px',
      display: 'flex',
      gap: '10px',
      alignItems: 'flex-start',
    }}>
      <span style={{ fontSize: '18px', flexShrink: 0 }}>⚠️</span>
      <div>
        <p style={{ fontFamily: "'DM Sans', sans-serif", fontWeight: 700, fontSize: '13px', color: '#ef4444', margin: '0 0 4px 0', letterSpacing: '0.02em' }}>
          PENAL NOTICE
        </p>
        <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '12px', color: 'rgba(255,255,255,0.85)', margin: 0, lineHeight: 1.5 }}>
          This order carries a penal notice. Non-compliance may result in committal proceedings for contempt of court. Strict compliance is required.
        </p>
      </div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function OutcomeTrackerDrawer() {
  const supabase = useMemo(() => createClient(), []);
  const { refresh: refreshIntegration } = useDashboardIntegration();

  const [activeTab, setActiveTab] = useState<Tab>('Record');
  const [cases, setCases] = useState<Case[]>([]);
  const [hearings, setHearings] = useState<Hearing[]>([]);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [complianceRequirements, setComplianceRequirements] = useState<ComplianceRequirement[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  // Form state
  const [selectedCaseId, setSelectedCaseId] = useState('');
  const [selectedHearingId, setSelectedHearingId] = useState('');
  const [outcomeDate, setOutcomeDate] = useState('');
  const [hearingType, setHearingType] = useState('');
  const [outcomeType, setOutcomeType] = useState('Directions Made');
  const [orderMade, setOrderMade] = useState(false);
  const [orderSummary, setOrderSummary] = useState('');
  const [specificOrders, setSpecificOrders] = useState('');
  const [conditions, setConditions] = useState('');
  const [undertakings, setUndertakings] = useState('');
  const [penalNotice, setPenalNotice] = useState(false);
  const [nextSteps, setNextSteps] = useState('');
  const [customAppealDeadline, setCustomAppealDeadline] = useState('');
  const [complianceItemsInput, setComplianceItemsInput] = useState<ComplianceItem[]>([
    { requirement_description: '', deadline: '' },
  ]);

  // Compliance tab state
  const [filterOutcomeId, setFilterOutcomeId] = useState<string>('all');
  const [updatingReqId, setUpdatingReqId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const user = await getSafeUser();
      if (!user) return;
      setUserId(user.id);

      const res = await fetch(`/api/ai/outcome-tracker?user_id=${user.id}`);
      const json = await res.json();

      setCases(json.cases || []);
      setHearings(json.hearings || []);
      setOutcomes(json.outcomes || []);
      setComplianceRequirements(json.complianceRequirements || []);

      if (json.cases?.length > 0 && !selectedCaseId) {
        setSelectedCaseId(json.cases[0].id);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => { loadData(); }, [loadData]);

  const caseHearings = useMemo(() =>
    hearings.filter(h => h.case_id === selectedCaseId),
    [hearings, selectedCaseId]
  );

  // Auto-calculate appeal deadline preview
  const previewAppealDeadline = useMemo(() => {
    if (!outcomeDate) return null;
    return customAppealDeadline || addDays(outcomeDate, 21);
  }, [outcomeDate, customAppealDeadline]);

  // Check if any outcome has penal_notice = true
  const hasPenalNotice = useMemo(() =>
    outcomes.some(o => o.penal_notice),
    [outcomes]
  );

  const handleSave = async () => {
    if (!selectedCaseId || !outcomeDate || !outcomeType || !userId) return;
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(null);

    try {
      const validComplianceItems = complianceItemsInput.filter(
        ci => ci.requirement_description.trim() && ci.deadline
      );

      const res = await fetch('/api/ai/outcome-tracker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'record_outcome',
          user_id: userId,
          case_id: selectedCaseId,
          hearing_id: selectedHearingId || null,
          outcome_date: outcomeDate,
          hearing_type: hearingType || null,
          outcome_type: outcomeType,
          order_made: orderMade,
          order_summary: orderSummary.trim() || null,
          specific_orders: specificOrders.trim()
            ? specificOrders.split('\n').map(s => s.trim()).filter(Boolean)
            : [],
          conditions: conditions.trim() || null,
          undertakings: undertakings.trim() || null,
          penal_notice: penalNotice,
          next_steps: nextSteps.trim() || null,
          custom_appeal_deadline: customAppealDeadline || null,
          compliance_items: validComplianceItems,
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save');

      setSaveSuccess(json.message || 'Outcome recorded successfully.');
      // Reset form
      setOutcomeDate('');
      setHearingType('');
      setOutcomeType('Directions Made');
      setOrderMade(false);
      setOrderSummary('');
      setSpecificOrders('');
      setConditions('');
      setUndertakings('');
      setPenalNotice(false);
      setNextSteps('');
      setCustomAppealDeadline('');
      setComplianceItemsInput([{ requirement_description: '', deadline: '' }]);
      setSelectedHearingId('');

      await loadData();
      refreshIntegration();
      setTimeout(() => setSaveSuccess(null), 6000);
    } catch (err: unknown) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save outcome.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateComplianceStatus = async (reqId: string, status: string) => {
    if (!userId) return;
    setUpdatingReqId(reqId);
    try {
      await fetch('/api/ai/outcome-tracker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_compliance_status',
          user_id: userId,
          requirement_id: reqId,
          status,
        }),
      });
      await loadData();
      refreshIntegration();
    } catch {
      // silent
    } finally {
      setUpdatingReqId(null);
    }
  };

  const handleDeleteOutcome = async (outcomeId: string, caseId: string) => {
    if (!userId) return;
    try {
      await fetch('/api/ai/outcome-tracker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete_outcome',
          user_id: userId,
          case_id: caseId,
          outcome_id: outcomeId,
        }),
      });
      await loadData();
      refreshIntegration();
    } catch {
      // silent
    }
  };

  const getCaseTitle = (caseId: string) =>
    cases.find(c => c.id === caseId)?.title || 'Unknown Case';

  const getOutcomeColor = (type: string) =>
    OUTCOME_COLORS[type] || '#c9a84c';

  const filteredCompliance = useMemo(() =>
    filterOutcomeId === 'all'
      ? complianceRequirements
      : complianceRequirements.filter(r => r.outcome_id === filterOutcomeId),
    [complianceRequirements, filterOutcomeId]
  );

  const pendingCompliance = complianceRequirements.filter(r => r.status === 'Pending');
  const overdueCompliance = pendingCompliance.filter(r => daysUntil(r.deadline) < 0);
  const outcomesWithPenalNotice = outcomes.filter(o => o.penal_notice);
  const upcomingAppeals = outcomes
    .filter(o => o.appeal_deadline && daysUntil(o.appeal_deadline) >= 0)
    .sort((a, b) => new Date(a.appeal_deadline!).getTime() - new Date(b.appeal_deadline!).getTime());

  if (loading) {
    return (
      <div className="tool-loading">
        <div className="tool-spinner" />
        <p className="dash-body">Loading Outcome Tracker…</p>
      </div>
    );
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    background: 'rgba(255,255,255,0.06)',
    border: '1px solid rgba(255,255,255,0.15)',
    borderRadius: '8px',
    padding: '8px 10px',
    color: 'white',
    fontSize: '13px',
    colorScheme: 'dark' as const,
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    marginBottom: '4px',
    fontSize: '11px',
    color: 'rgba(255,255,255,0.5)',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.06em',
  };

  return (
    <div className="tool-drawer-root">
      {/* Platform-wide Penal Notice Banner — shown whenever any outcome has penal_notice=TRUE */}
      {hasPenalNotice && <PenalNoticeBanner />}

      {/* Summary stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginBottom: '16px' }}>
        {[
          { label: 'Outcomes', value: outcomes.length, color: '#c9a84c' },
          { label: 'Penal Notice', value: outcomesWithPenalNotice.length, color: outcomesWithPenalNotice.length > 0 ? '#ef4444' : 'rgba(255,255,255,0.3)' },
          { label: 'Compliance', value: pendingCompliance.length, color: pendingCompliance.length > 0 ? '#f59e0b' : 'rgba(255,255,255,0.3)' },
          { label: 'Overdue', value: overdueCompliance.length, color: overdueCompliance.length > 0 ? '#ef4444' : 'rgba(255,255,255,0.3)' },
        ].map(s => (
          <div key={s.label} style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '8px', padding: '10px', textAlign: 'center' }}>
            <p style={{ fontFamily: 'Fraunces, serif', fontWeight: 700, fontSize: '20px', color: s.color, lineHeight: 1, margin: 0 }}>{s.value}</p>
            <p style={{ fontSize: '10px', color: 'rgba(255,255,255,0.4)', marginTop: '3px', margin: '3px 0 0 0' }}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '4px', marginBottom: '16px', background: 'rgba(255,255,255,0.04)', borderRadius: '10px', padding: '4px' }}>
        {TABS.map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              flex: 1,
              padding: '7px 4px',
              borderRadius: '7px',
              border: 'none',
              background: activeTab === tab ? 'rgba(201,168,76,0.18)' : 'transparent',
              color: activeTab === tab ? '#c9a84c' : 'rgba(255,255,255,0.45)',
              fontSize: '11px',
              fontWeight: activeTab === tab ? 700 : 400,
              cursor: 'pointer',
              transition: 'all 0.15s',
              letterSpacing: '0.04em',
            }}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* ── TAB: Record ── */}
      {activeTab === 'Record' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {cases.length === 0 ? (
            <p className="dash-body" style={{ fontSize: '13px', color: 'rgba(255,255,255,0.4)' }}>
              No cases found. Create a case in Case Management first.
            </p>
          ) : (
            <>
              {/* Case */}
              <div>
                <label style={labelStyle}>Case *</label>
                <select value={selectedCaseId} onChange={e => setSelectedCaseId(e.target.value)} style={inputStyle}>
                  {cases.map(c => (
                    <option key={c.id} value={c.id} style={{ background: '#0f1f3d' }}>
                      {c.title}{c.case_number ? ` — ${c.case_number}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Hearing (optional) */}
              {caseHearings.length > 0 && (
                <div>
                  <label style={labelStyle}>Linked Hearing (optional)</label>
                  <select value={selectedHearingId} onChange={e => setSelectedHearingId(e.target.value)} style={inputStyle}>
                    <option value="" style={{ background: '#0f1f3d' }}>— None —</option>
                    {caseHearings.map(h => (
                      <option key={h.hearing_id} value={h.hearing_id} style={{ background: '#0f1f3d' }}>
                        {formatDate(h.hearing_date)}{h.hearing_type ? ` — ${h.hearing_type}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Outcome Date */}
              <div>
                <label style={labelStyle}>Outcome Date *</label>
                <input type="date" value={outcomeDate} onChange={e => setOutcomeDate(e.target.value)} style={inputStyle} />
              </div>

              {/* Appeal Deadline Preview */}
              {outcomeDate && (
                <div style={{ background: 'rgba(201,168,76,0.08)', border: '1px solid rgba(201,168,76,0.25)', borderRadius: '8px', padding: '10px 12px' }}>
                  <p style={{ fontSize: '11px', color: '#c9a84c', fontWeight: 700, margin: '0 0 2px 0', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                    ⚖️ Appeal Deadline (FPR 2010 r.30.4)
                  </p>
                  <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.85)', margin: 0 }}>
                    {formatDate(previewAppealDeadline!)} — 21 days from {formatDate(outcomeDate)}
                  </p>
                  <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', margin: '4px 0 0 0' }}>
                    A HIGH priority alert will be created automatically on save.
                  </p>
                </div>
              )}

              {/* Custom Appeal Deadline Override */}
              <div>
                <label style={labelStyle}>Custom Appeal Deadline (if court order specifies different date)</label>
                <input type="date" value={customAppealDeadline} onChange={e => setCustomAppealDeadline(e.target.value)} style={inputStyle} />
              </div>

              {/* Hearing Type */}
              <div>
                <label style={labelStyle}>Hearing Type</label>
                <input
                  type="text"
                  value={hearingType}
                  onChange={e => setHearingType(e.target.value)}
                  placeholder="e.g. Directions Hearing, Final Hearing, FHDRA…"
                  style={inputStyle}
                />
              </div>

              {/* Outcome Type — 14 types */}
              <div>
                <label style={labelStyle}>Outcome Type *</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                  {OUTCOME_TYPES.map(type => {
                    const color = getOutcomeColor(type);
                    const selected = outcomeType === type;
                    return (
                      <button
                        key={type}
                        onClick={() => setOutcomeType(type)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: '16px',
                          border: `1px solid ${selected ? color : 'rgba(255,255,255,0.12)'}`,
                          background: selected ? `${color}22` : 'transparent',
                          color: selected ? color : 'rgba(255,255,255,0.55)',
                          fontSize: '11px',
                          cursor: 'pointer',
                          transition: 'all 0.15s',
                          fontWeight: selected ? 600 : 400,
                        }}
                      >
                        {type}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Order Made */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <input
                  type="checkbox"
                  id="order-made"
                  checked={orderMade}
                  onChange={e => setOrderMade(e.target.checked)}
                  style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                />
                <label htmlFor="order-made" style={{ fontSize: '13px', color: 'rgba(255,255,255,0.75)', cursor: 'pointer' }}>
                  Order was made at this hearing
                </label>
              </div>

              {/* Penal Notice */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <input
                  type="checkbox"
                  id="penal-notice"
                  checked={penalNotice}
                  onChange={e => setPenalNotice(e.target.checked)}
                  style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#ef4444' }}
                />
                <label htmlFor="penal-notice" style={{ fontSize: '13px', color: penalNotice ? '#ef4444' : 'rgba(255,255,255,0.75)', cursor: 'pointer', fontWeight: penalNotice ? 700 : 400 }}>
                  ⚠️ Penal Notice — this order carries a penal notice
                </label>
              </div>

              {penalNotice && <PenalNoticeBanner />}

              {/* Order Summary — VERBATIM RULE */}
              <div>
                <label style={labelStyle}>
                  Order Summary — VERBATIM EXTRACT (do not paraphrase)
                </label>
                <textarea
                  value={orderSummary}
                  onChange={e => setOrderSummary(e.target.value)}
                  placeholder="Paste the verbatim extract of the key orders from the court order document. This field is FROZEN — do not paraphrase or alter."
                  rows={4}
                  style={{ ...inputStyle, resize: 'vertical' }}
                />
                {orderSummary && (
                  <p style={{ fontSize: '10px', color: '#c9a84c', marginTop: '3px' }}>
                    ⚠️ FROZEN — verbatim extract. Must not be paraphrased or altered.
                  </p>
                )}
              </div>

              {/* Specific Orders */}
              <div>
                <label style={labelStyle}>Specific Orders (one per line)</label>
                <textarea
                  value={specificOrders}
                  onChange={e => setSpecificOrders(e.target.value)}
                  placeholder="Enter each specific order on a new line…"
                  rows={3}
                  style={{ ...inputStyle, resize: 'vertical' }}
                />
              </div>

              {/* Conditions */}
              <div>
                <label style={labelStyle}>Conditions</label>
                <textarea
                  value={conditions}
                  onChange={e => setConditions(e.target.value)}
                  placeholder="Any conditions attached to the order…"
                  rows={2}
                  style={{ ...inputStyle, resize: 'vertical' }}
                />
              </div>

              {/* Undertakings */}
              <div>
                <label style={labelStyle}>Undertakings</label>
                <textarea
                  value={undertakings}
                  onChange={e => setUndertakings(e.target.value)}
                  placeholder="Any undertakings given to the court…"
                  rows={2}
                  style={{ ...inputStyle, resize: 'vertical' }}
                />
              </div>

              {/* Next Steps */}
              <div>
                <label style={labelStyle}>Next Steps</label>
                <textarea
                  value={nextSteps}
                  onChange={e => setNextSteps(e.target.value)}
                  placeholder="Procedural next steps following this outcome…"
                  rows={2}
                  style={{ ...inputStyle, resize: 'vertical' }}
                />
              </div>

              {/* Compliance Items */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <label style={{ ...labelStyle, marginBottom: 0 }}>
                    Compliance Requirements (tracked individually with 7/3/1 day alerts)
                  </label>
                  <button
                    onClick={() => setComplianceItemsInput(prev => [...prev, { requirement_description: '', deadline: '' }])}
                    style={{ background: 'rgba(201,168,76,0.15)', border: '1px solid rgba(201,168,76,0.3)', borderRadius: '6px', padding: '3px 8px', color: '#c9a84c', fontSize: '11px', cursor: 'pointer' }}
                  >
                    + Add
                  </button>
                </div>
                {complianceItemsInput.map((item, idx) => (
                  <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', gap: '6px', marginBottom: '6px', alignItems: 'center' }}>
                    <input
                      type="text"
                      value={item.requirement_description}
                      onChange={e => {
                        const updated = [...complianceItemsInput];
                        updated[idx].requirement_description = e.target.value;
                        setComplianceItemsInput(updated);
                      }}
                      placeholder="e.g. Disclosure by [date], Contact to commence [date]…"
                      style={{ ...inputStyle, fontSize: '12px' }}
                    />
                    <input
                      type="date"
                      value={item.deadline}
                      onChange={e => {
                        const updated = [...complianceItemsInput];
                        updated[idx].deadline = e.target.value;
                        setComplianceItemsInput(updated);
                      }}
                      style={{ ...inputStyle, width: '130px', fontSize: '12px' }}
                    />
                    {complianceItemsInput.length > 1 && (
                      <button
                        onClick={() => setComplianceItemsInput(prev => prev.filter((_, i) => i !== idx))}
                        style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.3)', cursor: 'pointer', padding: '4px', fontSize: '16px' }}
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {saveError && (
                <p style={{ color: '#ef4444', fontSize: '12px', padding: '8px 10px', background: 'rgba(239,68,68,0.08)', borderRadius: '6px', border: '1px solid rgba(239,68,68,0.2)' }}>
                  {saveError}
                </p>
              )}
              {saveSuccess && (
                <div style={{ color: '#22c55e', fontSize: '12px', padding: '10px 12px', background: 'rgba(34,197,94,0.08)', borderRadius: '6px', border: '1px solid rgba(34,197,94,0.2)' }}>
                  <p style={{ margin: '0 0 2px 0', fontWeight: 700 }}>✓ Outcome recorded</p>
                  <p style={{ margin: 0, color: 'rgba(255,255,255,0.6)' }}>{saveSuccess}</p>
                </div>
              )}

              <button
                className="tool-btn-primary"
                style={{ width: '100%', marginTop: '4px' }}
                onClick={handleSave}
                disabled={saving || !selectedCaseId || !outcomeDate || !outcomeType}
              >
                {saving ? 'Recording Outcome…' : 'Record Outcome & Create Appeal Alert'}
              </button>
            </>
          )}
        </div>
      )}

      {/* ── TAB: Outcomes ── */}
      {activeTab === 'Outcomes' && (
        <div>
          {outcomes.length === 0 ? (
            <div className="tool-empty-state">
              <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center' }}>
                No outcomes recorded yet. Use the Record tab to log your first outcome.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {outcomes.map(outcome => {
                const color = getOutcomeColor(outcome.outcome_type);
                const appealDays = outcome.appeal_deadline ? daysUntil(outcome.appeal_deadline) : null;
                return (
                  <div
                    key={outcome.outcome_id}
                    style={{
                      background: 'rgba(255,255,255,0.03)',
                      border: `1px solid ${color}33`,
                      borderLeft: `3px solid ${color}`,
                      borderRadius: '10px',
                      padding: '14px',
                    }}
                  >
                    {outcome.penal_notice && (
                      <div style={{ background: 'rgba(220,38,38,0.1)', border: '1px solid rgba(220,38,38,0.3)', borderRadius: '6px', padding: '6px 10px', marginBottom: '10px', fontSize: '11px', color: '#ef4444', fontWeight: 700 }}>
                        ⚠️ PENAL NOTICE — Non-compliance may result in committal proceedings
                      </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '8px' }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ fontSize: '13px', fontWeight: 700, color: color, margin: '0 0 2px 0' }}>{outcome.outcome_type}</p>
                        <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)', margin: 0 }}>
                          {getCaseTitle(outcome.case_id)} · {formatDate(outcome.outcome_date)}
                          {outcome.hearing_type && ` · ${outcome.hearing_type}`}
                        </p>
                      </div>
                      <button
                        onClick={() => handleDeleteOutcome(outcome.outcome_id, outcome.case_id)}
                        style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.2)', cursor: 'pointer', padding: '2px', flexShrink: 0 }}
                        aria-label="Delete outcome"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14H6L5 6" />
                        </svg>
                      </button>
                    </div>

                    {/* Appeal Deadline */}
                    {outcome.appeal_deadline && (
                      <div style={{
                        background: appealDays !== null && appealDays <= 7 && appealDays >= 0
                          ? 'rgba(239,68,68,0.08)'
                          : 'rgba(201,168,76,0.06)',
                        border: `1px solid ${appealDays !== null && appealDays <= 7 && appealDays >= 0 ? 'rgba(239,68,68,0.25)' : 'rgba(201,168,76,0.2)'}`,
                        borderRadius: '6px',
                        padding: '6px 10px',
                        marginBottom: '8px',
                      }}>
                        <p style={{ fontSize: '11px', color: appealDays !== null && appealDays <= 7 && appealDays >= 0 ? '#ef4444' : '#c9a84c', fontWeight: 700, margin: '0 0 1px 0' }}>
                          ⚖️ Appeal Deadline (FPR 2010 r.30.4)
                        </p>
                        <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.75)', margin: 0 }}>
                          {formatDate(outcome.appeal_deadline)}
                          {appealDays !== null && (
                            <span style={{ marginLeft: '6px', color: appealDays < 0 ? '#ef4444' : appealDays <= 7 ? '#f59e0b' : 'rgba(255,255,255,0.4)', fontSize: '11px' }}>
                              {appealDays < 0 ? `(${Math.abs(appealDays)} days ago)` : appealDays === 0 ? '(TODAY)' : `(${appealDays} days)`}
                            </span>
                          )}
                        </p>
                      </div>
                    )}

                    {/* Order Summary — VERBATIM */}
                    {outcome.order_summary && (
                      <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '6px', padding: '8px 10px', marginBottom: '8px' }}>
                        <p style={{ fontSize: '10px', color: '#c9a84c', fontWeight: 700, margin: '0 0 4px 0', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                          Order Summary — VERBATIM (FROZEN)
                        </p>
                        <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.7)', margin: 0, lineHeight: 1.5, fontStyle: 'italic' }}>
                          {outcome.order_summary}
                        </p>
                      </div>
                    )}

                    {/* Specific Orders */}
                    {outcome.specific_orders?.length > 0 && (
                      <div style={{ marginBottom: '6px' }}>
                        <p style={{ fontSize: '10px', color: 'rgba(255,255,255,0.4)', margin: '0 0 4px 0', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Specific Orders</p>
                        <ul style={{ margin: 0, paddingLeft: '16px' }}>
                          {outcome.specific_orders.map((order, i) => (
                            <li key={i} style={{ fontSize: '12px', color: 'rgba(255,255,255,0.65)', lineHeight: 1.5 }}>{order}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Conditions / Undertakings */}
                    {(outcome.conditions || outcome.undertakings) && (
                      <div style={{ display: 'grid', gridTemplateColumns: outcome.conditions && outcome.undertakings ? '1fr 1fr' : '1fr', gap: '6px', marginBottom: '6px' }}>
                        {outcome.conditions && (
                          <div>
                            <p style={{ fontSize: '10px', color: 'rgba(255,255,255,0.4)', margin: '0 0 2px 0', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Conditions</p>
                            <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.65)', margin: 0 }}>{outcome.conditions}</p>
                          </div>
                        )}
                        {outcome.undertakings && (
                          <div>
                            <p style={{ fontSize: '10px', color: 'rgba(255,255,255,0.4)', margin: '0 0 2px 0', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Undertakings</p>
                            <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.65)', margin: 0 }}>{outcome.undertakings}</p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Next Steps */}
                    {outcome.next_steps && (
                      <div>
                        <p style={{ fontSize: '10px', color: 'rgba(255,255,255,0.4)', margin: '0 0 2px 0', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Next Steps</p>
                        <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.65)', margin: 0 }}>{outcome.next_steps}</p>
                      </div>
                    )}

                    {/* Pushed flags */}
                    <div style={{ display: 'flex', gap: '6px', marginTop: '8px', flexWrap: 'wrap' }}>
                      {(outcome as Outcome & { pushed_to_case_management?: boolean }).pushed_to_case_management && (
                        <span style={{ fontSize: '10px', color: '#22c55e', background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.2)', borderRadius: '4px', padding: '2px 6px' }}>
                          ✓ Case Management
                        </span>
                      )}
                      {(outcome as Outcome & { pushed_to_court_filing?: boolean }).pushed_to_court_filing && (
                        <span style={{ fontSize: '10px', color: '#3a74c8', background: 'rgba(58,116,200,0.1)', border: '1px solid rgba(58,116,200,0.2)', borderRadius: '4px', padding: '2px 6px' }}>
                          ✓ Court Filing Tracker
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── TAB: Compliance ── */}
      {activeTab === 'Compliance' && (
        <div>
          {/* Filter by outcome */}
          {outcomes.length > 0 && (
            <div style={{ marginBottom: '12px' }}>
              <label style={labelStyle}>Filter by Outcome</label>
              <select value={filterOutcomeId} onChange={e => setFilterOutcomeId(e.target.value)} style={inputStyle}>
                <option value="all" style={{ background: '#0f1f3d' }}>All Outcomes</option>
                {outcomes.map(o => (
                  <option key={o.outcome_id} value={o.outcome_id} style={{ background: '#0f1f3d' }}>
                    {o.outcome_type} — {formatDate(o.outcome_date)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {filteredCompliance.length === 0 ? (
            <div className="tool-empty-state">
              <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center' }}>
                No compliance requirements tracked. Add them when recording an outcome.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {filteredCompliance.map(req => {
                const days = daysUntil(req.deadline);
                const isOverdue = days < 0 && req.status === 'Pending';
                const isDueSoon = days >= 0 && days <= 7 && req.status === 'Pending';
                const statusColor = STATUS_COLORS[req.status] || '#c9a84c';

                return (
                  <div
                    key={req.requirement_id}
                    style={{
                      background: isOverdue ? 'rgba(239,68,68,0.06)' : isDueSoon ? 'rgba(245,158,11,0.06)' : 'rgba(255,255,255,0.03)',
                      border: `1px solid ${isOverdue ? 'rgba(239,68,68,0.25)' : isDueSoon ? 'rgba(245,158,11,0.25)' : 'rgba(255,255,255,0.08)'}`,
                      borderLeft: `3px solid ${statusColor}`,
                      borderRadius: '8px',
                      padding: '12px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '6px' }}>
                      <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.85)', margin: 0, fontWeight: 500, flex: 1 }}>
                        {req.requirement_description}
                      </p>
                      <span style={{
                        fontSize: '10px',
                        color: statusColor,
                        background: `${statusColor}18`,
                        border: `1px solid ${statusColor}33`,
                        borderRadius: '4px',
                        padding: '2px 7px',
                        flexShrink: 0,
                        fontWeight: 700,
                      }}>
                        {req.status}
                      </span>
                    </div>

                    <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', margin: '0 0 8px 0' }}>
                      Deadline: {formatDate(req.deadline)}
                      {req.status === 'Pending' && (
                        <span style={{ marginLeft: '6px', color: isOverdue ? '#ef4444' : isDueSoon ? '#f59e0b' : 'rgba(255,255,255,0.3)', fontWeight: isOverdue || isDueSoon ? 700 : 400 }}>
                          {isOverdue ? `⚠️ OVERDUE by ${Math.abs(days)} days` : days === 0 ? '⚠️ DUE TODAY' : `${days} days remaining`}
                        </span>
                      )}
                    </p>

                    {req.status === 'Pending' && (
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          onClick={() => handleUpdateComplianceStatus(req.requirement_id, 'Complied')}
                          disabled={updatingReqId === req.requirement_id}
                          style={{ flex: 1, padding: '5px 8px', borderRadius: '6px', border: '1px solid rgba(34,197,94,0.3)', background: 'rgba(34,197,94,0.08)', color: '#22c55e', fontSize: '11px', cursor: 'pointer', fontWeight: 600 }}
                        >
                          ✓ Mark Complied
                        </button>
                        <button
                          onClick={() => handleUpdateComplianceStatus(req.requirement_id, 'Non-Complied')}
                          disabled={updatingReqId === req.requirement_id}
                          style={{ flex: 1, padding: '5px 8px', borderRadius: '6px', border: '1px solid rgba(239,68,68,0.3)', background: 'rgba(239,68,68,0.08)', color: '#ef4444', fontSize: '11px', cursor: 'pointer', fontWeight: 600 }}
                        >
                          ✗ Non-Complied
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── TAB: Appeals ── */}
      {activeTab === 'Appeals' && (
        <div>
          <div style={{ background: 'rgba(201,168,76,0.06)', border: '1px solid rgba(201,168,76,0.2)', borderRadius: '8px', padding: '10px 12px', marginBottom: '14px' }}>
            <p style={{ fontSize: '11px', color: '#c9a84c', fontWeight: 700, margin: '0 0 2px 0', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              ⚖️ FPR 2010 r.30.4
            </p>
            <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.6)', margin: 0 }}>
              Appeal deadline = outcome date + 21 days. Where the court order specifies a different deadline, that deadline applies.
            </p>
          </div>

          {upcomingAppeals.length === 0 && outcomes.filter(o => o.appeal_deadline).length === 0 ? (
            <div className="tool-empty-state">
              <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center' }}>
                No appeal deadlines recorded. Record an outcome to auto-generate appeal deadlines.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {outcomes
                .filter(o => o.appeal_deadline)
                .sort((a, b) => new Date(a.appeal_deadline!).getTime() - new Date(b.appeal_deadline!).getTime())
                .map(outcome => {
                  const days = daysUntil(outcome.appeal_deadline!);
                  const isPast = days < 0;
                  const isUrgent = days >= 0 && days <= 7;

                  return (
                    <div
                      key={outcome.outcome_id}
                      style={{
                        background: isUrgent ? 'rgba(239,68,68,0.06)' : isPast ? 'rgba(255,255,255,0.02)' : 'rgba(201,168,76,0.04)',
                        border: `1px solid ${isUrgent ? 'rgba(239,68,68,0.25)' : isPast ? 'rgba(255,255,255,0.06)' : 'rgba(201,168,76,0.2)'}`,
                        borderRadius: '8px',
                        padding: '12px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                        <div style={{ flex: 1 }}>
                          <p style={{ fontSize: '13px', fontWeight: 600, color: getOutcomeColor(outcome.outcome_type), margin: '0 0 2px 0' }}>
                            {outcome.outcome_type}
                          </p>
                          <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.45)', margin: '0 0 6px 0' }}>
                            {getCaseTitle(outcome.case_id)} · Outcome: {formatDate(outcome.outcome_date)}
                          </p>
                          <p style={{ fontSize: '12px', color: isUrgent ? '#ef4444' : isPast ? 'rgba(255,255,255,0.35)' : '#c9a84c', margin: 0, fontWeight: isUrgent ? 700 : 400 }}>
                            Appeal deadline: {formatDate(outcome.appeal_deadline!)}
                            <span style={{ marginLeft: '8px', fontSize: '11px' }}>
                              {isPast
                                ? `(expired ${Math.abs(days)} days ago)`
                                : days === 0
                                ? '⚠️ TODAY'
                                : `(${days} days remaining)`}
                            </span>
                          </p>
                        </div>
                        <div style={{
                          padding: '4px 8px',
                          borderRadius: '6px',
                          background: isUrgent ? 'rgba(239,68,68,0.12)' : isPast ? 'rgba(255,255,255,0.05)' : 'rgba(201,168,76,0.1)',
                          border: `1px solid ${isUrgent ? 'rgba(239,68,68,0.3)' : isPast ? 'rgba(255,255,255,0.1)' : 'rgba(201,168,76,0.25)'}`,
                          fontSize: '11px',
                          color: isUrgent ? '#ef4444' : isPast ? 'rgba(255,255,255,0.3)' : '#c9a84c',
                          fontWeight: 700,
                          flexShrink: 0,
                          textAlign: 'center',
                        }}>
                          {isPast ? 'EXPIRED' : isUrgent ? 'URGENT' : `${days}d`}
                        </div>
                      </div>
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
