'use client';

/**
 * DashboardIntelligenceBar — Live Cross-Tool Alert Strip
 * ────────────────────────────────────────────────────────
 * Permanently displayed at the top of the dashboard.
 * Reads from alerts table WHERE dismissed=FALSE.
 * Ordered: CRITICAL → HIGH → MEDIUM → LOW, then by due_date soonest first.
 * Refreshes every 60 seconds.
 *
 * 4 Priority Levels:
 *   CRITICAL (red)  — non-dismissible until resolved
 *   HIGH (amber)    — non-dismissible until resolved
 *   MEDIUM (blue)   — dismissible
 *   LOW (grey)      — dismissible
 *
 * Display format per alert:
 *   [PRIORITY ICON] | [alert_message] | [case_number] | [days_remaining] | [OPEN → tool_link]
 */

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { DrawerConfig } from '../contexts/DrawerContext';

// ─── Types ────────────────────────────────────────────────────────────────────

interface LiveAlert {
  alert_id: string;
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  alert_type: string;
  message: string;
  // Legacy/alternate column populated by some server tools (insight scheduler etc.)
  alert_message?: string | null;
  case_number?: string | null;
  days_remaining?: number | null;
  tool_id: string;
  // Legacy column — snake_cased tool key (e.g. "court_filing_tracker")
  tool?: string | null;
  tool_name: string;
  // Pre-built internal link (e.g. "/dashboard"); preferred for navigation when present
  tool_link?: string | null;
  record_id?: string | null;
  due_date?: string | null;
  dismissed: boolean;
}

// ─── Priority Config ──────────────────────────────────────────────────────────

const PRIORITY_CONFIG: Record<string, {
  icon: string;
  label: string;
  bg: string;
  border: string;
  textColor: string;
  badgeBg: string;
  badgeText: string;
  headerBg: string;
  canDismiss: boolean;
}> = {
  CRITICAL: {
    icon: '🚨',
    label: 'CRITICAL',
    bg: 'rgba(239,68,68,0.07)',
    border: 'rgba(239,68,68,0.35)',
    textColor: '#dc2626',
    badgeBg: 'rgba(239,68,68,0.12)',
    badgeText: '#dc2626',
    headerBg: 'rgba(239,68,68,0.05)',
    canDismiss: false,
  },
  HIGH: {
    icon: '⚠️',
    label: 'HIGH',
    bg: 'rgba(217,119,6,0.07)',
    border: 'rgba(217,119,6,0.35)',
    textColor: '#b45309',
    badgeBg: 'rgba(217,119,6,0.12)',
    badgeText: '#b45309',
    headerBg: 'rgba(217,119,6,0.05)',
    canDismiss: false,
  },
  MEDIUM: {
    icon: 'ℹ️',
    label: 'MEDIUM',
    bg: 'rgba(37,99,235,0.06)',
    border: 'rgba(37,99,235,0.25)',
    textColor: '#1d4ed8',
    badgeBg: 'rgba(37,99,235,0.1)',
    badgeText: '#1d4ed8',
    headerBg: 'rgba(37,99,235,0.04)',
    canDismiss: true,
  },
  LOW: {
    icon: '📋',
    label: 'LOW',
    bg: 'rgba(107,114,128,0.06)',
    border: 'rgba(107,114,128,0.2)',
    textColor: '#4b5563',
    badgeBg: 'rgba(107,114,128,0.1)',
    badgeText: '#4b5563',
    headerBg: 'rgba(107,114,128,0.04)',
    canDismiss: true,
  },
};

// ─── Full drawer map for all 18 tools ─────────────────────────────────────────

