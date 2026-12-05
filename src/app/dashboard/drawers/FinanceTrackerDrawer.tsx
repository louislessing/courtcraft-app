'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createClient, getSafeUser } from '@/lib/supabase/client';
import { formatDateShort } from '@/lib/dateUtils';
import { useDashboardIntegration } from '@/contexts/DashboardIntegrationContext';

// ─── Types ────────────────────────────────────────────────────────────────────
interface CostRecord {
  cost_id: string;
  case_id: string;
  category: string;
  amount: number;
  currency: string;
  date: string;
  payee: string | null;
  invoice_ref: string | null;
  paid_status: 'Paid' | 'Unpaid' | 'Partial';
  notes: string | null;
  created_at: string;
}

interface CostsOrderCompliance {
  id: string;
  amount_ordered: number;
  amount_paid: number;
  balance_outstanding: number;
  payment_deadline: string;
  notes: string | null;
  alert_raised: boolean;
}

interface FormESection {
  id: string;
  part_number: number;
  part_label: string;
  is_complete: boolean;
  data: Record<string, any>;
  notes: string | null;
  flagged: boolean;
  flag_message: string | null;
}

interface BudgetThreshold {
  id: string;
  budget_amount: number;
  alert_raised: boolean;
}

// ─── Constants ────────────────────────────────────────────────────────────────
const COST_CATEGORIES = [
  'Solicitor Fees',
  'Barrister Fees',
  'Court Fees',
  'Expert Fees',
  'Mediation Costs',
  'Travel Costs',
  'Miscellaneous',
] as const;

const PAID_STATUSES = ['Paid', 'Unpaid', 'Partial'] as const;

const FORM_E_PARTS = [
  { part: 1, label: 'Part 1 — Employment details' },
  { part: 2, label: 'Part 2 — Income (salary, self-employment, rental, benefits, other)' },
  { part: 3, label: 'Part 3 — Capital (property, savings, investments, vehicles)' },
  { part: 4, label: 'Part 4 — Business interests and liabilities' },
  { part: 5, label: 'Part 5 — Pensions (CETV for each pension)' },
  { part: 6, label: 'Part 6 — Outgoings (monthly budget)' },
  { part: 7, label: 'Part 7 — Financial proposals' },
];

type ActiveTab = 'costs' | 'form_e' | 'costs_order' | 'export';

const EMPTY_COST = {
  category: 'Solicitor Fees' as string,
  amount: '',
  date: '',
  payee: '',
  invoice_ref: '',
  paid_status: 'Unpaid\' as \'Paid\' | \'Unpaid\' | \'Partial',
  notes: '',
};

