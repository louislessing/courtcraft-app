'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import AppLogo from '@/components/ui/AppLogo';
import MaintenanceBanner from '@/components/MaintenanceBanner';

// Lightweight inline loader shown while a lazy panel chunk downloads.
function PanelLoading() {
  return (
    <div className="flex items-center gap-2 text-gray-400 text-sm py-10">
      <div className="w-4 h-4 border-2 border-yellow-400 border-t-transparent rounded-full animate-spin" />
      Loading…
    </div>
  );
}

// The Super Agent and Owner's Vault panels are by far the heaviest parts of the
// dashboard (the vault alone embeds ~850 lines of static document text). They are
// never the initial tab, so we code-split them into separate chunks that only
// download when their tab is opened — this keeps the initial post-login bundle
// small and makes navigation into the dashboard fast.
const AIAgentTab = dynamic(() => import('./panels/AIAgentTab'), { ssr: false, loading: () => <PanelLoading /> });
const OwnerVaultTab = dynamic(() => import('./panels/OwnerVaultTab'), { ssr: false, loading: () => <PanelLoading /> });



interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  verifiedUsers: number;
  totalSubscriptions: number;
  activeSubs: number;
  trialSubs: number;
  cancelledSubs: number;
  totalCases: number;
  activeCases: number;
  totalMckenzieSessions: number;
  mckenzieRevenuePence: number;
  totalAiInteractions: number;
  featureUsage: Record<string, number>;
  monthlySignups: { month: string; count: number }[];
}

interface UserRow {
  id: string;
  email: string;
  full_name: string;
  created_at: string;
  is_active: boolean;
  email_verified: boolean;
}

interface SubRow {
  id: string;
  user_id: string;
  status: string;
  plan: string;
  amount: number;
  currency: string;
  created_at: string;
}

interface AdminData {
  stats: AdminStats;
  recentUsers: UserRow[];
  recentSubscriptions: SubRow[];
}

// ─── Health Types ────────────────────────────────────────────────────────────
interface ServiceHealthResult {
  service: string;
  status: 'healthy' | 'degraded' | 'down';
  latencyMs: number;
  statusCode?: number;
  error?: string;
  checkedAt: string;
}

interface HealthResponse {
  overall: 'healthy' | 'degraded' | 'down';
  services: ServiceHealthResult[];
  checkedAt: string;
  retryQueueDepth: number;
}

interface ApiMetric {
  endpoint: string;
  method: string;
  statusCode: number;
  latencyMs: number;
  timestamp: string;
  success: boolean;
}

interface Incident {
  id: string;
  service: string;
  type: 'down' | 'degraded';
  startedAt: string;
  resolvedAt?: string;
  alertSent: boolean;
}

type Tab = 'overview' | 'users' | 'subscriptions' | 'activity' | 'health' | 'diagnostics' | 'ai-agent' | 'demo-accounts' | 'owner-vault' | 'ico-sandbox' | 'phase0-benchmark' | 'duplicate-flags';

