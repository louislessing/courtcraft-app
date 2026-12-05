'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import Icon from '@/components/ui/AppIcon';
import toast from 'react-hot-toast';

// ─── Types ────────────────────────────────────────────────────────────────────

interface InsightRun {
  id: string;
  insight_type: string;
  trigger_reason: string;
  generated_at: string;
  delivered_email: boolean;
  delivered_platform: boolean;
  content_snapshot: { text: string; citations: string[] } | null;
}

interface InsightAlert {
  alert_id: string;
  alert_type: string;
  alert_message: string;
  priority: string;
  insight_type: string;
  insight_generated_at: string;
  insight_content: { text: string; citations: string[] } | null;
  dismissed: boolean;
  read_at: string | null;
  created_at: string;
}

interface DeliveryPref {
  insight_type: string;
  enabled: boolean;
  in_platform: boolean;
  email: boolean;
}

interface InsightSchedule {
  id: string;
  frequency: string;
  delivery_email: string;
  day_of_week: number;
  day_of_month: number;
  hour_utc: number;
  is_active: boolean;
  last_sent_at: string | null;
  next_run_at: string | null;
}

interface Case {
  id: string;
  title: string;
  case_type: string | null;
  case_number: string | null;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const INSIGHT_TYPES = [
  {
    id: 'PRE_HEARING_BRIEFING',
    label: 'Pre-Hearing Briefing',
    icon: '⚖️',
    description: '72 hours before every hearing — hearing type, documents required, checklist status, bundle deadline',
    schedule: '72h before hearing',
    color: '#1a3560',
    bgColor: 'rgba(26,53,96,0.06)',
    borderColor: 'rgba(26,53,96,0.2)',
  },
  {
    id: 'WEEKLY_CASE_STATUS',
    label: 'Weekly Case Status',
    icon: '📋',
    description: 'Every Monday — active cases, upcoming hearings (4 weeks), outstanding filings, flagged comms, costs',
    schedule: 'Every Monday',
    color: '#c9a84c',
    bgColor: 'rgba(201,168,76,0.06)',
    borderColor: 'rgba(201,168,76,0.25)',
  },
  {
    id: 'DEADLINE_ALERT',
    label: 'Deadline Alerts',
    icon: '🚨',
    description: '7 days, 3 days, 1 day before every deadline — description, document required, filing method, consequences',
    schedule: '7d / 3d / 1d before deadline',
    color: '#ef4444',
    bgColor: 'rgba(239,68,68,0.06)',
    borderColor: 'rgba(239,68,68,0.2)',
  },
  {
    id: 'POST_HEARING_ACTION',
    label: 'Post-Hearing Action Summary',
    icon: '📝',
    description: 'Within 24h of hearing — outcome recording prompt, next steps based on hearing type',
    schedule: 'Within 24h of hearing',
    color: '#7c3aed',
    bgColor: 'rgba(124,58,237,0.06)',
    borderColor: 'rgba(124,58,237,0.2)',
  },
  {
    id: 'MONTHLY_COST_REVIEW',
    label: 'Monthly Cost Review',
    icon: '💷',
    description: 'Monthly — costs by category, vs budget, outstanding invoices, Form E alignment (financial remedies)',
    schedule: 'Monthly',
    color: '#16a34a',
    bgColor: 'rgba(22,163,74,0.06)',
    borderColor: 'rgba(22,163,74,0.2)',
  },
];

const PRIORITY_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  CRITICAL: { bg: 'rgba(239,68,68,0.1)', text: '#ef4444', border: 'rgba(239,68,68,0.3)' },
  HIGH: { bg: 'rgba(249,115,22,0.1)', text: '#ea580c', border: 'rgba(249,115,22,0.3)' },
  MEDIUM: { bg: 'rgba(201,168,76,0.1)', text: '#a8832a', border: 'rgba(201,168,76,0.3)' },
  LOW: { bg: 'rgba(22,163,74,0.08)', text: '#16a34a', border: 'rgba(22,163,74,0.25)' },
};

const TABS = ['Insights', 'History', 'Preferences', 'Schedule'] as const;
type Tab = typeof TABS[number];

// ─── Component ────────────────────────────────────────────────────────────────