export default function FinanceTrackerDrawer() {
  const supabase = useMemo(() => createClient(), []);
  const { refresh: refreshIntegration } = useDashboardIntegration();

  const [userId, setUserId] = useState<string | null>(null);
  const [caseId, setCaseId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('costs');

  // Costs
  const [costs, setCosts] = useState<CostRecord[]>([]);
  const [showAddCost, setShowAddCost] = useState(false);
  const [newCost, setNewCost] = useState(EMPTY_COST);
  const [savingCost, setSavingCost] = useState(false);
  const [costError, setCostError] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  // Budget threshold
  const [budgetThreshold, setBudgetThreshold] = useState<BudgetThreshold | null>(null);
  const [budgetInput, setBudgetInput] = useState('');
  const [savingBudget, setSavingBudget] = useState(false);

  // Form E
  const [formESections, setFormESections] = useState<FormESection[]>([]);
  const [expandedPart, setExpandedPart] = useState<number | null>(null);
  const [savingFormE, setSavingFormE] = useState(false);

  // Costs Order Compliance
  const [costsOrderRecords, setCostsOrderRecords] = useState<CostsOrderCompliance[]>([]);
  const [showAddCompliance, setShowAddCompliance] = useState(false);
  const [complianceForm, setComplianceForm] = useState({
    amount_ordered: '',
    amount_paid: '',
    payment_deadline: '',
    notes: '',
  });
  const [savingCompliance, setSavingCompliance] = useState(false);

  // Export
  const [exportData, setExportData] = useState<any>(null);
  const [exporting, setExporting] = useState(false);

  // ─── Load data ──────────────────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const user = await getSafeUser();
      if (!user) return;
      setUserId(user.id);

      const { data: caseData } = await supabase
        .from('cases')
        .select('id')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .limit(1)
        .maybeSingle();

      if (!caseData) return;
      setCaseId(caseData.id);

      const res = await fetch(
        `/api/ai/finance-tracker?case_id=${caseData.id}&user_id=${user.id}`
      );
      if (!res.ok) return;
      const json = await res.json();

      setCosts(json.costs || []);
      setCostsOrderRecords(json.costsOrderCompliance || []);
      setFormESections(json.formESections || []);
      setBudgetThreshold(json.budgetThreshold || null);
      if (json.budgetThreshold) {
        setBudgetInput(String(json.budgetThreshold.budget_amount));
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => { loadData(); }, [loadData]);

  // ─── Computed totals ────────────────────────────────────────────────────────
  const totalCosts = useMemo(
    () => costs.reduce((s, c) => s + parseFloat(String(c.amount)), 0),
    [costs]
  );
  const paidCosts = useMemo(
    () => costs.filter(c => c.paid_status === 'Paid').reduce((s, c) => s + parseFloat(String(c.amount)), 0),
    [costs]
  );
  const unpaidCosts = useMemo(
    () => costs.filter(c => c.paid_status !== 'Paid').reduce((s, c) => s + parseFloat(String(c.amount)), 0),
    [costs]
  );
  const formEComplete = useMemo(
    () => formESections.filter(s => s.is_complete).length,
    [formESections]
  );
  const formEIncomplete = useMemo(
    () => FORM_E_PARTS.length - formEComplete,
    [formEComplete]
  );
  const budgetExceeded = useMemo(
    () => budgetThreshold && totalCosts > budgetThreshold.budget_amount,
    [budgetThreshold, totalCosts]
  );

  const filteredCosts = useMemo(() => {
    return costs.filter(c => {
      const catMatch = filterCategory === 'All' || c.category === filterCategory;
      const statusMatch = filterStatus === 'All' || c.paid_status === filterStatus;
      return catMatch && statusMatch;
    });
  }, [costs, filterCategory, filterStatus]);

  // ─── Add cost ───────────────────────────────────────────────────────────────
  const handleAddCost = async () => {
    if (!userId || !caseId || !newCost.date || !newCost.amount) return;
    const amount = parseFloat(newCost.amount);
    if (isNaN(amount) || amount <= 0) return;
    setSavingCost(true);
    setCostError(null);
    try {
      const res = await fetch('/api/ai/finance-tracker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_cost',
          caseId,
          userId,
          category: newCost.category,
          amount,
          date: newCost.date,
          payee: newCost.payee || null,
          invoice_ref: newCost.invoice_ref || null,
          paid_status: newCost.paid_status,
          notes: newCost.notes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save');
      setNewCost(EMPTY_COST);
      setShowAddCost(false);
      loadData();
      refreshIntegration();
    } catch (err: any) {
      setCostError(err?.message || 'Failed to save cost record.');
    } finally {
      setSavingCost(false);
    }
  };

  // ─── Delete cost ────────────────────────────────────────────────────────────
  const handleDeleteCost = async (costId: string) => {
    if (!userId || !caseId) return;
    try {
      await fetch('/api/ai/finance-tracker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete_cost', caseId, userId, costId }),
      });
      setDeleteConfirm(null);
      loadData();
      refreshIntegration();
    } catch {
      // silent
    }
  };

  // ─── Save budget threshold ──────────────────────────────────────────────────
  const handleSaveBudget = async () => {
    if (!userId || !caseId || !budgetInput) return;
    const amount = parseFloat(budgetInput);
    if (isNaN(amount) || amount <= 0) return;
    setSavingBudget(true);
    try {
      await fetch('/api/ai/finance-tracker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'set_budget_threshold', caseId, userId, budgetAmount: amount }),
      });
      loadData();
    } catch {
      // silent
    } finally {
      setSavingBudget(false);
    }
  };

  // ─── Toggle Form E section ──────────────────────────────────────────────────
  const handleToggleFormESection = async (partNumber: number, isComplete: boolean) => {
    if (!userId || !caseId) return;
    setSavingFormE(true);
    try {
      const existing = formESections.find(s => s.part_number === partNumber);
      await fetch('/api/ai/finance-tracker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_form_e_section',
          caseId,
          userId,
          partNumber,
          isComplete,
          data: existing?.data || {},
          notes: existing?.notes || null,
        }),
      });
      loadData();
    } catch {
      // silent
    } finally {
      setSavingFormE(false);
    }
  };

  // ─── Add costs order compliance ─────────────────────────────────────────────
  const handleAddCompliance = async () => {
    if (!userId || !caseId || !complianceForm.amount_ordered || !complianceForm.payment_deadline) return;
    setSavingCompliance(true);
    try {
      const res = await fetch('/api/ai/finance-tracker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'upsert_costs_order_compliance',
          caseId,
          userId,
          amountOrdered: complianceForm.amount_ordered,
          amountPaid: complianceForm.amount_paid || '0',
          paymentDeadline: complianceForm.payment_deadline,
          notes: complianceForm.notes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setComplianceForm({ amount_ordered: '', amount_paid: '', payment_deadline: '', notes: '' });
      setShowAddCompliance(false);
      loadData();
    } catch {
      // silent
    } finally {
      setSavingCompliance(false);
    }
  };

  // ─── Export costs schedule ──────────────────────────────────────────────────
  const handleExport = async () => {
    if (!userId || !caseId) return;
    setExporting(true);
    try {
      const res = await fetch('/api/ai/finance-tracker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'export_costs_schedule', caseId, userId }),
      });
      const json = await res.json();
      if (res.ok) setExportData(json);
    } catch {
      // silent
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadSchedule = () => {
    if (!exportData?.schedule) return;
    const blob = new Blob([exportData.schedule], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Schedule_of_Costs_${exportData.caseNumber}_${exportData.exportDate?.replace(/\//g, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const fmt = (n: number) => `£${parseFloat(String(n)).toFixed(2)}`;
  const fmtDate = (d: string) => {
    try { return formatDateShort(d); } catch { return d; }
  };

  if (loading) {
    return (
      <div className="tool-loading">
        <div className="tool-spinner" />
        <p className="dash-body">Loading Finance Tracker…</p>
      </div>
    );
  }

  return (
    <div className="tool-drawer-root">
      {/* ── Header banner ── */}
      <div style={{
        background: 'linear-gradient(135deg, #1a3a5c 0%, #0f2540 100%)',
        borderRadius: '10px',
        padding: '14px 16px',
        marginBottom: '16px',
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
      }}>
        <div style={{
          width: '36px', height: '36px', borderRadius: '8px',
          background: 'rgba(212,175,55,0.2)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#d4af37" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
          </svg>
        </div>
        <div>
          <p style={{ color: '#fff', fontWeight: 700, fontSize: '13px', margin: 0 }}>Finance Tracker — Tool 14</p>
          <p style={{ color: 'rgba(255,255,255,0.65)', fontSize: '11px', margin: 0 }}>
            Case costs · Form E · Costs order compliance · PD27A export
          </p>
        </div>
      </div>

      {/* ── Budget exceeded alert ── */}
      {budgetExceeded && (
        <div style={{
          background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.4)',
          borderRadius: '8px', padding: '10px 12px', marginBottom: '12px',
          display: 'flex', gap: '8px', alignItems: 'flex-start',
        }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: '1px' }} aria-hidden="true">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
          <p style={{ color: '#f59e0b', fontSize: '12px', margin: 0, lineHeight: '1.4' }}>
            <strong>MEDIUM ALERT:</strong> Total costs ({fmt(totalCosts)}) exceed your budget threshold of {fmt(budgetThreshold!.budget_amount)}.
          </p>
        </div>
      )}

      {/* ── Summary cards ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBottom: '16px' }}>
        {[
          { label: 'Total Costs', value: fmt(totalCosts), color: 'var(--navy-900)' },
          { label: 'Paid', value: fmt(paidCosts), color: 'var(--success)' },
          { label: 'Outstanding', value: fmt(unpaidCosts), color: 'var(--danger)' },
        ].map(card => (
          <div key={card.label} style={{
            background: 'var(--surface)', border: '1px solid var(--border)',
            borderRadius: '8px', padding: '10px 12px', textAlign: 'center',
          }}>
            <p className="dash-label" style={{ marginBottom: '4px', fontSize: '11px' }}>{card.label}</p>
            <p style={{ fontFamily: 'Fraunces, serif', fontWeight: 700, fontSize: '16px', color: card.color, margin: 0 }}>{card.value}</p>
          </div>
        ))}
      </div>

      {/* ── Tabs ── */}
      <div style={{ display: 'flex', gap: '4px', marginBottom: '16px', borderBottom: '1px solid var(--border)', paddingBottom: '0' }}>
        {([
          { id: 'costs', label: 'Cost Records' },
          { id: 'form_e', label: `Form E (${formEComplete}/7)` },
          { id: 'costs_order', label: 'Costs Orders' },
          { id: 'export', label: 'Export' },
        ] as { id: ActiveTab; label: string }[]).map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              padding: '8px 12px',
              fontSize: '12px',
              fontWeight: activeTab === tab.id ? 700 : 500,
              color: activeTab === tab.id ? 'var(--primary)' : 'var(--text-muted)',
              background: 'none',
              border: 'none',
              borderBottom: activeTab === tab.id ? '2px solid var(--primary)' : '2px solid transparent',
              cursor: 'pointer',
              marginBottom: '-1px',
              whiteSpace: 'nowrap',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ════════════════════════════════════════════════════════════════════════
          TAB: COST RECORDS
      ════════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'costs' && (
        <div>
          {/* Budget threshold row */}
          <div style={{
            background: 'var(--surface)', border: '1px solid var(--border)',
            borderRadius: '8px', padding: '10px 12px', marginBottom: '12px',
            display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap',
          }}>
            <p className="dash-label" style={{ fontSize: '12px', flexShrink: 0 }}>Budget threshold:</p>
            <input
              className="tool-input"
              type="number"
              placeholder="£ e.g. 5000"
              value={budgetInput}
              onChange={e => setBudgetInput(e.target.value)}
              style={{ width: '120px', padding: '5px 8px', fontSize: '12px' }}
            />
            <button
              className="tool-btn-primary"
              onClick={handleSaveBudget}
              disabled={savingBudget}
              style={{ padding: '5px 12px', fontSize: '12px' }}
            >
              {savingBudget ? 'Saving…' : 'Set'}
            </button>
            {budgetThreshold && (
              <span className="dash-label" style={{ fontSize: '11px' }}>
                Current: {fmt(budgetThreshold.budget_amount)}
              </span>
            )}
          </div>

          {/* Filters + Add */}
          <div style={{ display: 'flex', gap: '6px', marginBottom: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
            <select
              className="tool-input"
              value={filterCategory}
              onChange={e => setFilterCategory(e.target.value)}
              style={{ fontSize: '12px', padding: '5px 8px', width: 'auto' }}
            >
              <option value="All">All categories</option>
              {COST_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <select
              className="tool-input"
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value)}
              style={{ fontSize: '12px', padding: '5px 8px', width: 'auto' }}
            >
              <option value="All">All statuses</option>
              {PAID_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <button
              className="tool-add-btn"
              onClick={() => { setShowAddCost(!showAddCost); setCostError(null); }}
              style={{ marginLeft: 'auto' }}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
              Add Cost
            </button>
          </div>

          {/* Add cost form */}
          {showAddCost && (
            <div className="tool-add-form" style={{ marginBottom: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <select className="tool-input" value={newCost.category} onChange={e => setNewCost(p => ({ ...p, category: e.target.value }))}>
                  {COST_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <input className="tool-input" type="date" value={newCost.date} onChange={e => setNewCost(p => ({ ...p, date: e.target.value }))} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <input className="tool-input" type="number" placeholder="Amount (£)" min="0" step="0.01" value={newCost.amount} onChange={e => setNewCost(p => ({ ...p, amount: e.target.value }))} />
                <select className="tool-input" value={newCost.paid_status} onChange={e => setNewCost(p => ({ ...p, paid_status: e.target.value as 'Paid' | 'Unpaid' | 'Partial' }))}>
                  {PAID_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <input className="tool-input" placeholder="Payee (optional)" value={newCost.payee} onChange={e => setNewCost(p => ({ ...p, payee: e.target.value }))} />
              <input className="tool-input" placeholder="Invoice reference (optional)" value={newCost.invoice_ref} onChange={e => setNewCost(p => ({ ...p, invoice_ref: e.target.value }))} />
              <textarea className="tool-input" placeholder="Notes (optional)" value={newCost.notes} onChange={e => setNewCost(p => ({ ...p, notes: e.target.value }))} rows={2} style={{ resize: 'vertical' }} />
              {costError && (
                <div className="ai-drawer-error">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
                  <span>{costError}</span>
                </div>
              )}
              <div className="tool-form-actions">
                <button className="tool-btn-secondary" onClick={() => { setShowAddCost(false); setCostError(null); }}>Cancel</button>
                <button className="tool-btn-primary" onClick={handleAddCost} disabled={savingCost}>
                  {savingCost ? 'Saving…' : 'Add Cost Record'}
                </button>
              </div>
            </div>
          )}

          {/* Cost records list */}
          {filteredCosts.length === 0 ? (
            <div className="tool-empty-state">
              <div className="tool-empty-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                </svg>
              </div>
              <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center' }}>No cost records yet. Add your first cost entry.</p>
            </div>
          ) : (
            <div className="tool-finance-list">
              {filteredCosts.map(cost => (
                <div key={cost.cost_id} className="tool-finance-item">
                  <div className="tool-finance-item-left">
                    <div className={`tool-finance-type-dot ${cost.paid_status === 'Paid' ? 'tool-finance-type-dot--income' : 'tool-finance-type-dot--expense'}`} />
                    <div style={{ minWidth: 0 }}>
                      <p className="dash-body" style={{ color: 'var(--navy-900)', fontWeight: 600, fontSize: '13px', margin: 0 }}>
                        {cost.category}
                      </p>
                      <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginTop: '3px', alignItems: 'center' }}>
                        <span className="dash-label" style={{ fontSize: '11px' }}>{fmtDate(cost.date)}</span>
                        {cost.payee && <span className="tool-badge tool-badge--blue" style={{ fontSize: '10px' }}>{cost.payee}</span>}
                        {cost.invoice_ref && <span className="tool-badge" style={{ fontSize: '10px', background: 'rgba(100,116,139,0.1)', color: 'var(--text-muted)' }}>Ref: {cost.invoice_ref}</span>}
                        <span className={`tool-badge ${cost.paid_status === 'Paid' ? 'tool-badge--gold' : cost.paid_status === 'Partial' ? 'tool-badge--blue' : ''}`} style={{ fontSize: '10px' }}>
                          {cost.paid_status}
                        </span>
                      </div>
                      {cost.notes && (
                        <p className="dash-label" style={{ fontSize: '11px', marginTop: '2px', fontStyle: 'italic' }}>{cost.notes}</p>
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                    <p style={{ fontFamily: 'Fraunces, serif', fontWeight: 700, fontSize: '15px', color: 'var(--danger)', margin: 0 }}>
                      {fmt(cost.amount)}
                    </p>
                    {deleteConfirm === cost.cost_id ? (
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <button className="tool-icon-btn tool-icon-btn--danger" onClick={() => handleDeleteCost(cost.cost_id)} aria-label="Confirm delete">✓</button>
                        <button className="tool-icon-btn" onClick={() => setDeleteConfirm(null)} aria-label="Cancel">✕</button>
                      </div>
                    ) : (
                      <button className="tool-icon-btn" onClick={() => setDeleteConfirm(cost.cost_id)} aria-label="Delete cost">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></svg>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Category breakdown */}
          {costs.length > 0 && (
            <div style={{ marginTop: '16px' }}>
              <p className="dash-label" style={{ marginBottom: '8px', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>By Category</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {COST_CATEGORIES.map(cat => {
                  const catTotal = costs.filter(c => c.category === cat).reduce((s, c) => s + parseFloat(String(c.amount)), 0);
                  if (catTotal === 0) return null;
                  const pct = totalCosts > 0 ? (catTotal / totalCosts) * 100 : 0;
                  return (
                    <div key={cat} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <p className="dash-label" style={{ fontSize: '11px', width: '130px', flexShrink: 0 }}>{cat}</p>
                      <div style={{ flex: 1, height: '6px', background: 'var(--border)', borderRadius: '3px', overflow: 'hidden' }}>
                        <div style={{ width: `${pct}%`, height: '100%', background: 'var(--primary)', borderRadius: '3px' }} />
                      </div>
                      <p className="dash-label" style={{ fontSize: '11px', width: '70px', textAlign: 'right', flexShrink: 0 }}>{fmt(catTotal)}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════════
          TAB: FORM E
      ════════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'form_e' && (
        <div>
          <div style={{
            background: formEIncomplete > 0 ? 'rgba(239,68,68,0.06)' : 'rgba(34,197,94,0.06)',
            border: `1px solid ${formEIncomplete > 0 ? 'rgba(239,68,68,0.3)' : 'rgba(34,197,94,0.3)'}`,
            borderRadius: '8px', padding: '10px 12px', marginBottom: '14px',
          }}>
            <p style={{ fontSize: '12px', fontWeight: 600, color: formEIncomplete > 0 ? 'var(--danger)' : 'var(--success)', margin: 0 }}>
              {formEIncomplete > 0
                ? `${formEIncomplete} of 7 Form E sections incomplete — disclosure required per FPR 2010 r.9.14`
                : 'All 7 Form E sections marked complete'}
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {FORM_E_PARTS.map(part => {
              const section = formESections.find(s => s.part_number === part.part);
              const isComplete = section?.is_complete ?? false;
              const isExpanded = expandedPart === part.part;

              return (
                <div key={part.part} style={{
                  border: `1px solid ${isComplete ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)'}`,
                  borderRadius: '8px',
                  background: isComplete ? 'rgba(34,197,94,0.04)' : 'rgba(239,68,68,0.04)',
                  overflow: 'hidden',
                }}>
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', cursor: 'pointer' }}
                    onClick={() => setExpandedPart(isExpanded ? null : part.part)}
                  >
                    <div style={{
                      width: '20px', height: '20px', borderRadius: '50%', flexShrink: 0,
                      background: isComplete ? 'var(--success)' : 'var(--danger)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      {isComplete ? (
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg>
                      ) : (
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ fontSize: '12px', fontWeight: 600, color: 'var(--navy-900)', margin: 0 }}>{part.label}</p>
                      {!isComplete && (
                        <p style={{ fontSize: '11px', color: 'var(--danger)', margin: '2px 0 0', fontStyle: 'italic' }}>
                          Form E section {part.part} incomplete — disclosure required per FPR 2010 r.9.14
                        </p>
                      )}
                    </div>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ transform: isExpanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', flexShrink: 0 }} aria-hidden="true"><polyline points="6 9 12 15 18 9" /></svg>
                  </div>

                  {isExpanded && (
                    <div style={{ padding: '0 12px 12px', borderTop: '1px solid var(--border)' }}>
                      <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                        <button
                          className={isComplete ? 'tool-btn-secondary' : 'tool-btn-primary'}
                          onClick={() => handleToggleFormESection(part.part, !isComplete)}
                          disabled={savingFormE}
                          style={{ fontSize: '12px', padding: '6px 14px' }}
                        >
                          {savingFormE ? 'Saving…' : isComplete ? 'Mark Incomplete' : 'Mark Complete'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════════
          TAB: COSTS ORDERS
      ════════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'costs_order' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <p className="dash-label" style={{ fontSize: '12px' }}>Track compliance with costs orders from Outcome Tracker</p>
            <button className="tool-add-btn" onClick={() => setShowAddCompliance(!showAddCompliance)}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
              Add Order
            </button>
          </div>

          {showAddCompliance && (
            <div className="tool-add-form" style={{ marginBottom: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <input className="tool-input" type="number" placeholder="Amount ordered (£)" value={complianceForm.amount_ordered} onChange={e => setComplianceForm(p => ({ ...p, amount_ordered: e.target.value }))} />
                <input className="tool-input" type="number" placeholder="Amount paid (£)" value={complianceForm.amount_paid} onChange={e => setComplianceForm(p => ({ ...p, amount_paid: e.target.value }))} />
              </div>
              <div>
                <label className="dash-label" style={{ fontSize: '11px', display: 'block', marginBottom: '4px' }}>Payment deadline</label>
                <input className="tool-input" type="date" value={complianceForm.payment_deadline} onChange={e => setComplianceForm(p => ({ ...p, payment_deadline: e.target.value }))} />
              </div>
              <textarea className="tool-input" placeholder="Notes (optional)" value={complianceForm.notes} onChange={e => setComplianceForm(p => ({ ...p, notes: e.target.value }))} rows={2} style={{ resize: 'vertical' }} />
              <div className="tool-form-actions">
                <button className="tool-btn-secondary" onClick={() => setShowAddCompliance(false)}>Cancel</button>
                <button className="tool-btn-primary" onClick={handleAddCompliance} disabled={savingCompliance}>
                  {savingCompliance ? 'Saving…' : 'Add Compliance Record'}
                </button>
              </div>
            </div>
          )}

          {costsOrderRecords.length === 0 ? (
            <div className="tool-empty-state">
              <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center' }}>
                No costs order compliance records. Add a record when a costs order is made against your case.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {costsOrderRecords.map(record => {
                const deadlinePassed = new Date(record.payment_deadline) < new Date();
                const isCritical = parseFloat(String(record.balance_outstanding)) > 0 && deadlinePassed;
                return (
                  <div key={record.id} style={{
                    border: `1px solid ${isCritical ? 'rgba(239,68,68,0.5)' : 'var(--border)'}`,
                    borderRadius: '8px',
                    background: isCritical ? 'rgba(239,68,68,0.05)' : 'var(--surface)',
                    padding: '12px',
                  }}>
                    {isCritical && (
                      <div style={{
                        background: 'rgba(239,68,68,0.1)', borderRadius: '4px',
                        padding: '6px 10px', marginBottom: '8px',
                        display: 'flex', gap: '6px', alignItems: 'center',
                      }}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--danger)" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
                        <p style={{ fontSize: '11px', color: 'var(--danger)', fontWeight: 700, margin: 0 }}>
                          CRITICAL — Costs order overdue. Balance outstanding: {fmt(record.balance_outstanding)}
                        </p>
                      </div>
                    )}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                      {[
                        { label: 'Amount Ordered', value: fmt(record.amount_ordered) },
                        { label: 'Amount Paid', value: fmt(record.amount_paid) },
                        { label: 'Balance Outstanding', value: fmt(record.balance_outstanding), danger: parseFloat(String(record.balance_outstanding)) > 0 },
                      ].map(item => (
                        <div key={item.label}>
                          <p className="dash-label" style={{ fontSize: '10px', marginBottom: '2px' }}>{item.label}</p>
                          <p style={{ fontSize: '14px', fontWeight: 700, color: item.danger ? 'var(--danger)' : 'var(--navy-900)', margin: 0, fontFamily: 'Fraunces, serif' }}>{item.value}</p>
                        </div>
                      ))}
                    </div>
                    <div style={{ marginTop: '8px', display: 'flex', gap: '6px', alignItems: 'center' }}>
                      <span className="dash-label" style={{ fontSize: '11px' }}>Payment deadline:</span>
                      <span style={{ fontSize: '12px', fontWeight: 600, color: deadlinePassed ? 'var(--danger)' : 'var(--navy-900)' }}>
                        {fmtDate(record.payment_deadline)}
                        {deadlinePassed && ' (OVERDUE)'}
                      </span>
                    </div>
                    {record.notes && (
                      <p className="dash-label" style={{ fontSize: '11px', marginTop: '6px', fontStyle: 'italic' }}>{record.notes}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════════
          TAB: EXPORT
      ════════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'export' && (
        <div>
          <div style={{
            background: 'var(--surface)', border: '1px solid var(--border)',
            borderRadius: '10px', padding: '16px', marginBottom: '16px',
          }}>
            <p style={{ fontSize: '13px', fontWeight: 700, color: 'var(--navy-900)', margin: '0 0 6px' }}>
              Court-Compliant Costs Schedule
            </p>
            <p className="dash-label" style={{ fontSize: '12px', marginBottom: '12px', lineHeight: '1.5' }}>
              Generates a PD27A-compliant Schedule of Costs in Times New Roman 12pt format for inclusion in your court bundle.
              Heading: SCHEDULE OF COSTS — [case_number] — [date]
            </p>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                className="tool-btn-primary"
                onClick={handleExport}
                disabled={exporting || costs.length === 0}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                {exporting ? (
                  <>
                    <div className="tool-spinner" style={{ width: '12px', height: '12px' }} />
                    Generating…
                  </>
                ) : (
                  <>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
                    Generate Schedule
                  </>
                )}
              </button>
              {costs.length === 0 && (
                <p className="dash-label" style={{ fontSize: '11px', alignSelf: 'center' }}>Add cost records first</p>
              )}
            </div>
          </div>

          {exportData && (
            <div>
              <div style={{
                background: 'rgba(34,197,94,0.06)', border: '1px solid rgba(34,197,94,0.3)',
                borderRadius: '8px', padding: '10px 12px', marginBottom: '12px',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              }}>
                <div>
                  <p style={{ fontSize: '12px', fontWeight: 700, color: 'var(--success)', margin: 0 }}>Schedule generated</p>
                  <p className="dash-label" style={{ fontSize: '11px', margin: '2px 0 0' }}>
                    {exportData.recordCount} records · Total: {fmt(exportData.totalAmount)} · {exportData.exportDate}
                  </p>
                </div>
                <button
                  className="tool-btn-primary"
                  onClick={handleDownloadSchedule}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
                  Download
                </button>
              </div>

              <div style={{
                background: '#fff', border: '1px solid var(--border)',
                borderRadius: '8px', padding: '14px',
                fontFamily: '"Times New Roman", Times, serif',
                fontSize: '12px', lineHeight: '1.6',
                maxHeight: '320px', overflowY: 'auto',
              }}>
                <pre style={{ margin: 0, fontFamily: 'inherit', fontSize: 'inherit', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {exportData.schedule}
                </pre>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