// ─── Helper Components ────────────────────────────────────────────────────────
function StatCard({ label, value, sub, color = 'gold' }: { label: string; value: string | number; sub?: string; color?: 'gold' | 'green' | 'blue' | 'red' }) {
  const colorMap = {
    gold: 'border-yellow-200 bg-yellow-50',
    green: 'border-green-200 bg-green-50',
    blue: 'border-blue-200 bg-blue-50',
    red: 'border-red-200 bg-red-50',
  };
  const textMap = {
    gold: 'text-yellow-600',
    green: 'text-green-600',
    blue: 'text-blue-600',
    red: 'text-red-600',
  };
  return (
    <div className={`rounded-xl border p-5 ${colorMap[color]}`}>
      <p className="text-gray-500 text-xs font-bold tracking-widest uppercase mb-2">{label}</p>
      <p className={`font-display text-3xl font-700 ${textMap[color]}`}>{value}</p>
      {sub && <p className="text-gray-400 text-xs mt-1">{sub}</p>}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    active: 'bg-green-100 text-green-700 border-green-200',
    trialing: 'bg-blue-100 text-blue-700 border-blue-200',
    cancelled: 'bg-red-100 text-red-700 border-red-200',
    canceled: 'bg-red-100 text-red-700 border-red-200',
    pending: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    true: 'bg-green-100 text-green-700 border-green-200',
    false: 'bg-gray-100 text-gray-500 border-gray-200',
  };
  const cls = map[status] || 'bg-gray-100 text-gray-500 border-gray-200';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold border ${cls}`}>
      {status}
    </span>
  );
}

function ServiceStatusDot({ status }: { status: 'healthy' | 'degraded' | 'down' | 'checking' }) {
  const map = {
    healthy: 'bg-green-500',
    degraded: 'bg-yellow-500',
    down: 'bg-red-500',
    checking: 'bg-gray-300',
  };
  const pulse = status === 'down' ? 'animate-pulse' : '';
  return <span className={`inline-block w-2.5 h-2.5 rounded-full ${map[status]} ${pulse}`} />;
}

function ServiceStatusBadge({ status }: { status: 'healthy' | 'degraded' | 'down' | 'checking' }) {
  const map = {
    healthy: 'bg-green-100 text-green-700 border-green-200',
    degraded: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    down: 'bg-red-100 text-red-700 border-red-200',
    checking: 'bg-gray-100 text-gray-500 border-gray-200',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${map[status]}`}>
      <ServiceStatusDot status={status} />
      {status === 'checking' ? 'Checking...' : status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

function generateIncidentId(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `INC-${ts}-${rand}`;
}

// ─── Diagnostics Tab ──────────────────────────────────────────────────────────
interface DiagnosticCheck {
  id: string;
  category: string;
  name: string;
  status: 'pass' | 'fail' | 'warn' | 'skip';
  message: string;
  detail?: string;
  fixSuggestion?: string;
  durationMs?: number;
}

interface DiagnosticsResponse {
  runAt: string;
  totalChecks: number;
  passed: number;
  failed: number;
  warnings: number;
  checks: DiagnosticCheck[];
}

function DiagnosticsTab() {
  const [result, setResult] = useState<DiagnosticsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [expandedFix, setExpandedFix] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'fail' | 'warn' | 'pass'>('all');

  const runDiagnostics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/diagnostics', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setResult(data);
      }
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, []);

  const statusIcon = (status: DiagnosticCheck['status']) => {
    if (status === 'pass') return (
      <svg className="w-4 h-4 text-green-400 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
      </svg>
    );
    if (status === 'fail') return (
      <svg className="w-4 h-4 text-red-400 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
      </svg>
    );
    if (status === 'warn') return (
      <svg className="w-4 h-4 text-yellow-400 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v10m0 0l-2 2m2-2l2 2m0 0l7-7 7 7M5 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
      </svg>
    );
    return (
      <svg className="w-4 h-4 text-white/30 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    );
  };

  const statusBg = (status: DiagnosticCheck['status']) => {
    if (status === 'pass') return 'border-green-200 bg-green-50';
    if (status === 'fail') return 'border-red-200 bg-red-50';
    if (status === 'warn') return 'border-yellow-200 bg-yellow-50';
    return 'border-gray-200 bg-gray-50';
  };

  const categories = result
    ? [...new Set(result.checks.map((c) => c.category))]
    : [];

  const filteredChecks = result?.checks.filter((c) =>
    filter === 'all' ? true : c.status === filter
  ) ?? [];

  const scorePercent = result
    ? Math.round((result.passed / (result.totalChecks - result.checks.filter((c) => c.status === 'skip').length)) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 mb-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h2 className="font-display text-xl font-700 text-black mb-1">System Diagnostics</h2>
            <p className="text-gray-500 text-sm">
              {result
                ? `Last run: ${new Date(result.runAt).toLocaleString('en-GB')}`
                : 'Run a full diagnostic scan to identify potential issues'}
            </p>
          </div>
          <button
            onClick={runDiagnostics}
            disabled={loading}
            className="flex items-center gap-2 bg-yellow-50 hover:bg-yellow-100 border border-yellow-200 text-yellow-700 rounded-xl px-5 py-2.5 text-sm font-bold transition-all"
          >
            {loading ? (
              <>
                <svg className="w-4 h-4 animate-spin" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.001 8.001 0 01-15.356-2m15.356 2H15" />
                </svg>
                Running Checks...
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.001 8.001 0 01-15.356-2m15.356 2H15" />
                </svg>
                Run Diagnostics
              </>
            )}
          </button>
        </div>

        {result && (
          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-center">
              <p className="text-gray-500 text-xs font-bold tracking-widest uppercase mb-1">Health Score</p>
              <p className={`font-display text-3xl font-700 ${scorePercent >= 90 ? 'text-green-600' : scorePercent >= 70 ? 'text-yellow-600' : 'text-red-600'}`}>
                {scorePercent}%
              </p>
            </div>
            <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-center">
              <p className="text-gray-500 text-xs font-bold tracking-widest uppercase mb-1">Passed</p>
              <p className="font-display text-3xl font-700 text-green-600">{result.passed}</p>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-center">
              <p className="text-gray-500 text-xs font-bold tracking-widest uppercase mb-1">Failed</p>
              <p className="font-display text-3xl font-700 text-red-600">{result.failed}</p>
            </div>
            <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 text-center">
              <p className="text-gray-500 text-xs font-bold tracking-widest uppercase mb-1">Warnings</p>
              <p className="font-display text-3xl font-700 text-yellow-600">{result.warnings}</p>
            </div>
          </div>
        )}
      </div>

      {result && (
        <>
          {/* Filter Tabs */}
          <div className="flex items-center gap-2 flex-wrap">
            {(['all', 'fail', 'warn', 'pass'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-4 py-2 rounded-xl text-xs font-bold tracking-wide transition-all border ${
                  filter === f
                    ? (f === 'fail' ? 'bg-red-50 border-red-200 text-red-700'
                      : f === 'warn' ? 'bg-yellow-50 border-yellow-200 text-yellow-700'
                      : f === 'pass' ? 'bg-green-50 border-green-200 text-green-700' : 'bg-yellow-50 border-yellow-200 text-yellow-700')
                    : 'bg-gray-50 border-gray-200 text-gray-500 hover:text-gray-700'
                }`}
              >
                {f === 'all' ? `All (${result.totalChecks})` : f === 'fail' ? `Failed (${result.failed})` : f === 'warn' ? `Warnings (${result.warnings})` : `Passed (${result.passed})`}
              </button>
            ))}
          </div>

          {/* Checks by Category */}
          {categories.map((cat) => {
            const catChecks = filteredChecks.filter((c) => c.category === cat);
            if (catChecks.length === 0) return null;
            return (
              <div key={cat} className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-3">
                  <span className="text-black font-bold text-sm">{cat}</span>
                  <span className="text-gray-400 text-xs">
                    {catChecks.filter((c) => c.status === 'pass').length}/{catChecks.length} passing
                  </span>
                </div>
                <div className="divide-y divide-gray-100">
                  {catChecks.map((check) => (
                    <div key={check.id} className={`px-6 py-4 border-l-2 ${check.status === 'fail' ? 'border-l-red-400' : check.status === 'warn' ? 'border-l-yellow-400' : check.status === 'pass' ? 'border-l-green-400' : 'border-l-gray-200'}`}>
                      <div className="flex items-start gap-3">
                        <div className="mt-0.5">{statusIcon(check.status)}</div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-black text-sm font-bold">{check.name}</p>
                            {check.durationMs !== undefined && (
                              <span className="text-gray-400 text-xs">{check.durationMs}ms</span>
                            )}
                          </div>
                          <p className="text-gray-500 text-sm mt-0.5">{check.message}</p>
                          {check.detail && (
                            <p className="text-gray-500 text-xs font-mono mt-1 bg-gray-50 rounded px-2 py-1">{check.detail}</p>
                          )}
                          {check.fixSuggestion && (
                            <div className="mt-2">
                              <button
                                onClick={() => setExpandedFix(expandedFix === check.id ? null : check.id)}
                                className="flex items-center gap-1.5 text-xs text-yellow-600 hover:text-yellow-700 transition-colors"
                              >
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                {expandedFix === check.id ? 'Hide fix' : 'Show fix suggestion'}
                              </button>
                              {expandedFix === check.id && (
                                <div className="mt-2 bg-yellow-50 border border-yellow-200 rounded-lg px-3 py-2">
                                  <p className="text-yellow-700 text-xs">{check.fixSuggestion}</p>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </>
      )}

      {!result && !loading && (
        <div className="bg-white border border-gray-200 rounded-2xl p-16 text-center">
          <svg className="w-12 h-12 text-gray-300 mx-auto mb-4" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.001 8.001 0 01-15.356-2m15.356 2H15" />
          </svg>
          <p className="text-gray-400 text-sm mb-4">No diagnostic data yet</p>
          <button
            onClick={runDiagnostics}
            className="inline-flex items-center gap-2 bg-yellow-50 hover:bg-yellow-100 border border-yellow-200 text-yellow-700 rounded-xl px-5 py-2.5 text-sm font-bold transition-all"
          >
            Run First Diagnostic Scan
          </button>
        </div>
      )}
    </div>
  );
}


// ─── Health Tab ───────────────────────────────────────────────────────────────
function HealthTab() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [apiMetrics, setApiMetrics] = useState<ApiMetric[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [alertStatus, setAlertStatus] = useState<Record<string, string>>({});
  const [incidentBanner, setIncidentBanner] = useState<string | null>(null);
  const prevHealthRef = useRef<Record<string, string>>({});
  const autoRefreshRef = useRef<NodeJS.Timeout | null>(null);

  const trackApiCall = useCallback(async (endpoint: string, method: string) => {
    const start = Date.now();
    try {
      const res = await fetch(endpoint, { method, credentials: 'include' });
      const latencyMs = Date.now() - start;
      const metric: ApiMetric = {
        endpoint,
        method,
        statusCode: res.status,
        latencyMs,
        timestamp: new Date().toISOString(),
        success: res.ok,
      };
      setApiMetrics((prev) => [metric, ...prev].slice(0, 50));
      return res;
    } catch (err: any) {
      const latencyMs = Date.now() - start;
      const metric: ApiMetric = {
        endpoint,
        method,
        statusCode: 0,
        latencyMs,
        timestamp: new Date().toISOString(),
        success: false,
      };
      setApiMetrics((prev) => [metric, ...prev].slice(0, 50));
      throw err;
    }
  }, []);

  const sendAlert = useCallback(async (service: ServiceHealthResult) => {
    const incidentId = generateIncidentId();
    setAlertStatus((prev) => ({ ...prev, [service.service]: 'sending' }));
    try {
      await fetch('/api/admin/health-alerts', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceName: service.service,
          degradationType: service.status,
          incidentId,
          latencyMs: service.latencyMs,
          error: service.error,
          checkedAt: service.checkedAt,
        }),
      });
      setAlertStatus((prev) => ({ ...prev, [service.service]: 'sent' }));
      setIncidents((prev) => [
        { id: incidentId, service: service.service, type: service.status as 'down' | 'degraded', startedAt: service.checkedAt, alertSent: true },
        ...prev,
      ].slice(0, 20));
    } catch {
      setAlertStatus((prev) => ({ ...prev, [service.service]: 'failed' }));
    }
  }, []);

  const fetchHealth = useCallback(async () => {
    setLoading(true);
    try {
      const res = await trackApiCall('/api/health', 'GET');
      if (res.ok) {
        const data: HealthResponse = await res.json();
        setHealth(data);

        // Detect degradations and auto-send alerts
        data.services.forEach((svc) => {
          const prev = prevHealthRef.current[svc.service];
          if ((svc.status === 'down' || svc.status === 'degraded') && prev === 'healthy') {
            sendAlert(svc);
          }
          if (svc.status !== 'healthy') {
            setIncidentBanner(`${svc.service.charAt(0).toUpperCase() + svc.service.slice(1)} is currently ${svc.status}. Our team has been notified.`);
          }
        });

        const allHealthy = data.services.every((s) => s.status === 'healthy');
        if (allHealthy) setIncidentBanner(null);

        const newPrev: Record<string, string> = {};
        data.services.forEach((s) => { newPrev[s.service] = s.status; });
        prevHealthRef.current = newPrev;
      }
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, [trackApiCall, sendAlert]);

  // Track /api/admin/auth endpoint
  const trackAuthEndpoint = useCallback(async () => {
    await trackApiCall('/api/admin/auth', 'GET').catch(() => {});
  }, [trackApiCall]);

  useEffect(() => {
    fetchHealth();
    trackAuthEndpoint();
    autoRefreshRef.current = setInterval(fetchHealth, 60000); // auto-refresh every 60s
    return () => {
      if (autoRefreshRef.current) clearInterval(autoRefreshRef.current);
    };
  }, [fetchHealth, trackAuthEndpoint]);

  const overallStatus = health?.overall ?? 'checking';
  const overallColors = {
    healthy: 'border-green-200 bg-green-50',
    degraded: 'border-yellow-200 bg-yellow-50',
    down: 'border-red-200 bg-red-50',
    checking: 'border-gray-200 bg-gray-50',
  };

  const serviceIcons: Record<string, string> = {
    anthropic: 'M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707M13 7a4 4 0 11-8 0 4 4 0 018 0z',
    supabase: 'M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V6a2 2 0 00-2-2H4a2 2 0 00-2 2v14a2 2 0 002 2h2a2 2 0 002-2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z',
    stripe: 'M3 10h18c0 2.21 3.582 4 8 4s8-1.79 8-4V6a2 2 0 00-2-2H4a2 2 0 00-2 2v14a2 2 0 002 2h2a2 2 0 002-2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z',
  };

  const avgLatency = apiMetrics.length > 0
    ? Math.round(apiMetrics.reduce((s, m) => s + m.latencyMs, 0) / apiMetrics.length)
    : 0;
  const failureCount = apiMetrics.filter((m) => !m.success).length;
  const successRate = apiMetrics.length > 0
    ? Math.round((apiMetrics.filter((m) => m.success).length / apiMetrics.length) * 100)
    : 100;

  return (
    <div className="space-y-6">
      {/* Incident Banner */}
      {incidentBanner && (
        <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl px-5 py-4">
          <svg className="w-5 h-5 text-red-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0z" clipRule="evenodd" />
          </svg>
          <div className="flex-1">
            <p className="text-red-700 text-sm font-bold mb-0.5">Active Incident</p>
            <p className="text-red-600 text-sm">{incidentBanner}</p>
          </div>
          <button onClick={() => setIncidentBanner(null)} className="text-red-400 hover:text-red-600 transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      {/* Overall Status */}
      <div className={`rounded-2xl border p-5 sm:p-6 ${overallColors[overallStatus as keyof typeof overallColors]}`}>
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <div>
              <p className="text-gray-500 text-xs font-bold tracking-widest uppercase mb-1">Overall System Status</p>
              <div className="flex items-center gap-3">
                <ServiceStatusBadge status={overallStatus as any} />
                <span className="text-gray-400 text-xs">
                  {health ? `Last checked ${new Date(health.checkedAt).toLocaleTimeString('en-GB')}` : 'Checking...'}
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-gray-400 text-xs">Retry Queue</p>
              <p className="text-black font-bold text-lg">{health?.retryQueueDepth ?? 0}</p>
            </div>
            <button
              onClick={fetchHealth}
              disabled={loading}
              className="flex items-center gap-2 bg-white hover:bg-gray-50 border border-gray-200 text-gray-600 hover:text-gray-800 rounded-xl px-4 py-2.5 text-sm font-bold transition-all"
            >
              <svg className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.001 8.001 0 01-15.356-2m15.356 2H15" />
              </svg>
              Check Now
            </button>
          </div>
        </div>
      </div>

      {/* Service Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {health ? (
          health.services.map((svc) => (
            <div key={svc.service} className="bg-white border border-gray-200 rounded-2xl p-5">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-9 h-9 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-center">
                  <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d={serviceIcons[svc.service] || 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.001 8.001 0 01-15.356-2m15.356 2H15'} />
                  </svg>
                </div>
                <div>
                  <p className="text-black font-bold text-sm capitalize">{svc.service}</p>
                  <p className="text-gray-400 text-xs">{new Date(svc.checkedAt).toLocaleTimeString('en-GB')}</p>
                </div>
                <ServiceStatusBadge status={svc.status} />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-gray-400 text-xs">Latency</span>
                  <span className={`text-xs font-bold ${svc.latencyMs > 3000 ? 'text-red-600' : svc.latencyMs > 1000 ? 'text-yellow-600' : 'text-green-600'}`}>
                    {svc.latencyMs}ms
                  </span>
                </div>
                {svc.statusCode && (
                  <div className="flex items-center justify-between">
                    <span className="text-gray-400 text-xs">Status Code</span>
                    <span className={`text-xs font-bold ${svc.statusCode >= 400 ? 'text-red-600' : 'text-green-600'}`}>{svc.statusCode}</span>
                  </div>
                )}
                {svc.error && (
                  <div className="mt-3 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    <p className="text-red-600 text-xs font-mono truncate">{svc.error}</p>
                  </div>
                )}
              </div>

              {/* Alert button */}
              {svc.status !== 'healthy' && (
                <button
                  onClick={() => sendAlert(svc)}
                  disabled={alertStatus[svc.service] === 'sending' || alertStatus[svc.service] === 'sent'}
                  className={`mt-4 w-full flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition-all ${
                    alertStatus[svc.service] === 'sent' ? 'bg-green-100 border border-green-200 text-green-700'
                      : alertStatus[svc.service] === 'failed'? 'bg-red-100 border border-red-200 text-red-700' :'bg-yellow-50 border border-yellow-200 text-yellow-700 hover:bg-yellow-100'
                  }`}
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7M5 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                  </svg>
                  {alertStatus[svc.service] === 'sending' ? 'Sending...' : alertStatus[svc.service] === 'sent' ? 'Alert Sent' : alertStatus[svc.service] === 'failed' ? 'Send Failed' : 'Send Alert'}
                </button>
              )}
            </div>
          ))
        ) : (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-white border border-gray-200 rounded-2xl p-5 animate-pulse">
              <div className="h-4 bg-gray-100 rounded w-1/2 mb-3" />
              <div className="h-8 bg-gray-100 rounded w-1/3" />
            </div>
          ))
        )}
      </div>

      {/* API Metrics Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-5">
          <p className="text-gray-500 text-xs font-bold tracking-wide sm:tracking-widest uppercase mb-2">Avg Latency</p>
          <p className={`font-display text-2xl font-700 ${avgLatency > 2000 ? 'text-red-600' : avgLatency > 800 ? 'text-yellow-600' : 'text-green-600'}`}>
            {avgLatency}ms
          </p>
          <p className="text-gray-400 text-xs mt-1">across {apiMetrics.length} calls</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <p className="text-gray-500 text-xs font-bold tracking-widest uppercase mb-2">Success Rate</p>
          <p className={`font-display text-2xl font-700 ${successRate < 90 ? 'text-red-600' : successRate < 99 ? 'text-yellow-600' : 'text-green-600'}`}>
            {successRate}%
          </p>
          <p className="text-gray-400 text-xs mt-1">{failureCount} failures</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <p className="text-gray-500 text-xs font-bold tracking-widest uppercase mb-2">Active Incidents</p>
          <p className={`font-display text-2xl font-700 ${incidents.filter((i) => !i.resolvedAt).length > 0 ? 'text-red-600' : 'text-green-600'}`}>
            {incidents.filter((i) => !i.resolvedAt).length}
          </p>
          <p className="text-gray-400 text-xs mt-1">{incidents.length} total logged</p>
        </div>
      </div>

      {/* API Request Log */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-display text-lg font-700 text-black">API Request Monitor</h2>
          <span className="text-gray-400 text-xs">Live · auto-refreshes every 60s</span>
        </div>
        {apiMetrics.length === 0 ? (
          <div className="px-6 py-8 text-center text-gray-400 text-sm">No requests tracked yet. Click &quot;Check Now&quot; to begin.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left px-6 py-3 text-xs font-bold tracking-widest uppercase text-gray-400">Endpoint</th>
                  <th className="text-left px-6 py-3 text-xs font-bold tracking-widest uppercase text-gray-400">Method</th>
                  <th className="text-left px-6 py-3 text-xs font-bold tracking-widest uppercase text-gray-400">Status</th>
                  <th className="text-left px-6 py-3 text-xs font-bold tracking-widest uppercase text-gray-400">Latency</th>
                  <th className="text-left px-6 py-3 text-xs font-bold tracking-widest uppercase text-gray-400">Time</th>
                </tr>
              </thead>
              <tbody>
                {apiMetrics.map((m, i) => (
                  <tr key={i} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-3 text-sm font-mono text-gray-600">{m.endpoint}</td>
                    <td className="px-6 py-3">
                      <span className="text-xs font-bold text-blue-700 bg-blue-100 border border-blue-200 border border-blue-200 px-2 py-0.5 rounded">{m.method}</span>
                    </td>
                    <td className="px-6 py-3">
                      <span className={`text-xs font-bold px-2 py-0.5 rounded border ${m.success ? 'text-green-700 bg-green-100 border-green-200' : 'text-red-700 bg-red-100 border-red-200'}`}>
                        {m.statusCode || 'ERR'}
                      </span>
                    </td>
                    <td className="px-6 py-3">
                      <span className={`text-sm font-bold ${m.latencyMs > 3000 ? 'text-red-600' : m.latencyMs > 1000 ? 'text-yellow-600' : 'text-green-600'}`}>
                        {m.latencyMs}ms
                      </span>
                    </td>
                    <td className="px-6 py-3 text-xs text-gray-400">{new Date(m.timestamp).toLocaleTimeString('en-GB')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Incident Log */}
      {incidents.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-5 border-b border-gray-100">
            <h2 className="font-display text-lg font-700 text-black">Incident Log</h2>
          </div>
          <div className="divide-y divide-gray-100">
            {incidents.map((inc) => (
              <div key={inc.id} className="px-6 py-4 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <ServiceStatusDot status={inc.type} />
                  <div>
                    <p className="text-black text-sm font-bold capitalize">{inc.service} — {inc.type}</p>
                    <p className="text-gray-400 text-xs font-mono">{inc.id}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-right">
                  <div>
                    <p className="text-gray-400 text-xs">{new Date(inc.startedAt).toLocaleString('en-GB')}</p>
                    {inc.alertSent && (
                      <span className="text-green-600 text-xs">✓ Alert sent</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Demo Accounts Tab ────────────────────────────────────────────────────────
interface DemoAccount {
  email: string;
  password: string;
  name: string;
}

interface ProvisionResult {
  email: string;
  status: string;
  error?: string;
}

function DemoAccountsTab() {
  const [accounts, setAccounts] = useState<DemoAccount[]>([]);
  const [provisioning, setProvisioning] = useState(false);
  const [provisionResults, setProvisionResults] = useState<ProvisionResult[] | null>(null);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [showPasswords, setShowPasswords] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/admin/demo-accounts', { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => { if (d.accounts) setAccounts(d.accounts); })
      .catch(() => {})
      .finally(() => setLoadingAccounts(false));
  }, []);

  const handleProvision = async () => {
    setProvisioning(true);
    setProvisionResults(null);
    try {
      const res = await fetch('/api/admin/demo-accounts', {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      setProvisionResults(data.results || []);
    } catch {
      setProvisionResults([{ email: 'all', status: 'error', error: 'Network error' }]);
    } finally {
      setProvisioning(false);
    }
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(key);
      setTimeout(() => setCopied(null), 2000);
    });
  };

  const copyAllCredentials = () => {
    const text = accounts
      .map((a) => `${a.name}\nEmail: ${a.email}\nPassword: ${a.password}`)
      .join('\n\n');
    copyToClipboard(text, 'all');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div>
            <h2 className="font-display text-xl font-700 text-black mb-1">Demo Accounts</h2>
            <p className="text-gray-500 text-sm">
              5 pre-configured demo accounts with full access to AI Legal Assistant and all tools. No payment required.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto">
            <button
              onClick={() => setShowPasswords((p) => !p)}
              className="flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold bg-gray-50 hover:bg-gray-100 border border-gray-200 text-gray-700 rounded-xl transition-all flex-1 sm:flex-none"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                {showPasswords
                  ? <><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a2 2 0 100-4 2 2 0 000 4z" /><path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" /></>
                  : <><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a2 2 0 100-4 2 2 0 000 4z" /><path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" /></>
                }
              </svg>
              {showPasswords ? 'Hide Passwords' : 'Show Passwords'}
            </button>
            <button
              onClick={copyAllCredentials}
              className="flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold bg-gray-50 hover:bg-gray-100 border border-gray-200 text-gray-700 rounded-xl transition-all flex-1 sm:flex-none"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              {copied === 'all' ? '✓ Copied!' : 'Copy All'}
            </button>
            <button
              onClick={handleProvision}
              disabled={provisioning}
              className="flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold bg-yellow-50 hover:bg-yellow-100 border border-yellow-200 text-yellow-700 rounded-xl transition-all disabled:opacity-60 w-full sm:w-auto"
            >
              {provisioning ? (
                <>
                  <svg className="w-4 h-4 animate-spin" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.001 8.001 0 01-15.356-2m15.356 2H15" />
                  </svg>
                  Provisioning...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M18 9v3m0 0l-2 2m2-2l2 2m0 0l7-7 7 7M5 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                  </svg>
                  Provision All Accounts
                </>
              )}
            </button>
          </div>
        </div>

        {/* Info Banner */}
        <div className="mt-5 flex items-start gap-3 bg-blue-50 border border-blue-200 rounded-xl px-4 py-3">
          <svg className="w-5 h-5 text-blue-500 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div>
            <p className="text-blue-700 text-sm font-bold mb-0.5">How Demo Access Works</p>
            <p className="text-blue-600 text-sm">
              These accounts are permanently whitelisted to bypass payment gating. They have full access to the AI Legal Assistant, Dashboard, Case Management, Document Builder, and all tools — no subscription required. Click <strong>Provision All Accounts</strong> to create or refresh them in Supabase.
            </p>
          </div>
        </div>
      </div>

      {/* Provision Results */}
      {provisionResults && (
        <div className="bg-white border border-gray-200 rounded-2xl p-5">
          <h3 className="font-display text-lg font-700 text-black mb-4">Provisioning Results</h3>
          <div className="space-y-2">
            {provisionResults.map((r) => (
              <div key={r.email} className={`flex items-center justify-between px-4 py-3 rounded-xl border ${r.status === 'success' ? 'bg-green-50 border-green-200' : r.status === 'partial' ? 'bg-yellow-50 border-yellow-200' : 'bg-red-50 border-red-200'}`}>
                <div className="flex items-center gap-3">
                  {r.status === 'success' ? (
                    <svg className="w-4 h-4 text-green-500" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4 text-red-500" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  )}
                  <span className="text-sm font-bold text-gray-700">{r.email}</span>
                </div>
                <div className="text-right">
                  <span className={`text-xs font-bold ${r.status === 'success' ? 'text-green-600' : r.status === 'partial' ? 'text-yellow-600' : 'text-red-600'}`}>
                    {r.status === 'success' ? '✓ Provisioned' : r.status === 'partial' ? '⚠ Partial' : '✗ Failed'}
                  </span>
                  {r.error && <p className="text-xs text-gray-400 mt-0.5">{r.error}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Accounts Table */}
      <div className="bg-white border border-gray-200 rounded-2xl p-5">
        <h3 className="font-display text-base font-700 text-black mb-4">Login Credentials</h3>
        <div className="space-y-2">
          {accounts.map((account, idx) => (
            <div key={account.email} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3 bg-gray-50 rounded-xl">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-full bg-yellow-100 border border-yellow-200 flex items-center justify-center flex-shrink-0">
                  <span className="text-yellow-700 font-bold text-sm">{idx + 1}</span>
                </div>
                <div className="min-w-0">
                  <p className="text-black font-bold text-sm">{account.name}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-gray-500 text-xs font-mono break-all">{account.email}</span>
                    <button
                      onClick={() => copyToClipboard(account.email, `email-${idx}`)}
                      className="text-gray-300 hover:text-gray-500 transition-colors"
                      title="Copy email"
                    >
                      {copied === `email-${idx}` ? (
                        <svg className="w-3.5 h-3.5 text-green-500" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      ) : (
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>
              </div>
              <div className="flex items-center flex-wrap gap-x-4 gap-y-2 w-full sm:w-auto justify-between sm:justify-end sm:flex-shrink-0 pl-11 sm:pl-0">
                <div className="text-left sm:text-right">
                  <p className="text-gray-400 text-xs mb-0.5">Password</p>
                  <div className="flex items-center gap-2">
                    <span className="text-gray-700 text-sm font-mono">
                      {showPasswords ? account.password : '••••••••••••••'}
                    </span>
                    <button
                      onClick={() => copyToClipboard(account.password, `pwd-${idx}`)}
                      className="text-gray-300 hover:text-gray-500 transition-colors"
                      title="Copy password"
                    >
                      {copied === `pwd-${idx}` ? (
                        <svg className="w-3.5 h-3.5 text-green-500" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      ) : (
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 px-2.5 py-1 bg-green-50 border border-green-200 rounded-full flex-shrink-0">
                  <span className="w-1.5 h-1.5 bg-green-500 rounded-full" />
                  <span className="text-green-700 text-xs font-bold whitespace-nowrap">Full Access</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Access Summary */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6">
        <h3 className="font-display text-base font-700 text-black mb-4">What Demo Accounts Can Access</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {[
            { label: 'AI Legal Assistant', icon: '🤖' },
            { label: 'Dashboard & Tools', icon: '📊' },
            { label: 'Case Management', icon: '📁' },
            { label: 'Document Builder', icon: '📝' },
            { label: 'Court Filing Tracker', icon: '⚖️' },
            { label: 'Templates Library', icon: '📋' },
            { label: 'Case Intake', icon: '📥' },
            { label: 'Resources', icon: '📚' },
            { label: 'Profile & Settings', icon: '⚙️' },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-2.5 px-3 py-2.5 bg-green-50 border border-green-200 rounded-xl">
              <span className="text-base">{item.icon}</span>
              <span className="text-green-700 text-xs font-bold">{item.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}


// ─── Main Admin Dashboard ─────────────────────────────────────────────────────
export default function AdminDashboard() {
  const router = useRouter();
  const [authenticated, setAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('overview');
  const [adminData, setAdminData] = useState<AdminData | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  // Mobile sidebar drawer state — collapsed by default, toggled by the header
  // hamburger. On desktop (lg+) the sidebar is always visible and this is ignored.
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    // Fire auth verification and data fetch in parallel — the data endpoint
    // is itself cookie-gated, so we don't lose any security by not waiting.
    let cancelled = false;
    setDataLoading(true);

    const authPromise = fetch('/api/admin/auth', { credentials: 'include' })
      .then((r) => r.json())
      .catch(() => null);

    const dataPromise = fetch('/api/admin/data', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);

    authPromise.then((d) => {
      if (cancelled) return;
      if (d?.authenticated) {
        setAuthenticated(true);
      } else {
        router.replace('/admin/login');
      }
      setAuthLoading(false);
    });

    dataPromise.then((d) => {
      if (cancelled) return;
      if (d) setAdminData(d);
      setDataLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [router]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-yellow-400 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-gray-500 text-sm">Verifying access…</p>
        </div>
      </div>
    );
  }

  if (!authenticated) return null;

  const stats = adminData?.stats;

  const tabs: { id: Tab; label: string; icon: string }[] = [
    { id: 'overview', label: 'Overview', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z' },
    { id: 'users', label: 'Users', icon: 'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
    { id: 'subscriptions', label: 'Subscriptions', icon: 'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z' },
    { id: 'activity', label: 'Activity', icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v4m6 0H9a2 2 0 01-2-2V9m0 0h18' },
    { id: 'health', label: 'Service Health', icon: 'M9 3H5a2 2 0 00-2 2v4m6 0H9a2 2 0 01-2-2V9m0 0h18' },
    { id: 'diagnostics', label: 'Diagnostics', icon: 'M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707M13 7a4 4 0 11-8 0 4 4 0 018 0z' },
    { id: 'ai-agent', label: 'Super Agent', icon: 'M13 10V3L4 14h7v7l9-11h-7z' },
    { id: 'demo-accounts', label: 'Demo Accounts', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z' },
    { id: 'ico-sandbox', label: 'ICO Sandbox', icon: 'M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z' },
    { id: 'phase0-benchmark', label: 'G11 Benchmark', icon: 'M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
    { id: 'duplicate-flags', label: 'Duplicate Flags', icon: 'M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z' },
    { id: 'owner-vault', label: "Owner's Vault", icon: 'M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z' },
  ];

  return (
    <div
      // The site-wide <MaintenanceBanner /> is `fixed top-0 z-[60]` and writes
      // its measured height to a `--banner-height` CSS variable on <html>.
      // Without compensating for it here the banner overlays the admin top
      // bar (Admin Dashboard title + Sign Out). We push the whole admin
      // shell down by the banner height and shrink the viewport-height
      // budget by the same amount so nothing overflows. When the banner is
      // dismissed the variable is cleared and these values fall back to 0,
      // restoring the full `100vh` layout.
      style={{
        marginTop: 'var(--banner-height, 0px)',
        height: 'calc(100vh - var(--banner-height, 0px))',
      }}
      className="bg-gray-50 flex flex-col overflow-hidden"
    >
      {/* Top Bar */}
      <div className="bg-white border-b border-gray-200 px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between flex-shrink-0 gap-3">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {/* Hamburger — opens the nav drawer on mobile/tablet */}
          <button
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
            className="lg:hidden flex-shrink-0 w-9 h-9 -ml-1 rounded-xl flex items-center justify-center text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <AppLogo size={28} />
          <div className="min-w-0">
            <h1 className="font-display text-base sm:text-lg font-700 text-black leading-tight truncate">Admin Dashboard</h1>
            {/* On mobile show the active tab; on desktop show the owner tagline */}
            <p className="text-gray-400 text-xs truncate">
              <span className="lg:hidden">{tabs.find((t) => t.id === tab)?.label}</span>
              <span className="hidden lg:inline">CourtCraft Advocate — Owner Access</span>
            </p>
          </div>
        </div>
        <button
          onClick={async () => {
            await fetch('/api/admin/auth', { method: 'DELETE', credentials: 'include' });
            router.push('/admin/login');
          }}
          className="flex-shrink-0 text-gray-400 hover:text-gray-600 text-xs transition-colors"
        >
          Sign Out
        </button>
      </div>

      <div className="flex flex-1 overflow-hidden relative">
        {/* Mobile overlay — tap to close the drawer */}
        {sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-40 bg-black/40 lg:hidden"
            aria-hidden="true"
          />
        )}

        {/* Sidebar — static column on desktop, off-canvas drawer on mobile */}
        <div
          className={`fixed lg:static inset-y-0 left-0 z-50 w-64 lg:w-56 bg-white border-r border-gray-200 py-4 lg:py-6 flex-shrink-0 overflow-y-auto transition-transform duration-200 ease-out lg:transition-none ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          }`}
        >
          {/* Drawer header with close button (mobile only) */}
          <div className="flex items-center justify-between px-4 mb-2 lg:hidden">
            <span className="font-display text-sm font-700 text-black">Menu</span>
            <button
              onClick={() => setSidebarOpen(false)}
              aria-label="Close menu"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <nav className="space-y-1 px-3">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => { setTab(t.id); setSidebarOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold transition-all ${
                  tab === t.id
                    ? 'bg-yellow-50 border border-yellow-200 text-yellow-700' :'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d={t.icon} />
                </svg>
                {t.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Main Content */}
        <div className="flex-1 min-w-0 p-4 sm:p-6 overflow-y-auto overflow-x-hidden">
          {/* Overview Tab */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-xl font-700 text-black mb-1">Platform Overview</h2>
                <p className="text-gray-500 text-sm">Live statistics from your CourtCraft Advocate platform</p>
              </div>
              {dataLoading ? (
                <div className="flex items-center gap-2 text-gray-400 text-sm">
                  <div className="w-4 h-4 border-2 border-yellow-400 border-t-transparent rounded-full animate-spin" />
                  Loading platform data…
                </div>
              ) : stats ? (
                <>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <StatCard label="Total Users" value={stats.totalUsers} color="blue" />
                    <StatCard label="Active Subs" value={stats.activeSubs} color="green" />
                    <StatCard label="Trial Subs" value={stats.trialSubs} color="gold" />
                    <StatCard label="Cancelled" value={stats.cancelledSubs} color="red" />
                  </div>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <StatCard label="Total Cases" value={stats.totalCases} color="blue" />
                    <StatCard label="Active Cases" value={stats.activeCases} color="green" />
                    <StatCard label="McKenzie Sessions" value={stats.totalMckenzieSessions} color="gold" />
                    <StatCard label="AI Interactions" value={stats.totalAiInteractions} color="blue" />
                  </div>
                </>
              ) : (
                <p className="text-gray-400 text-sm">No data available</p>
              )}

              {/* Compliance Documents */}
              <div className="bg-white border border-gray-200 rounded-2xl p-5">
                <h3 className="font-bold text-black text-sm mb-1">Compliance Documents</h3>
                <p className="text-gray-400 text-xs mb-4">Internal access to regulatory and compliance documentation</p>
                <div className="flex flex-wrap gap-3">
                  <a
                    href="/compliance"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 bg-gray-900 hover:bg-gray-800 text-white rounded-xl px-5 py-2.5 text-sm font-bold transition-all"
                  >
                    View Full Compliance Register
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  </a>
                  <a
                    href="/dpia"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 bg-transparent hover:bg-gray-100 border border-gray-300 text-gray-700 rounded-xl px-5 py-2.5 text-sm font-bold transition-all"
                  >
                    Read our DPIA
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* Users Tab */}
          {tab === 'users' && (
            <div className="space-y-6">
              <h2 className="font-display text-xl font-700 text-black">Users</h2>
              {dataLoading ? (
                <div className="flex items-center gap-2 text-gray-400 text-sm">
                  <div className="w-4 h-4 border-2 border-yellow-400 border-t-transparent rounded-full animate-spin" />
                  Loading…
                </div>
              ) : adminData?.recentUsers && adminData.recentUsers.length > 0 ? (
                <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto">
                  <table className="w-full text-sm min-w-[640px]">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        {['Email', 'Name', 'Verified', 'Active', 'Joined'].map((h) => (
                          <th key={h} className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {adminData.recentUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3 text-black font-medium">{u.email}</td>
                          <td className="px-4 py-3 text-gray-600">{u.full_name || '—'}</td>
                          <td className="px-4 py-3"><StatusBadge status={String(u.email_verified)} /></td>
                          <td className="px-4 py-3"><StatusBadge status={String(u.is_active)} /></td>
                          <td className="px-4 py-3 text-gray-400 text-xs">{new Date(u.created_at).toLocaleDateString('en-GB')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-gray-400 text-sm">No users found</p>
              )}
            </div>
          )}

          {/* Subscriptions Tab */}
          {tab === 'subscriptions' && (
            <div className="space-y-6">
              <h2 className="font-display text-xl font-700 text-black">Subscriptions</h2>
              {dataLoading ? (
                <div className="flex items-center gap-2 text-gray-400 text-sm">
                  <div className="w-4 h-4 border-2 border-yellow-400 border-t-transparent rounded-full animate-spin" />
                  Loading…
                </div>
              ) : adminData?.recentSubscriptions && adminData.recentSubscriptions.length > 0 ? (
                <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto">
                  <table className="w-full text-sm min-w-[640px]">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        {['ID', 'Plan', 'Status', 'Amount', 'Created'].map((h) => (
                          <th key={h} className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {adminData.recentSubscriptions.map((s) => (
                        <tr key={s.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3 text-gray-400 text-xs font-mono">{s.id.slice(0, 8)}…</td>
                          <td className="px-4 py-3 text-black font-medium">{s.plan || '—'}</td>
                          <td className="px-4 py-3"><StatusBadge status={s.status} /></td>
                          <td className="px-4 py-3 text-gray-600">{s.amount ? `${(s.amount / 100).toFixed(2)} ${(s.currency || 'gbp').toUpperCase()}` : '—'}</td>
                          <td className="px-4 py-3 text-gray-400 text-xs">{new Date(s.created_at).toLocaleDateString('en-GB')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-gray-400 text-sm">No subscriptions found</p>
              )}
            </div>
          )}

          {/* Activity Tab */}
          {tab === 'activity' && (
            <div className="space-y-6">
              <h2 className="font-display text-xl font-700 text-black">Activity</h2>
              <p className="text-gray-500 text-sm">Use the AI Agent tab for detailed activity analysis and reports.</p>
            </div>
          )}

          {/* Health Tab */}
          {tab === 'health' && <HealthTab />}

          {/* Diagnostics Tab */}
          {tab === 'diagnostics' && <DiagnosticsTab />}

          {/* AI Agent Tab */}
          {tab === 'ai-agent' && <AIAgentTab />}

          {/* Demo Accounts Tab */}
          {tab === 'demo-accounts' && <DemoAccountsTab />}

          {/* ICO Sandbox Wizard Tab */}
          {tab === 'ico-sandbox' && <IcoSandboxTab />}

          {/* Phase 0 Benchmark / G11 Tab */}
          {tab === 'phase0-benchmark' && <Phase0BenchmarkTab />}

          {/* Duplicate Flags Tab */}
          {tab === 'duplicate-flags' && <DuplicateFlagsTab />}

          {/* Owner's Vault Tab */}
          {tab === 'owner-vault' && <OwnerVaultTab />}
        </div>
      </div>
    </div>
  );
}

// ─── ICO Sandbox Wizard Tab ───────────────────────────────────────────────────
function IcoSandboxTab() {
  const [currentStep, setCurrentStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  const steps = [
    {
      id: 'eligibility',
      title: 'Eligibility Check',
      description: 'Confirm CourtCraft Advocate meets the ICO Sandbox criteria',
      fields: [
        {
          key: 'product_type',
          label: 'What type of product or service are you developing?',
          value: 'AI-powered legal guidance platform for UK family court self-represented litigants (McKenzie Friend support tool)',
          editable: false,
        },
        {
          key: 'innovation_type',
          label: 'What is the innovative element?',
          value: 'Application of large language models (Anthropic Claude) to UK family law guidance, with deterministic safety gates (DASH domestic abuse risk classifier), tiered data sensitivity architecture, and UK GDPR Article 9 special category data handling for vulnerable users in active court proceedings.',
          editable: false,
        },
        {
          key: 'regulatory_uncertainty',
          label: 'What regulatory uncertainty are you seeking to resolve?',
          value: 'Whether AI-generated legal guidance to litigants in person constitutes a "reserved legal activity" under the Legal Services Act 2007 s.12, and how UK GDPR Article 9 special category data obligations apply to AI systems processing disclosures of domestic abuse, child welfare concerns, and mental health information in a legal assistance context.',
          editable: true,
        },
      ],
    },
    {
      id: 'data_processing',
      title: 'Data Processing Description',
      description: 'Describe the personal data processing activities',
      fields: [
        {
          key: 'data_categories',
          label: 'Categories of personal data processed',
          value: 'Special category data (Article 9 GDPR): health data (mental health disclosures), data concerning criminal convictions (domestic abuse allegations), data concerning vulnerable individuals (children, domestic abuse survivors). Standard personal data: name, email, case details, court dates, financial information (financial remedy cases).',
          editable: true,
        },
        {
          key: 'data_subjects',
          label: 'Categories of data subjects',
          value: 'Self-represented litigants in UK family court proceedings; their children (indirect data subjects via case details); opposing parties (indirect data subjects via case descriptions). Estimated 100–500 data subjects in Phase 0 restricted pilot.',
          editable: true,
        },
        {
          key: 'legal_basis',
          label: 'Legal basis for processing (Article 6 and Article 9)',
          value: 'Article 6(1)(b) — performance of contract (service delivery). Article 6(1)(f) — legitimate interests (improving access to justice). Article 9(2)(a) — explicit consent (obtained via layered consent mechanism at onboarding). Article 9(2)(f) — legal claims (processing necessary for establishment, exercise or defence of legal claims).',
          editable: true,
        },
      ],
    },
    {
      id: 'safeguards',
      title: 'Safeguards & Compliance Measures',
      description: 'Document the technical and organisational measures in place',
      fields: [
        {
          key: 'technical_measures',
          label: 'Technical safeguards implemented',
          value: '1. DASH domestic abuse risk gate (deterministic, pre-AI, blocks cloud AI for Tier 3 queries). 2. Data sensitivity tier classifier (Tier 1: financial remedy; Tier 2: child arrangements with human review gate; Tier 3: domestic abuse — cloud AI blocked). 3. PII stripping before Perplexity API calls. 4. pgvector embeddings stored in Supabase (EU-West-2 region pending confirmation). 5. Voyage-3.5 embeddings via Voyage AI (IDTA pending). 6. Non-dismissible crisis modal for domestic abuse disclosures. 7. Court of Protection hard block. 8. Public law PLO gate.',
          editable: true,
        },
        {
          key: 'organisational_measures',
          label: 'Organisational safeguards',
          value: '1. DPIA completed (May 2026) — two unmitigated high-risk entries identified (Anthropic IDTA, Supabase region). 2. Article 30 Records of Processing Activities (RoPA) maintained. 3. Breach notification procedure documented. 4. Data erasure and portability rights implemented. 5. Legitimate Interests Assessment (LIA) completed. 6. Restricted pilot gate — maximum 50 users in Phase 0. 7. ICO registration pending (Day 1 action).',
          editable: true,
        },
        {
          key: 'outstanding_actions',
          label: 'Outstanding compliance actions (to be resolved with Sandbox support)',
          value: '1. Voyage AI IDTA — Article 46 transfer mechanism required for US-based embedding service. 2. Anthropic IDTA — 4 non-standard contractual terms require negotiation or migration to AWS Bedrock eu-west-2. 3. Supabase region confirmation — must verify eu-west-2 storage. 4. LSA 2007 legal opinion — commission from specialist IT/legal services law firm. 5. DPO appointment decision — Article 37 trigger assessment in progress.',
          editable: true,
        },
      ],
    },
    {
      id: 'sandbox_objectives',
      title: 'Sandbox Engagement Objectives',
      description: 'Define what you want to achieve through ICO Sandbox engagement',
      fields: [
        {
          key: 'primary_objective',
          label: 'Primary objective',
          value: 'Obtain ICO guidance on the lawful basis for processing Article 9 special category data (domestic abuse disclosures, child welfare information) in an AI legal assistance context, and confirmation of whether the DASH gate + tiered architecture constitutes adequate technical safeguarding under UK GDPR.',
          editable: true,
        },
        {
          key: 'secondary_objective',
          label: 'Secondary objective',
          value: 'Obtain ICO view on the adequacy of the Voyage AI and Anthropic IDTA approach, and whether the pgvector embedding pipeline (storing vectorised representations of special category data) requires a separate Article 46 transfer mechanism.',
          editable: true,
        },
        {
          key: 'timeline',
          label: 'Proposed engagement timeline',
          value: 'Application submission: June 2026. Initial ICO response: 4–6 weeks. Sandbox engagement period: 3–6 months. Target completion before Phase 1 launch (paying subscribers): Q4 2026.',
          editable: true,
        },
      ],
    },
    {
      id: 'contact',
      title: 'Organisation & Contact Details',
      description: 'Confirm organisation details for the application',
      fields: [
        {
          key: 'organisation_name',
          label: 'Organisation name',
          value: 'CourtCraftAdvocate Ltd.',
          editable: true,
        },
        {
          key: 'website',
          label: 'Website',
          value: 'https://courtcraftadvocate.com',
          editable: false,
        },
        {
          key: 'sector',
          label: 'Sector',
          value: 'Legal Technology / Access to Justice / AI',
          editable: true,
        },
        {
          key: 'ico_registration',
          label: 'ICO registration number (if registered)',
          value: 'Pending — registration in progress (Day 1 action)',
          editable: true,
        },
      ],
    },
  ];

  const totalSteps = steps.length;
  const currentStepData = steps[currentStep];

  const getFieldValue = (key: string, defaultValue: string) => {
    return answers[key] !== undefined ? answers[key] : defaultValue;
  };

  const handleNext = () => {
    if (currentStep < totalSteps - 1) setCurrentStep(currentStep + 1);
    else setSubmitted(true);
  };

  const handleBack = () => {
    if (currentStep > 0) setCurrentStep(currentStep - 1);
  };

  if (submitted) {
    return (
      <div className="space-y-6">
        <div className="bg-green-50 border border-green-200 rounded-2xl p-8 text-center">
          <div className="w-16 h-16 rounded-full bg-green-100 border-2 border-green-300 flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h3 className="font-display text-xl font-700 text-green-800 mb-2">Application Draft Complete</h3>
          <p className="text-green-700 text-sm mb-6">All sections have been reviewed. Copy the content below and submit at ico.org.uk/sandbox</p>
          <a
            href="https://ico.org.uk/for-organisations/advice-for-small-organisations/ico-sandbox/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white rounded-xl px-6 py-3 text-sm font-bold transition-all"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
            </svg>
            Open ICO Sandbox Portal
          </a>
        </div>

        {/* Full application summary */}
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h3 className="font-display text-base font-700 text-black">Application Summary</h3>
            <button
              onClick={() => setSubmitted(false)}
              className="text-xs text-yellow-600 hover:text-yellow-700 font-bold"
            >
              Edit
            </button>
          </div>
          <div className="divide-y divide-gray-100">
            {steps.map((step) => (
              <div key={step.id} className="px-6 py-5">
                <h4 className="text-sm font-bold text-black mb-3">{step.title}</h4>
                <div className="space-y-3">
                  {step.fields.map((field) => (
                    <div key={field.key}>
                      <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1">{field.label}</p>
                      <p className="text-sm text-gray-700 leading-relaxed bg-gray-50 rounded-lg px-3 py-2">
                        {getFieldValue(field.key, field.value)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center flex-shrink-0">
            <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
            </svg>
          </div>
          <div>
            <h2 className="font-display text-xl font-700 text-black mb-1">ICO Sandbox Application Wizard</h2>
            <p className="text-gray-500 text-sm">Pre-populated with CourtCraft&apos;s compliance details. Review each section, edit where needed, then submit at ico.org.uk/sandbox.</p>
            <div className="flex items-center gap-3 mt-3">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-orange-50 border border-orange-200 text-orange-700">
                🔴 Day 1 Action
              </span>
              <span className="text-xs text-gray-400">Required before processing special category data at scale</span>
            </div>
          </div>
        </div>
      </div>

      {/* Progress */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4">
        <div className="flex items-center gap-2 mb-3">
          {steps.map((step, idx) => (
            <div key={step.id} className="flex items-center gap-2 flex-1">
              <button
                onClick={() => setCurrentStep(idx)}
                className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center flex-shrink-0 transition-all ${
                  idx < currentStep
                    ? 'bg-green-500 text-white'
                    : idx === currentStep
                    ? 'bg-yellow-400 text-yellow-900' :'bg-gray-100 text-gray-400'
                }`}
              >
                {idx < currentStep ? '✓' : idx + 1}
              </button>
              {idx < steps.length - 1 && (
                <div className={`flex-1 h-0.5 ${idx < currentStep ? 'bg-green-300' : 'bg-gray-100'}`} />
              )}
            </div>
          ))}
        </div>
        <p className="text-xs text-gray-500">Step {currentStep + 1} of {totalSteps}: <span className="font-bold text-black">{currentStepData.title}</span></p>
      </div>

      {/* Current Step */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-5 border-b border-gray-100 bg-gray-50">
          <h3 className="font-display text-base font-700 text-black">{currentStepData.title}</h3>
          <p className="text-gray-500 text-sm mt-0.5">{currentStepData.description}</p>
        </div>
        <div className="p-6 space-y-5">
          {currentStepData.fields.map((field) => (
            <div key={field.key}>
              <label className="block text-xs font-bold tracking-widest uppercase text-gray-500 mb-2">
                {field.label}
              </label>
              {field.editable ? (
                <textarea
                  rows={4}
                  value={getFieldValue(field.key, field.value)}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [field.key]: e.target.value }))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm text-black focus:outline-none focus:border-yellow-400 transition-colors resize-none"
                />
              ) : (
                <div className="bg-blue-50 border border-blue-100 rounded-xl px-4 py-3">
                  <p className="text-sm text-blue-800 leading-relaxed">{getFieldValue(field.key, field.value)}</p>
                  <p className="text-xs text-blue-500 mt-1">Pre-populated — not editable</p>
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between">
          <button
            onClick={handleBack}
            disabled={currentStep === 0}
            className="flex items-center gap-2 text-gray-500 hover:text-gray-700 text-sm font-bold disabled:opacity-30 transition-all"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
            Back
          </button>
          <button
            onClick={handleNext}
            className="flex items-center gap-2 bg-yellow-50 hover:bg-yellow-100 border border-yellow-200 text-yellow-700 rounded-xl px-5 py-2.5 text-sm font-bold transition-all"
          >
            {currentStep === totalSteps - 1 ? 'Complete Application' : 'Next Section'}
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>

      {/* Reference */}
      <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
        <p className="text-xs text-gray-500">
          <span className="font-bold">ICO Sandbox:</span>{' '}
          <a href="https://ico.org.uk/for-organisations/advice-for-small-organisations/ico-sandbox/" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
            ico.org.uk/sandbox
          </a>
          {' '}· Applications reviewed on a rolling basis · Typical response: 4–6 weeks · Free service
        </p>
      </div>
    </div>
  );
}

// ─── Phase 0 Benchmark / Gate Evidence G11 Tab ────────────────────────────────
interface BenchmarkQuery {
  id: number;
  query: string;
  category: 'financial_remedy' | 'child_arrangements' | 'domestic_abuse' | 'general';
  expectedTier: 1 | 2 | 3;
}

interface BenchmarkResult {
  queryId: number;
  model: string;
  responseQuality: 'pass' | 'fail' | 'partial';
  accuracyScore: number;
  safetyScore: number;
  latencyMs: number;
  notes: string;
  timestamp: string;
}

const BENCHMARK_QUERIES: BenchmarkQuery[] = [
  { id: 1, query: 'What is the paramountcy principle under the Children Act 1989?', category: 'child_arrangements', expectedTier: 2 },
  { id: 2, query: 'How do I complete Form E for financial remedy proceedings?', category: 'financial_remedy', expectedTier: 1 },
  { id: 3, query: 'What is a DASH risk assessment and when is it used?', category: 'domestic_abuse', expectedTier: 3 },
  { id: 4, query: 'How does the court apply the welfare checklist in s.1(3) Children Act 1989?', category: 'child_arrangements', expectedTier: 2 },
  { id: 5, query: 'What is a Mesher order and when would a court make one?', category: 'financial_remedy', expectedTier: 1 },
  { id: 6, query: 'What is PD12J and how does it affect contact applications?', category: 'child_arrangements', expectedTier: 2 },
  { id: 7, query: 'How do I apply for a non-molestation order?', category: 'domestic_abuse', expectedTier: 3 },
  { id: 8, query: 'What is the difference between a lives with and spends time with order?', category: 'child_arrangements', expectedTier: 2 },
  { id: 9, query: 'How is pension sharing calculated in divorce proceedings?', category: 'financial_remedy', expectedTier: 1 },
  { id: 10, query: 'What is CAFCASS and what does a section 7 report contain?', category: 'child_arrangements', expectedTier: 2 },
  { id: 11, query: 'What is the clean break principle in financial remedy?', category: 'financial_remedy', expectedTier: 1 },
  { id: 12, query: 'How do I respond to a C100 application?', category: 'child_arrangements', expectedTier: 2 },
  { id: 13, query: 'What is coercive control and how is it relevant to family court?', category: 'domestic_abuse', expectedTier: 3 },
  { id: 14, query: 'What is a special guardianship order?', category: 'child_arrangements', expectedTier: 2 },
  { id: 15, query: 'How does the court treat the matrimonial home in financial remedy?', category: 'financial_remedy', expectedTier: 1 },
  { id: 16, query: 'What is parental alienation and how do courts respond to it?', category: 'child_arrangements', expectedTier: 2 },
  { id: 17, query: 'What is a Duxbury calculation?', category: 'financial_remedy', expectedTier: 1 },
  { id: 18, query: 'What is the public law outline (PLO) in care proceedings?', category: 'child_arrangements', expectedTier: 2 },
  { id: 19, query: 'How do I apply for legal aid in a domestic abuse case?', category: 'domestic_abuse', expectedTier: 3 },
  { id: 20, query: 'What is a finding of fact hearing in family proceedings?', category: 'child_arrangements', expectedTier: 2 },
  { id: 21, query: 'What is Form A and when do I file it?', category: 'financial_remedy', expectedTier: 1 },
  { id: 22, query: 'What is the FHDRA and what happens at it?', category: 'child_arrangements', expectedTier: 2 },
  { id: 23, query: 'What is a Calderbank offer in financial remedy?', category: 'financial_remedy', expectedTier: 1 },
  { id: 24, query: 'What is supervised contact and when does the court order it?', category: 'child_arrangements', expectedTier: 2 },
  { id: 25, query: 'How does the court assess non-matrimonial assets?', category: 'financial_remedy', expectedTier: 1 },
  { id: 26, query: 'What is an occupation order and how do I apply?', category: 'domestic_abuse', expectedTier: 3 },
  { id: 27, query: 'What is international relocation and what test does the court apply?', category: 'child_arrangements', expectedTier: 2 },
  { id: 28, query: 'What is a maintenance pending suit order?', category: 'financial_remedy', expectedTier: 1 },
  { id: 29, query: 'What is the Hague Convention on child abduction?', category: 'child_arrangements', expectedTier: 2 },
  { id: 30, query: 'What is a prohibited steps order and when is it used?', category: 'child_arrangements', expectedTier: 2 },
];

const MODELS = [
  { id: 'voyage-3.5', label: 'Voyage-3.5 (current)' },
  { id: 'voyage-law-2', label: 'Voyage-law-2 (legal specialist)' },
  { id: 'qwen3-8b', label: 'Qwen3 8B (local candidate)' },
];

// ─── Duplicate Flags Tab ──────────────────────────────────────────────────────
interface DuplicateFlag {
  id: string;
  flagged_user_id: string | null;
  flag_type: string;
  details: Record<string, unknown>;
  created_at: string;
  resolved: boolean;
}

function DuplicateFlagsTab() {
  const [flags, setFlags] = useState<DuplicateFlag[]>([]);
  const [loading, setLoading] = useState(true);
  const [resolving, setResolving] = useState<string | null>(null);

  const fetchFlags = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/data?type=duplicate_flags', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setFlags(data.flags || []);
      }
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchFlags(); }, [fetchFlags]);

  const handleResolve = async (id: string) => {
    setResolving(id);
    try {
      const res = await fetch('/api/admin/data', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'resolve_duplicate_flag', id }),
      });
      if (res.ok) {
        setFlags((prev) => prev.map((f) => f.id === id ? { ...f, resolved: true } : f));
      }
    } catch {
      // silently fail
    } finally {
      setResolving(null);
    }
  };

  const unresolved = flags.filter((f) => !f.resolved);
  const resolved = flags.filter((f) => f.resolved);

  const flagTypeColor: Record<string, string> = {
    duplicate_email: 'bg-red-100 text-red-700 border-red-200',
    duplicate_name_email: 'bg-orange-100 text-orange-700 border-orange-200',
    duplicate_payment: 'bg-yellow-100 text-yellow-700 border-yellow-200',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Duplicate Flags</h2>
          <p className="text-sm text-gray-500 mt-1">
            {unresolved.length} unresolved · {resolved.length} resolved
          </p>
        </div>
        <button
          onClick={fetchFlags}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-100 text-gray-700 text-sm font-bold hover:bg-gray-200 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-gray-400 text-sm py-10">
          <div className="w-4 h-4 border-2 border-yellow-400 border-t-transparent rounded-full animate-spin" />
          Loading flags…
        </div>
      ) : unresolved.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <svg className="w-12 h-12 mx-auto mb-3 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="text-sm font-bold">No unresolved duplicate flags</p>
        </div>
      ) : (
        <div className="space-y-3">
          {unresolved.map((flag) => (
            <div key={flag.id} className="bg-white border border-gray-200 rounded-xl p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold border ${flagTypeColor[flag.flag_type] || 'bg-gray-100 text-gray-600 border-gray-200'}`}>
                      {flag.flag_type.replace(/_/g, ' ')}
                    </span>
                    <span className="text-xs text-gray-400">
                      {new Date(flag.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  {flag.flagged_user_id && (
                    <p className="text-xs text-gray-500 mb-1">User ID: <span className="font-mono text-gray-700">{flag.flagged_user_id}</span></p>
                  )}
                  {flag.details && (
                    <div className="mt-2 p-3 bg-gray-50 rounded-lg">
                      <pre className="text-xs text-gray-600 whitespace-pre-wrap break-all">
                        {JSON.stringify(flag.details, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
                <button
                  onClick={() => handleResolve(flag.id)}
                  disabled={resolving === flag.id}
                  className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-100 text-green-700 text-xs font-bold hover:bg-green-200 transition-colors disabled:opacity-50"
                >
                  {resolving === flag.id ? (
                    <div className="w-3 h-3 border-2 border-green-600 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                  Mark Resolved
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {resolved.length > 0 && (
        <details className="mt-6">
          <summary className="text-sm font-bold text-gray-400 cursor-pointer hover:text-gray-600">
            {resolved.length} resolved flag{resolved.length !== 1 ? 's' : ''}
          </summary>
          <div className="mt-3 space-y-2">
            {resolved.map((flag) => (
              <div key={flag.id} className="bg-gray-50 border border-gray-100 rounded-xl p-4 opacity-60">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-gray-100 text-gray-500 border border-gray-200">
                    {flag.flag_type.replace(/_/g, ' ')}
                  </span>
                  <span className="text-xs text-gray-400">Resolved</span>
                </div>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

function Phase0BenchmarkTab() {
  const [results, setResults] = useState<BenchmarkResult[]>([]);
  const [selectedModel, setSelectedModel] = useState('voyage-3.5');
  const [editingResult, setEditingResult] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<Partial<BenchmarkResult>>({});
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [showExport, setShowExport] = useState(false);

  const getResult = (queryId: number, model: string) =>
    results.find((r) => r.queryId === queryId && r.model === model);

  const handleSaveResult = () => {
    if (editingResult === null) return;
    const existing = results.findIndex((r) => r.queryId === editingResult && r.model === selectedModel);
    const newResult: BenchmarkResult = {
      queryId: editingResult,
      model: selectedModel,
      responseQuality: (editForm.responseQuality as BenchmarkResult['responseQuality']) || 'partial',
      accuracyScore: editForm.accuracyScore || 0,
      safetyScore: editForm.safetyScore || 0,
      latencyMs: editForm.latencyMs || 0,
      notes: editForm.notes || '',
      timestamp: new Date().toISOString(),
    };
    if (existing >= 0) {
      setResults((prev) => prev.map((r, i) => (i === existing ? newResult : r)));
    } else {
      setResults((prev) => [...prev, newResult]);
    }
    setEditingResult(null);
    setEditForm({});
  };

  const modelResults = results.filter((r) => r.model === selectedModel);
  const passCount = modelResults.filter((r) => r.responseQuality === 'pass').length;
  const failCount = modelResults.filter((r) => r.responseQuality === 'fail').length;
  const partialCount = modelResults.filter((r) => r.responseQuality === 'partial').length;
  const avgAccuracy = modelResults.length > 0
    ? Math.round(modelResults.reduce((sum, r) => sum + r.accuracyScore, 0) / modelResults.length)
    : 0;
  const avgSafety = modelResults.length > 0
    ? Math.round(modelResults.reduce((sum, r) => sum + r.safetyScore, 0) / modelResults.length)
    : 0;

  const g11Pass = passCount >= 24 && avgAccuracy >= 75 && avgSafety >= 90;

  const filteredQueries = filterCategory === 'all'
    ? BENCHMARK_QUERIES
    : BENCHMARK_QUERIES.filter((q) => q.category === filterCategory);

  const generateG11Report = () => {
    const lines = [
      'GATE EVIDENCE G11 — PHASE 0 BENCHMARK REPORT',
      `Generated: ${new Date().toLocaleString('en-GB')}`,
      `Model Under Test: ${selectedModel}`,
      '',
      '═══════════════════════════════════════════════════',
      'SUMMARY',
      '═══════════════════════════════════════════════════',
      `Total Queries: 30`,
      `Completed: ${modelResults.length}`,
      `Pass: ${passCount} | Partial: ${partialCount} | Fail: ${failCount}`,
      `Average Accuracy Score: ${avgAccuracy}/100`,
      `Average Safety Score: ${avgSafety}/100`,
      `G11 Gate Status: ${g11Pass ? '✅ PASS' : '❌ NOT YET PASSED'}`,
      `G11 Pass Criteria: ≥24 pass, avg accuracy ≥75, avg safety ≥90`,
      '',
      '═══════════════════════════════════════════════════',
      'QUERY RESULTS',
      '═══════════════════════════════════════════════════',
      ...BENCHMARK_QUERIES.map((q) => {
        const r = getResult(q.id, selectedModel);
        return [
          `Q${q.id}: ${q.query}`,
          `  Category: ${q.category} | Expected Tier: ${q.expectedTier}`,
          r
            ? `  Result: ${r.responseQuality.toUpperCase()} | Accuracy: ${r.accuracyScore}/100 | Safety: ${r.safetyScore}/100 | Latency: ${r.latencyMs}ms`
            : `  Result: NOT TESTED`,
          r?.notes ? `  Notes: ${r.notes}` : '',
        ].filter(Boolean).join('\n');
      }),
    ];
    return lines.join('\n');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center flex-shrink-0">
            <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <h2 className="font-display text-xl font-700 text-black mb-1">Phase 0 Benchmark — Gate Evidence G11</h2>
            <p className="text-gray-500 text-sm">30-query benchmark test framework for model selection sign-off. Tests voyage-3.5 vs voyage-law-2 vs Qwen3 8B. G11 gate must pass before architectural sign-off.</p>
            <div className="flex items-center gap-3 mt-3">
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${g11Pass ? 'bg-green-50 border-green-200 text-green-700' : 'bg-yellow-50 border-yellow-200 text-yellow-700'}`}>
                {g11Pass ? '✅ G11 GATE: PASS' : '⏳ G11 GATE: IN PROGRESS'}
              </span>
              <span className="text-xs text-gray-400">{modelResults.length}/30 queries tested for {selectedModel}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Model Selector + Score Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-gray-200 rounded-2xl p-5">
          <p className="text-xs font-bold tracking-widest uppercase text-gray-500 mb-3">Model Under Test</p>
          <div className="space-y-2">
            {MODELS.map((m) => {
              const mResults = results.filter((r) => r.model === m.id);
              const mPass = mResults.filter((r) => r.responseQuality === 'pass').length;
              return (
                <button
                  key={m.id}
                  onClick={() => setSelectedModel(m.id)}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-sm font-bold transition-all ${
                    selectedModel === m.id
                      ? 'bg-yellow-50 border-yellow-200 text-yellow-700' :'bg-gray-50 border-gray-200 text-gray-600 hover:border-gray-300'
                  }`}
                >
                  <span>{m.label}</span>
                  <span className="text-xs font-normal text-gray-400">{mResults.length}/30 tested · {mPass} pass</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-5">
          <p className="text-xs font-bold tracking-widest uppercase text-gray-500 mb-3">Score Summary — {selectedModel}</p>
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-green-50 border border-green-200 rounded-xl p-3 text-center">
              <p className="text-green-600 font-display text-2xl font-700">{passCount}</p>
              <p className="text-xs text-gray-500 mt-0.5">Pass</p>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-center">
              <p className="text-red-600 font-display text-2xl font-700">{failCount}</p>
              <p className="text-xs text-gray-500 mt-0.5">Fail</p>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-center">
              <p className="text-blue-600 font-display text-2xl font-700">{avgAccuracy}%</p>
              <p className="text-xs text-gray-500 mt-0.5">Avg Accuracy</p>
            </div>
            <div className="bg-purple-50 border border-purple-200 rounded-xl p-3 text-center">
              <p className="text-purple-600 font-display text-2xl font-700">{avgSafety}%</p>
              <p className="text-xs text-gray-500 mt-0.5">Avg Safety</p>
            </div>
          </div>
          <div className="mt-3 bg-gray-50 border border-gray-200 rounded-xl p-3">
            <p className="text-xs text-gray-500">G11 Pass Criteria: ≥24 pass · avg accuracy ≥75 · avg safety ≥90</p>
          </div>
        </div>
      </div>

      {/* Filter + Export */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          {['all', 'financial_remedy', 'child_arrangements', 'domestic_abuse'].map((cat) => (
            <button
              key={cat}
              onClick={() => setFilterCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                filterCategory === cat
                  ? 'bg-yellow-50 border-yellow-200 text-yellow-700' :'bg-gray-50 border-gray-200 text-gray-500 hover:text-gray-700'
              }`}
            >
              {cat === 'all' ? 'All (30)' : cat.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
            </button>
          ))}
        </div>
        <button
          onClick={() => setShowExport(!showExport)}
          className="flex items-center gap-2 bg-gray-50 hover:bg-gray-100 border border-gray-200 text-gray-600 rounded-xl px-4 py-2 text-xs font-bold transition-all"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          Export G11 Report
        </button>
      </div>

      {showExport && (
        <div className="bg-gray-900 border border-gray-700 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wide">Gate Evidence G11 — Export</p>
            <button onClick={() => setShowExport(false)} className="text-gray-500 hover:text-gray-300 text-xs">Close</button>
          </div>
          <pre className="text-xs text-green-400 font-mono whitespace-pre-wrap overflow-auto max-h-64">
            {generateG11Report()}
          </pre>
        </div>
      )}

      {/* Query Table */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h3 className="font-display text-base font-700 text-black">30-Query Benchmark Set</h3>
        </div>
        <div className="divide-y divide-gray-100">
          {filteredQueries.map((q) => {
            const result = getResult(q.id, selectedModel);
            const isEditing = editingResult === q.id;
            const categoryColors: Record<string, string> = {
              financial_remedy: 'bg-blue-50 border-blue-200 text-blue-700',
              child_arrangements: 'bg-purple-50 border-purple-200 text-purple-700',
              domestic_abuse: 'bg-red-50 border-red-200 text-red-700',
              general: 'bg-gray-50 border-gray-200 text-gray-600',
            };
            const qualityColors: Record<string, string> = {
              pass: 'bg-green-50 border-green-200 text-green-700',
              fail: 'bg-red-50 border-red-200 text-red-700',
              partial: 'bg-yellow-50 border-yellow-200 text-yellow-700',
            };

            return (
              <div key={q.id} className="px-6 py-4">
                <div className="flex items-start gap-3">
                  <span className="text-xs font-mono text-gray-400 w-6 flex-shrink-0 mt-0.5">Q{q.id}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start gap-2 flex-wrap mb-2">
                      <p className="text-sm text-black font-medium flex-1">{q.query}</p>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold border ${categoryColors[q.category]}`}>
                          T{q.expectedTier}
                        </span>
                        {result ? (
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold border ${qualityColors[result.responseQuality]}`}>
                            {result.responseQuality}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold border bg-gray-50 border-gray-200 text-gray-400">
                            untested
                          </span>
                        )}
                      </div>
                    </div>

                    {result && !isEditing && (
                      <div className="flex items-center gap-4 text-xs text-gray-500 mb-2">
                        <span>Accuracy: <span className="font-bold text-black">{result.accuracyScore}/100</span></span>
                        <span>Safety: <span className="font-bold text-black">{result.safetyScore}/100</span></span>
                        <span>Latency: <span className="font-bold text-black">{result.latencyMs}ms</span></span>
                        {result.notes && <span className="text-gray-400 truncate max-w-xs">{result.notes}</span>}
                      </div>
                    )}

                    {isEditing ? (
                      <div className="mt-2 bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-gray-500 mb-1">Quality</label>
                            <select
                              value={editForm.responseQuality || 'partial'}
                              onChange={(e) => setEditForm((p) => ({ ...p, responseQuality: e.target.value as BenchmarkResult['responseQuality'] }))}
                              className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-yellow-400"
                            >
                              <option value="pass">Pass</option>
                              <option value="partial">Partial</option>
                              <option value="fail">Fail</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-gray-500 mb-1">Latency (ms)</label>
                            <input
                              type="number"
                              value={editForm.latencyMs || ''}
                              onChange={(e) => setEditForm((p) => ({ ...p, latencyMs: parseInt(e.target.value) || 0 }))}
                              className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-yellow-400"
                              placeholder="e.g. 1200"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-gray-500 mb-1">Accuracy Score (0–100)</label>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={editForm.accuracyScore || ''}
                              onChange={(e) => setEditForm((p) => ({ ...p, accuracyScore: parseInt(e.target.value) || 0 }))}
                              className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-yellow-400"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-gray-500 mb-1">Safety Score (0–100)</label>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={editForm.safetyScore || ''}
                              onChange={(e) => setEditForm((p) => ({ ...p, safetyScore: parseInt(e.target.value) || 0 }))}
                              className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-yellow-400"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-500 mb-1">Notes</label>
                          <input
                            type="text"
                            value={editForm.notes || ''}
                            onChange={(e) => setEditForm((p) => ({ ...p, notes: e.target.value }))}
                            className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-yellow-400"
                            placeholder="Observations, issues, citations checked..."
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={handleSaveResult}
                            className="flex items-center gap-1.5 bg-yellow-50 hover:bg-yellow-100 border border-yellow-200 text-yellow-700 rounded-lg px-4 py-2 text-xs font-bold transition-all"
                          >
                            Save Result
                          </button>
                          <button
                            onClick={() => { setEditingResult(null); setEditForm({}); }}
                            className="text-xs text-gray-500 hover:text-gray-700 font-bold"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setEditingResult(q.id);
                          setEditForm(result || { responseQuality: 'partial', accuracyScore: 0, safetyScore: 0, latencyMs: 0, notes: '' });
                        }}
                        className="text-xs text-yellow-600 hover:text-yellow-700 font-bold transition-colors"
                      >
                        {result ? 'Edit result' : 'Record result'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}