export default function InsightScheduler() {
  const { user, profile } = useAuth();
  const supabase = useMemo(() => createClient(), []);

  const [activeTab, setActiveTab] = useState<Tab>('Insights');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState<string | null>(null);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [cases, setCases] = useState<Case[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<string>('');
  const [insightRuns, setInsightRuns] = useState<InsightRun[]>([]);
  const [insightAlerts, setInsightAlerts] = useState<InsightAlert[]>([]);
  const [deliveryPrefs, setDeliveryPrefs] = useState<DeliveryPref[]>([]);
  const [schedule, setSchedule] = useState<InsightSchedule | null>(null);
  const [expandedInsight, setExpandedInsight] = useState<string | null>(null);
  const [expandedRun, setExpandedRun] = useState<string | null>(null);

  // Schedule form
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({
    frequency: 'weekly\' as \'weekly\' | \'monthly',
    delivery_email: '',
    day_of_week: 1,
    day_of_month: 1,
    hour_utc: 8,
    is_active: true,
  });
  const [savingSchedule, setSavingSchedule] = useState(false);

  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // ─── Load data ─────────────────────────────────────────────────────────────

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [casesRes, insightsRes] = await Promise.all([
        supabase.from('cases').select('id, title, case_type, case_number').eq('user_id', user.id).eq('status', 'active').limit(10),
        fetch('/api/ai/insight-scheduler?action=list_insights'),
      ]);

      const casesData = casesRes.data || [];
      setCases(casesData);
      if (casesData.length > 0 && !selectedCaseId) {
        setSelectedCaseId(casesData[0].id);
      }

      if (insightsRes.ok) {
        const insightsData = await insightsRes.json();
        setInsightRuns(insightsData.runs || []);
        setInsightAlerts(insightsData.alerts || []);
        setSchedule(insightsData.schedule || null);

        // Build delivery prefs with defaults
        const existingPrefs: DeliveryPref[] = insightsData.prefs || [];
        const mergedPrefs = INSIGHT_TYPES.map(t => {
          const existing = existingPrefs.find(p => p.insight_type === t.id);
          return existing || { insight_type: t.id, enabled: true, in_platform: true, email: true };
        });
        setDeliveryPrefs(mergedPrefs);

        if (insightsData.schedule) {
          setScheduleForm({
            frequency: insightsData.schedule.frequency || 'weekly',
            delivery_email: insightsData.schedule.delivery_email || profile?.email || user.email || '',
            day_of_week: insightsData.schedule.day_of_week ?? 1,
            day_of_month: insightsData.schedule.day_of_month ?? 1,
            hour_utc: insightsData.schedule.hour_utc ?? 8,
            is_active: insightsData.schedule.is_active ?? true,
          });
        } else {
          setScheduleForm(f => ({ ...f, delivery_email: profile?.email || user.email || '' }));
        }
      }
    } catch (err) {
      console.error('Failed to load insight data:', err);
    } finally {
      setLoading(false);
    }
  }, [user, profile, supabase, selectedCaseId]);

  useEffect(() => { loadData(); }, [loadData]);

  // ─── Generate insight ──────────────────────────────────────────────────────

  const handleGenerate = async (insightType: string, daysAhead?: number) => {
    if (!selectedCaseId) {
      toast.error('Please select a case first');
      return;
    }
    setGenerating(insightType);
    try {
      const res = await fetch('/api/ai/insight-scheduler', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate_insight',
          case_id: selectedCaseId,
          insight_type: insightType,
          trigger_reason: 'manual',
          days_ahead: daysAhead,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Generation failed');

      toast.success(`${INSIGHT_TYPES.find(t => t.id === insightType)?.label} generated`);
      setExpandedInsight(insightType);
      await loadData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to generate insight');
    } finally {
      setGenerating(null);
    }
  };

  // ─── Dismiss alert ─────────────────────────────────────────────────────────

  const handleDismissAlert = async (alertId: string) => {
    try {
      await fetch('/api/ai/insight-scheduler', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'dismiss_alert', alert_id: alertId }),
      });
      setInsightAlerts(prev => prev.filter(a => a.alert_id !== alertId));
    } catch (err) {
      console.error('Failed to dismiss alert:', err);
    }
  };

  // ─── Save delivery preferences ─────────────────────────────────────────────

  const handleSavePrefs = async () => {
    setSavingPrefs(true);
    try {
      const res = await fetch('/api/ai/insight-scheduler', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_preferences', preferences: deliveryPrefs }),
      });
      if (!res.ok) throw new Error('Failed to save');
      toast.success('Delivery preferences saved');
    } catch (err: any) {
      toast.error(err.message || 'Failed to save preferences');
    } finally {
      setSavingPrefs(false);
    }
  };

  // ─── Save schedule ─────────────────────────────────────────────────────────

  const handleSaveSchedule = async () => {
    if (!scheduleForm.delivery_email.trim()) {
      toast.error('Please enter a delivery email');
      return;
    }
    setSavingSchedule(true);
    try {
      const nextRunAt = computeNextRun(scheduleForm);
      const payload = {
        user_id: user!.id,
        frequency: scheduleForm.frequency,
        delivery_email: scheduleForm.delivery_email.trim(),
        day_of_week: scheduleForm.day_of_week,
        day_of_month: scheduleForm.day_of_month,
        hour_utc: scheduleForm.hour_utc,
        is_active: scheduleForm.is_active,
        next_run_at: nextRunAt.toISOString(),
      };

      if (schedule) {
        const { error } = await supabase.from('insight_schedules').update(payload).eq('id', schedule.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('insight_schedules').insert(payload);
        if (error) throw error;
      }

      toast.success('Schedule saved');
      setShowScheduleForm(false);
      await loadData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to save schedule');
    } finally {
      setSavingSchedule(false);
    }
  };

  const computeNextRun = (f: typeof scheduleForm): Date => {
    const next = new Date();
    if (f.frequency === 'weekly') {
      const currentDay = next.getUTCDay();
      let daysUntil = (f.day_of_week - currentDay + 7) % 7;
      if (daysUntil === 0) daysUntil = 7;
      next.setUTCDate(next.getUTCDate() + daysUntil);
    } else {
      next.setUTCMonth(next.getUTCMonth() + 1);
      next.setUTCDate(Math.min(f.day_of_month, 28));
    }
    next.setUTCHours(f.hour_utc, 0, 0, 0);
    return next;
  };

  // ─── Get latest insight content for a type ─────────────────────────────────

  const getLatestInsightForType = (insightType: string): InsightAlert | null => {
    return insightAlerts.find(a => a.insight_type === insightType) || null;
  };

  const getLatestRunForType = (insightType: string): InsightRun | null => {
    return insightRuns.find(r => r.insight_type === insightType) || null;
  };

  // ─── Loading ───────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="surface-card rounded-2xl p-5">
        <div className="h-4 w-48 bg-gray-100 rounded animate-pulse mb-3" />
        <div className="h-3 w-64 bg-gray-100 rounded animate-pulse" />
      </div>
    );
  }

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="surface-card rounded-2xl hover:shadow-md transition-shadow duration-200">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-200">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gold-gradient flex items-center justify-center flex-shrink-0">
              <Icon name="BoltIcon" size={16} className="text-navy-900" />
            </div>
            <div>
              <h3 className="font-display font-700 text-navy-900 text-sm leading-tight">Insight Scheduler</h3>
              <p className="text-navy-500 mt-0.5" style={{ fontSize: '10px' }}>Proactive RAG-grounded intelligence — 5 insight types</p>
            </div>
          </div>
          {/* Unread badge */}
          {insightAlerts.length > 0 && (
            <span style={{
              background: 'rgba(239,68,68,0.1)',
              color: '#ef4444',
              border: '1px solid rgba(239,68,68,0.3)',
              borderRadius: '20px',
              padding: '2px 10px',
              fontSize: '11px',
              fontWeight: 700,
            }}>
              {insightAlerts.length} new
            </span>
          )}
        </div>

        {/* Case selector */}
        {cases.length > 0 && (
          <div className="mt-3">
            <select
              value={selectedCaseId}
              onChange={e => setSelectedCaseId(e.target.value)}
              className="input-navy text-xs py-2 w-full"
            >
              {cases.map(c => (
                <option key={c.id} value={c.id}>{c.title}{c.case_number ? ` — ${c.case_number}` : ''}</option>
              ))}
            </select>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-1 mt-3 overflow-x-auto">
          {TABS.map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-display font-600 whitespace-nowrap transition-all cursor-pointer ${
                activeTab === tab
                  ? 'bg-gold-gradient text-navy-900' :'text-navy-500 hover:text-navy-700 hover:bg-gray-100'
              }`}
            >
              {tab}
              {tab === 'Insights' && insightAlerts.length > 0 && (
                <span className="ml-1 inline-flex items-center justify-center w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-700">
                  {insightAlerts.length}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="p-5">

        {/* ── TAB: INSIGHTS ─────────────────────────────────────────────────── */}
        {activeTab === 'Insights' && (
          <div className="space-y-3">
            {cases.length === 0 && (
              <div className="text-center py-8">
                <p className="text-sm font-600 text-navy-700 mb-1">No active cases</p>
                <p className="text-xs text-navy-400">Add a case in Case Management to generate insights</p>
              </div>
            )}

            {INSIGHT_TYPES.map(type => {
              const latestAlert = getLatestInsightForType(type.id);
              const latestRun = getLatestRunForType(type.id);
              const isExpanded = expandedInsight === type.id;
              const isGenerating = generating === type.id;
              const pref = deliveryPrefs.find(p => p.insight_type === type.id);
              const isEnabled = pref?.enabled !== false;

              return (
                <div
                  key={type.id}
                  style={{
                    background: type.bgColor,
                    border: `1px solid ${type.borderColor}`,
                    borderRadius: '12px',
                    overflow: 'hidden',
                  }}
                >
                  {/* Insight type header */}
                  <div
                    style={{ padding: '12px 14px', cursor: 'pointer' }}
                    onClick={() => setExpandedInsight(isExpanded ? null : type.id)}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', flex: 1 }}>
                        <span style={{ fontSize: '18px', lineHeight: 1, flexShrink: 0, marginTop: '1px' }}>{type.icon}</span>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '12.5px', fontWeight: 700, color: type.color, margin: 0 }}>
                              {type.label}
                            </p>
                            <span style={{
                              background: 'rgba(255,255,255,0.6)',
                              border: `1px solid ${type.borderColor}`,
                              borderRadius: '20px',
                              padding: '1px 7px',
                              fontSize: '10px',
                              fontWeight: 600,
                              color: type.color,
                            }}>
                              {type.schedule}
                            </span>
                            {!isEnabled && (
                              <span style={{ fontSize: '10px', color: '#9ca3af', fontWeight: 600 }}>DISABLED</span>
                            )}
                          </div>
                          <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', color: '#6b7280', margin: '3px 0 0', lineHeight: 1.4 }}>
                            {type.description}
                          </p>
                          {latestRun && (
                            <p style={{ fontSize: '10px', color: '#9ca3af', margin: '4px 0 0' }}>
                              Last generated: {new Date(latestRun.generated_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            </p>
                          )}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                        {latestAlert && (
                          <span style={{
                            background: PRIORITY_COLORS[latestAlert.priority]?.bg || 'rgba(201,168,76,0.1)',
                            color: PRIORITY_COLORS[latestAlert.priority]?.text || '#a8832a',
                            border: `1px solid ${PRIORITY_COLORS[latestAlert.priority]?.border || 'rgba(201,168,76,0.3)'}`,
                            borderRadius: '20px',
                            padding: '2px 8px',
                            fontSize: '10px',
                            fontWeight: 700,
                          }}>
                            NEW
                          </span>
                        )}
                        <button
                          onClick={e => { e.stopPropagation(); handleGenerate(type.id); }}
                          disabled={isGenerating || !selectedCaseId || !isEnabled}
                          style={{
                            background: type.color,
                            color: '#fff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '5px 10px',
                            fontSize: '11px',
                            fontWeight: 700,
                            cursor: isGenerating || !selectedCaseId || !isEnabled ? 'not-allowed' : 'pointer',
                            opacity: isGenerating || !selectedCaseId || !isEnabled ? 0.5 : 1,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '5px',
                          }}
                        >
                          {isGenerating ? (
                            <div style={{ width: '10px', height: '10px', borderRadius: '50%', border: '2px solid rgba(255,255,255,0.4)', borderTopColor: '#fff', animation: 'spin 0.8s linear infinite' }} />
                          ) : '⚡'}
                          Generate
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Expanded content */}
                  {isExpanded && (
                    <div style={{ borderTop: `1px solid ${type.borderColor}`, padding: '14px' }}>
                      {latestAlert?.insight_content ? (
                        <div>
                          {/* RAG citations */}
                          {latestAlert.insight_content.citations && latestAlert.insight_content.citations.length > 0 && (
                            <div style={{
                              background: 'rgba(255,255,255,0.7)',
                              border: '1px solid rgba(201,168,76,0.25)',
                              borderRadius: '8px',
                              padding: '10px 12px',
                              marginBottom: '12px',
                            }}>
                              <p style={{ fontSize: '10px', fontWeight: 700, color: '#a8832a', margin: '0 0 6px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                                📚 RAG Citations
                              </p>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                {latestAlert.insight_content.citations.map((c, i) => (
                                  <span key={i} style={{
                                    background: 'rgba(201,168,76,0.1)',
                                    border: '1px solid rgba(201,168,76,0.3)',
                                    borderRadius: '4px',
                                    padding: '2px 7px',
                                    fontSize: '10px',
                                    color: '#a8832a',
                                    fontWeight: 600,
                                  }}>
                                    {c}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Insight text */}
                          <div style={{
                            background: 'rgba(255,255,255,0.8)',
                            border: `1px solid ${type.borderColor}`,
                            borderRadius: '8px',
                            padding: '14px',
                            maxHeight: '400px',
                            overflowY: 'auto',
                          }}>
                            <pre style={{
                              fontFamily: "'DM Sans', sans-serif",
                              fontSize: '12px',
                              color: '#1a3560',
                              margin: 0,
                              whiteSpace: 'pre-wrap',
                              lineHeight: 1.7,
                            }}>
                              {latestAlert.insight_content.text}
                            </pre>
                          </div>

                          {/* Dismiss button */}
                          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
                            <button
                              onClick={() => handleDismissAlert(latestAlert.alert_id)}
                              style={{
                                background: 'none',
                                border: '1px solid rgba(156,163,175,0.4)',
                                borderRadius: '6px',
                                padding: '4px 10px',
                                fontSize: '11px',
                                color: '#6b7280',
                                cursor: 'pointer',
                              }}
                            >
                              Mark as read
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div style={{ textAlign: 'center', padding: '20px 0' }}>
                          <p style={{ fontSize: '12px', color: '#9ca3af', margin: 0 }}>
                            No insight generated yet. Click Generate to create a RAG-grounded {type.label}.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Deadline alert quick actions */}
            <div style={{
              background: 'rgba(239,68,68,0.04)',
              border: '1px solid rgba(239,68,68,0.15)',
              borderRadius: '12px',
              padding: '12px 14px',
            }}>
              <p style={{ fontSize: '11px', fontWeight: 700, color: '#ef4444', margin: '0 0 8px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                🚨 Deadline Alert — Quick Generate
              </p>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {[7, 3, 1].map(days => (
                  <button
                    key={days}
                    onClick={() => handleGenerate('DEADLINE_ALERT', days)}
                    disabled={generating === 'DEADLINE_ALERT' || !selectedCaseId}
                    style={{
                      background: '#ef4444',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '8px',
                      padding: '5px 12px',
                      fontSize: '11px',
                      fontWeight: 700,
                      cursor: !selectedCaseId ? 'not-allowed' : 'pointer',
                      opacity: !selectedCaseId ? 0.5 : 1,
                    }}
                  >
                    {days}d window
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── TAB: HISTORY ──────────────────────────────────────────────────── */}
        {activeTab === 'History' && (
          <div className="space-y-2">
            <p className="text-xs font-600 text-navy-700 mb-3">All generated insights — audit trail</p>
            {insightRuns.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-sm font-600 text-navy-700 mb-1">No insights generated yet</p>
                <p className="text-xs text-navy-400">Generate your first insight from the Insights tab</p>
              </div>
            ) : (
              insightRuns.map(run => {
                const typeInfo = INSIGHT_TYPES.find(t => t.id === run.insight_type);
                const isExpanded = expandedRun === run.id;
                return (
                  <div
                    key={run.id}
                    style={{
                      background: typeInfo ? typeInfo.bgColor : 'rgba(26,53,96,0.04)',
                      border: `1px solid ${typeInfo ? typeInfo.borderColor : 'rgba(26,53,96,0.15)'}`,
                      borderRadius: '10px',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{ padding: '10px 12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}
                      onClick={() => setExpandedRun(isExpanded ? null : run.id)}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1 }}>
                        <span style={{ fontSize: '16px' }}>{typeInfo?.icon || '📄'}</span>
                        <div>
                          <p style={{ fontSize: '12px', fontWeight: 700, color: typeInfo?.color || '#1a3560', margin: 0 }}>
                            {typeInfo?.label || run.insight_type}
                          </p>
                          <p style={{ fontSize: '10px', color: '#9ca3af', margin: '2px 0 0' }}>
                            {new Date(run.generated_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            {' · '}{run.trigger_reason || 'manual'}
                          </p>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {run.delivered_email && <span style={{ fontSize: '10px', color: '#16a34a', fontWeight: 600 }}>✉ Email</span>}
                        {run.delivered_platform && <span style={{ fontSize: '10px', color: '#1a3560', fontWeight: 600 }}>🔔 Platform</span>}
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" style={{ transform: isExpanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </div>
                    </div>
                    {isExpanded && run.content_snapshot && (
                      <div style={{ borderTop: `1px solid ${typeInfo?.borderColor || 'rgba(26,53,96,0.15)'}`, padding: '12px' }}>
                        {run.content_snapshot.citations && run.content_snapshot.citations.length > 0 && (
                          <div style={{ marginBottom: '8px' }}>
                            <p style={{ fontSize: '10px', fontWeight: 700, color: '#a8832a', margin: '0 0 4px' }}>RAG Citations:</p>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                              {run.content_snapshot.citations.map((c, i) => (
                                <span key={i} style={{ background: 'rgba(201,168,76,0.1)', border: '1px solid rgba(201,168,76,0.3)', borderRadius: '4px', padding: '1px 6px', fontSize: '10px', color: '#a8832a' }}>{c}</span>
                              ))}
                            </div>
                          </div>
                        )}
                        <pre style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', color: '#374151', margin: 0, whiteSpace: 'pre-wrap', lineHeight: 1.6, maxHeight: '300px', overflowY: 'auto' }}>
                          {run.content_snapshot.text}
                          {run.content_snapshot.text.length >= 2000 ? '\n\n[Content truncated — view full insight in Insights tab]' : ''}
                        </pre>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ── TAB: PREFERENCES ──────────────────────────────────────────────── */}
        {activeTab === 'Preferences' && (
          <div className="space-y-4">
            <div style={{ background: 'rgba(201,168,76,0.06)', border: '1px solid rgba(201,168,76,0.2)', borderRadius: '10px', padding: '12px 14px' }}>
              <p style={{ fontSize: '11px', fontWeight: 700, color: '#a8832a', margin: '0 0 4px' }}>GOVERNING RULE</p>
              <p style={{ fontSize: '11px', color: '#6b7280', margin: 0, lineHeight: 1.5 }}>
                All insights are RAG-grounded only. No speculative legal analysis. Every procedural statement is cited to FPR rules or Practice Directions. Delivery: in-platform notification + Dashboard Intelligence Bar alert.
              </p>
            </div>

            <div className="space-y-2">
              {INSIGHT_TYPES.map(type => {
                const pref = deliveryPrefs.find(p => p.insight_type === type.id) || { insight_type: type.id, enabled: true, in_platform: true, email: true };
                return (
                  <div
                    key={type.id}
                    style={{
                      background: pref.enabled ? type.bgColor : 'rgba(156,163,175,0.05)',
                      border: `1px solid ${pref.enabled ? type.borderColor : 'rgba(156,163,175,0.2)'}`,
                      borderRadius: '10px',
                      padding: '12px 14px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '16px' }}>{type.icon}</span>
                          <p style={{ fontSize: '12px', fontWeight: 700, color: pref.enabled ? type.color : '#9ca3af', margin: 0 }}>{type.label}</p>
                        </div>
                        <p style={{ fontSize: '10px', color: '#9ca3af', margin: '3px 0 0', paddingLeft: '24px' }}>{type.schedule}</p>
                      </div>
                      {/* Enable toggle */}
                      <button
                        onClick={() => setDeliveryPrefs(prev => prev.map(p => p.insight_type === type.id ? { ...p, enabled: !p.enabled } : p))}
                        style={{
                          width: '36px', height: '20px', borderRadius: '10px',
                          background: pref.enabled ? type.color : '#d1d5db',
                          border: 'none', cursor: 'pointer', position: 'relative', flexShrink: 0,
                        }}
                      >
                        <span style={{
                          position: 'absolute', top: '2px', width: '16px', height: '16px',
                          borderRadius: '50%', background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                          transition: 'left 0.2s',
                          left: pref.enabled ? '18px' : '2px',
                        }} />
                      </button>
                    </div>

                    {pref.enabled && (
                      <div style={{ display: 'flex', gap: '8px', marginTop: '10px', paddingLeft: '24px' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={pref.in_platform}
                            onChange={() => setDeliveryPrefs(prev => prev.map(p => p.insight_type === type.id ? { ...p, in_platform: !p.in_platform } : p))}
                            style={{ accentColor: type.color }}
                          />
                          <span style={{ fontSize: '11px', color: '#374151', fontWeight: 600 }}>🔔 In-platform</span>
                        </label>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={pref.email}
                            onChange={() => setDeliveryPrefs(prev => prev.map(p => p.insight_type === type.id ? { ...p, email: !p.email } : p))}
                            style={{ accentColor: type.color }}
                          />
                          <span style={{ fontSize: '11px', color: '#374151', fontWeight: 600 }}>✉ Email</span>
                        </label>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              onClick={handleSavePrefs}
              disabled={savingPrefs}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gold-gradient text-navy-900 font-display font-700 text-xs hover:opacity-90 active:scale-95 transition-all duration-150 disabled:opacity-50 cursor-pointer"
            >
              {savingPrefs ? <div className="w-3.5 h-3.5 rounded-full border-2 border-navy-900 border-t-transparent animate-spin" /> : <Icon name="CheckIcon" size={13} className="text-navy-900" />}
              Save Delivery Preferences
            </button>
          </div>
        )}

        {/* ── TAB: SCHEDULE ─────────────────────────────────────────────────── */}
        {activeTab === 'Schedule' && (
          <div className="space-y-4">
            {/* Current schedule */}
            {schedule && !showScheduleForm && (
              <div style={{ background: 'rgba(26,53,96,0.04)', border: '1px solid rgba(26,53,96,0.15)', borderRadius: '12px', padding: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                  <p style={{ fontSize: '12px', fontWeight: 700, color: '#1a3560', margin: 0 }}>Active Schedule</p>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <span style={{
                      background: schedule.is_active ? 'rgba(22,163,74,0.1)' : 'rgba(156,163,175,0.1)',
                      color: schedule.is_active ? '#16a34a' : '#9ca3af',
                      border: `1px solid ${schedule.is_active ? 'rgba(22,163,74,0.3)' : 'rgba(156,163,175,0.3)'}`,
                      borderRadius: '20px', padding: '2px 8px', fontSize: '10px', fontWeight: 700,
                    }}>
                      {schedule.is_active ? 'Active' : 'Paused'}
                    </span>
                    <button
                      onClick={() => setShowScheduleForm(true)}
                      style={{ background: 'none', border: '1px solid rgba(201,168,76,0.4)', borderRadius: '6px', padding: '3px 8px', fontSize: '11px', color: '#a8832a', cursor: 'pointer', fontWeight: 600 }}
                    >
                      Edit
                    </button>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  {[
                    { label: 'Frequency', value: schedule.frequency === 'weekly' ? `Every ${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][schedule.day_of_week]}` : `Monthly day ${schedule.day_of_month}` },
                    { label: 'Time', value: `${String(schedule.hour_utc).padStart(2,'0')}:00 UTC` },
                    { label: 'Delivery Email', value: schedule.delivery_email },
                    { label: 'Next Run', value: schedule.next_run_at ? new Date(schedule.next_run_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'TBC' },
                  ].map(item => (
                    <div key={item.label} style={{ background: '#fff', border: '1px solid rgba(26,53,96,0.1)', borderRadius: '8px', padding: '8px 10px' }}>
                      <p style={{ fontSize: '10px', color: '#9ca3af', margin: '0 0 2px', fontWeight: 600 }}>{item.label}</p>
                      <p style={{ fontSize: '11px', color: '#1a3560', margin: 0, fontWeight: 700, wordBreak: 'break-all' }}>{item.value}</p>
                    </div>
                  ))}
                </div>
                {schedule.last_sent_at && (
                  <p style={{ fontSize: '10px', color: '#9ca3af', margin: '8px 0 0' }}>
                    Last sent: {new Date(schedule.last_sent_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </p>
                )}
              </div>
            )}

            {/* No schedule */}
            {!schedule && !showScheduleForm && (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <div className="w-12 h-12 rounded-2xl bg-gold-500 bg-opacity-10 border border-gold-500 border-opacity-25 flex items-center justify-center mb-3">
                  <Icon name="ClockIcon" size={22} className="text-gold-600" />
                </div>
                <p className="font-display font-700 text-navy-900 text-sm mb-1">No Automated Schedule</p>
                <p className="text-xs text-navy-400 mb-4 max-w-xs">
                  Configure automated delivery of weekly case status summaries and monthly cost reviews.
                </p>
                <button onClick={() => setShowScheduleForm(true)} className="btn-gold text-xs py-2 px-5 cursor-pointer">
                  <Icon name="PlusIcon" size={13} className="text-navy-900 mr-1" />
                  Set Up Schedule
                </button>
              </div>
            )}

            {/* Schedule form */}
            {showScheduleForm && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-600 text-navy-700 mb-2">Frequency</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['weekly', 'monthly'] as const).map(freq => (
                      <button
                        key={freq}
                        onClick={() => setScheduleForm(f => ({ ...f, frequency: freq }))}
                        className={`py-2.5 rounded-xl border text-xs font-display font-700 capitalize transition-all cursor-pointer ${scheduleForm.frequency === freq ? 'bg-gold-gradient text-navy-900 border-gold-400' : 'bg-white text-navy-600 border-gray-200 hover:border-gold-300'}`}
                      >
                        {freq}
                      </button>
                    ))}
                  </div>
                </div>

                {scheduleForm.frequency === 'weekly' && (
                  <div>
                    <label className="block text-xs font-600 text-navy-700 mb-2">Day of Week</label>
                    <div className="grid grid-cols-7 gap-1">
                      {DAY_NAMES.map((day, idx) => (
                        <button
                          key={day}
                          onClick={() => setScheduleForm(f => ({ ...f, day_of_week: idx }))}
                          className={`py-1.5 rounded-lg text-center transition-all cursor-pointer ${scheduleForm.day_of_week === idx ? 'bg-gold-gradient text-navy-900 font-700' : 'bg-gray-100 text-navy-600 hover:bg-gray-200'}`}
                          style={{ fontSize: '10px' }}
                        >
                          {day}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {scheduleForm.frequency === 'monthly' && (
                  <div>
                    <label className="block text-xs font-600 text-navy-700 mb-2">Day of Month (1–28)</label>
                    <input
                      type="number" min={1} max={28}
                      value={scheduleForm.day_of_month}
                      onChange={e => setScheduleForm(f => ({ ...f, day_of_month: Math.min(28, Math.max(1, parseInt(e.target.value) || 1)) }))}
                      className="input-navy text-xs py-2 w-full"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-600 text-navy-700 mb-2">Delivery Time (UTC)</label>
                  <select
                    value={scheduleForm.hour_utc}
                    onChange={e => setScheduleForm(f => ({ ...f, hour_utc: parseInt(e.target.value) }))}
                    className="input-navy text-xs py-2 w-full"
                  >
                    {Array.from({ length: 24 }, (_, i) => (
                      <option key={i} value={i}>{String(i).padStart(2, '0')}:00 UTC</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-600 text-navy-700 mb-2">Delivery Email</label>
                  <input
                    type="email"
                    value={scheduleForm.delivery_email}
                    onChange={e => setScheduleForm(f => ({ ...f, delivery_email: e.target.value }))}
                    placeholder="your@email.com"
                    className="input-navy text-xs py-2 w-full"
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-200">
                  <div>
                    <p className="text-xs font-600 text-navy-700">Enable Schedule</p>
                    <p className="text-navy-400 mt-0.5" style={{ fontSize: '10px' }}>Pause at any time without losing settings</p>
                  </div>
                  <button
                    onClick={() => setScheduleForm(f => ({ ...f, is_active: !f.is_active }))}
                    className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer ${scheduleForm.is_active ? 'bg-green-500' : 'bg-gray-300'}`}
                  >
                    <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${scheduleForm.is_active ? 'translate-x-5' : 'translate-x-0.5'}`} />
                  </button>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => setShowScheduleForm(false)}
                    className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-navy-700 font-600 text-xs hover:bg-gray-50 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveSchedule}
                    disabled={savingSchedule || !scheduleForm.delivery_email.trim()}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gold-gradient text-navy-900 font-display font-700 text-xs hover:opacity-90 active:scale-95 transition-all duration-150 disabled:opacity-50 cursor-pointer"
                  >
                    {savingSchedule ? <div className="w-3.5 h-3.5 rounded-full border-2 border-navy-900 border-t-transparent animate-spin" /> : <Icon name="CheckIcon" size={13} className="text-navy-900" />}
                    Save Schedule
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