const DRAWER_MAP: Record<string, DrawerConfig> = {
  'scheduler':              { id: 'scheduler',              title: 'Scheduler',                    subtitle: 'Hearings & appointments' },
  'case-management':        { id: 'case-management',        title: 'Case Management',              subtitle: 'Track & organise your cases' },
  'document-builder':       { id: 'document-builder',       title: 'Document Builder',             subtitle: 'AI-powered legal documents' },
  'secure-vault':           { id: 'secure-vault',           title: 'Secure Vault',                 subtitle: 'Encrypted document storage' },
  'finance-tracker':        { id: 'finance-tracker',        title: 'Finance Tracker',              subtitle: 'Costs, payments & budgets' },
  'court-filing':           { id: 'court-filing',           title: 'Court Filing Tracker',         subtitle: 'Deadlines & submissions' },
  'communications':         { id: 'communications',         title: 'Communications Logger',        subtitle: 'Calls, emails & contacts' },
  'case-insights':          { id: 'case-insights',          title: 'Case Insights',                subtitle: 'AI-powered case analysis' },
  'gdpr':                   { id: 'gdpr',                   title: 'GDPR Tool',                    subtitle: 'Data rights & compliance' },
  'document-investigator':  { id: 'document-investigator',  title: 'Document Investigator',        subtitle: 'AI document analysis' },
  'court-report-builder':   { id: 'court-report-builder',   title: 'Court Report Builder',         subtitle: 'Structured court reports' },
  'navigation-expert':      { id: 'navigation-expert',      title: 'Navigation Expert',            subtitle: 'Procedural guidance' },
  'insight-scheduler':      { id: 'insight-scheduler',      title: 'Insight Scheduler',            subtitle: 'Automated case insights' },
  'live-chat':              { id: 'live-chat',              title: 'Live Chat',                    subtitle: 'Real-time support' },
  'document-uploader':      { id: 'document-uploader',      title: 'Document Uploader',            subtitle: 'AI-powered document intake' },
  'outcome-tracker':        { id: 'outcome-tracker',        title: 'Outcome Tracker',              subtitle: 'Case outcomes & appeal deadlines' },
  'hearing-prep-checklist': { id: 'hearing-prep-checklist', title: 'Hearing Prep Checklist',       subtitle: 'PD12J 2026 compliant checklists' },
  'chronological-timeline-builder': { id: 'chronological-timeline-builder', title: 'Chronological Timeline',       subtitle: 'Case timeline builder' },
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function DashboardIntelligenceBar() {
  const router = useRouter();
  const [alerts, setAlerts] = useState<LiveAlert[]>([]);
  const [badgeCounts, setBadgeCounts] = useState<Record<string, number>>({});
  const [collapsed, setCollapsed] = useState(false);
  const [dismissing, setDismissing] = useState<Set<string>>(new Set());
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Fetch alerts from API ──────────────────────────────────────────────────
  // Returns false when the session is no longer authenticated (HTTP 401), which
  // signals the polling loop to stop so we don't repeatedly hit a protected
  // endpoint after the user has signed out or their session has expired.
  const fetchAlerts = useCallback(async (): Promise<boolean> => {
    try {
      const [alertsRes, countsRes] = await Promise.all([
        fetch('/api/ai/intelligence-bar?action=get_alerts'),
        fetch('/api/ai/intelligence-bar?action=get_badge_counts'),
      ]);

      // Session lost (signed out / expired) — stop polling.
      if (alertsRes.status === 401 || countsRes.status === 401) {
        return false;
      }

      if (alertsRes.ok) {
        const json = await alertsRes.json();
        setAlerts(json.alerts || []);
      }
      if (countsRes.ok) {
        const json = await countsRes.json();
        setBadgeCounts(json.counts || {});
      }
      setLastRefreshed(new Date());
    } catch {
      // Silent — non-critical
    }
    return true;
  }, []);

  // ── Initial load + 60-second refresh ──────────────────────────────────────
  useEffect(() => {
    const stopPolling = () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };

    const tick = async () => {
      const authed = await fetchAlerts();
      if (!authed) stopPolling();
    };

    tick();
    intervalRef.current = setInterval(tick, 60_000);
    return stopPolling;
  }, [fetchAlerts]);

  // ── Dismiss alert ──────────────────────────────────────────────────────────
  const handleDismiss = useCallback(async (alertId: string, priority: string) => {
    if (priority === 'CRITICAL' || priority === 'HIGH') return; // Non-dismissible
    setDismissing(prev => new Set([...prev, alertId]));
    try {
      const res = await fetch('/api/ai/intelligence-bar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'dismiss_alert', alert_id: alertId }),
      });
      if (res.ok) {
        setAlerts(prev => prev.filter(a => a.alert_id !== alertId));
        // Refresh badge counts
        const countsRes = await fetch('/api/ai/intelligence-bar?action=get_badge_counts');
        if (countsRes.ok) {
          const json = await countsRes.json();
          setBadgeCounts(json.counts || {});
        }
      }
    } catch { /* silent */ } finally {
      setDismissing(prev => {
        const next = new Set(prev);
        next.delete(alertId);
        return next;
      });
    }
  }, []);

  // ── Navigate to the tool's page ─────────────────────────────────────────────
  // Resilient navigation. Alerts come from two generations of schema:
  //   • newer alerts carry a mapped `tool_id` (e.g. "court-filing")
  //   • older/server alerts carry a pre-built `tool_link` (e.g. "/dashboard")
  //     and a snake-cased `tool` (e.g. "court_filing_tracker") with no tool_id.
  // We prefer an explicit internal link, then a mapped tool_id, and finally
  // fall back to the dashboard home — so the "OPEN →" button is never a dead
  // click (the original bug: tool_id was null, so nothing happened).
  const handleOpenTool = useCallback((alert: LiveAlert) => {
    const link = alert.tool_link;
    if (link && link.startsWith('/')) {
      router.push(link);
      return;
    }
    const toolId = alert.tool_id || '';
    if (toolId && DRAWER_MAP[toolId]) {
      const query = alert.record_id ? `?record_id=${encodeURIComponent(alert.record_id)}` : '';
      router.push(`/dashboard/${toolId}${query}`);
      return;
    }
    router.push('/dashboard');
  }, [router]);

  // ── Counts by priority ─────────────────────────────────────────────────────
  const criticalCount = alerts.filter(a => a.priority === 'CRITICAL').length;
  const highCount = alerts.filter(a => a.priority === 'HIGH').length;
  const mediumCount = alerts.filter(a => a.priority === 'MEDIUM').length;
  const lowCount = alerts.filter(a => a.priority === 'LOW').length;
  const totalCount = alerts.length;

  const hasCritical = criticalCount > 0;
  const hasHigh = highCount > 0;

  // ── Header accent colour ───────────────────────────────────────────────────
  const headerAccent = hasCritical ? '#dc2626' : hasHigh ? '#b45309' : 'var(--gold-600, #a8832a)';

  if (totalCount === 0 && !lastRefreshed) return null;

  return (
    <div
      style={{
        background: '#ffffff',
        border: `1px solid ${hasCritical ? 'rgba(239,68,68,0.3)' : hasHigh ? 'rgba(217,119,6,0.3)' : 'rgba(201,168,76,0.25)'}`,
        borderRadius: '12px',
        marginBottom: '20px',
        marginTop: '20px',
        overflow: 'hidden',
        boxShadow: hasCritical
          ? '0 2px 16px rgba(239,68,68,0.1)'
          : hasHigh
          ? '0 2px 16px rgba(217,119,6,0.08)'
          : '0 2px 12px rgba(26,53,96,0.06)',
      }}
    >
      {/* ── Header row ────────────────────────────────────────────────────── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 16px',
          borderBottom: collapsed ? 'none' : '1px solid rgba(201,168,76,0.12)',
          cursor: 'pointer',
          background: hasCritical ? 'rgba(239,68,68,0.04)' : hasHigh ? 'rgba(217,119,6,0.04)' : 'rgba(201,168,76,0.04)',
          userSelect: 'none',
        }}
        onClick={() => setCollapsed(c => !c)}
        role="button"
        aria-expanded={!collapsed}
        aria-label="Toggle intelligence bar"
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '14px' }}>
            {hasCritical ? '🚨' : hasHigh ? '⚠️' : '🔔'}
          </span>
          <span
            style={{
              fontFamily: "'DM Sans', sans-serif",
              fontSize: '11px',
              fontWeight: 700,
              color: headerAccent,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
            }}
          >
            Dashboard Intelligence
          </span>

          {/* Priority badge counts */}
          {criticalCount > 0 && (
            <PriorityBadge count={criticalCount} priority="CRITICAL" />
          )}
          {highCount > 0 && (
            <PriorityBadge count={highCount} priority="HIGH" />
          )}
          {mediumCount > 0 && (
            <PriorityBadge count={mediumCount} priority="MEDIUM" />
          )}
          {lowCount > 0 && (
            <PriorityBadge count={lowCount} priority="LOW" />
          )}

          {totalCount === 0 && (
            <span style={{
              fontFamily: "'DM Sans', sans-serif",
              fontSize: '11px',
              color: 'rgba(26,53,96,0.4)',
            }}>
              No active alerts
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {lastRefreshed && (
            <span style={{
              fontFamily: "'DM Sans', sans-serif",
              fontSize: '10px',
              color: 'rgba(26,53,96,0.35)',
              letterSpacing: '0.03em',
            }}>
              Updated {lastRefreshed.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
          <svg
            width="14" height="14" viewBox="0 0 24 24" fill="none"
            stroke="var(--navy-600, #1e3a5f)" strokeWidth="2" strokeLinecap="round"
            style={{ opacity: 0.4, transform: collapsed ? 'rotate(-90deg)' : 'rotate(0deg)', transition: 'transform 0.2s', flexShrink: 0 }}
            aria-hidden="true"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </div>
      </div>

      {/* ── Alert list ────────────────────────────────────────────────────── */}
      {!collapsed && totalCount > 0 && (
        <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '5px' }}>

          {/* Group by priority */}
          {(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const).map(priority => {
            const group = alerts.filter(a => a.priority === priority);
            if (group.length === 0) return null;
            const cfg = PRIORITY_CONFIG[priority];

            return (
              <div key={priority}>
                {/* Priority group header */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '4px 8px 4px 4px',
                  marginBottom: '4px',
                }}>
                  <span style={{ fontSize: '11px' }}>{cfg.icon}</span>
                  <span style={{
                    fontFamily: "'DM Sans', sans-serif",
                    fontSize: '10px',
                    fontWeight: 700,
                    color: cfg.textColor,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                  }}>
                    {cfg.label}
                  </span>
                  <span style={{
                    fontFamily: "'DM Sans', sans-serif",
                    fontSize: '10px',
                    color: 'rgba(26,53,96,0.4)',
                  }}>
                    {group.length} alert{group.length !== 1 ? 's' : ''}
                    {!cfg.canDismiss && (
                      <span style={{ marginLeft: '4px', color: cfg.textColor, fontWeight: 600 }}>
                        — cannot be dismissed until resolved
                      </span>
                    )}
                  </span>
                </div>

                {/* Alert rows */}
                {group.map(alert => (
                  <AlertRow
                    key={alert.alert_id}
                    alert={alert}
                    cfg={cfg}
                    isDismissing={dismissing.has(alert.alert_id)}
                    onDismiss={handleDismiss}
                    onOpen={handleOpenTool}
                  />
                ))}
              </div>
            );
          })}
        </div>
      )}

      {/* ── Empty state ───────────────────────────────────────────────────── */}
      {!collapsed && totalCount === 0 && lastRefreshed && (
        <div style={{
          padding: '16px',
          textAlign: 'center',
          fontFamily: "'DM Sans', sans-serif",
          fontSize: '12px',
          color: 'rgba(26,53,96,0.4)',
        }}>
          ✅ No active alerts — all tools clear
        </div>
      )}
    </div>
  );
}

// ─── Priority Badge ────────────────────────────────────────────────────────────

function PriorityBadge({ count, priority }: { count: number; priority: string }) {
  const cfg = PRIORITY_CONFIG[priority];
  return (
    <span style={{
      background: cfg.badgeBg,
      color: cfg.badgeText,
      border: `1px solid ${cfg.border}`,
      borderRadius: '20px',
      padding: '1px 7px',
      fontFamily: "'DM Sans', sans-serif",
      fontSize: '10px',
      fontWeight: 700,
      letterSpacing: '0.04em',
    }}>
      {count} {priority}
    </span>
  );
}

// ─── Alert Row ────────────────────────────────────────────────────────────────

interface AlertRowProps {
  alert: LiveAlert;
  cfg: typeof PRIORITY_CONFIG[string];
  isDismissing: boolean;
  onDismiss: (id: string, priority: string) => void;
  onOpen: (alert: LiveAlert) => void;
}

function AlertRow({ alert, cfg, isDismissing, onDismiss, onOpen }: AlertRowProps) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '20px 1fr auto auto auto',
        alignItems: 'center',
        gap: '8px',
        background: cfg.bg,
        border: `1px solid ${cfg.border}`,
        borderRadius: '8px',
        padding: '8px 10px',
        marginBottom: '4px',
        opacity: isDismissing ? 0.5 : 1,
        transition: 'opacity 0.2s',
      }}
    >
      {/* Priority icon */}
      <span style={{ fontSize: '13px', textAlign: 'center', flexShrink: 0 }}>{cfg.icon}</span>

      {/* Alert message */}
      <div style={{ minWidth: 0 }}>
        <p style={{
          fontFamily: "'DM Sans', sans-serif",
          fontSize: '12.5px',
          color: 'var(--navy-900, #1a3560)',
          margin: 0,
          fontWeight: 500,
          lineHeight: 1.4,
          wordBreak: 'break-word',
        }}>
          {alert.message?.trim() || alert.alert_message?.trim() || alert.tool_name || alert.tool || 'Open related tool'}
        </p>
      </div>

      {/* Case number */}
      {alert.case_number ? (
        <span style={{
          fontFamily: "'DM Sans', sans-serif",
          fontSize: '10.5px',
          color: 'rgba(26,53,96,0.55)',
          fontWeight: 600,
          whiteSpace: 'nowrap',
          flexShrink: 0,
          background: 'rgba(26,53,96,0.06)',
          borderRadius: '4px',
          padding: '2px 6px',
        }}>
          {alert.case_number}
        </span>
      ) : <span />}

      {/* Days remaining */}
      {alert.days_remaining !== null && alert.days_remaining !== undefined ? (
        <span style={{
          fontFamily: "'DM Sans', sans-serif",
          fontSize: '10.5px',
          color: alert.days_remaining <= 0 ? '#dc2626' : alert.days_remaining <= 2 ? '#b45309' : 'rgba(26,53,96,0.5)',
          fontWeight: 700,
          whiteSpace: 'nowrap',
          flexShrink: 0,
        }}>
          {alert.days_remaining <= 0 ? 'OVERDUE' : `${alert.days_remaining}d`}
        </span>
      ) : <span />}

      {/* OPEN button + dismiss */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
        <button
          onClick={() => onOpen(alert)}
          style={{
            background: cfg.badgeBg,
            border: `1px solid ${cfg.border}`,
            borderRadius: '6px',
            padding: '3px 10px',
            cursor: 'pointer',
            fontFamily: "'DM Sans', sans-serif",
            fontSize: '11px',
            fontWeight: 700,
            color: cfg.textColor,
            whiteSpace: 'nowrap',
            letterSpacing: '0.03em',
          }}
          aria-label={`Open ${alert.tool_name}`}
        >
          OPEN →
        </button>

        {cfg.canDismiss && (
          <button
            onClick={() => onDismiss(alert.alert_id, alert.priority)}
            disabled={isDismissing}
            style={{
              background: 'none',
              border: 'none',
              cursor: isDismissing ? 'not-allowed' : 'pointer',
              color: 'rgba(26,53,96,0.3)',
              padding: '2px 4px',
              fontSize: '16px',
              lineHeight: 1,
              flexShrink: 0,
            }}
            aria-label="Dismiss alert"
            title="Dismiss alert"
          >
            ×
          </button>
        )}

        {!cfg.canDismiss && (
          <span
            title="Cannot dismiss until resolved"
            style={{
              color: 'rgba(26,53,96,0.2)',
              fontSize: '14px',
              cursor: 'not-allowed',
              padding: '2px 4px',
            }}
          >
            🔒
          </span>
        )}
      </div>
    </div>
  );
}
