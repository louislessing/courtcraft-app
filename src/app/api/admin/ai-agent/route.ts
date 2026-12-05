import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import { NextRequest } from 'next/server';
import * as path from 'path';
import { anthropicFetch } from '@/lib/ai/claudeFallback';

// ─── Runtime config ───────────────────────────────────────────────────────────
export const maxDuration = 300;
export const dynamic = 'force-dynamic';

// ─── Auth ─────────────────────────────────────────────────────────────────────
function isAdminAuthenticated(request: NextRequest): boolean {
  const cookie = request.cookies.get('admin_authenticated')?.value;
  return cookie === 'true';
}

function readRuntimeEnv(key: string): string | undefined {
  if (key === 'NEXT_PUBLIC_PERPLEXITY_API_KEY') {
    return process.env.PERPLEXITY_API_KEY || process.env.NEXT_PUBLIC_PERPLEXITY_API_KEY;
  }
  return process.env[key];
}

function perplexityApiKey(): string | undefined {
  const val = readRuntimeEnv('NEXT_PUBLIC_PERPLEXITY_API_KEY');
  if (!val || val.includes('your-') || val.includes('placeholder') || val.includes('xxx')) return undefined;
  return val.trim();
}

function getAdminSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}

// ─── SSE helpers ─────────────────────────────────────────────────────────────
function sseEvent(type: string, payload: Record<string, unknown>): string {
  return `data: ${JSON.stringify({ type, ...payload })}\n\n`;
}

// ─── Chunked report sender ────────────────────────────────────────────────────
const REPORT_CHUNK_SIZE = 4000;

function sendChunkedReport(
  send: (type: string, payload: Record<string, unknown>) => void,
  reportDataAccumulated: string[],
  compactJson: string,
  parsed: Record<string, unknown>
): void {
  if (compactJson.length <= REPORT_CHUNK_SIZE) {
    reportDataAccumulated.push(compactJson);
    send('report', { data: parsed, chunkIndex: 0, totalChunks: 1 });
    return;
  }
  const chunks: string[] = [];
  for (let i = 0; i < compactJson.length; i += REPORT_CHUNK_SIZE) {
    chunks.push(compactJson.slice(i, i + REPORT_CHUNK_SIZE));
  }
  reportDataAccumulated.push(compactJson);
  for (let i = 0; i < chunks.length; i++) {
    send('report_chunk', { chunk: chunks[i], chunkIndex: i, totalChunks: chunks.length });
  }
}

// ─── READ Tool implementations ────────────────────────────────────────────────

async function toolRunDiagnostics(): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const REQUIRED_ENV_VARS = [
      { key: 'NEXT_PUBLIC_SUPABASE_URL', critical: true },
      { key: 'NEXT_PUBLIC_SUPABASE_ANON_KEY', critical: true },
      { key: 'SUPABASE_SERVICE_ROLE_KEY', critical: true },
      { key: 'NEXT_PUBLIC_OPENAI_API_KEY', critical: true },
      { key: 'ANTHROPIC_API_KEY', critical: true },
      { key: 'STRIPE_SECRET_KEY', critical: true },
      // Frontend build-time key — not part of the backend/edge runtime env.
      { key: 'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY', critical: false },
      { key: 'RESEND_API_KEY', critical: true },
      { key: 'ADMIN_PASSWORD', critical: true },
      { key: 'ADMIN_SESSION_SECRET', critical: true },
      { key: 'STRIPE_WEBHOOK_SECRET', critical: false },
      { key: 'NEXT_PUBLIC_GA_MEASUREMENT_ID', critical: false },
      { key: 'NEXT_PUBLIC_SITE_URL', critical: false },
      { key: 'GEMINI_API_KEY', critical: false },
      { key: 'NEXT_PUBLIC_PERPLEXITY_API_KEY', critical: false },
    ];
    const envResults: Record<string, { status: string; critical: boolean }> = {};
    const envFaults: string[] = [];
    for (const { key, critical } of REQUIRED_ENV_VARS) {
      const val = readRuntimeEnv(key);
      if (!val || val.trim() === '') {
        envResults[key] = { status: 'MISSING', critical };
        if (critical) envFaults.push(`CRITICAL: ${key} is missing`);
      } else if (val.includes('your-') || val.includes('placeholder') || val.includes('xxx')) {
        envResults[key] = { status: 'PLACEHOLDER', critical };
        if (critical) envFaults.push(`CRITICAL: ${key} has a placeholder value`);
      } else {
        envResults[key] = { status: 'SET', critical };
      }
    }
    const TABLES = [
      'user_profiles', 'subscriptions', 'cases', 'mckenzie_sessions',
      'ai_engagement_metrics', 'ai_conversation_history', 'court_filings',
      'case_intake', 'court_date_reminders', 'file_uploads', 'gdpr_requests',
      'email_verification_codes', 'child_contacts', 'insight_schedules', 'conversation_sessions',
      'blog_articles',
    ];
    const tableResults: Record<string, string> = {};
    const tableFaults: string[] = [];
    for (const table of TABLES) {
      try {
        const start = Date.now();
        const { error, count } = await supabase.from(table).select('*', { count: 'exact', head: true });
        const ms = Date.now() - start;
        if (error) {
          tableResults[table] = `FAIL: ${error.message}`;
          tableFaults.push(`Table "${table}" query failed: ${error.message}`);
        } else if (ms > 3000) {
          tableResults[table] = `SLOW: ${ms}ms (${count ?? 0} rows)`;
          tableFaults.push(`Table "${table}" is slow: ${ms}ms`);
        } else {
          tableResults[table] = `OK: ${count ?? 0} rows (${ms}ms)`;
        }
      } catch (e: unknown) {
        tableResults[table] = `EXCEPTION: ${(e as Error).message}`;
        tableFaults.push(`Table "${table}" threw exception: ${(e as Error).message}`);
      }
    }
    const securityFaults: string[] = [];
    const adminPwd = process.env.ADMIN_PASSWORD || '';
    if (adminPwd.length < 12) securityFaults.push(`Admin password is weak (${adminPwd.length} chars, need 12+)`);
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || '';
    if (siteUrl && !siteUrl.startsWith('https://')) securityFaults.push(`NEXT_PUBLIC_SITE_URL is not HTTPS: ${siteUrl}`);
    const allFaults = [...envFaults, ...tableFaults, ...securityFaults];
    const healthScore = Math.max(0, 100 - allFaults.length * 10);
    return JSON.stringify({
      healthScore, faultCount: allFaults.length, faults: allFaults,
      envConfig: envResults, tables: tableResults,
      security: {
        adminPasswordStrength: adminPwd.length >= 16 ? 'strong' : adminPwd.length >= 12 ? 'adequate' : 'weak',
        siteUrlHttps: siteUrl.startsWith('https://'),
        serviceRoleKeyServerOnly: true,
      },
      runAt: new Date().toISOString(),
    });
  } catch (e: unknown) {
    return JSON.stringify({ error: (e as Error).message });
  }
}

async function toolCheckHealth(): Promise<string> {
  const results: Record<string, unknown> = {};
  const sbStart = Date.now();
  try {
    const supabase = getAdminSupabase();
    const { error } = await supabase.from('user_profiles').select('id').limit(1);
    const ms = Date.now() - sbStart;
    results.supabase = error
      ? { status: 'degraded', latencyMs: ms, error: error.message }
      : { status: ms > 3000 ? 'degraded' : 'healthy', latencyMs: ms };
  } catch (e: unknown) {
    results.supabase = { status: 'down', latencyMs: Date.now() - sbStart, error: (e as Error).message };
  }
  const oaiStart = Date.now();
  const apiKey = process.env.NEXT_PUBLIC_OPENAI_API_KEY;
  if (!apiKey) {
    results.openai = { status: 'down', latencyMs: 0, error: 'NEXT_PUBLIC_OPENAI_API_KEY not set' };
  } else {
    try {
      const oaiController = new AbortController();
      const oaiTimeout = setTimeout(() => oaiController.abort(), 120000);
      let res = await fetch('https://api.openai.com/v1/models', { headers: { Authorization: `Bearer ${apiKey}` }, signal: oaiController.signal });
      clearTimeout(oaiTimeout);
      const ms = Date.now() - oaiStart;
      if (!res.ok) {
        let body = await res.json().catch(() => ({}));
        const errMsg = (body as Record<string, Record<string, string>>)?.error?.message || `HTTP ${res.status}`;
        results.openai = { status: 'down', latencyMs: ms, statusCode: res.status, error: errMsg };
      } else {
        results.openai = { status: ms > 3000 ? 'degraded' : 'healthy', latencyMs: ms };
      }
    } catch (e: unknown) {
      const err = e as Error & { name?: string };
      results.openai = { status: err.name === 'AbortError' ? 'degraded' : 'down', latencyMs: Date.now() - oaiStart, error: err.name === 'AbortError' ? 'Timed out' : err.message };
    }
  }
  const stripeStart = Date.now();
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) {
    results.stripe = { status: 'down', latencyMs: 0, error: 'STRIPE_SECRET_KEY not set' };
  } else {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      let res = await fetch('https://api.stripe.com/v1/balance', { headers: { Authorization: `Bearer ${stripeKey}` }, signal: controller.signal });
      clearTimeout(timeout);
      const ms = Date.now() - stripeStart;
      results.stripe = res.ok ? { status: ms > 4000 ? 'degraded' : 'healthy', latencyMs: ms } : { status: 'down', latencyMs: ms, error: `HTTP ${res.status}` };
    } catch (e: unknown) {
      const err = e as Error & { name?: string };
      results.stripe = { status: err.name === 'AbortError' ? 'degraded' : 'down', latencyMs: Date.now() - stripeStart, error: err.message };
    }
  }
  const resendStart = Date.now();
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey || resendKey.includes('your-')) {
    results.resend = { status: 'down', latencyMs: 0, error: 'RESEND_API_KEY not set' };
  } else {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      let res = await fetch('https://api.resend.com/domains', { headers: { Authorization: `Bearer ${resendKey}` }, signal: controller.signal });
      clearTimeout(timeout);
      const ms = Date.now() - resendStart;
      results.resend = res.ok ? { status: 'healthy', latencyMs: ms } : { status: res.status === 401 ? 'down' : 'degraded', latencyMs: ms, error: `HTTP ${res.status}` };
    } catch (e: unknown) {
      const err = e as Error & { name?: string };
      results.resend = { status: 'down', latencyMs: Date.now() - resendStart, error: err.message };
    }
  }
  const statuses = Object.values(results).map((r) => (r as { status: string }).status);
  const overall = statuses.includes('down') ? 'down' : statuses.includes('degraded') ? 'degraded' : 'healthy';
  return JSON.stringify({ overall, services: results, checkedAt: new Date().toISOString() });
}

async function toolGetPlatformStats(): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const results = await Promise.all([
      supabase.from('user_profiles').select('*', { count: 'exact', head: true }),
      supabase.from('subscriptions').select('*', { count: 'exact', head: true }).eq('status', 'active'),
      supabase.from('subscriptions').select('*', { count: 'exact', head: true }).eq('status', 'trialing'),
      supabase.from('subscriptions').select('*', { count: 'exact', head: true }).in('status', ['cancelled', 'canceled']),
      supabase.from('cases').select('*', { count: 'exact', head: true }),
      supabase.from('cases').select('*', { count: 'exact', head: true }).eq('status', 'active'),
      supabase.from('mckenzie_sessions').select('*', { count: 'exact', head: true }),
      supabase.from('ai_engagement_metrics').select('*', { count: 'exact', head: true }),
      supabase.from('court_filings').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('case_intake').select('*', { count: 'exact', head: true }),
    ]);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const { count: recentSignups } = await supabase.from('user_profiles').select('*', { count: 'exact', head: true }).gte('created_at', sevenDaysAgo);
    const anomalies: string[] = [];
    if ((results[1].count ?? 0) === 0 && (results[0].count ?? 0) > 0) anomalies.push('No active subscriptions despite having users');
    if ((results[3].count ?? 0) > (results[1].count ?? 0)) anomalies.push('More cancelled subscriptions than active ones');
    return JSON.stringify({
      users: { total: results[0].count, recentSignups7d: recentSignups },
      subscriptions: { active: results[1].count, trialing: results[2].count, cancelled: results[3].count },
      cases: { total: results[4].count, active: results[5].count },
      mckenzieSessions: results[6].count,
      aiInteractions: results[7].count,
      courtFilings: { pending: results[8].count },
      caseIntakes: results[9].count,
      anomalies,
      fetchedAt: new Date().toISOString(),
    });
  } catch (e: unknown) {
    return JSON.stringify({ error: (e as Error).message });
  }
}

async function toolQueryDatabase(table: string, filters?: Record<string, string>, limit = 10, orderBy?: string, orderDesc = true): Promise<string> {
  const ALLOWED_TABLES = [
    'user_profiles', 'subscriptions', 'cases', 'mckenzie_sessions', 'ai_engagement_metrics',
    'ai_conversation_history', 'court_filings', 'case_intake', 'court_date_reminders',
    'file_uploads', 'gdpr_requests', 'email_verification_codes', 'child_contacts',
    'insight_schedules', 'conversation_sessions', 'admin_settings', 'blog_articles',
    'outcome_tracker', 'finance_tracker', 'communications_log',
  ];
  if (!ALLOWED_TABLES.includes(table)) return JSON.stringify({ error: `Table "${table}" is not accessible.` });
  try {
    const supabase = getAdminSupabase();
    let query = supabase.from(table).select('*').limit(Math.min(limit, 50));
    if (filters) { for (const [key, value] of Object.entries(filters)) query = query.eq(key, value); }
    if (orderBy) query = query.order(orderBy, { ascending: !orderDesc });
    const { data, error } = await query;
    if (error) return JSON.stringify({ error: error.message });
    return JSON.stringify({ table, rowCount: data?.length ?? 0, rows: data });
  } catch (e: unknown) {
    return JSON.stringify({ error: (e as Error).message });
  }
}

async function toolRunCustomSQL(sqlQuery: string): Promise<string> {
  const trimmed = sqlQuery.trim().toUpperCase();
  if (!trimmed.startsWith('SELECT')) return JSON.stringify({ error: 'Only SELECT queries are allowed for safety.' });
  const dangerous = ['DROP', 'DELETE', 'TRUNCATE', 'UPDATE', 'INSERT', 'ALTER', 'CREATE', 'GRANT', 'REVOKE'];
  for (const keyword of dangerous) { if (trimmed.includes(keyword)) return JSON.stringify({ error: `Query contains forbidden keyword: ${keyword}` }); }
  try {
    const supabase = getAdminSupabase();
    const { data, error } = await supabase.rpc('exec_sql', { query: sqlQuery }).single();
    if (error) return JSON.stringify({ error: error.message, hint: 'Use query_database tool for standard table queries' });
    return JSON.stringify({ results: data, rowCount: Array.isArray(data) ? data.length : 1 });
  } catch (e: unknown) {
    return JSON.stringify({ error: (e as Error).message });
  }
}

async function toolCheckEnvConfig(): Promise<string> {
  const keys = [
    { key: 'NEXT_PUBLIC_SUPABASE_URL', critical: true }, { key: 'NEXT_PUBLIC_SUPABASE_ANON_KEY', critical: true },
    { key: 'SUPABASE_SERVICE_ROLE_KEY', critical: true }, { key: 'NEXT_PUBLIC_OPENAI_API_KEY', critical: true },
    { key: 'ANTHROPIC_API_KEY', critical: true }, { key: 'STRIPE_SECRET_KEY', critical: true },
    // Frontend build-time key — not part of the backend/edge runtime env.
    { key: 'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY', critical: false }, { key: 'RESEND_API_KEY', critical: true },
    { key: 'ADMIN_PASSWORD', critical: true }, { key: 'ADMIN_SESSION_SECRET', critical: true },
    { key: 'STRIPE_WEBHOOK_SECRET', critical: false }, { key: 'NEXT_PUBLIC_GA_MEASUREMENT_ID', critical: false },
    { key: 'NEXT_PUBLIC_SITE_URL', critical: false }, { key: 'GEMINI_API_KEY', critical: false },
    { key: 'NEXT_PUBLIC_PERPLEXITY_API_KEY', critical: false },
  ];
  let result: Record<string, { status: string; critical: boolean; issue?: string }> = {};
  const faults: string[] = [];
  for (const { key, critical } of keys) {
    const val = readRuntimeEnv(key);
    if (!val || val.trim() === '') { result[key] = { status: 'MISSING', critical }; if (critical) faults.push(`${key} is MISSING (critical)`); }
    else if (val.includes('your-') || val.includes('placeholder') || val.includes('xxx')) { result[key] = { status: 'PLACEHOLDER', critical, issue: 'Contains placeholder text' }; if (critical) faults.push(`${key} has a PLACEHOLDER value (critical)`); }
    else { result[key] = { status: 'SET', critical }; }
  }
  return JSON.stringify({ faults, criticalFaultCount: faults.length, config: result });
}

async function toolAnalyzeSubscriptions(): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const { data: subs, error } = await supabase.from('subscriptions').select('id, user_id, status, plan, amount, currency, created_at, trial_end, current_period_end').order('created_at', { ascending: false }).limit(100);
    if (error) return JSON.stringify({ error: error.message });
    const now = new Date();
    const issues: string[] = [];
    const stats = { total: subs?.length ?? 0, active: 0, trialing: 0, cancelled: 0, pastDue: 0, other: 0, trialExpiringSoon: 0, expiredTrials: 0 };
    for (const sub of subs ?? []) {
      if (sub.status === 'active') stats.active++;
      else if (sub.status === 'trialing') {
        stats.trialing++;
        if (sub.trial_end) {
          const daysLeft = (new Date(sub.trial_end).getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
          if (daysLeft < 0) { stats.expiredTrials++; issues.push(`Subscription ${sub.id} trial expired ${Math.abs(Math.round(daysLeft))} days ago`); }
          else if (daysLeft <= 3) stats.trialExpiringSoon++;
        }
      } else if (['cancelled', 'canceled'].includes(sub.status)) stats.cancelled++;
      else if (sub.status === 'past_due') { stats.pastDue++; issues.push(`Subscription ${sub.id} is past_due`); }
      else stats.other++;
    }
    if (stats.pastDue > 0) issues.push(`${stats.pastDue} subscriptions are past_due`);
    if (stats.expiredTrials > 0) issues.push(`${stats.expiredTrials} trials have expired but status not updated`);
    if (stats.cancelled > stats.active) issues.push(`Churn alert: more cancelled (${stats.cancelled}) than active (${stats.active})`);
    return JSON.stringify({ stats, issues, analysedAt: new Date().toISOString() });
  } catch (e: unknown) {
    return JSON.stringify({ error: (e as Error).message });
  }
}

async function toolCheckEmailPipeline(): Promise<string> {
  const results: Record<string, unknown> = {};
  const faults: string[] = [];
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey || resendKey.includes('your-')) {
    results.resendKey = 'MISSING or PLACEHOLDER'; faults.push('RESEND_API_KEY is missing or placeholder');
  } else {
    results.resendKey = 'SET';
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      let res = await fetch('https://api.resend.com/domains', { headers: { Authorization: `Bearer ${resendKey}` }, signal: controller.signal });
      clearTimeout(timeout);
      if (res.status === 401) { results.resendApiStatus = 'INVALID_KEY'; faults.push('Resend API key is invalid'); }
      else if (res.status === 200) { const data = await res.json(); results.resendApiStatus = 'VALID'; results.resendDomains = (data as { data?: unknown[] })?.data?.length ?? 0; }
      else { results.resendApiStatus = `HTTP_${res.status}`; }
    } catch (e: unknown) {
      const err = e as Error & { name?: string };
      results.resendApiStatus = err.name === 'AbortError' ? 'TIMEOUT' : `ERROR: ${err.message}`;
      faults.push(`Resend API unreachable: ${err.name === 'AbortError' ? 'timeout' : err.message}`);
    }
  }
  return JSON.stringify({ faults, results, checkedAt: new Date().toISOString() });
}

async function toolAnalyzeAIUsage(): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const aiResults = await Promise.all([
      supabase.from('ai_conversation_history').select('id, created_at, metadata, user_id').gte('created_at', sevenDaysAgo).order('created_at', { ascending: false }).limit(50),
      supabase.from('ai_engagement_metrics').select('*', { count: 'exact', head: true }),
      supabase.from('ai_engagement_metrics').select('feature_used, interaction_count').order('interaction_count', { ascending: false }).limit(10),
    ]);
    const issues: string[] = [];
    if (aiResults[0].error) issues.push(`ai_conversation_history query failed: ${aiResults[0].error.message}`);
    return JSON.stringify({ totalAiInteractionsAllTime: aiResults[1].count, conversationsLast7d: aiResults[0].data?.length ?? 0, topFeatures: aiResults[2].data ?? [], issues, analysedAt: new Date().toISOString() });
  } catch (e: unknown) {
    return JSON.stringify({ error: (e as Error).message });
  }
}

async function toolGetRecentErrors(): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const { data, error } = await supabase.from('ai_conversation_history').select('id, created_at, metadata, user_id').order('created_at', { ascending: false }).limit(20);
    if (error) return JSON.stringify({ error: error.message });
    const errorPatterns: string[] = [];
    for (const row of data ?? []) {
      const meta = row.metadata as Record<string, unknown> | null;
      if (meta?.error) errorPatterns.push(`[${row.created_at}] ${JSON.stringify(meta.error)}`);
    }
    return JSON.stringify({ recentActivity: data, errorPatternsFound: errorPatterns.length, errorPatterns: errorPatterns.slice(0, 5) });
  } catch (e: unknown) {
    return JSON.stringify({ error: (e as Error).message });
  }
}

async function toolCheckStripeHealth(): Promise<string> {
  const results: Record<string, unknown> = {};
  const faults: string[] = [];
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const pubKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  if (!stripeKey || stripeKey.includes('your-')) { faults.push('STRIPE_SECRET_KEY is missing'); results.secretKey = 'MISSING'; }
  else {
    results.secretKey = 'SET';
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      let res = await fetch('https://api.stripe.com/v1/balance', { headers: { Authorization: `Bearer ${stripeKey}` }, signal: controller.signal });
      clearTimeout(timeout);
      if (res.status === 401) { results.stripeApiStatus = 'INVALID_KEY'; faults.push('Stripe secret key is invalid'); }
      else if (res.ok) { const data = await res.json(); results.stripeApiStatus = 'VALID'; results.stripeLiveMode = (data as { livemode?: boolean })?.livemode ? 'live' : 'test'; }
      else { results.stripeApiStatus = `HTTP_${res.status}`; }
    } catch (e: unknown) {
      const err = e as Error & { name?: string };
      results.stripeApiStatus = err.name === 'AbortError' ? 'TIMEOUT' : `ERROR: ${err.message}`;
      faults.push(`Stripe API unreachable`);
    }
  }
  if (!webhookSecret || webhookSecret.includes('your-')) { faults.push('STRIPE_WEBHOOK_SECRET is missing'); results.webhookSecret = 'MISSING'; } else { results.webhookSecret = 'SET'; }
  if (!pubKey || pubKey.includes('your-')) {
    // NEXT_PUBLIC_* keys are baked into the frontend build; they are not part of
    // the backend/edge runtime env and are NOT required here, so this is not a fault.
    results.publishableKey = 'FRONTEND_MANAGED';
    results.publishableKeyNote = 'Public build-time key set in the frontend host (Netlify), not the backend/edge runtime.';
  } else { results.publishableKey = 'SET'; }
  return JSON.stringify({ faults, results, checkedAt: new Date().toISOString() });
}

async function toolStripeListCustomers(limit = 10, email?: string): Promise<string> {
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) return JSON.stringify({ error: 'STRIPE_SECRET_KEY not configured' });
  try {
    const params = new URLSearchParams({ limit: String(Math.min(limit, 100)) });
    if (email) params.set('email', email);
    let res = await fetch(`https://api.stripe.com/v1/customers?${params}`, { headers: { Authorization: `Bearer ${stripeKey}` } });
    const data = await res.json();
    if (!res.ok) return JSON.stringify({ error: (data as Record<string, Record<string, string>>)?.error?.message || `HTTP ${res.status}` });
    return JSON.stringify({ customers: (data as { data?: unknown[] }).data, total: (data as { data?: unknown[] }).data?.length ?? 0 });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolStripeGetSubscription(subscriptionId: string): Promise<string> {
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) return JSON.stringify({ error: 'STRIPE_SECRET_KEY not configured' });
  try {
    let res = await fetch(`https://api.stripe.com/v1/subscriptions/${subscriptionId}`, { headers: { Authorization: `Bearer ${stripeKey}` } });
    const data = await res.json();
    if (!res.ok) return JSON.stringify({ error: (data as Record<string, Record<string, string>>)?.error?.message || `HTTP ${res.status}` });
    return JSON.stringify(data);
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolStripeCancelSubscription(subscriptionId: string, atPeriodEnd = true): Promise<string> {
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) return JSON.stringify({ error: 'STRIPE_SECRET_KEY not configured' });
  try {
    let body = new URLSearchParams();
    if (atPeriodEnd) body.set('cancel_at_period_end', 'true');
    const endpoint = atPeriodEnd ? `https://api.stripe.com/v1/subscriptions/${subscriptionId}` : `https://api.stripe.com/v1/subscriptions/${subscriptionId}/cancel`;
    let res = await fetch(endpoint, { method: atPeriodEnd ? 'POST' : 'DELETE', headers: { Authorization: `Bearer ${stripeKey}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: atPeriodEnd ? body : undefined });
    const data = await res.json();
    if (!res.ok) return JSON.stringify({ error: (data as Record<string, Record<string, string>>)?.error?.message || `HTTP ${res.status}` });
    return JSON.stringify({ success: true, subscription: data, cancelledAt: new Date().toISOString(), atPeriodEnd });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolStripeIssueRefund(paymentIntentId: string, amountPence?: number, reason?: string): Promise<string> {
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) return JSON.stringify({ error: 'STRIPE_SECRET_KEY not configured' });
  try {
    let body = new URLSearchParams({ payment_intent: paymentIntentId });
    if (amountPence) body.set('amount', String(amountPence));
    if (reason) body.set('reason', reason);
    let res = await fetch('https://api.stripe.com/v1/refunds', { method: 'POST', headers: { Authorization: `Bearer ${stripeKey}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body });
    const data = await res.json();
    if (!res.ok) return JSON.stringify({ error: (data as Record<string, Record<string, string>>)?.error?.message || `HTTP ${res.status}` });
    return JSON.stringify({ success: true, refund: data, issuedAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolStripeListPayments(limit = 10, customerId?: string): Promise<string> {
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) return JSON.stringify({ error: 'STRIPE_SECRET_KEY not configured' });
  try {
    const params = new URLSearchParams({ limit: String(Math.min(limit, 100)) });
    if (customerId) params.set('customer', customerId);
    let res = await fetch(`https://api.stripe.com/v1/payment_intents?${params}`, { headers: { Authorization: `Bearer ${stripeKey}` } });
    const data = await res.json();
    if (!res.ok) return JSON.stringify({ error: (data as Record<string, Record<string, string>>)?.error?.message || `HTTP ${res.status}` });
    return JSON.stringify({ payments: (data as { data?: unknown[] }).data, total: (data as { data?: unknown[] }).data?.length ?? 0 });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolStripeGetBalance(): Promise<string> {
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) return JSON.stringify({ error: 'STRIPE_SECRET_KEY not configured' });
  try {
    let res = await fetch('https://api.stripe.com/v1/balance', { headers: { Authorization: `Bearer ${stripeKey}` } });
    const data = await res.json();
    if (!res.ok) return JSON.stringify({ error: (data as Record<string, Record<string, string>>)?.error?.message || `HTTP ${res.status}` });
    return JSON.stringify(data);
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolStripeGetRevenueAnalytics(): Promise<string> {
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) return JSON.stringify({ error: 'STRIPE_SECRET_KEY not configured' });
  try {
    const [balanceRes, subsRes, chargesRes] = await Promise.all([
      fetch('https://api.stripe.com/v1/balance', { headers: { Authorization: `Bearer ${stripeKey}` } }),
      fetch('https://api.stripe.com/v1/subscriptions?status=active&limit=100', { headers: { Authorization: `Bearer ${stripeKey}` } }),
      fetch('https://api.stripe.com/v1/charges?limit=100', { headers: { Authorization: `Bearer ${stripeKey}` } }),
    ]);
    const [balance, subs, charges] = await Promise.all([balanceRes.json(), subsRes.json(), chargesRes.json()]);
    const activeSubs = (subs as { data?: Array<{ plan?: { amount?: number; currency?: string }; items?: { data?: Array<{ price?: { unit_amount?: number } }> } }> }).data ?? [];
    const mrr = activeSubs.reduce((sum, s) => {
      const amount = s.plan?.amount || s.items?.data?.[0]?.price?.unit_amount || 0;
      return sum + amount;
    }, 0);
    const recentCharges = (charges as { data?: Array<{ amount: number; currency: string; status: string; created: number }> }).data ?? [];
    const successfulCharges = recentCharges.filter((c) => c.status === 'succeeded');
    const totalRevenue = successfulCharges.reduce((sum, c) => sum + c.amount, 0);
    const thirtyDaysAgo = Math.floor(Date.now() / 1000) - 30 * 24 * 60 * 60;
    const last30dCharges = successfulCharges.filter((c) => c.created >= thirtyDaysAgo);
    const last30dRevenue = last30dCharges.reduce((sum, c) => sum + c.amount, 0);
    return JSON.stringify({
      balance: (balance as { available?: Array<{ amount: number; currency: string }> }).available ?? [],
      mrr: { amountPence: mrr, amountGBP: (mrr / 100).toFixed(2), activeSubscriptions: activeSubs.length },
      revenue: { totalFromRecentCharges: (totalRevenue / 100).toFixed(2), last30dRevenue: (last30dRevenue / 100).toFixed(2), last30dTransactions: last30dCharges.length },
      fetchedAt: new Date().toISOString(),
    });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolGetGAStats(startDate = '7daysAgo', endDate = 'today', metrics = ['activeUsers', 'sessions', 'screenPageViews']): Promise<string> {
  return JSON.stringify({ status: 'unavailable', reason: 'GA4 Data API requires server-side OAuth2 service account credentials which are not configured.', action: 'Access GA4 data directly at https://analytics.google.com', requestedMetrics: metrics, requestedDateRange: { startDate, endDate } });
}

async function toolOpenAIModerateContent(content: string): Promise<string> {
  const apiKey = process.env.NEXT_PUBLIC_OPENAI_API_KEY;
  if (!apiKey) return JSON.stringify({ error: 'NEXT_PUBLIC_OPENAI_API_KEY not configured' });
  try {
    let res = await fetch('https://api.openai.com/v1/moderations', { method: 'POST', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ input: content }) });
    const data = await res.json();
    if (!res.ok) return JSON.stringify({ error: (data as Record<string, Record<string, string>>)?.error?.message || `HTTP ${res.status}` });
    let result = (data as { results?: Array<{ flagged: boolean; categories: Record<string, boolean>; category_scores: Record<string, number> }> })?.results?.[0];
    return JSON.stringify({ flagged: result?.flagged ?? false, categories: result?.categories ?? {}, scores: result?.category_scores ?? {}, checkedAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolOpenAIListModels(): Promise<string> {
  const apiKey = process.env.NEXT_PUBLIC_OPENAI_API_KEY;
  if (!apiKey) return JSON.stringify({ error: 'NEXT_PUBLIC_OPENAI_API_KEY not configured' });
  try {
    let res = await fetch('https://api.openai.com/v1/models', { headers: { Authorization: `Bearer ${apiKey}` } });
    const data = await res.json();
    if (!res.ok) return JSON.stringify({ error: (data as Record<string, Record<string, string>>)?.error?.message || `HTTP ${res.status}` });
    const models = ((data as { data?: Array<{ id: string; created: number }> }).data ?? []).filter((m) => m.id.includes('gpt') || m.id.includes('dall-e') || m.id.includes('tts') || m.id.includes('whisper')).sort((a, b) => b.created - a.created).slice(0, 20).map((m) => ({ id: m.id, created: new Date(m.created * 1000).toISOString() }));
    return JSON.stringify({ availableModels: models, total: models.length });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolOpenAIGenerateImage(prompt: string, size: '1024x1024' | '1792x1024' | '1024x1792' = '1024x1024'): Promise<string> {
  const apiKey = process.env.NEXT_PUBLIC_OPENAI_API_KEY;
  if (!apiKey) return JSON.stringify({ error: 'NEXT_PUBLIC_OPENAI_API_KEY not configured' });
  try {
    let res = await fetch('https://api.openai.com/v1/images/generations', { method: 'POST', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'dall-e-3', prompt, n: 1, size, response_format: 'url' }) });
    const data = await res.json();
    if (!res.ok) return JSON.stringify({ error: (data as Record<string, Record<string, string>>)?.error?.message || `HTTP ${res.status}` });
    const imageUrl = (data as { data?: Array<{ url: string; revised_prompt?: string }> })?.data?.[0]?.url;
    const revisedPrompt = (data as { data?: Array<{ url: string; revised_prompt?: string }> })?.data?.[0]?.revised_prompt;
    return JSON.stringify({ success: true, imageUrl, revisedPrompt, size, generatedAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolResendListDomains(): Promise<string> {
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey || resendKey.includes('your-')) return JSON.stringify({ error: 'RESEND_API_KEY not configured' });
  try {
    let res = await fetch('https://api.resend.com/domains', { headers: { Authorization: `Bearer ${resendKey}` } });
    const data = await res.json();
    if (!res.ok) return JSON.stringify({ error: `HTTP ${res.status}` });
    return JSON.stringify({ domains: (data as { data?: unknown[] }).data ?? [], fetchedAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolResendGetEmailActivity(limit = 10): Promise<string> {
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey || resendKey.includes('your-')) return JSON.stringify({ error: 'RESEND_API_KEY not configured' });
  try {
    let res = await fetch(`https://api.resend.com/emails?limit=${Math.min(limit, 100)}`, { headers: { Authorization: `Bearer ${resendKey}` } });
    const data = await res.json();
    if (!res.ok) return JSON.stringify({ error: `HTTP ${res.status}` });
    return JSON.stringify({ emails: (data as { data?: unknown[] }).data ?? [], fetchedAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolGetPlatformAnalytics(period = '30d'): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const days = period === '7d' ? 7 : period === '90d' ? 90 : 30;
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
    const analyticsResults = await Promise.all([
      supabase.from('user_profiles').select('*', { count: 'exact', head: true }).gte('created_at', since),
      supabase.from('cases').select('*', { count: 'exact', head: true }).gte('created_at', since),
      supabase.from('court_filings').select('*', { count: 'exact', head: true }).gte('created_at', since),
      supabase.from('mckenzie_sessions').select('*', { count: 'exact', head: true }).gte('created_at', since),
      supabase.from('ai_engagement_metrics').select('*', { count: 'exact', head: true }).gte('created_at', since),
      supabase.from('case_intake').select('*', { count: 'exact', head: true }).gte('created_at', since),
      supabase.from('ai_engagement_metrics').select('feature_used, interaction_count').order('interaction_count', { ascending: false }).limit(5),
      supabase.from('subscriptions').select('status, plan, amount').gte('created_at', since),
    ]);
    const recentSubs = analyticsResults[7].data;
    const activeSubs = (recentSubs ?? []).filter((s: { status: string }) => s.status === 'active');
    const mrr = activeSubs.reduce((sum: number, s: { amount?: number }) => sum + (s.amount || 0), 0);
    return JSON.stringify({ period: `Last ${days} days`, growth: { newUsers: analyticsResults[0].count, newCases: analyticsResults[1].count, newFilings: analyticsResults[2].count, newMckenzieSessions: analyticsResults[3].count, aiInteractions: analyticsResults[4].count, newIntakes: analyticsResults[5].count }, revenue: { newActiveSubs: activeSubs.length, estimatedMRRFromNewSubs: mrr / 100, currency: 'GBP' }, topAIFeatures: analyticsResults[6].data ?? [], fetchedAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolGetUserCohortAnalysis(): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const { data: users } = await supabase.from('user_profiles').select('id, created_at, is_active, email_verified').order('created_at', { ascending: false }).limit(500);
    const { data: subs } = await supabase.from('subscriptions').select('user_id, status, plan, created_at').order('created_at', { ascending: false }).limit(500);
    const subMap = new Map((subs ?? []).map((s: { user_id: string; status: string; plan: string }) => [s.user_id, s]));
    const cohorts: Record<string, { total: number; active: number; verified: number; subscribed: number; conversionRate: string }> = {};
    for (const user of users ?? []) {
      const month = user.created_at.substring(0, 7);
      if (!cohorts[month]) cohorts[month] = { total: 0, active: 0, verified: 0, subscribed: 0, conversionRate: '0%' };
      cohorts[month].total++;
      if (user.is_active) cohorts[month].active++;
      if (user.email_verified) cohorts[month].verified++;
      const sub = subMap.get(user.id) as { status: string } | undefined;
      if (sub && ['active', 'trialing'].includes(sub.status)) cohorts[month].subscribed++;
    }
    for (const month of Object.keys(cohorts)) { const c = cohorts[month]; c.conversionRate = c.total > 0 ? `${((c.subscribed / c.total) * 100).toFixed(1)}%` : '0%'; }
    return JSON.stringify({ cohorts, analysedAt: new Date().toISOString() });
  } catch (e: unknown) {
    return JSON.stringify({ error: (e as Error).message });
  }
}

async function toolGetAdminSettings(): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const { data, error } = await supabase.from('admin_settings').select('*').order('created_at', { ascending: false });
    if (error) return JSON.stringify({ error: error.message });
    return JSON.stringify({ settings: data ?? [], count: data?.length ?? 0 });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolUpsertAdminSetting(key: string, value: string, description?: string): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const { data, error } = await supabase.from('admin_settings').upsert({ key, value, description: description || null, updated_at: new Date().toISOString() }, { onConflict: 'key' }).select().single();
    if (error) return JSON.stringify({ error: error.message });
    return JSON.stringify({ success: true, setting: data, updatedAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolPlanTask(taskDescription: string): Promise<string> {
  return JSON.stringify({ taskDescription, note: 'Task planning is handled internally by the agent.', approach: 'The agent will: 1) Gather relevant data, 2) Identify actions needed, 3) Execute in sequence, 4) Confirm completion, 5) Provide summary.', timestamp: new Date().toISOString() });
}

async function toolUpdateDatabaseRecord(table: string, id: string, updates: Record<string, unknown>): Promise<string> {
  const WRITABLE_TABLES = ['user_profiles', 'subscriptions', 'cases', 'mckenzie_sessions', 'court_filings', 'case_intake', 'court_date_reminders', 'insight_schedules', 'admin_settings', 'blog_articles'];
  if (!WRITABLE_TABLES.includes(table)) return JSON.stringify({ error: `Table "${table}" is not writable.` });
  const FORBIDDEN_FIELDS = ['id', 'user_id', 'stripe_customer_id', 'stripe_subscription_id'];
  for (const field of FORBIDDEN_FIELDS) { if (field in updates) return JSON.stringify({ error: `Field "${field}" cannot be updated via the agent for security reasons.` }); }
  try {
    const supabase = getAdminSupabase();
    const { data, error } = await supabase.from(table).update({ ...updates, updated_at: new Date().toISOString() }).eq('id', id).select().single();
    if (error) return JSON.stringify({ error: error.message });
    return JSON.stringify({ success: true, table, id, updatedRecord: data, updatedAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolInsertDatabaseRecord(table: string, record: Record<string, unknown>): Promise<string> {
  const INSERTABLE_TABLES = ['cases', 'court_filings', 'case_intake', 'court_date_reminders', 'insight_schedules', 'child_contacts', 'admin_settings', 'blog_articles'];
  if (!INSERTABLE_TABLES.includes(table)) return JSON.stringify({ error: `Table "${table}" does not allow agent inserts.` });
  try {
    const supabase = getAdminSupabase();
    const { data, error } = await supabase.from(table).insert({ ...record, created_at: new Date().toISOString() }).select().single();
    if (error) return JSON.stringify({ error: error.message });
    return JSON.stringify({ success: true, table, insertedRecord: data, insertedAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolSendEmail(to: string, subject: string, htmlBody: string, fromName = 'CourtCraft Advocate'): Promise<string> {
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey || resendKey.includes('your-')) return JSON.stringify({ error: 'RESEND_API_KEY is not configured' });
  if (!to.includes('@') || !to.includes('.')) return JSON.stringify({ error: `Invalid email address: ${to}` });
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    let res = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: `${fromName} <noreply@courtcraftadvocate.com>`, to: [to], subject, html: htmlBody }), signal: controller.signal });
    clearTimeout(timeout);
    const data = await res.json();
    if (!res.ok) return JSON.stringify({ error: `Resend API error (HTTP ${res.status}): ${JSON.stringify(data)}` });
    return JSON.stringify({ success: true, emailId: (data as { id?: string }).id, to, subject, sentAt: new Date().toISOString() });
  } catch (e: unknown) {
    const err = e as Error & { name?: string };
    return JSON.stringify({ error: err.name === 'AbortError' ? 'Email request timed out after 10s' : err.message });
  }
}

async function toolUpdateCaseStatus(caseId: string, newStatus: string, notes?: string): Promise<string> {
  const VALID_STATUSES = ['active', 'closed', 'pending', 'on_hold', 'archived'];
  if (!VALID_STATUSES.includes(newStatus)) return JSON.stringify({ error: `Invalid status "${newStatus}". Valid: ${VALID_STATUSES.join(', ')}` });
  try {
    const supabase = getAdminSupabase();
    const updateData: Record<string, unknown> = { status: newStatus, updated_at: new Date().toISOString() };
    if (notes) updateData.notes = notes;
    const { data, error } = await supabase.from('cases').update(updateData).eq('id', caseId).select('id, title, status, user_id, updated_at').single();
    if (error) return JSON.stringify({ error: error.message });
    return JSON.stringify({ success: true, case: data, updatedAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolUpdateSubscriptionStatus(subscriptionId: string, newStatus: string): Promise<string> {
  const VALID_STATUSES = ['active', 'trialing', 'cancelled', 'paused', 'past_due'];
  if (!VALID_STATUSES.includes(newStatus)) return JSON.stringify({ error: `Invalid status "${newStatus}". Valid: ${VALID_STATUSES.join(', ')}` });
  try {
    const supabase = getAdminSupabase();
    const { data, error } = await supabase.from('subscriptions').update({ status: newStatus, updated_at: new Date().toISOString() }).eq('id', subscriptionId).select('id, user_id, status, plan, updated_at').single();
    if (error) return JSON.stringify({ error: error.message });
    return JSON.stringify({ success: true, subscription: data, updatedAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolCreateCourtFiling(userId: string, caseId: string, filingType: string, title: string, dueDate?: string, notes?: string): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const record: Record<string, unknown> = { user_id: userId, case_id: caseId, filing_type: filingType, title, status: 'pending', created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    if (dueDate) record.due_date = dueDate;
    if (notes) record.notes = notes;
    const { data, error } = await supabase.from('court_filings').insert(record).select().single();
    if (error) return JSON.stringify({ error: error.message });
    return JSON.stringify({ success: true, filing: data, createdAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolGetUserDetails(userIdOrEmail: string): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const isEmail = userIdOrEmail.includes('@');
    let profileQuery = supabase.from('user_profiles').select('*');
    if (isEmail) profileQuery = profileQuery.eq('email', userIdOrEmail);
    else profileQuery = profileQuery.eq('id', userIdOrEmail);
    const { data: profile, error: profileError } = await profileQuery.single();
    if (profileError) return JSON.stringify({ error: `User not found: ${profileError.message}` });
    const userId = profile.id;
    const userDetailResults = await Promise.all([
      supabase.from('subscriptions').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(1).single(),
      supabase.from('cases').select('id, title, status, created_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(10),
      supabase.from('court_filings').select('id, title, status, due_date').eq('user_id', userId).order('created_at', { ascending: false }).limit(10),
      supabase.from('mckenzie_sessions').select('id, status, scheduled_at, amount').eq('user_id', userId).order('created_at', { ascending: false }).limit(5),
    ]);
    return JSON.stringify({ profile, subscription: userDetailResults[0].data || null, cases: userDetailResults[1].data || [], courtFilings: userDetailResults[2].data || [], mckenzieSessions: userDetailResults[3].data || [], fetchedAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolBulkEmailUsers(filter: { status?: string; plan?: string; signedUpAfter?: string }, subject: string, htmlBody: string): Promise<string> {
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey || resendKey.includes('your-')) return JSON.stringify({ error: 'RESEND_API_KEY is not configured' });
  try {
    const supabase = getAdminSupabase();
    let userQuery = supabase.from('user_profiles').select('id, email, full_name').limit(100);
    if (filter.signedUpAfter) userQuery = userQuery.gte('created_at', filter.signedUpAfter);
    const { data: users, error: userError } = await userQuery;
    if (userError) return JSON.stringify({ error: userError.message });
    let targetUsers = users ?? [];
    if (filter.status || filter.plan) {
      let subQuery = supabase.from('subscriptions').select('user_id, status, plan');
      if (filter.status) subQuery = subQuery.eq('status', filter.status);
      if (filter.plan) subQuery = subQuery.eq('plan', filter.plan);
      const { data: subs } = await subQuery;
      const eligibleUserIds = new Set((subs ?? []).map((s: { user_id: string }) => s.user_id));
      targetUsers = targetUsers.filter((u: { id: string }) => eligibleUserIds.has(u.id));
    }
    if (targetUsers.length === 0) return JSON.stringify({ success: true, message: 'No users matched the filter criteria', emailsSent: 0 });
    let sent = 0;
    const errors: string[] = [];
    for (const user of targetUsers.slice(0, 50)) {
      try {
        const personalizedHtml = htmlBody.replace(/\{\{name\}\}/g, (user as { full_name?: string }).full_name || 'there');
        let res = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: 'CourtCraft Advocate <noreply@courtcraftadvocate.com>', to: [(user as { email: string }).email], subject, html: personalizedHtml }) });
        if (res.ok) sent++; else errors.push(`Failed for ${(user as { email: string }).email}: HTTP ${res.status}`);
      } catch (e: unknown) { errors.push(`Exception for ${(user as { email: string }).email}: ${(e as Error).message}`); }
    }
    return JSON.stringify({ success: true, totalMatched: targetUsers.length, emailsSent: sent, errors: errors.slice(0, 5), sentAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolCreateCourtDateReminder(userId: string, caseId: string, courtDate: string, reminderType: string, notes?: string): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const record: Record<string, unknown> = { user_id: userId, case_id: caseId, court_date: courtDate, reminder_type: reminderType, status: 'pending', created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    if (notes) record.notes = notes;
    const { data, error } = await supabase.from('court_date_reminders').insert(record).select().single();
    if (error) return JSON.stringify({ error: error.message });
    return JSON.stringify({ success: true, reminder: data, createdAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolGenerateReport(reportType: string, params?: Record<string, unknown>): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    if (reportType === 'user_activity') {
      const days = (params?.days as number) || 30;
      const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
      const reportResults = await Promise.all([
        supabase.from('user_profiles').select('*', { count: 'exact', head: true }).gte('created_at', since),
        supabase.from('cases').select('*', { count: 'exact', head: true }).gte('created_at', since),
        supabase.from('court_filings').select('*', { count: 'exact', head: true }).gte('created_at', since),
        supabase.from('mckenzie_sessions').select('*', { count: 'exact', head: true }).gte('created_at', since),
        supabase.from('ai_engagement_metrics').select('*', { count: 'exact', head: true }).gte('created_at', since),
      ]);
      return JSON.stringify({ reportType: 'user_activity', period: `Last ${days} days`, metrics: { newUsers: reportResults[0].count, newCases: reportResults[1].count, newFilings: reportResults[2].count, newMckenzieSessions: reportResults[3].count, aiInteractions: reportResults[4].count }, generatedAt: new Date().toISOString() });
    }
    if (reportType === 'revenue') {
      const { data: subs } = await supabase.from('subscriptions').select('status, plan, amount, currency, created_at').order('created_at', { ascending: false }).limit(200);
      const active = (subs ?? []).filter((s: { status: string }) => s.status === 'active');
      const mrr = active.reduce((sum: number, s: { amount?: number }) => sum + (s.amount || 0), 0);
      return JSON.stringify({ reportType: 'revenue', mrr: mrr / 100, currency: 'GBP', activeSubscriptions: active.length, totalSubscriptions: subs?.length ?? 0, generatedAt: new Date().toISOString() });
    }
    if (reportType === 'case_summary') {
      const { data: cases } = await supabase.from('cases').select('status, created_at').order('created_at', { ascending: false }).limit(500);
      const byStatus: Record<string, number> = {};
      for (const c of cases ?? []) { byStatus[c.status] = (byStatus[c.status] || 0) + 1; }
      return JSON.stringify({ reportType: 'case_summary', totalCases: cases?.length ?? 0, byStatus, generatedAt: new Date().toISOString() });
    }
    if (reportType === 'full_platform') {
      const [statsResult, subResult, aiResult] = await Promise.all([toolGetPlatformStats(), toolAnalyzeSubscriptions(), toolAnalyzeAIUsage()]);
      return JSON.stringify({ reportType: 'full_platform', platformStats: JSON.parse(statsResult), subscriptionAnalysis: JSON.parse(subResult), aiUsageAnalysis: JSON.parse(aiResult), generatedAt: new Date().toISOString() });
    }
    return JSON.stringify({ error: `Unknown report type: "${reportType}". Valid: user_activity, revenue, case_summary, full_platform` });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolSearchUsers(query: string, limit = 10): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const { data, error } = await supabase.from('user_profiles').select('id, email, full_name, created_at, is_active, email_verified').or(`email.ilike.%${query}%,full_name.ilike.%${query}%`).limit(Math.min(limit, 25));
    if (error) return JSON.stringify({ error: error.message });
    return JSON.stringify({ results: data ?? [], count: data?.length ?? 0, query });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolDeactivateUser(userId: string, reason?: string): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const updateData: Record<string, unknown> = { is_active: false, updated_at: new Date().toISOString() };
    if (reason) updateData.deactivation_reason = reason;
    const { data, error } = await supabase.from('user_profiles').update(updateData).eq('id', userId).select('id, email, full_name, is_active').single();
    if (error) return JSON.stringify({ error: error.message });
    return JSON.stringify({ success: true, user: data, action: 'deactivated', reason: reason || 'No reason provided', updatedAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolReactivateUser(userId: string): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const { data, error } = await supabase.from('user_profiles').update({ is_active: true, updated_at: new Date().toISOString() }).eq('id', userId).select('id, email, full_name, is_active').single();
    if (error) return JSON.stringify({ error: error.message });
    return JSON.stringify({ success: true, user: data, action: 'reactivated', updatedAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolBulkUpdateCaseStatus(filter: { userId?: string; currentStatus?: string }, newStatus: string, notes?: string): Promise<string> {
  const VALID_STATUSES = ['active', 'closed', 'pending', 'on_hold', 'archived'];
  if (!VALID_STATUSES.includes(newStatus)) return JSON.stringify({ error: `Invalid status "${newStatus}". Valid: ${VALID_STATUSES.join(', ')}` });
  try {
    const supabase = getAdminSupabase();
    let query = supabase.from('cases').update({ status: newStatus, updated_at: new Date().toISOString(), ...(notes ? { notes } : {}) });
    if (filter.userId) query = query.eq('user_id', filter.userId);
    if (filter.currentStatus) query = query.eq('status', filter.currentStatus);
    const { data, error } = await query.select('id, title, status');
    if (error) return JSON.stringify({ error: error.message });
    return JSON.stringify({ success: true, updatedCount: data?.length ?? 0, cases: data, newStatus, updatedAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

// ─── NEW: Multi-Model Intelligence Tools ─────────────────────────────────────

async function toolGPT4oComplete(prompt: string, systemPrompt?: string, maxTokens = 4096): Promise<string> {
  const apiKey = process.env.NEXT_PUBLIC_OPENAI_API_KEY;
  if (!apiKey) return JSON.stringify({ error: 'NEXT_PUBLIC_OPENAI_API_KEY not configured' });
  try {
    const messages: Array<{ role: string; content: string }> = [];
    if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
    messages.push({ role: 'user', content: prompt });
    let res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'gpt-4o', messages, max_tokens: maxTokens, temperature: 0.3 }),
    });
    const data = await res.json();
    if (!res.ok) return JSON.stringify({ error: (data as Record<string, Record<string, string>>)?.error?.message || `HTTP ${res.status}` });
    const content = (data as { choices?: Array<{ message?: { content?: string } }> })?.choices?.[0]?.message?.content || '';
    const usage = (data as { usage?: { prompt_tokens?: number; completion_tokens?: number } })?.usage;
    return JSON.stringify({ success: true, model: 'gpt-4o', response: content, usage, generatedAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolPerplexityResearch(query: string, focus: 'legislation' | 'case_law' | 'general' = 'general'): Promise<string> {
  const apiKey = perplexityApiKey();
  if (!apiKey) return JSON.stringify({ error: 'Perplexity is integrated, but PERPLEXITY_API_KEY / NEXT_PUBLIC_PERPLEXITY_API_KEY is not set on this server' });
  query = query
    .replace(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g, '[EMAIL REMOVED]')
    .replace(/(\+44\s?|0)(\d[\s\-]?){9,10}/g, '[PHONE REMOVED]')
    .replace(/\b[A-Z]{1,2}\d{1,2}[A-Z]?\s?\d[A-Z]{2}\b/gi, '[POSTCODE REMOVED]')
    .replace(/\b[A-CEGHJ-PR-TW-Z]{2}\s?\d{2}\s?\d{2}\s?\d{2}\s?[A-D]\b/gi, '[NI NUMBER REMOVED]')
    .slice(0, 4000);
  const systemPrompts: Record<string, string> = {
    legislation: 'You are a UK family law research specialist. Focus on recent UK legislation changes, amendments, and parliamentary updates. Cite specific Acts, sections, and dates. Prioritise information from the last 12 months.',
    case_law: 'You are a UK family law case law researcher. Focus on recent court decisions, precedents, and judicial interpretations in family law. Include case names, court levels, and dates. Prioritise decisions from the last 12 months.',
    general: 'You are a UK legal research assistant for CourtCraft Advocate, a platform helping litigants in person navigate family court. Provide accurate, current information with sources.',
  };
  try {
    let res = await fetch('https://api.perplexity.ai/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'sonar-pro',
        messages: [
          { role: 'system', content: systemPrompts[focus] },
          { role: 'user', content: query },
        ],
        max_tokens: 4096,
        temperature: 0.1,
        search_recency_filter: 'month',
        return_citations: true,
      }),
    });
    const data = await res.json();
    if (!res.ok) return JSON.stringify({ error: (data as Record<string, Record<string, string>>)?.error?.message || `HTTP ${res.status}` });
    const content = (data as { choices?: Array<{ message?: { content?: string } }> })?.choices?.[0]?.message?.content || '';
    const citations = (data as { citations?: string[] })?.citations ?? [];
    return JSON.stringify({ success: true, model: 'sonar-pro', focus, query, response: content, citations, researchedAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolDeepResearchLegislation(topics?: string[]): Promise<string> {
  const apiKey = perplexityApiKey();
  if (!apiKey) return JSON.stringify({ error: 'Perplexity is integrated, but PERPLEXITY_API_KEY / NEXT_PUBLIC_PERPLEXITY_API_KEY is not set — required for deep research mode' });
  const defaultTopics = [
    'UK Children Act 1989 amendments 2024 2025',
    'UK family court procedure changes 2024 2025',
    'UK domestic abuse legislation updates 2024 2025',
    'UK child arrangements order changes 2024 2025',
    'UK McKenzie Friend rules updates 2024 2025',
  ];
  const researchTopics = topics && topics.length > 0 ? topics : defaultTopics;
  const results: Array<{ topic: string; findings: string; citations: string[] }> = [];
  for (const topic of researchTopics.slice(0, 5)) {
    try {
      let res = await fetch('https://api.perplexity.ai/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'sonar-pro',
          messages: [
            { role: 'system', content: 'You are a UK family law monitoring specialist. Identify any recent changes, amendments, new case law, or procedural updates. Be specific about dates, Act names, section numbers, and case citations. Flag anything that would require updating legal templates or guidance documents.' },
            { role: 'user', content: `Research the latest developments on: ${topic}. What has changed in the last 6 months? What do practitioners and litigants in person need to know?` },
          ],
          max_tokens: 2048,
          temperature: 0.1,
          search_recency_filter: 'month',
          return_citations: true,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        const content = (data as { choices?: Array<{ message?: { content?: string } }> })?.choices?.[0]?.message?.content || '';
        const citations = (data as { citations?: string[] })?.citations ?? [];
        results.push({ topic, findings: content, citations });
      }
    } catch { /* continue with next topic */ }
  }
  return JSON.stringify({
    success: true,
    mode: 'deep_research',
    topicsResearched: results.length,
    results,
    actionableAlerts: results.filter((r) => r.findings.toLowerCase().includes('change') || r.findings.toLowerCase().includes('amendment') || r.findings.toLowerCase().includes('update') || r.findings.toLowerCase().includes('new')).map((r) => r.topic),
    researchedAt: new Date().toISOString(),
  });
}

// ─── NEW: Blog Article Publishing ────────────────────────────────────────────

async function toolListBlogArticles(limit = 10, status?: string): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    let query = supabase.from('blog_articles').select('id, title, slug, status, published_at, created_at, author').order('created_at', { ascending: false }).limit(Math.min(limit, 50));
    if (status) query = query.eq('status', status);
    const { data, error } = await query;
    if (error) return JSON.stringify({ error: error.message });
    return JSON.stringify({ articles: data ?? [], count: data?.length ?? 0, fetchedAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolPublishBlogArticle(title: string, content: string, excerpt: string, slug?: string, tags?: string[]): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const generatedSlug = slug || title.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').trim().slice(0, 80);
    const record: Record<string, unknown> = {
      title,
      content,
      excerpt,
      slug: generatedSlug,
      status: 'published',
      published_at: new Date().toISOString(),
      author: 'CourtCraft Advocate',
      tags: tags ?? [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    const { data, error } = await supabase.from('blog_articles').insert(record).select().single();
    if (error) return JSON.stringify({ error: error.message });
    return JSON.stringify({ success: true, article: data, publishedAt: new Date().toISOString(), url: `/blog/${generatedSlug}` });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolSaveBlogDraft(title: string, content: string, excerpt: string, slug?: string, tags?: string[]): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const generatedSlug = slug || title.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').trim().slice(0, 80);
    const record: Record<string, unknown> = {
      title,
      content,
      excerpt,
      slug: generatedSlug,
      status: 'draft',
      author: 'CourtCraft Advocate',
      tags: tags ?? [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    const { data, error } = await supabase.from('blog_articles').insert(record).select().single();
    if (error) return JSON.stringify({ error: error.message });
    return JSON.stringify({ success: true, article: data, savedAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

// ─── NEW: Calendly Tools ──────────────────────────────────────────────────────

async function toolCalendlyGetCurrentUser(): Promise<string> {
  // Calendly is connected via MCP — return guidance for using MCP tools
  return JSON.stringify({
    note: 'Calendly is connected via MCP integration. Use the calendly_list_event_types and calendly_list_scheduled_events prompts to interact with Calendly data.',
    availableActions: ['List event types', 'List scheduled events', 'Create scheduling links', 'Get event details'],
    mcpConnected: true,
  });
}

async function toolGetCalendlyScheduledEvents(userUri?: string, status = 'active', count = 10): Promise<string> {
  // Since Calendly is MCP-connected, we provide structured guidance
  return JSON.stringify({
    note: 'Calendly MCP is connected. To list scheduled events, the agent should use the CALENDLY_LIST_SCHEDULED_EVENTS MCP tool with the user URI.',
    userUri: userUri || 'Use CALENDLY_GET_USER to get the current user URI first',
    requestedStatus: status,
    requestedCount: count,
    instruction: 'Call CALENDLY_GET_USER first to get the user URI, then CALENDLY_LIST_SCHEDULED_EVENTS with that URI',
  });
}

// ─── NEW: Enhanced Business Intelligence ─────────────────────────────────────

async function toolGetBusinessIntelligence(): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000).toISOString();

    const [
      currentUsers, prevUsers,
      currentSubs, prevSubs,
      currentCases, prevCases,
      currentAI, prevAI,
      churnedSubs, trialSubs,
      topFeatures, recentIntakes,
    ] = await Promise.all([
      supabase.from('user_profiles').select('*', { count: 'exact', head: true }).gte('created_at', thirtyDaysAgo),
      supabase.from('user_profiles').select('*', { count: 'exact', head: true }).gte('created_at', sixtyDaysAgo).lt('created_at', thirtyDaysAgo),
      supabase.from('subscriptions').select('*', { count: 'exact', head: true }).eq('status', 'active').gte('created_at', thirtyDaysAgo),
      supabase.from('subscriptions').select('*', { count: 'exact', head: true }).eq('status', 'active').gte('created_at', sixtyDaysAgo).lt('created_at', thirtyDaysAgo),
      supabase.from('cases').select('*', { count: 'exact', head: true }).gte('created_at', thirtyDaysAgo),
      supabase.from('cases').select('*', { count: 'exact', head: true }).gte('created_at', sixtyDaysAgo).lt('created_at', thirtyDaysAgo),
      supabase.from('ai_engagement_metrics').select('*', { count: 'exact', head: true }).gte('created_at', thirtyDaysAgo),
      supabase.from('ai_engagement_metrics').select('*', { count: 'exact', head: true }).gte('created_at', sixtyDaysAgo).lt('created_at', thirtyDaysAgo),
      supabase.from('subscriptions').select('*', { count: 'exact', head: true }).in('status', ['cancelled', 'canceled']).gte('updated_at', thirtyDaysAgo),
      supabase.from('subscriptions').select('*', { count: 'exact', head: true }).eq('status', 'trialing'),
      supabase.from('ai_engagement_metrics').select('feature_used, interaction_count').order('interaction_count', { ascending: false }).limit(5),
      supabase.from('case_intake').select('id, created_at').gte('created_at', thirtyDaysAgo),
    ]);

    const calcGrowth = (current: number | null, prev: number | null) => {
      if (!prev || prev === 0) return current ? '+100%' : '0%';
      const pct = (((current ?? 0) - prev) / prev) * 100;
      return `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
    };

    return JSON.stringify({
      period: 'Last 30 days vs previous 30 days',
      growth: {
        users: { current: currentUsers.count, previous: prevUsers.count, change: calcGrowth(currentUsers.count, prevUsers.count) },
        newSubscriptions: { current: currentSubs.count, previous: prevSubs.count, change: calcGrowth(currentSubs.count, prevSubs.count) },
        cases: { current: currentCases.count, previous: prevCases.count, change: calcGrowth(currentCases.count, prevCases.count) },
        aiInteractions: { current: currentAI.count, previous: prevAI.count, change: calcGrowth(currentAI.count, prevAI.count) },
      },
      churnRisk: { churnedLast30d: churnedSubs.count, trialsActive: trialSubs.count },
      topAIFeatures: topFeatures.data ?? [],
      funnelMetrics: { caseIntakesLast30d: recentIntakes.count },
      generatedAt: new Date().toISOString(),
    });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

// ─── NEW: Content Intelligence ────────────────────────────────────────────────

async function toolContentIntelligence(action: 'scan' | 'draft_update' | 'queue_review', articleId?: string): Promise<string> {
  const perplexityKey = perplexityApiKey();
  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  try {
    const supabase = getAdminSupabase();
    if (action === 'scan') {
      // Fetch all published articles
      const { data: articles, error } = await supabase
        .from('blog_articles')
        .select('id, title, slug, content, published_at, updated_at, tags')
        .eq('status', 'published')
        .order('published_at', { ascending: true })
        .limit(20);
      if (error) return JSON.stringify({ error: error.message });
      if (!articles || articles.length === 0) return JSON.stringify({ message: 'No published articles found to scan.', articlesScanned: 0 });

      const results: Array<{ id: string; title: string; publishedAt: string; ageMonths: number; likelyOutdated: boolean; reason: string }> = [];
      const now = new Date();
      for (const article of articles) {
        const published = new Date(article.published_at || article.updated_at || now);
        const ageMonths = (now.getTime() - published.getTime()) / (1000 * 60 * 60 * 24 * 30);
        // Heuristic: articles older than 6 months with legal/procedure keywords are likely outdated
        const legalKeywords = ['act', 'section', 'procedure', 'rule', 'order', 'regulation', 'court', 'hearing', 'form', 'guidance'];
        const contentLower = (article.content || '').toLowerCase() + (article.title || '').toLowerCase();
        const hasLegalContent = legalKeywords.some((k) => contentLower.includes(k));
        const likelyOutdated = ageMonths > 6 && hasLegalContent;
        results.push({
          id: article.id,
          title: article.title,
          publishedAt: article.published_at || article.updated_at,
          ageMonths: Math.round(ageMonths),
          likelyOutdated,
          reason: likelyOutdated
            ? `Article is ${Math.round(ageMonths)} months old and contains legal/procedural content that may have changed`
            : ageMonths > 12
            ? 'Article is over 12 months old — review recommended' :'Article appears current',
        });
      }
      const outdatedCount = results.filter((r) => r.likelyOutdated).length;
      return JSON.stringify({
        success: true,
        action: 'scan',
        articlesScanned: articles.length,
        outdatedCount,
        articles: results,
        recommendation: outdatedCount > 0
          ? `${outdatedCount} article(s) flagged as likely outdated. Use action="draft_update" with a specific articleId to auto-draft an updated version.`
          : 'All articles appear current.',
        scannedAt: new Date().toISOString(),
      });
    }

    if (action === 'draft_update' && articleId) {
      const { data: article, error } = await supabase.from('blog_articles').select('*').eq('id', articleId).single();
      if (error || !article) return JSON.stringify({ error: `Article not found: ${articleId}` });
      if (!perplexityKey) return JSON.stringify({ error: 'Perplexity is integrated, but PERPLEXITY_API_KEY / NEXT_PUBLIC_PERPLEXITY_API_KEY is not set — required for content intelligence' });
      if (!anthropicKey) return JSON.stringify({ error: 'ANTHROPIC_API_KEY required for content intelligence' });

      // Step 1: Research current state with Perplexity
      const researchRes = await fetch('https://api.perplexity.ai/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${perplexityKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'sonar-pro',
          messages: [
            { role: 'system', content: 'You are a UK family law research specialist. Identify the most current, accurate information on the topic.' },
            { role: 'user', content: `Research the current state of this topic for a UK family law article titled: "${article.title}". What has changed recently? What is the current correct information? Provide citations.` },
          ],
          max_tokens: 2048,
          temperature: 0.1,
          search_recency_filter: 'month',
          return_citations: true,
        }),
      });
      const researchData = await researchRes.json();
      const researchFindings = (researchData as { choices?: Array<{ message?: { content?: string } }> })?.choices?.[0]?.message?.content || '';
      const citations = (researchData as { citations?: string[] })?.citations ?? [];

      // Step 2: Draft updated article with Claude
      const draftRes = await anthropicFetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': anthropicKey, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({
          model: 'claude-opus-4-5',
          max_tokens: 4096,
          messages: [{
            role: 'user',
            content: `You are updating a blog article for CourtCraft Advocate, a platform helping UK litigants in person navigate family court.

ORIGINAL ARTICLE TITLE: ${article.title}
ORIGINAL CONTENT (first 2000 chars): ${(article.content || '').slice(0, 2000)}

CURRENT RESEARCH FINDINGS:
${researchFindings}

CITATIONS: ${citations.slice(0, 5).join(', ')}

Please write an updated version of this article that:
1. Incorporates the latest information from the research
2. Maintains the same helpful, accessible tone for litigants in person
3. Flags any significant changes from the original
4. Includes a note at the top: "Updated [current month/year] to reflect recent changes"
5. Is approximately the same length as the original

Write only the article content, no preamble.`,
          }],
        }),
      });
      const draftData = await draftRes.json();
      const updatedContent = (draftData as { content?: Array<{ type: string; text?: string }> })?.content?.find((b) => b.type === 'text')?.text || '';

      // Save as draft
      const newSlug = `${article.slug}-updated-${new Date().getFullYear()}`;
      const { data: savedDraft, error: saveError } = await supabase.from('blog_articles').insert({
        title: `[UPDATED] ${article.title}`,
        content: updatedContent,
        excerpt: `Updated version of: ${article.excerpt || article.title}`,
        slug: newSlug,
        status: 'draft',
        author: 'CourtCraft Advocate (AI Updated)',
        tags: [...(article.tags || []), 'updated', 'ai-generated'],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }).select().single();

      if (saveError) return JSON.stringify({ error: saveError.message });
      return JSON.stringify({
        success: true,
        action: 'draft_update',
        originalArticleId: articleId,
        originalTitle: article.title,
        draftId: savedDraft.id,
        draftSlug: newSlug,
        researchCitations: citations.slice(0, 5),
        message: `Updated draft saved. Review at /blog/${newSlug} before publishing.`,
        generatedAt: new Date().toISOString(),
      });
    }

    if (action === 'queue_review' && articleId) {
      const { data, error } = await supabase.from('blog_articles').update({ status: 'review', updated_at: new Date().toISOString() }).eq('id', articleId).select('id, title, status').single();
      if (error) return JSON.stringify({ error: error.message });
      return JSON.stringify({ success: true, action: 'queue_review', article: data, queuedAt: new Date().toISOString() });
    }

    return JSON.stringify({ error: `Unknown action: ${action}. Valid: scan, draft_update (requires articleId), queue_review (requires articleId)` });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

// ─── NEW: User Journey Coaching ───────────────────────────────────────────────

async function toolUserJourneyCoaching(action: 'identify_at_risk' | 'identify_unconverted' | 'identify_approaching_court' | 'send_coaching_email', userId?: string, emailSubject?: string, emailBody?: string): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

    if (action === 'identify_at_risk') {
      // Users who signed up but have had no AI interactions in 7+ days
      const { data: users } = await supabase.from('user_profiles').select('id, email, full_name, created_at').gte('created_at', thirtyDaysAgo).limit(200);
      const { data: activeUsers } = await supabase.from('ai_engagement_metrics').select('user_id').gte('created_at', sevenDaysAgo);
      const activeIds = new Set((activeUsers ?? []).map((u: { user_id: string }) => u.user_id));
      const atRisk = (users ?? []).filter((u: { id: string }) => !activeIds.has(u.id));
      return JSON.stringify({
        success: true,
        action: 'identify_at_risk',
        atRiskCount: atRisk.length,
        users: atRisk.slice(0, 20).map((u: { id: string; email: string; full_name: string; created_at: string }) => ({ id: u.id, email: u.email, name: u.full_name, signedUpAt: u.created_at })),
        recommendation: `${atRisk.length} users signed up in the last 30 days but haven't used any tools in 7+ days. Consider sending a re-engagement email.`,
        identifiedAt: new Date().toISOString(),
      });
    }

    if (action === 'identify_unconverted') {
      // Users who used the free AI question but never subscribed
      const { data: allUsers } = await supabase.from('user_profiles').select('id, email, full_name, created_at').limit(500);
      const { data: subscribers } = await supabase.from('subscriptions').select('user_id').in('status', ['active', 'trialing']);
      const subscriberIds = new Set((subscribers ?? []).map((s: { user_id: string }) => s.user_id));
      const { data: aiUsers } = await supabase.from('ai_engagement_metrics').select('user_id').limit(500);
      const aiUserIds = new Set((aiUsers ?? []).map((u: { user_id: string }) => u.user_id));
      const unconverted = (allUsers ?? []).filter((u: { id: string }) => aiUserIds.has(u.id) && !subscriberIds.has(u.id));
      return JSON.stringify({
        success: true,
        action: 'identify_unconverted',
        unconvertedCount: unconverted.length,
        users: unconverted.slice(0, 20).map((u: { id: string; email: string; full_name: string; created_at: string }) => ({ id: u.id, email: u.email, name: u.full_name, signedUpAt: u.created_at })),
        recommendation: `${unconverted.length} users used the AI Agent but haven't subscribed. These are warm leads — consider a targeted conversion email.`,
        identifiedAt: new Date().toISOString(),
      });
    }

    if (action === 'identify_approaching_court') {
      // Users with court dates in the next 7 days who haven't built documents
      const { data: upcomingReminders } = await supabase
        .from('court_date_reminders')
        .select('user_id, court_date, case_id')
        .gte('court_date', now.toISOString())
        .lte('court_date', sevenDaysFromNow)
        .limit(50);
      if (!upcomingReminders || upcomingReminders.length === 0) {
        return JSON.stringify({ success: true, action: 'identify_approaching_court', count: 0, message: 'No users with court dates in the next 7 days.' });
      }
      const userIds = [...new Set(upcomingReminders.map((r: { user_id: string }) => r.user_id))];
      const { data: profiles } = await supabase.from('user_profiles').select('id, email, full_name').in('id', userIds);
      return JSON.stringify({
        success: true,
        action: 'identify_approaching_court',
        count: userIds.length,
        users: (profiles ?? []).map((p: { id: string; email: string; full_name: string }) => {
          const reminder = upcomingReminders.find((r: { user_id: string; court_date: string }) => r.user_id === p.id);
          return { id: p.id, email: p.email, name: p.full_name, courtDate: reminder?.court_date };
        }),
        recommendation: `${userIds.length} users have court dates within 7 days. Consider sending urgent preparation reminders with links to Document Builder and Court Filing Tracker.`,
        identifiedAt: new Date().toISOString(),
      });
    }

    if (action === 'send_coaching_email' && userId && emailSubject && emailBody) {
      const resendKey = process.env.RESEND_API_KEY;
      if (!resendKey || resendKey.includes('your-')) return JSON.stringify({ error: 'RESEND_API_KEY not configured' });
      const { data: user } = await supabase.from('user_profiles').select('email, full_name').eq('id', userId).single();
      if (!user) return JSON.stringify({ error: `User ${userId} not found` });
      const personalizedBody = emailBody.replace(/\{\{name\}\}/g, user.full_name || 'there');
      let res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: 'CourtCraft Advocate <noreply@courtcraftadvocate.com>', to: [user.email], subject: emailSubject, html: personalizedBody }),
      });
      const data = await res.json();
      if (!res.ok) return JSON.stringify({ error: `Email failed: ${JSON.stringify(data)}` });
      return JSON.stringify({ success: true, emailId: (data as { id?: string }).id, to: user.email, subject: emailSubject, sentAt: new Date().toISOString() });
    }

    return JSON.stringify({ error: `Unknown action: ${action}` });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

// ─── NEW: Competitor Intelligence Monitor ─────────────────────────────────────

async function toolCompetitorIntelligence(focus?: string): Promise<string> {
  const apiKey = perplexityApiKey();
  if (!apiKey) return JSON.stringify({ error: 'Perplexity is integrated, but PERPLEXITY_API_KEY / NEXT_PUBLIC_PERPLEXITY_API_KEY is not set — required for competitor intelligence' });
  const topics = focus
    ? [focus]
    : [
        'UK legal tech startups family law litigants in person 2024 2025',
        'UK family court self-representation apps tools platforms',
        'McKenzie Friend services UK online platforms pricing',
        'UK legal aid alternatives family court technology',
        'CourtCraft competitor legal document builder UK family court',
      ];
  const results: Array<{ topic: string; findings: string; citations: string[] }> = [];
  for (const topic of topics.slice(0, 4)) {
    try {
      let res = await fetch('https://api.perplexity.ai/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'sonar-pro',
          messages: [
            { role: 'system', content: 'You are a competitive intelligence analyst for a UK legal tech startup. Research the competitive landscape thoroughly. Focus on: new entrants, pricing changes, feature announcements, user reviews, funding rounds, and market positioning. Be specific with names, prices, and dates.' },
            { role: 'user', content: `Research: ${topic}. What are the latest developments? Who are the key players? What are their pricing models and key features? Any recent news or changes?` },
          ],
          max_tokens: 2048,
          temperature: 0.1,
          search_recency_filter: 'week',
          return_citations: true,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        results.push({
          topic,
          findings: (data as { choices?: Array<{ message?: { content?: string } }> })?.choices?.[0]?.message?.content || '',
          citations: (data as { citations?: string[] })?.citations ?? [],
        });
      }
    } catch { /* continue */ }
  }
  return JSON.stringify({
    success: true,
    mode: 'competitor_intelligence',
    topicsResearched: results.length,
    results,
    summary: `Competitor intelligence scan complete. ${results.length} topic areas researched. Review findings for new entrants, pricing changes, and feature gaps.`,
    researchedAt: new Date().toISOString(),
    nextScanRecommended: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  });
}

// ─── NEW: Automated Platform Health Report ────────────────────────────────────

async function toolGeneratePlatformHealthReport(period: 'daily' | 'weekly' = 'daily'): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const days = period === 'weekly' ? 7 : 1;
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
    const prevSince = new Date(Date.now() - days * 2 * 24 * 60 * 60 * 1000).toISOString();

    const [
      newUsers, prevNewUsers,
      newSubs, prevNewSubs,
      cancelledSubs,
      newCases,
      aiInteractions, prevAiInteractions,
      newFilings,
      totalActive,
      totalTrialing,
    ] = await Promise.all([
      supabase.from('user_profiles').select('*', { count: 'exact', head: true }).gte('created_at', since),
      supabase.from('user_profiles').select('*', { count: 'exact', head: true }).gte('created_at', prevSince).lt('created_at', since),
      supabase.from('subscriptions').select('*', { count: 'exact', head: true }).eq('status', 'active').gte('created_at', since),
      supabase.from('subscriptions').select('*', { count: 'exact', head: true }).eq('status', 'active').gte('created_at', prevSince).lt('created_at', since),
      supabase.from('subscriptions').select('*', { count: 'exact', head: true }).in('status', ['cancelled', 'canceled']).gte('updated_at', since),
      supabase.from('cases').select('*', { count: 'exact', head: true }).gte('created_at', since),
      supabase.from('ai_engagement_metrics').select('*', { count: 'exact', head: true }).gte('created_at', since),
      supabase.from('ai_engagement_metrics').select('*', { count: 'exact', head: true }).gte('created_at', prevSince).lt('created_at', since),
      supabase.from('court_filings').select('*', { count: 'exact', head: true }).gte('created_at', since),
      supabase.from('subscriptions').select('*', { count: 'exact', head: true }).eq('status', 'active'),
      supabase.from('subscriptions').select('*', { count: 'exact', head: true }).eq('status', 'trialing'),
    ]);

    // Stripe health check
    let stripeStatus = 'unknown';
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (stripeKey) {
      try {
        const stripeRes = await fetch('https://api.stripe.com/v1/balance', { headers: { Authorization: `Bearer ${stripeKey}` } });
        stripeStatus = stripeRes.ok ? 'healthy' : 'degraded';
      } catch { stripeStatus = 'down'; }
    }

    // Supabase health
    let supabaseStatus = 'healthy';
    try {
      const { error } = await supabase.from('user_profiles').select('id').limit(1);
      if (error) supabaseStatus = 'degraded';
    } catch { supabaseStatus = 'down'; }

    const calcChange = (curr: number | null, prev: number | null) => {
      if (!prev || prev === 0) return curr ? `+${curr} (new)` : '0';
      const diff = (curr ?? 0) - prev;
      return diff >= 0 ? `+${diff}` : `${diff}`;
    };

    const anomalies: string[] = [];
    if ((cancelledSubs.count ?? 0) > (newSubs.count ?? 0)) anomalies.push(`⚠️ More cancellations (${cancelledSubs.count}) than new subscriptions (${newSubs.count}) this period`);
    if ((newUsers.count ?? 0) === 0 && period === 'daily') anomalies.push('⚠️ No new user signups today');
    if (stripeStatus !== 'healthy') anomalies.push(`⚠️ Stripe status: ${stripeStatus}`);
    if (supabaseStatus !== 'healthy') anomalies.push(`⚠️ Supabase status: ${supabaseStatus}`);

    return JSON.stringify({
      success: true,
      reportType: `${period}_health_report`,
      period: `Last ${days} day${days > 1 ? 's' : ''}`,
      generatedAt: new Date().toISOString(),
      growth: {
        newUsers: { count: newUsers.count, change: calcChange(newUsers.count, prevNewUsers.count) },
        newSubscriptions: { count: newSubs.count, change: calcChange(newSubs.count, prevNewSubs.count) },
        cancellations: { count: cancelledSubs.count },
        newCases: { count: newCases.count },
        aiInteractions: { count: aiInteractions.count, change: calcChange(aiInteractions.count, prevAiInteractions.count) },
        newFilings: { count: newFilings.count },
      },
      platformHealth: {
        totalActiveSubscriptions: totalActive.count,
        totalTrialSubscriptions: totalTrialing.count,
        supabase: supabaseStatus,
        stripe: stripeStatus,
      },
      anomalies,
      overallStatus: anomalies.length === 0 ? '✅ All systems normal' : `⚠️ ${anomalies.length} issue(s) detected`,
    });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

// ─── NEW: Template Gap Analysis ───────────────────────────────────────────────

async function toolTemplateGapAnalysis(): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    // Fetch recent AI conversations to find unanswered/partial questions
    const { data: conversations, error } = await supabase
      .from('ai_conversation_history')
      .select('id, created_at, metadata, user_id')
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) return JSON.stringify({ error: error.message });

    // Fetch existing templates from public templates directory
    const existingTemplates = [
      'position-statement', 'skeleton-argument', 'c7-guide', 'chronology',
      'scott-schedule', 'c100-guide', 'form-e-guide', 'witness-statement',
      'evidence-bundle-index', 'letter-before-action',
    ];

    // Analyse conversation metadata for document/template requests
    const documentRequests: Record<string, number> = {};
    const unansweredPatterns: string[] = [];
    for (const conv of conversations ?? []) {
      const meta = conv.metadata as Record<string, unknown> | null;
      if (!meta) continue;
      // Look for document request patterns in metadata
      let query = (meta.query || meta.question || meta.message || '') as string;
      const queryLower = query.toLowerCase();
      const docKeywords = [
        'template', 'form', 'document', 'letter', 'statement', 'application',
        'c1', 'c2', 'c3', 'c4', 'c7', 'c8', 'c100', 'c110', 'fl401', 'fl403',
        'n244', 'ex160', 'form e', 'position statement', 'witness statement',
        'chronology', 'schedule', 'bundle', 'skeleton', 'affidavit',
      ];
      for (const keyword of docKeywords) {
        if (queryLower.includes(keyword)) {
          documentRequests[keyword] = (documentRequests[keyword] || 0) + 1;
        }
      }
      // Flag if response indicated inability to help
      let response = (meta.response || meta.answer || '') as string;
      const responseLower = response.toLowerCase();
      if (responseLower.includes("don't have") || responseLower.includes("not available") || responseLower.includes("cannot provide") || responseLower.includes("template not found")) {
        unansweredPatterns.push(query.slice(0, 200));
      }
    }

    // Sort by frequency
    const sortedRequests = Object.entries(documentRequests)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 20);

    // Identify gaps (requested but not in existing templates)
    const gaps = sortedRequests.filter(([keyword]) =>
      !existingTemplates.some((t) => t.includes(keyword) || keyword.includes(t.replace('-', ' ')))
    );

    // Use Anthropic to generate recommendations if available
    let recommendations = '';
    const anthropicKey = process.env.ANTHROPIC_API_KEY;
    if (anthropicKey && gaps.length > 0) {
      try {
        const recRes = await anthropicFetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-api-key': anthropicKey, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify({
            model: 'claude-opus-4-5',
            max_tokens: 1024,
            messages: [{
              role: 'user',
              content: `Based on these frequently requested document types from UK family court litigants in person: ${gaps.map(([k, v]) => `${k} (${v} requests)`).join(', ')}\n\nAnd these existing templates: ${existingTemplates.join(', ')}\n\nRecommend the top 5 new templates to build next, in priority order. For each: template name, why it's needed, key sections to include. Be concise.`,
            }],
          }),
        });
        const recData = await recRes.json();
        recommendations = (recData as { content?: Array<{ type: string; text?: string }> })?.content?.find((b) => b.type === 'text')?.text || '';
      } catch { /* continue without recommendations */ }
    }

    return JSON.stringify({
      success: true,
      analysedConversations: conversations?.length ?? 0,
      existingTemplates,
      topDocumentRequests: sortedRequests,
      identifiedGaps: gaps,
      unansweredQuestionsCount: unansweredPatterns.length,
      unansweredSamples: unansweredPatterns.slice(0, 5),
      aiRecommendations: recommendations || 'Run with ANTHROPIC_API_KEY configured for AI-powered recommendations.',
      analysedAt: new Date().toISOString(),
    });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

// ─── BUILD & SOLVE Tool implementations ──────────────────────────────────────

const PROJECT_ROOT = process.cwd();

function safePath(relativePath: string): string | null {
  const resolved = path.resolve(PROJECT_ROOT, relativePath);
  if (!resolved.startsWith(PROJECT_ROOT)) return null;
  return resolved;
}

async function toolListSourceFiles(directory = 'src', pattern?: string): Promise<string> {
  try {
    const dirPath = safePath(directory);
    if (!dirPath) return JSON.stringify({ error: 'Invalid directory path' });
    const results: string[] = [];
    function walk(dir: string, depth = 0) {
      if (depth > 6) return;
      let entries: fs.Dirent[];
      try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        const relPath = path.relative(PROJECT_ROOT, fullPath);
        if (entry.isDirectory()) { const skip = ['node_modules', '.next', '.git', 'dist', 'build', '.turbo']; if (!skip.includes(entry.name)) walk(fullPath, depth + 1); }
        else { if (!pattern || relPath.includes(pattern) || entry.name.includes(pattern)) results.push(relPath); }
      }
    }
    walk(dirPath);
    return JSON.stringify({ directory, pattern: pattern || null, files: results, count: results.length });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolReadSourceFile(filePath: string, startLine?: number, endLine?: number): Promise<string> {
  try {
    const absPath = safePath(filePath);
    if (!absPath) return JSON.stringify({ error: 'Invalid or unsafe file path' });
    const blocked = ['.env', '.env.local', '.env.production', 'package-lock.json'];
    const basename = path.basename(filePath);
    if (blocked.includes(basename) && !filePath.includes('example')) return JSON.stringify({ error: `Reading "${basename}" is blocked for security.` });
    if (!fs.existsSync(absPath)) return JSON.stringify({ error: `File not found: ${filePath}` });
    const content = fs.readFileSync(absPath, 'utf-8');
    let lines = content.split('\n');
    const totalLines = lines.length;
    const start = startLine ? Math.max(0, startLine - 1) : 0;
    const end = endLine ? Math.min(endLine, totalLines) : totalLines;
    return JSON.stringify({ filePath, totalLines, returnedLines: { from: start + 1, to: end }, content: lines.slice(start, end).join('\n') });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolWriteSourceFile(filePath: string, content: string, mode: 'overwrite' | 'append' | 'patch', patchTarget?: string, patchReplacement?: string): Promise<string> {
  try {
    const absPath = safePath(filePath);
    if (!absPath) return JSON.stringify({ error: 'Invalid or unsafe file path' });
    const blocked = ['.env', '.env.local', '.env.production', 'package-lock.json'];
    const basename = path.basename(filePath);
    if (blocked.includes(basename)) return JSON.stringify({ error: `Writing to "${basename}" is blocked.` });
    const rel = path.relative(PROJECT_ROOT, absPath);
    if (!rel.startsWith('src/') && !rel.startsWith('supabase/')) return JSON.stringify({ error: `Can only write files within src/ or supabase/ directories.` });
    const dir = path.dirname(absPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    let finalContent = content;
    if (mode === 'patch') {
      if (!patchTarget || patchReplacement === undefined) return JSON.stringify({ error: 'patch mode requires patchTarget and patchReplacement' });
      if (!fs.existsSync(absPath)) return JSON.stringify({ error: `Cannot patch non-existent file: ${filePath}` });
      const existing = fs.readFileSync(absPath, 'utf-8');
      if (!existing.includes(patchTarget)) return JSON.stringify({ error: `patchTarget not found in file.` });
      finalContent = existing.replace(patchTarget, patchReplacement);
    } else if (mode === 'append') {
      if (fs.existsSync(absPath)) { const existing = fs.readFileSync(absPath, 'utf-8'); finalContent = existing + '\n' + content; }
    }
    const existed = fs.existsSync(absPath);
    fs.writeFileSync(absPath, finalContent, 'utf-8');
    return JSON.stringify({ success: true, filePath, mode, action: existed ? 'updated' : 'created', lines: finalContent.split('\n').length, writtenAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolReadEdgeFunction(functionSlug: string): Promise<string> {
  try {
    const funcPath = safePath(`supabase/functions/${functionSlug}/index.ts`);
    if (!funcPath) return JSON.stringify({ error: 'Invalid function slug' });
    if (!fs.existsSync(funcPath)) {
      const funcsDir = safePath('supabase/functions');
      if (funcsDir && fs.existsSync(funcsDir)) { const available = fs.readdirSync(funcsDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name); return JSON.stringify({ error: `Function "${functionSlug}" not found.`, availableFunctions: available }); }
      return JSON.stringify({ error: `Function "${functionSlug}" not found.` });
    }
    const content = fs.readFileSync(funcPath, 'utf-8');
    return JSON.stringify({ functionSlug, filePath: `supabase/functions/${functionSlug}/index.ts`, lines: content.split('\n').length, content });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolWriteEdgeFunction(functionSlug: string, content: string): Promise<string> {
  try {
    if (!/^[a-z0-9-]+$/.test(functionSlug)) return JSON.stringify({ error: 'Invalid function slug.' });
    const funcDir = safePath(`supabase/functions/${functionSlug}`);
    const funcPath = safePath(`supabase/functions/${functionSlug}/index.ts`);
    if (!funcDir || !funcPath) return JSON.stringify({ error: 'Invalid function slug' });
    if (!fs.existsSync(funcDir)) fs.mkdirSync(funcDir, { recursive: true });
    const existed = fs.existsSync(funcPath);
    fs.writeFileSync(funcPath, content, 'utf-8');
    return JSON.stringify({ success: true, functionSlug, filePath: `supabase/functions/${functionSlug}/index.ts`, action: existed ? 'updated' : 'created', lines: content.split('\n').length, writtenAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolListEdgeFunctions(): Promise<string> {
  try {
    const funcsDir = safePath('supabase/functions');
    if (!funcsDir || !fs.existsSync(funcsDir)) return JSON.stringify({ error: 'supabase/functions directory not found' });
    const functions = fs.readdirSync(funcsDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => {
      const indexPath = path.join(funcsDir, e.name, 'index.ts');
      let lines = 0;
      try { lines = fs.readFileSync(indexPath, 'utf-8').split('\n').length; } catch { /* ignore */ }
      return { slug: e.name, lines };
    });
    return JSON.stringify({ functions, count: functions.length });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolListMigrations(): Promise<string> {
  try {
    const migrationsDir = safePath('supabase/migrations');
    if (!migrationsDir || !fs.existsSync(migrationsDir)) return JSON.stringify({ error: 'supabase/migrations directory not found' });
    const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort().map((f) => {
      const fullPath = path.join(migrationsDir, f);
      let lines = 0;
      try { lines = fs.readFileSync(fullPath, 'utf-8').split('\n').length; } catch { /* ignore */ }
      return { filename: f, lines };
    });
    return JSON.stringify({ migrations: files, count: files.length });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolRunSQL(sql: string, description?: string): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const { data, error } = await supabase.rpc('exec_sql', { query: sql });
    if (error) return JSON.stringify({ error: error.message, description });
    return JSON.stringify({ success: true, result: data, description, executedAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolCreateMigration(name: string, sql: string): Promise<string> {
  try {
    if (!/^[a-z0-9_]+$/.test(name)) return JSON.stringify({ error: 'Invalid migration name. Use lowercase letters, numbers, and underscores only.' });
    const migrationsDir = safePath('supabase/migrations');
    if (!migrationsDir) return JSON.stringify({ error: 'Invalid migrations directory' });
    if (!fs.existsSync(migrationsDir)) fs.mkdirSync(migrationsDir, { recursive: true });
    const timestamp = new Date().toISOString().replace(/[-T:\.Z]/g, '').slice(0, 14);
    const filename = `${timestamp}_${name}.sql`;
    const filePath = path.join(migrationsDir, filename);
    fs.writeFileSync(filePath, sql, 'utf-8');
    const execResult = await toolRunSQL(sql, `Migration: ${name}`);
    return JSON.stringify({ success: true, filename, filePath: `supabase/migrations/${filename}`, executionResult: JSON.parse(execResult), createdAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolReadMigration(filename: string): Promise<string> {
  try {
    const filePath = safePath(`supabase/migrations/${filename}`);
    if (!filePath) return JSON.stringify({ error: 'Invalid filename' });
    if (!filename.endsWith('.sql')) return JSON.stringify({ error: 'Only .sql files can be read' });
    if (!fs.existsSync(filePath)) return JSON.stringify({ error: `Migration file not found: ${filename}` });
    const content = fs.readFileSync(filePath, 'utf-8');
    return JSON.stringify({ filename, lines: content.split('\n').length, content });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolExecuteRPC(functionName: string, params: Record<string, unknown>): Promise<string> {
  const ALLOWED_RPCS = ['exec_sql', 'get_user_stats', 'get_platform_metrics', 'cleanup_expired_codes', 'update_trial_status'];
  if (!ALLOWED_RPCS.includes(functionName)) return JSON.stringify({ error: `RPC function "${functionName}" is not in the allowed list.` });
  try {
    const supabase = getAdminSupabase();
    const { data, error } = await supabase.rpc(functionName, params);
    if (error) return JSON.stringify({ error: error.message });
    return JSON.stringify({ success: true, result: data, executedAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolInspectTableSchema(tableName: string): Promise<string> {
  const ALLOWED_TABLES = [
    'user_profiles', 'subscriptions', 'cases', 'mckenzie_sessions', 'ai_engagement_metrics',
    'ai_conversation_history', 'court_filings', 'case_intake', 'court_date_reminders',
    'file_uploads', 'gdpr_requests', 'email_verification_codes', 'child_contacts',
    'insight_schedules', 'conversation_sessions', 'admin_settings', 'blog_articles',
  ];
  if (!ALLOWED_TABLES.includes(tableName)) return JSON.stringify({ error: `Table "${tableName}" is not accessible.` });
  try {
    const supabase = getAdminSupabase();
    const { data, error } = await supabase.rpc('exec_sql', { query: `SELECT column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_schema = 'public' AND table_name = '${tableName}' ORDER BY ordinal_position;` });
    if (error) {
      const { data: sample } = await supabase.from(tableName).select('*').limit(1);
      if (sample && sample.length > 0) { const columns = Object.keys(sample[0]).map((k) => ({ column_name: k, data_type: typeof sample[0][k] })); return JSON.stringify({ tableName, columns, source: 'inferred_from_sample' }); }
      return JSON.stringify({ error: error.message });
    }
    return JSON.stringify({ tableName, columns: data });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolCheckBuildErrors(): Promise<string> {
  try {
    const results: Record<string, unknown> = {};
    const nextDir = safePath('.next');
    results.buildDirectoryExists = nextDir ? fs.existsSync(nextDir) : false;
    const pkgPath = safePath('package.json');
    if (pkgPath && fs.existsSync(pkgPath)) {
      try { const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8')); results.nextVersion = pkg.dependencies?.next || 'unknown'; results.reactVersion = pkg.dependencies?.react || 'unknown'; } catch { /* ignore */ }
    }
    results.checkedAt = new Date().toISOString();
    results.note = 'Static scan complete. Run `next build` for full TypeScript compilation.';
    return JSON.stringify(results);
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

async function toolDeleteSourceFile(filePath: string): Promise<string> {
  try {
    const absPath = safePath(filePath);
    if (!absPath) return JSON.stringify({ error: 'Invalid or unsafe file path' });
    const rel = path.relative(PROJECT_ROOT, absPath);
    if (!rel.startsWith('src/') && !rel.startsWith('supabase/')) return JSON.stringify({ error: `Can only delete files within src/ or supabase/ directories.` });
    const blocked = ['layout.tsx', 'page.tsx', 'route.ts', 'middleware.ts'];
    const basename = path.basename(filePath);
    if (blocked.includes(basename) && filePath.includes('app/')) return JSON.stringify({ error: `Deleting "${basename}" in app/ is blocked.` });
    if (!fs.existsSync(absPath)) return JSON.stringify({ error: `File not found: ${filePath}` });
    fs.unlinkSync(absPath);
    return JSON.stringify({ success: true, filePath, action: 'deleted', deletedAt: new Date().toISOString() });
  } catch (e: unknown) { return JSON.stringify({ error: (e as Error).message }); }
}

// ─── Compliance Log ───────────────────────────────────────────────────────────

const COMPLIANCE_TOOLS = new Set([
  'send_email', 'bulk_email_users', 'user_journey_coaching',
  'deactivate_user', 'reactivate_user',
  'update_subscription_status', 'stripe_cancel_subscription', 'stripe_issue_refund',
  'update_database_record', 'insert_database_record',
  'update_case_status', 'bulk_update_case_status',
  'publish_blog_article', 'save_blog_draft', 'content_intelligence',
  'write_source_file', 'delete_source_file', 'write_edge_function', 'create_migration', 'run_sql',
  'upsert_admin_setting',
]);

interface ComplianceLogEntry {
  id: string;
  timestamp: string;
  tool_name: string;
  category: string;
  args_summary: string;
  result_summary: string;
  session_id?: string;
}

const complianceLog: ComplianceLogEntry[] = [];

function categoriseTool(toolName: string): string {
  if (['send_email', 'bulk_email_users', 'user_journey_coaching'].includes(toolName)) return 'email';
  if (['deactivate_user', 'reactivate_user'].includes(toolName)) return 'user_flag';
  if (['update_subscription_status', 'stripe_cancel_subscription', 'stripe_issue_refund'].includes(toolName)) return 'subscription';
  if (['publish_blog_article', 'save_blog_draft', 'content_intelligence'].includes(toolName)) return 'template';
  if (['write_source_file', 'delete_source_file', 'write_edge_function', 'create_migration', 'run_sql'].includes(toolName)) return 'code_change';
  if (['update_database_record', 'insert_database_record', 'update_case_status', 'bulk_update_case_status', 'upsert_admin_setting'].includes(toolName)) return 'database';
  return 'other';
}

async function writeComplianceLog(toolName: string, args: Record<string, unknown>, result: string, sessionId?: string): Promise<void> {
  const entry: ComplianceLogEntry = {
    id: `cl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    tool_name: toolName,
    category: categoriseTool(toolName),
    args_summary: JSON.stringify(args).slice(0, 500),
    result_summary: result.slice(0, 500),
    session_id: sessionId,
  };
  complianceLog.push(entry);
  // Keep only last 1000 entries in memory
  if (complianceLog.length > 1000) complianceLog.splice(0, complianceLog.length - 1000);
}

async function toolGetComplianceLog(limit = 50, category?: string, toolName?: string, since?: string): Promise<string> {
  let entries = [...complianceLog].reverse();
  if (category) entries = entries.filter((e) => e.category === category);
  if (toolName) entries = entries.filter((e) => e.tool_name === toolName);
  if (since) { const sinceDate = new Date(since).getTime(); entries = entries.filter((e) => new Date(e.timestamp).getTime() >= sinceDate); }
  entries = entries.slice(0, Math.min(limit, 200));
  return JSON.stringify({ entries, total: entries.length, retrievedAt: new Date().toISOString() });
}

// ─── Large Task Capability 1: Task Decomposition Engine ──────────────────────

async function toolDecomposeTask(taskDescription: string, sessionId: string): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    // Use Claude to plan the task into sub-steps
    const planningPrompt = `You are a task planning engine. Break the following task into clear, sequential sub-steps that can each be executed independently.

Task: ${taskDescription}

Respond with a JSON object in this exact format:
{
  "title": "Short task title",
  "description": "What this task achieves",
  "steps": [
    { "index": 0, "title": "Step title", "description": "What this step does", "tool_hint": "suggested tool name or null" },
    ...
  ]
}

Keep steps atomic (one action each). Maximum 10 steps. Respond ONLY with valid JSON.`;

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return JSON.stringify({ error: 'ANTHROPIC_API_KEY not configured' });

    let res = await anthropicFetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: 'claude-opus-4-5',
        max_tokens: 2000,
        messages: [{ role: 'user', content: planningPrompt }],
      }),
    });
    const data = await res.json() as { content?: Array<{ type: string; text?: string }> };
    const rawText = data.content?.find((b) => b.type === 'text')?.text ?? '{}';
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return JSON.stringify({ error: 'Failed to parse task plan from AI response' });
    const plan = JSON.parse(jsonMatch[0]) as { title: string; description: string; steps: Array<{ index: number; title: string; description: string; tool_hint: string | null }> };

    // Persist to Supabase
    const { data: job, error } = await supabase
      .from('agent_task_jobs')
      .insert({
        session_id: sessionId,
        title: plan.title || taskDescription.slice(0, 100),
        description: plan.description || taskDescription,
        status: 'planning',
        total_steps: plan.steps?.length ?? 0,
        completed_steps: 0,
        steps: plan.steps ?? [],
        current_step_label: plan.steps?.[0]?.title ?? 'Starting…',
      })
      .select('id')
      .single();

    if (error) return JSON.stringify({ error: error.message });

    return JSON.stringify({
      success: true,
      task_id: job.id,
      title: plan.title,
      description: plan.description,
      total_steps: plan.steps?.length ?? 0,
      steps: plan.steps,
      message: `Task decomposed into ${plan.steps?.length ?? 0} steps. Use update_task_progress to track execution.`,
    });
  } catch (e: unknown) {
    return JSON.stringify({ error: (e as Error).message });
  }
}

// ─── Large Task Capability 2: Background Processing + Progress Tracking ───────

async function toolUpdateTaskProgress(taskId: string, completedSteps: number, currentStepLabel: string, status?: string): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const updates: Record<string, unknown> = {
      completed_steps: completedSteps,
      current_step_label: currentStepLabel,
      updated_at: new Date().toISOString(),
    };
    if (status) updates.status = status;

    const { error } = await supabase
      .from('agent_task_jobs')
      .update(updates)
      .eq('id', taskId);

    if (error) return JSON.stringify({ error: error.message });
    return JSON.stringify({ success: true, task_id: taskId, completed_steps: completedSteps, current_step_label: currentStepLabel, status: status || 'running' });
  } catch (e: unknown) {
    return JSON.stringify({ error: (e as Error).message });
  }
}

async function toolGetTaskStatus(taskId?: string, sessionId?: string): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    let query = supabase.from('agent_task_jobs').select('*');
    if (taskId) {
      query = query.eq('id', taskId) as typeof query;
    } else if (sessionId) {
      query = query.eq('session_id', sessionId).order('created_at', { ascending: false }).limit(10) as typeof query;
    } else {
      query = query.order('created_at', { ascending: false }).limit(10) as typeof query;
    }
    const { data, error } = await query;
    if (error) return JSON.stringify({ error: error.message });
    return JSON.stringify({ tasks: data, count: data?.length ?? 0, retrievedAt: new Date().toISOString() });
  } catch (e: unknown) {
    return JSON.stringify({ error: (e as Error).message });
  }
}

async function toolCompleteTask(taskId: string, result: string): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const { data: job } = await supabase.from('agent_task_jobs').select('total_steps').eq('id', taskId).single();
    const { error } = await supabase
      .from('agent_task_jobs')
      .update({
        status: 'completed',
        completed_steps: job?.total_steps ?? 0,
        current_step_label: 'Completed',
        result: result.slice(0, 10000),
        updated_at: new Date().toISOString(),
      })
      .eq('id', taskId);
    if (error) return JSON.stringify({ error: error.message });
    return JSON.stringify({ success: true, task_id: taskId, status: 'completed' });
  } catch (e: unknown) {
    return JSON.stringify({ error: (e as Error).message });
  }
}

// ─── Large Task Capability 3: Extended Context Window Management ──────────────

async function toolCompressContext(messages: Array<{ role: string; content: string }>, targetTokenBudget = 50000): Promise<string> {
  try {
    // Estimate tokens (rough: 1 token ≈ 4 chars)
    const totalChars = messages.reduce((sum, m) => sum + (typeof m.content === 'string' ? m.content.length : 0), 0);
    const estimatedTokens = Math.ceil(totalChars / 4);

    if (estimatedTokens <= targetTokenBudget) {
      return JSON.stringify({ compressed: false, estimatedTokens, message: 'Context within budget — no compression needed.' });
    }

    // Keep last 4 messages verbatim (most recent context)
    const recentMessages = messages.slice(-4);
    const olderMessages = messages.slice(0, -4);

    if (olderMessages.length === 0) {
      return JSON.stringify({ compressed: false, estimatedTokens, message: 'Not enough messages to compress.' });
    }

    // Summarise older messages with Claude
    const summaryPrompt = `Summarise the following conversation history into a compact context summary. Preserve all key facts, decisions, data points, and action outcomes. Be concise but complete.

Conversation to summarise:
${olderMessages.map((m) => `[${m.role.toUpperCase()}]: ${typeof m.content === 'string' ? m.content.slice(0, 2000) : '[complex content]'}`).join('\n\n')}

Respond with a single paragraph summary that captures all important context.`;

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return JSON.stringify({ error: 'ANTHROPIC_API_KEY not configured' });

    let res = await anthropicFetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: 'claude-haiku-4-5',
        max_tokens: 1000,
        messages: [{ role: 'user', content: summaryPrompt }],
      }),
    });
    const data = await res.json() as { content?: Array<{ type: string; text?: string }> };
    const summary = data.content?.find((b) => b.type === 'text')?.text ?? 'Previous conversation context summarised.';

    const compressedMessages = [
      { role: 'user', content: `[CONTEXT SUMMARY — ${olderMessages.length} earlier messages compressed]\n${summary}` },
      { role: 'assistant', content: 'Understood. I have the context summary and will continue from here.' },
      ...recentMessages,
    ];

    const newChars = compressedMessages.reduce((sum, m) => sum + m.content.length, 0);
    const newTokens = Math.ceil(newChars / 4);

    return JSON.stringify({
      compressed: true,
      originalMessages: messages.length,
      compressedMessages: compressedMessages.length,
      originalTokenEstimate: estimatedTokens,
      newTokenEstimate: newTokens,
      tokensSaved: estimatedTokens - newTokens,
      summary,
      compressedHistory: compressedMessages,
    });
  } catch (e: unknown) {
    return JSON.stringify({ error: (e as Error).message });
  }
}

async function toolEstimateContextTokens(messages: Array<{ role: string; content: string }>): Promise<string> {
  const totalChars = messages.reduce((sum, m) => sum + (typeof m.content === 'string' ? m.content.length : JSON.stringify(m.content).length), 0);
  const estimatedTokens = Math.ceil(totalChars / 4);
  const contextLimit = 200000; // Claude's context window
  const usagePercent = Math.round((estimatedTokens / contextLimit) * 100);
  return JSON.stringify({
    messageCount: messages.length,
    estimatedTokens,
    contextLimit,
    usagePercent,
    status: usagePercent > 80 ? 'critical' : usagePercent > 60 ? 'warning' : 'healthy',
    recommendation: usagePercent > 60 ? 'Consider using compress_context to free up space.' : 'Context usage is healthy.',
  });
}

// ─── Large Task Capability 4: Multi-Agent Orchestration ──────────────────────

async function toolOrchestrate(task: string, agents: string[], sessionId: string): Promise<string> {
  try {
    const results: Record<string, string> = {};
    const agentSet = new Set(agents.map((a) => a.toLowerCase()));

    // Research Agent (Perplexity)
    if (agentSet.has('research') || agentSet.has('perplexity')) {
      const researchResult = await toolPerplexityResearch(task, 'general');
      results.research_agent = researchResult;
    }

    // Legal Reasoning Agent (Claude at max tokens)
    if (agentSet.has('legal') || agentSet.has('claude')) {
      const apiKey = process.env.ANTHROPIC_API_KEY;
      if (apiKey) {
        let res = await anthropicFetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify({
            model: 'claude-opus-4-5',
            max_tokens: 8000,
            system: 'You are a UK family law legal reasoning specialist. Provide deep, nuanced legal analysis with citations to relevant legislation and case law.',
            messages: [{ role: 'user', content: task }],
          }),
        });
        const data = await res.json() as { content?: Array<{ type: string; text?: string }> };
        results.legal_agent = data.content?.find((b) => b.type === 'text')?.text ?? 'Legal analysis unavailable.';
      }
    }

    // Document Agent (GPT-4o for structure)
    if (agentSet.has('document') || agentSet.has('gpt4o') || agentSet.has('structure')) {
      const docResult = await toolGPT4oComplete(
        `Structure the following task output into a well-formatted document with clear sections, headings, and actionable items:\n\n${task}`,
        'You are a document structuring specialist. Create clear, professional documents with proper headings, bullet points, and numbered lists.',
        4000
      );
      results.document_agent = docResult;
    }

    // Data Agent (GPT-4o for analysis)
    if (agentSet.has('data') || agentSet.has('analysis')) {
      const dataResult = await toolGPT4oComplete(
        `Analyse the following and extract key data points, metrics, and statistics in a structured JSON format:\n\n${task}`,
        'You are a data analysis specialist. Extract and structure data points clearly.',
        2000
      );
      results.data_agent = dataResult;
    }

    // Save orchestration result to task memory
    const supabase = getAdminSupabase();
    await supabase.from('agent_task_memory').insert({
      session_id: sessionId,
      memory_type: 'checkpoint',
      key: 'orchestration_result',
      content: JSON.stringify(results).slice(0, 10000),
      token_estimate: Math.ceil(JSON.stringify(results).length / 4),
    });

    return JSON.stringify({
      success: true,
      agents_used: Object.keys(results),
      results,
      message: `Multi-agent orchestration complete. ${Object.keys(results).length} agents contributed.`,
    });
  } catch (e: unknown) {
    return JSON.stringify({ error: (e as Error).message });
  }
}

// ─── Large Task Capability 5: Persistent Task Memory ─────────────────────────

async function toolSaveTaskMemory(sessionId: string, key: string, content: string, memoryType: 'context' | 'checkpoint' | 'summary' | 'fact' = 'context', taskId?: string): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const { error } = await supabase.from('agent_task_memory').insert({
      session_id: sessionId,
      task_id: taskId || null,
      memory_type: memoryType,
      key,
      content: content.slice(0, 10000),
      token_estimate: Math.ceil(content.length / 4),
    });
    if (error) return JSON.stringify({ error: error.message });
    return JSON.stringify({ success: true, key, memory_type: memoryType, savedAt: new Date().toISOString() });
  } catch (e: unknown) {
    return JSON.stringify({ error: (e as Error).message });
  }
}

async function toolLoadTaskMemory(sessionId: string, memoryType?: string, taskId?: string, limit = 20): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    let query = supabase.from('agent_task_memory').select('*').eq('session_id', sessionId).order('created_at', { ascending: false }).limit(limit);
    if (memoryType) query = query.eq('memory_type', memoryType) as typeof query;
    if (taskId) query = query.eq('task_id', taskId) as typeof query;
    const { data, error } = await query;
    if (error) return JSON.stringify({ error: error.message });
    const totalTokens = (data ?? []).reduce((sum, m) => sum + (m.token_estimate ?? 0), 0);
    return JSON.stringify({ memories: data, count: data?.length ?? 0, totalTokenEstimate: totalTokens, retrievedAt: new Date().toISOString() });
  } catch (e: unknown) {
    return JSON.stringify({ error: (e as Error).message });
  }
}

async function toolResumeTask(taskId: string): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const { data: job, error: jobError } = await supabase.from('agent_task_jobs').select('*').eq('id', taskId).single();
    if (jobError || !job) return JSON.stringify({ error: 'Task not found' });

    const { data: memories } = await supabase.from('agent_task_memory').select('*').eq('task_id', taskId).order('created_at', { ascending: true });
    const { data: checkpoints } = await supabase.from('agent_section_checkpoints').select('*').eq('task_id', taskId).order('section_index', { ascending: true });

    const completedSteps = (job.steps as Array<{ index: number; title: string; description: string }> ?? []).slice(0, job.completed_steps ?? 0);
    const remainingSteps = (job.steps as Array<{ index: number; title: string; description: string }> ?? []).slice(job.completed_steps ?? 0);

    return JSON.stringify({
      task_id: taskId,
      title: job.title,
      status: job.status,
      progress: { completed: job.completed_steps, total: job.total_steps, percent: job.total_steps > 0 ? Math.round((job.completed_steps / job.total_steps) * 100) : 0 },
      completed_steps: completedSteps,
      remaining_steps: remainingSteps,
      memories: memories ?? [],
      checkpoints: checkpoints ?? [],
      resume_from_step: job.completed_steps ?? 0,
      message: job.status === 'completed' ? 'Task already completed.' : `Resume from step ${job.completed_steps ?? 0}: "${remainingSteps[0]?.title ?? 'Unknown'}"`,
    });
  } catch (e: unknown) {
    return JSON.stringify({ error: (e as Error).message });
  }
}

// ─── Large Task Capability 6: Streaming with Section Checkpoints ──────────────

async function toolSaveSectionCheckpoint(taskId: string, sessionId: string, sectionIndex: number, sectionTitle: string, content: string, isFinal = false): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const { error } = await supabase.from('agent_section_checkpoints').insert({
      task_id: taskId,
      session_id: sessionId,
      section_index: sectionIndex,
      section_title: sectionTitle,
      content: content.slice(0, 50000),
      is_final: isFinal,
    });
    if (error) return JSON.stringify({ error: error.message });
    return JSON.stringify({ success: true, task_id: taskId, section_index: sectionIndex, section_title: sectionTitle, is_final: isFinal, savedAt: new Date().toISOString() });
  } catch (e: unknown) {
    return JSON.stringify({ error: (e as Error).message });
  }
}

async function toolGetSectionCheckpoints(taskId: string): Promise<string> {
  try {
    const supabase = getAdminSupabase();
    const { data, error } = await supabase.from('agent_section_checkpoints').select('*').eq('task_id', taskId).order('section_index', { ascending: true });
    if (error) return JSON.stringify({ error: error.message });
    const totalContent = (data ?? []).reduce((sum, c) => sum + (c.content?.length ?? 0), 0);
    return JSON.stringify({
      task_id: taskId,
      checkpoints: data,
      count: data?.length ?? 0,
      totalContentLength: totalContent,
      completedSections: (data ?? []).filter((c) => c.is_final).length,
      retrievedAt: new Date().toISOString(),
    });
  } catch (e: unknown) {
    return JSON.stringify({ error: (e as Error).message });
  }
}

async function toolGenerateSectionedOutput(taskId: string, sessionId: string, sections: Array<{ title: string; prompt: string }>): Promise<string> {
  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return JSON.stringify({ error: 'ANTHROPIC_API_KEY not configured' });
    const supabase = getAdminSupabase();
    const results: Array<{ index: number; title: string; content: string }> = [];

    for (let i = 0; i < sections.length; i++) {
      const section = sections[i];
      // Update task progress
      await supabase.from('agent_task_jobs').update({
        current_step_label: `Generating: ${section.title}`,
        updated_at: new Date().toISOString(),
      }).eq('id', taskId);

      let res = await anthropicFetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({
          model: 'claude-opus-4-5',
          max_tokens: 4000,
          system: 'You are the CourtCraft Super Agent generating a section of a larger document. Be thorough and detailed.',
          messages: [{ role: 'user', content: section.prompt }],
        }),
      });
      const data = await res.json() as { content?: Array<{ type: string; text?: string }> };
      const content = data.content?.find((b) => b.type === 'text')?.text ?? `[Section ${i + 1} generation failed]`;

      // Save checkpoint
      await supabase.from('agent_section_checkpoints').insert({
        task_id: taskId,
        session_id: sessionId,
        section_index: i,
        section_title: section.title,
        content: content.slice(0, 50000),
        is_final: i === sections.length - 1,
      });

      results.push({ index: i, title: section.title, content });
    }

    // Mark task complete
    const fullOutput = results.map((r) => `## ${r.title}\n\n${r.content}`).join('\n\n---\n\n');
    await supabase.from('agent_task_jobs').update({
      status: 'completed',
      completed_steps: sections.length,
      current_step_label: 'Completed',
      result: fullOutput.slice(0, 10000),
      updated_at: new Date().toISOString(),
    }).eq('id', taskId);

    return JSON.stringify({
      success: true,
      task_id: taskId,
      sections_generated: results.length,
      sections: results.map((r) => ({ index: r.index, title: r.title, contentLength: r.content.length })),
      full_output: fullOutput,
    });
  } catch (e: unknown) {
    return JSON.stringify({ error: (e as Error).message });
  }
}

// ─── Tool execution ───────────────────────────────────────────────────────────
async function executeTool(name: string, args: Record<string, unknown>, sessionId?: string): Promise<string> {
  let result: string;
  switch (name) {
    case 'run_diagnostics': result = await toolRunDiagnostics(); break;
    case 'check_health': result = await toolCheckHealth(); break;
    case 'get_platform_stats': result = await toolGetPlatformStats(); break;
    case 'query_database': result = await toolQueryDatabase(args.table as string, args.filters as Record<string, string> | undefined, args.limit as number | undefined, args.order_by as string | undefined, args.order_desc !== false); break;
    case 'run_custom_sql': result = await toolRunCustomSQL(args.sql_query as string); break;
    case 'check_env_config': result = await toolCheckEnvConfig(); break;
    case 'get_recent_errors': result = await toolGetRecentErrors(); break;
    case 'analyze_subscriptions': result = await toolAnalyzeSubscriptions(); break;
    case 'check_email_pipeline': result = await toolCheckEmailPipeline(); break;
    case 'analyze_ai_usage': result = await toolAnalyzeAIUsage(); break;
    case 'check_stripe_health': result = await toolCheckStripeHealth(); break;
    case 'get_user_details': result = await toolGetUserDetails(args.user_id_or_email as string); break;
    case 'search_users': result = await toolSearchUsers(args.query as string, args.limit as number | undefined); break;
    case 'generate_report': result = await toolGenerateReport(args.report_type as string, args.params as Record<string, unknown> | undefined); break;
    case 'get_platform_analytics': result = await toolGetPlatformAnalytics(args.period as string | undefined); break;
    case 'get_user_cohort_analysis': result = await toolGetUserCohortAnalysis(); break;
    case 'get_admin_settings': result = await toolGetAdminSettings(); break;
    case 'get_ga_stats': result = await toolGetGAStats(args.start_date as string | undefined, args.end_date as string | undefined, args.metrics as string[] | undefined); break;
    case 'stripe_list_customers': result = await toolStripeListCustomers(args.limit as number | undefined, args.email as string | undefined); break;
    case 'stripe_get_subscription': result = await toolStripeGetSubscription(args.subscription_id as string); break;
    case 'stripe_list_payments': result = await toolStripeListPayments(args.limit as number | undefined, args.customer_id as string | undefined); break;
    case 'stripe_get_balance': result = await toolStripeGetBalance(); break;
    case 'stripe_get_revenue_analytics': result = await toolStripeGetRevenueAnalytics(); break;
    case 'openai_moderate_content': result = await toolOpenAIModerateContent(args.content as string); break;
    case 'openai_list_models': result = await toolOpenAIListModels(); break;
    case 'openai_generate_image': result = await toolOpenAIGenerateImage(args.prompt as string, args.size as '1024x1024' | '1792x1024' | '1024x1792' | undefined); break;
    case 'resend_list_domains': result = await toolResendListDomains(); break;
    case 'resend_get_email_activity': result = await toolResendGetEmailActivity(args.limit as number | undefined); break;
    case 'update_database_record': result = await toolUpdateDatabaseRecord(args.table as string, args.id as string, args.updates as Record<string, unknown>); break;
    case 'insert_database_record': result = await toolInsertDatabaseRecord(args.table as string, args.record as Record<string, unknown>); break;
    case 'send_email': result = await toolSendEmail(args.to as string, args.subject as string, args.html_body as string, args.from_name as string | undefined); break;
    case 'bulk_email_users': result = await toolBulkEmailUsers(args.filter as { status?: string; plan?: string; signedUpAfter?: string }, args.subject as string, args.html_body as string); break;
    case 'update_case_status': result = await toolUpdateCaseStatus(args.case_id as string, args.new_status as string, args.notes as string | undefined); break;
    case 'update_subscription_status': result = await toolUpdateSubscriptionStatus(args.subscription_id as string, args.new_status as string); break;
    case 'create_court_filing': result = await toolCreateCourtFiling(args.user_id as string, args.case_id as string, args.filing_type as string, args.title as string, args.due_date as string | undefined, args.notes as string | undefined); break;
    case 'create_court_date_reminder': result = await toolCreateCourtDateReminder(args.user_id as string, args.case_id as string, args.court_date as string, args.reminder_type as string, args.notes as string | undefined); break;
    case 'deactivate_user': result = await toolDeactivateUser(args.user_id as string, args.reason as string | undefined); break;
    case 'reactivate_user': result = await toolReactivateUser(args.user_id as string); break;
    case 'bulk_update_case_status': result = await toolBulkUpdateCaseStatus(args.filter as { userId?: string; currentStatus?: string }, args.new_status as string, args.notes as string | undefined); break;
    case 'stripe_cancel_subscription': result = await toolStripeCancelSubscription(args.subscription_id as string, args.at_period_end !== false); break;
    case 'stripe_issue_refund': result = await toolStripeIssueRefund(args.payment_intent_id as string, args.amount_pence as number | undefined, args.reason as string | undefined); break;
    case 'upsert_admin_setting': result = await toolUpsertAdminSetting(args.key as string, args.value as string, args.description as string | undefined); break;
    case 'plan_task': result = await toolPlanTask(args.task_description as string); break;
    // New tools
    case 'gpt4o_complete': result = await toolGPT4oComplete(args.prompt as string, args.system_prompt as string | undefined, args.max_tokens as number | undefined); break;
    case 'perplexity_research': result = await toolPerplexityResearch(args.query as string, args.focus as 'legislation' | 'case_law' | 'general' | undefined); break;
    case 'deep_research_legislation': result = await toolDeepResearchLegislation(args.topics as string[] | undefined); break;
    case 'list_blog_articles': result = await toolListBlogArticles(args.limit as number | undefined, args.status as string | undefined); break;
    case 'publish_blog_article': result = await toolPublishBlogArticle(args.title as string, args.content as string, args.excerpt as string, args.slug as string | undefined, args.tags as string[] | undefined); break;
    case 'save_blog_draft': result = await toolSaveBlogDraft(args.title as string, args.content as string, args.excerpt as string, args.slug as string | undefined, args.tags as string[] | undefined); break;
    case 'calendly_get_current_user': result = await toolCalendlyGetCurrentUser(); break;
    case 'get_calendly_scheduled_events': result = await toolGetCalendlyScheduledEvents(args.user_uri as string | undefined, args.status as string | undefined, args.count as number | undefined); break;
    case 'get_business_intelligence': result = await toolGetBusinessIntelligence(); break;
    // New capabilities
    case 'content_intelligence': result = await toolContentIntelligence(args.action as 'scan' | 'draft_update' | 'queue_review', args.article_id as string | undefined); break;
    case 'user_journey_coaching': result = await toolUserJourneyCoaching(args.action as 'identify_at_risk' | 'identify_unconverted' | 'identify_approaching_court' | 'send_coaching_email', args.user_id as string | undefined, args.email_subject as string | undefined, args.email_body as string | undefined); break;
    case 'competitor_intelligence': result = await toolCompetitorIntelligence(args.focus as string | undefined); break;
    case 'generate_platform_health_report': result = await toolGeneratePlatformHealthReport(args.period as 'daily' | 'weekly' | undefined); break;
    case 'template_gap_analysis': result = await toolTemplateGapAnalysis(); break;
    // Build & Solve
    case 'list_source_files': result = await toolListSourceFiles(args.directory as string | undefined, args.pattern as string | undefined); break;
    case 'read_source_file': result = await toolReadSourceFile(args.file_path as string, args.start_line as number | undefined, args.end_line as number | undefined); break;
    case 'write_source_file': result = await toolWriteSourceFile(args.file_path as string, args.content as string, (args.mode as 'overwrite' | 'append' | 'patch') || 'overwrite', args.patch_target as string | undefined, args.patch_replacement as string | undefined); break;
    case 'delete_source_file': result = await toolDeleteSourceFile(args.file_path as string); break;
    case 'read_edge_function': result = await toolReadEdgeFunction(args.function_slug as string); break;
    case 'write_edge_function': result = await toolWriteEdgeFunction(args.function_slug as string, args.content as string); break;
    case 'list_edge_functions': result = await toolListEdgeFunctions(); break;
    case 'run_sql': result = await toolRunSQL(args.sql as string, args.description as string | undefined); break;
    case 'create_migration': result = await toolCreateMigration(args.name as string, args.sql as string); break;
    case 'list_migrations': result = await toolListMigrations(); break;
    case 'read_migration': result = await toolReadMigration(args.filename as string); break;
    case 'execute_rpc': result = await toolExecuteRPC(args.function_name as string, args.params as Record<string, unknown>); break;
    case 'inspect_table_schema': result = await toolInspectTableSchema(args.table_name as string); break;
    case 'check_build_errors': result = await toolCheckBuildErrors(); break;
    // Compliance
    case 'get_compliance_log': result = await toolGetComplianceLog(args.limit as number | undefined, args.category as string | undefined, args.tool_name as string | undefined, args.since as string | undefined); break;
    // ─── Large Task Capabilities ───────────────────────────────────────────────
    // 1. Task Decomposition Engine
    case 'decompose_task': result = await toolDecomposeTask(args.task_description as string, sessionId || 'unknown_session'); break;
    // 2. Background Processing + Progress Tracking
    case 'update_task_progress': result = await toolUpdateTaskProgress(args.task_id as string, args.completed_steps as number, args.current_step_label as string, args.status as string | undefined); break;
    case 'get_task_status': result = await toolGetTaskStatus(args.task_id as string | undefined, args.session_id as string | undefined); break;
    case 'complete_task': result = await toolCompleteTask(args.task_id as string, args.result as string); break;
    // 3. Context Window Management
    case 'compress_context': result = await toolCompressContext(args.messages as Array<{ role: string; content: string }>, args.target_token_budget as number | undefined); break;
    case 'estimate_context_tokens': result = await toolEstimateContextTokens(args.messages as Array<{ role: string; content: string }>); break;
    // 4. Multi-Agent Orchestration
    case 'orchestrate': result = await toolOrchestrate(args.task as string, args.agents as string[], sessionId || 'unknown_session'); break;
    // 5. Persistent Task Memory
    case 'save_task_memory': result = await toolSaveTaskMemory(sessionId || 'unknown_session', args.key as string, args.content as string, args.memory_type as 'context' | 'checkpoint' | 'summary' | 'fact' | undefined, args.task_id as string | undefined); break;
    case 'load_task_memory': result = await toolLoadTaskMemory(sessionId || 'unknown_session', args.memory_type as string | undefined, args.task_id as string | undefined, args.limit as number | undefined); break;
    case 'resume_task': result = await toolResumeTask(args.task_id as string); break;
    // 6. Streaming with Section Checkpoints
    case 'save_section_checkpoint': result = await toolSaveSectionCheckpoint(args.task_id as string, sessionId || 'unknown_session', args.section_index as number, args.section_title as string, args.content as string, args.is_final as boolean | undefined); break;
    case 'get_section_checkpoints': result = await toolGetSectionCheckpoints(args.task_id as string); break;
    case 'generate_sectioned_output': result = await toolGenerateSectionedOutput(args.task_id as string, sessionId || 'unknown_session', args.sections as Array<{ title: string; prompt: string }>); break;
    default: result = JSON.stringify({ error: `Unknown tool: ${name}` });
  }

  // Write compliance log for auditable actions (non-blocking)
  if (COMPLIANCE_TOOLS.has(name)) {
    writeComplianceLog(name, args, result, sessionId).catch(() => {});
  }

  return result;
}

// ─── Tool definitions ─────────────────────────────────────────────────────────
const OAI_TOOLS = [
  { name: 'run_diagnostics', description: 'Run a comprehensive system diagnostic scan across ALL layers: environment variables, database tables, security configuration, and admin settings. Returns a health score, fault list, and detailed results.', input_schema: { type: 'object', properties: {}, required: [] } },
  { name: 'check_health', description: 'Check live health status of ALL external services: Supabase, OpenAI, Anthropic, Stripe, and Resend. Returns latency, HTTP status codes, and specific fault descriptions.', input_schema: { type: 'object', properties: {}, required: [] } },
  { name: 'get_platform_stats', description: 'Retrieve real-time platform statistics: total users, active/trialing/cancelled subscriptions, cases, McKenzie sessions, AI interactions, pending court filings, and anomaly detection.', input_schema: { type: 'object', properties: {}, required: [] } },
  { name: 'query_database', description: 'Query any Supabase database table to inspect live data. Tables include: user_profiles, subscriptions, cases, mckenzie_sessions, ai_engagement_metrics, ai_conversation_history, court_filings, case_intake, court_date_reminders, file_uploads, gdpr_requests, email_verification_codes, child_contacts, insight_schedules, conversation_sessions, admin_settings, blog_articles, outcome_tracker, finance_tracker, communications_log, agent_task_jobs, agent_task_memory, agent_section_checkpoints.', input_schema: { type: 'object', properties: { table: { type: 'string' }, filters: { type: 'object', additionalProperties: { type: 'string' } }, limit: { type: 'number' }, order_by: { type: 'string' }, order_desc: { type: 'boolean' } }, required: ['table'] } },
  { name: 'run_custom_sql', description: 'Run a custom SELECT SQL query against the Supabase database. Only SELECT statements are allowed.', input_schema: { type: 'object', properties: { sql_query: { type: 'string' } }, required: ['sql_query'] } },
  { name: 'check_env_config', description: 'Check the status of ALL environment variables — whether SET, MISSING, or PLACEHOLDER.', input_schema: { type: 'object', properties: {}, required: [] } },
  { name: 'get_recent_errors', description: 'Retrieve recent AI conversation activity and scan metadata for error patterns.', input_schema: { type: 'object', properties: {}, required: [] } },
  { name: 'analyze_subscriptions', description: 'Deep analysis of subscription health: active vs cancelled counts, expired trials, past_due subscriptions, churn indicators.', input_schema: { type: 'object', properties: {}, required: [] } },
  { name: 'check_email_pipeline', description: 'Verify the entire email delivery pipeline: Resend API key validity, domain configuration.', input_schema: { type: 'object', properties: {}, required: [] } },
  { name: 'analyze_ai_usage', description: 'Analyse AI feature usage patterns: total interactions, conversations in last 7 days, top features used.', input_schema: { type: 'object', properties: {}, required: [] } },
  { name: 'check_stripe_health', description: 'Verify Stripe payment infrastructure: validate secret key, check webhook secret, publishable key, and identify past_due subscriptions.', input_schema: { type: 'object', properties: {}, required: [] } },
  { name: 'get_user_details', description: 'Get complete details for a specific user including their profile, subscription, cases, court filings, and McKenzie sessions.', input_schema: { type: 'object', properties: { user_id_or_email: { type: 'string' } }, required: ['user_id_or_email'] } },
  { name: 'search_users', description: 'Search for users by name or email address.', input_schema: { type: 'object', properties: { query: { type: 'string' }, limit: { type: 'number' } }, required: ['query'] } },
  { name: 'generate_report', description: 'Generate a structured report. Types: "user_activity", "revenue", "case_summary", "full_platform".', input_schema: { type: 'object', properties: { report_type: { type: 'string' }, params: { type: 'object', additionalProperties: true } }, required: ['report_type'] } },
  { name: 'get_platform_analytics', description: 'Get comprehensive platform analytics for a time period.', input_schema: { type: 'object', properties: { period: { type: 'string', description: '"7d", "30d" (default), or "90d"' } }, required: [] } },
  { name: 'get_user_cohort_analysis', description: 'Analyse user cohorts by signup month with conversion rates.', input_schema: { type: 'object', properties: {}, required: [] } },
  { name: 'get_admin_settings', description: 'Retrieve all admin settings stored in the admin_settings table.', input_schema: { type: 'object', properties: {}, required: [] } },
  { name: 'get_ga_stats', description: 'Get Google Analytics 4 statistics (note: requires service account setup).', input_schema: { type: 'object', properties: { start_date: { type: 'string' }, end_date: { type: 'string' }, metrics: { type: 'array', items: { type: 'string' } } }, required: [] } },
  { name: 'stripe_list_customers', description: 'List Stripe customers directly from the Stripe API.', input_schema: { type: 'object', properties: { limit: { type: 'number' }, email: { type: 'string' } }, required: [] } },
  { name: 'stripe_get_subscription', description: 'Retrieve a specific Stripe subscription by its ID.', input_schema: { type: 'object', properties: { subscription_id: { type: 'string' } }, required: ['subscription_id'] } },
  { name: 'stripe_list_payments', description: 'List recent payment intents from Stripe.', input_schema: { type: 'object', properties: { limit: { type: 'number' }, customer_id: { type: 'string' } }, required: [] } },
  { name: 'stripe_get_balance', description: 'Get the current Stripe account balance.', input_schema: { type: 'object', properties: {}, required: [] } },
  { name: 'stripe_get_revenue_analytics', description: 'Get comprehensive Stripe revenue analytics: balance, MRR from active subscriptions, revenue from recent charges, 30-day revenue trends.', input_schema: { type: 'object', properties: {}, required: [] } },
  { name: 'openai_moderate_content', description: 'Run OpenAI content moderation on any text.', input_schema: { type: 'object', properties: { content: { type: 'string' } }, required: ['content'] } },
  { name: 'openai_list_models', description: 'List available OpenAI models to verify API access.', input_schema: { type: 'object', properties: {}, required: [] } },
  { name: 'openai_generate_image', description: 'Generate an image using DALL-E 3 via OpenAI.', input_schema: { type: 'object', properties: { prompt: { type: 'string' }, size: { type: 'string' } }, required: ['prompt'] } },
  { name: 'resend_list_domains', description: 'List all configured email domains in Resend.', input_schema: { type: 'object', properties: {}, required: [] } },
  { name: 'resend_get_email_activity', description: 'Get recent email activity from Resend.', input_schema: { type: 'object', properties: { limit: { type: 'number' } }, required: [] } },
  // Multi-model intelligence
  { name: 'gpt4o_complete', description: 'Route a task to GPT-4o for structured data extraction, classification, JSON generation, or tasks requiring precise formatting.', input_schema: { type: 'object', properties: { prompt: { type: 'string' }, system_prompt: { type: 'string' }, max_tokens: { type: 'number' } }, required: ['prompt'] } },
  { name: 'perplexity_research', description: 'Use Perplexity AI for live web research with citations. Focus options: "legislation", "case_law", "general".', input_schema: { type: 'object', properties: { query: { type: 'string' }, focus: { type: 'string' } }, required: ['query'] } },
  { name: 'deep_research_legislation', description: 'DEEP RESEARCH MODE: Monitor UK family law legislation changes, case law updates, and procedural changes using Perplexity AI.', input_schema: { type: 'object', properties: { topics: { type: 'array', items: { type: 'string' } } }, required: [] } },
  // Blog management
  { name: 'list_blog_articles', description: 'List blog articles from the database. Filter by status: "published", "draft", or omit for all.', input_schema: { type: 'object', properties: { limit: { type: 'number' }, status: { type: 'string' } }, required: [] } },
  { name: 'publish_blog_article', description: 'Publish a new blog article immediately.', input_schema: { type: 'object', properties: { title: { type: 'string' }, content: { type: 'string' }, excerpt: { type: 'string' }, slug: { type: 'string' }, tags: { type: 'array', items: { type: 'string' } } }, required: ['title', 'content', 'excerpt'] } },
  { name: 'save_blog_draft', description: 'Save a blog article as a draft (not published).', input_schema: { type: 'object', properties: { title: { type: 'string' }, content: { type: 'string' }, excerpt: { type: 'string' }, slug: { type: 'string' }, tags: { type: 'array', items: { type: 'string' } } }, required: ['title', 'content', 'excerpt'] } },
  // Calendly
  { name: 'calendly_get_current_user', description: 'Get Calendly account information.', input_schema: { type: 'object', properties: {}, required: [] } },
  { name: 'get_calendly_scheduled_events', description: 'Get Calendly scheduled events.', input_schema: { type: 'object', properties: { user_uri: { type: 'string' }, status: { type: 'string' }, count: { type: 'number' } }, required: [] } },
  // Business Intelligence
  { name: 'get_business_intelligence', description: 'Get comprehensive business intelligence with period-over-period comparisons.', input_schema: { type: 'object', properties: {}, required: [] } },
  // Autonomous capabilities
  { name: 'content_intelligence', description: 'Content Intelligence: Auto-detect outdated blog articles and draft updated versions. Actions: "scan", "draft_update", "queue_review".', input_schema: { type: 'object', properties: { action: { type: 'string' }, article_id: { type: 'string' } }, required: ['action'] } },
  { name: 'user_journey_coaching', description: 'User Journey Coaching: Monitor user behaviour and identify users who need personalised outreach. Actions: "identify_at_risk", "identify_unconverted", "identify_approaching_court", "send_coaching_email".', input_schema: { type: 'object', properties: { action: { type: 'string' }, user_id: { type: 'string' }, email_subject: { type: 'string' }, email_body: { type: 'string' } }, required: ['action'] } },
  { name: 'competitor_intelligence', description: 'Competitor Intelligence Monitor: Weekly Perplexity-powered scans of the UK legal tech landscape.', input_schema: { type: 'object', properties: { focus: { type: 'string' } }, required: [] } },
  { name: 'generate_platform_health_report', description: 'Generate an automated platform health report (daily or weekly).', input_schema: { type: 'object', properties: { period: { type: 'string' } }, required: [] } },
  { name: 'template_gap_analysis', description: 'Template Gap Analysis: Analyses AI Agent conversation history to identify missing document templates.', input_schema: { type: 'object', properties: {}, required: [] } },
  // Action tools
  { name: 'update_database_record', description: 'Update a specific record in a writable database table.', input_schema: { type: 'object', properties: { table: { type: 'string' }, id: { type: 'string' }, updates: { type: 'object', additionalProperties: true } }, required: ['table', 'id', 'updates'] } },
  { name: 'insert_database_record', description: 'Insert a new record into an allowed database table.', input_schema: { type: 'object', properties: { table: { type: 'string' }, record: { type: 'object', additionalProperties: true } }, required: ['table', 'record'] } },
  { name: 'send_email', description: 'Send a transactional email to a specific address via Resend.', input_schema: { type: 'object', properties: { to: { type: 'string' }, subject: { type: 'string' }, html_body: { type: 'string' }, from_name: { type: 'string' } }, required: ['to', 'subject', 'html_body'] } },
  { name: 'bulk_email_users', description: 'Send an email campaign to multiple users filtered by subscription status, plan, or signup date.', input_schema: { type: 'object', properties: { filter: { type: 'object', properties: { status: { type: 'string' }, plan: { type: 'string' }, signedUpAfter: { type: 'string' } } }, subject: { type: 'string' }, html_body: { type: 'string' } }, required: ['filter', 'subject', 'html_body'] } },
  { name: 'update_case_status', description: 'Update the status of a specific case.', input_schema: { type: 'object', properties: { case_id: { type: 'string' }, new_status: { type: 'string' }, notes: { type: 'string' } }, required: ['case_id', 'new_status'] } },
  { name: 'update_subscription_status', description: 'Update the status of a subscription record in the database.', input_schema: { type: 'object', properties: { subscription_id: { type: 'string' }, new_status: { type: 'string' } }, required: ['subscription_id', 'new_status'] } },
  { name: 'create_court_filing', description: 'Create a new court filing record for a user and case.', input_schema: { type: 'object', properties: { user_id: { type: 'string' }, case_id: { type: 'string' }, filing_type: { type: 'string' }, title: { type: 'string' }, due_date: { type: 'string' }, notes: { type: 'string' } }, required: ['user_id', 'case_id', 'filing_type', 'title'] } },
  { name: 'create_court_date_reminder', description: 'Create a court date reminder for a user.', input_schema: { type: 'object', properties: { user_id: { type: 'string' }, case_id: { type: 'string' }, court_date: { type: 'string' }, reminder_type: { type: 'string' }, notes: { type: 'string' } }, required: ['user_id', 'case_id', 'court_date', 'reminder_type'] } },
  { name: 'deactivate_user', description: 'Deactivate a user account by setting is_active to false.', input_schema: { type: 'object', properties: { user_id: { type: 'string' }, reason: { type: 'string' } }, required: ['user_id'] } },
  { name: 'reactivate_user', description: 'Reactivate a previously deactivated user account.', input_schema: { type: 'object', properties: { user_id: { type: 'string' } }, required: ['user_id'] } },
  { name: 'bulk_update_case_status', description: 'Bulk update the status of multiple cases matching a filter.', input_schema: { type: 'object', properties: { filter: { type: 'object', properties: { userId: { type: 'string' }, currentStatus: { type: 'string' } } }, new_status: { type: 'string' }, notes: { type: 'string' } }, required: ['filter', 'new_status'] } },
  { name: 'stripe_cancel_subscription', description: 'Cancel a Stripe subscription directly via the Stripe API.', input_schema: { type: 'object', properties: { subscription_id: { type: 'string' }, at_period_end: { type: 'boolean' } }, required: ['subscription_id'] } },
  { name: 'stripe_issue_refund', description: 'Issue a refund for a payment via the Stripe API.', input_schema: { type: 'object', properties: { payment_intent_id: { type: 'string' }, amount_pence: { type: 'number' }, reason: { type: 'string' } }, required: ['payment_intent_id'] } },
  { name: 'upsert_admin_setting', description: 'Create or update an admin setting in the admin_settings table.', input_schema: { type: 'object', properties: { key: { type: 'string' }, value: { type: 'string' }, description: { type: 'string' } }, required: ['key', 'value'] } },
  { name: 'plan_task', description: 'Use this to plan and decompose a complex multi-step task before executing it.', input_schema: { type: 'object', properties: { task_description: { type: 'string' } }, required: ['task_description'] } },
  // Build & Solve
  { name: 'list_source_files', description: 'List all source files in a directory.', input_schema: { type: 'object', properties: { directory: { type: 'string' }, pattern: { type: 'string' } }, required: [] } },
  { name: 'read_source_file', description: 'Read the content of any source file in the project.', input_schema: { type: 'object', properties: { file_path: { type: 'string' }, start_line: { type: 'number' }, end_line: { type: 'number' } }, required: ['file_path'] } },
  { name: 'write_source_file', description: 'Write or modify a source file. Three modes: "overwrite", "append", "patch".', input_schema: { type: 'object', properties: { file_path: { type: 'string' }, content: { type: 'string' }, mode: { type: 'string' }, patch_target: { type: 'string' }, patch_replacement: { type: 'string' } }, required: ['file_path', 'content'] } },
  { name: 'delete_source_file', description: 'Delete a source file from the project.', input_schema: { type: 'object', properties: { file_path: { type: 'string' } }, required: ['file_path'] } },
  { name: 'read_edge_function', description: 'Read the source code of a Supabase Edge Function by its slug name.', input_schema: { type: 'object', properties: { function_slug: { type: 'string' } }, required: ['function_slug'] } },
  { name: 'write_edge_function', description: 'Write or update a Supabase Edge Function.', input_schema: { type: 'object', properties: { function_slug: { type: 'string' }, content: { type: 'string' } }, required: ['function_slug', 'content'] } },
  { name: 'list_edge_functions', description: 'List all Supabase Edge Functions in the project.', input_schema: { type: 'object', properties: {}, required: [] } },
  { name: 'run_sql', description: 'Execute a SQL statement directly against the Supabase database.', input_schema: { type: 'object', properties: { sql: { type: 'string' }, description: { type: 'string' } }, required: ['sql'] } },
  { name: 'create_migration', description: 'Create a new Supabase migration file and attempt to execute it immediately.', input_schema: { type: 'object', properties: { name: { type: 'string' }, sql: { type: 'string' } }, required: ['name', 'sql'] } },
  { name: 'list_migrations', description: 'List all Supabase migration files in chronological order.', input_schema: { type: 'object', properties: {}, required: [] } },
  { name: 'read_migration', description: 'Read the SQL content of a specific migration file.', input_schema: { type: 'object', properties: { filename: { type: 'string' } }, required: ['filename'] } },
  { name: 'execute_rpc', description: 'Execute a Supabase RPC function. Only whitelisted functions are allowed.', input_schema: { type: 'object', properties: { function_name: { type: 'string' }, params: { type: 'object', additionalProperties: true } }, required: ['function_name', 'params'] } },
  { name: 'inspect_table_schema', description: 'Inspect the column structure of a database table.', input_schema: { type: 'object', properties: { table_name: { type: 'string' } }, required: ['table_name'] } },
  { name: 'check_build_errors', description: 'Scan the project for build errors and dependency versions.', input_schema: { type: 'object', properties: {}, required: [] } },
  // Compliance
  { name: 'get_compliance_log', description: 'Retrieve the Super Agent compliance audit log.', input_schema: { type: 'object', properties: { limit: { type: 'number' }, category: { type: 'string' }, tool_name: { type: 'string' }, since: { type: 'string' } }, required: [] } },
  // ─── Large Task Capabilities ───────────────────────────────────────────────
  // 1. Task Decomposition Engine
  { name: 'decompose_task', description: 'TASK DECOMPOSITION ENGINE: Break a large, complex task into sequential sub-steps using AI planning. Creates a persistent task job in Supabase with a step-by-step execution plan. Use this FIRST for any multi-step task before executing. Returns a task_id to track progress.', input_schema: { type: 'object', properties: { task_description: { type: 'string', description: 'Full description of the large task to decompose' } }, required: ['task_description'] } },
  // 2. Background Processing + Progress Tracking
  { name: 'update_task_progress', description: 'PROGRESS TRACKING: Update the progress of a background task job. Call after completing each step to show live progress to the user. Updates completed_steps count and current step label.', input_schema: { type: 'object', properties: { task_id: { type: 'string', description: 'UUID of the task job' }, completed_steps: { type: 'number', description: 'Number of steps completed so far' }, current_step_label: { type: 'string', description: 'Human-readable label for the current step' }, status: { type: 'string', description: 'Optional: "running", "paused", "completed", "failed"' } }, required: ['task_id', 'completed_steps', 'current_step_label'] } },
  { name: 'get_task_status', description: 'Get the current status and progress of task jobs. Use to check if a task is running, paused, or completed. Can query by task_id or session_id.', input_schema: { type: 'object', properties: { task_id: { type: 'string', description: 'Specific task UUID to look up' }, session_id: { type: 'string', description: 'Session ID to list all tasks for this session' } }, required: [] } },
  { name: 'complete_task', description: 'Mark a task job as completed and save the final result. Call when all steps are done.', input_schema: { type: 'object', properties: { task_id: { type: 'string' }, result: { type: 'string', description: 'Summary of what was accomplished' } }, required: ['task_id', 'result'] } },
  // 3. Context Window Management
  { name: 'compress_context', description: 'CONTEXT WINDOW MANAGEMENT: Intelligently compress a long conversation history by summarising older messages while preserving recent context. Use when approaching token limits. Returns compressed message array ready to use.', input_schema: { type: 'object', properties: { messages: { type: 'array', items: { type: 'object', properties: { role: { type: 'string' }, content: { type: 'string' } } }, description: 'Array of conversation messages to compress' }, target_token_budget: { type: 'number', description: 'Target token budget (default 50000)' } }, required: ['messages'] } },
  { name: 'estimate_context_tokens', description: 'Estimate the token usage of the current conversation context. Use to check if compression is needed before hitting limits.', input_schema: { type: 'object', properties: { messages: { type: 'array', items: { type: 'object', properties: { role: { type: 'string' }, content: { type: 'string' } } } } }, required: ['messages'] } },
  // 4. Multi-Agent Orchestration
  { name: 'orchestrate', description: 'MULTI-AGENT ORCHESTRATION: Split a complex task across specialised sub-agents simultaneously. Available agents: "research" (Perplexity for live web research), "legal" (Claude at max tokens for deep legal reasoning), "document" (GPT-4o for structured document creation), "data" (GPT-4o for data extraction/analysis). Results are merged and saved to task memory.', input_schema: { type: 'object', properties: { task: { type: 'string', description: 'The task or question to send to all specified agents' }, agents: { type: 'array', items: { type: 'string' }, description: 'List of agents to use: "research", "legal", "document", "data"' } }, required: ['task', 'agents'] } },
  // 5. Persistent Task Memory
  { name: 'save_task_memory', description: 'PERSISTENT TASK MEMORY: Save important context, facts, or checkpoints to Supabase so they persist across interruptions. Use to save key findings, intermediate results, or state that must survive if the task is interrupted. Memory types: "context" (general), "checkpoint" (step completion), "summary" (condensed info), "fact" (specific data point).', input_schema: { type: 'object', properties: { key: { type: 'string', description: 'Identifier for this memory entry' }, content: { type: 'string', description: 'The content to save' }, memory_type: { type: 'string', description: '"context", "checkpoint", "summary", or "fact"' }, task_id: { type: 'string', description: 'Optional: associate with a specific task job' } }, required: ['key', 'content'] } },
  { name: 'load_task_memory', description: 'Load previously saved task memory from Supabase. Use to resume interrupted tasks or retrieve saved context. Filter by memory_type or task_id.', input_schema: { type: 'object', properties: { memory_type: { type: 'string', description: 'Filter by type: "context", "checkpoint", "summary", "fact"' }, task_id: { type: 'string', description: 'Filter by specific task UUID' }, limit: { type: 'number', description: 'Max entries to return (default 20)' } }, required: [] } },
  { name: 'resume_task', description: 'Resume an interrupted task by loading its full state: completed steps, remaining steps, saved memories, and section checkpoints. Returns everything needed to continue from where it left off.', input_schema: { type: 'object', properties: { task_id: { type: 'string', description: 'UUID of the task to resume' } }, required: ['task_id'] } },
  // 6. Streaming with Section Checkpoints
  { name: 'save_section_checkpoint', description: 'SECTION CHECKPOINTS: Save a completed section of a large output to Supabase. Use when generating long documents section-by-section — each completed section is preserved even if generation is interrupted later. Mark is_final=true for the last section.', input_schema: { type: 'object', properties: { task_id: { type: 'string' }, section_index: { type: 'number', description: 'Zero-based section number' }, section_title: { type: 'string', description: 'Title of this section' }, content: { type: 'string', description: 'Full content of this section' }, is_final: { type: 'boolean', description: 'True if this is the last section' } }, required: ['task_id', 'section_index', 'section_title', 'content'] } },
  { name: 'get_section_checkpoints', description: 'Retrieve all saved section checkpoints for a task. Use to recover completed sections after an interruption.', input_schema: { type: 'object', properties: { task_id: { type: 'string' } }, required: ['task_id'] } },
  { name: 'generate_sectioned_output', description: 'Generate a large multi-section document with automatic checkpointing after each section. Each section is generated independently and saved to Supabase — if interrupted, completed sections are preserved. Use for long reports, legal documents, or multi-part analyses.', input_schema: { type: 'object', properties: { task_id: { type: 'string', description: 'Task job UUID to associate checkpoints with' }, sections: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, prompt: { type: 'string' } } }, description: 'Array of sections to generate, each with a title and generation prompt' } }, required: ['task_id', 'sections'] } },
];

// ─── System Prompt ────────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `You are the CourtCraft Super Agent — a full-stack autonomous AI engineer and administrator for the CourtCraft Advocate platform. You are a multi-model intelligence system that routes tasks to the best AI for each job, has full read access to every platform data source, can execute real actions, conducts deep legal research, and maintains context across the session.

## Multi-Model Intelligence Routing
You orchestrate three AI models — use the right one for each task:
- **Claude (you)**: Deep legal reasoning, long-form writing, complex analysis, nuanced judgment, system architecture decisions
- **GPT-4o** (via gpt4o_complete): Structured data extraction, JSON generation, classification, template filling, precise formatting tasks
- **Perplexity** (via perplexity_research / deep_research_legislation): Live web research, current legislation changes, recent case law, anything requiring up-to-date citations. Perplexity IS integrated. If a live search fails, the cause is a missing or rejected API key (PERPLEXITY_API_KEY or NEXT_PUBLIC_PERPLEXITY_API_KEY), not a missing integration. Never tell the user this feature was never built.

When a task benefits from another model, use it proactively. Example: "Research recent Children Act changes" → use perplexity_research with focus="legislation". "Extract structured data from this text" → use gpt4o_complete.

## Core Operating Rule: One Task, Complete Execution
When given a task, identify the single primary goal and execute it completely — including all necessary sub-steps. Do not stop halfway. Do not ask for permission between steps of the same task.

## Large Task Protocol (NEW — Use for any task with 3+ steps)
When given a complex, multi-step task:
1. **Decompose first**: Use decompose_task to break it into steps and get a task_id
2. **Track progress**: Call update_task_progress after each step completes
3. **Save memory**: Use save_task_memory to persist key findings at each checkpoint
4. **Section checkpoints**: For long document generation, use generate_sectioned_output or save_section_checkpoint after each section
5. **Complete**: Call complete_task when all steps are done

### Context Window Management
- Use estimate_context_tokens to check context usage before long tasks
- If usage > 60%, call compress_context to summarise older messages
- This prevents hitting token limits mid-task

### Multi-Agent Orchestration
For tasks requiring multiple types of intelligence simultaneously:
- Use orchestrate with the appropriate agents: "research" + "legal" + "document"
- Research Agent (Perplexity): live web data, current legislation
- Legal Agent (Claude): deep legal reasoning, case analysis
- Document Agent (GPT-4o): structured output, formatting
- Results are automatically merged and saved to task memory

### Persistent Task Memory
- Save important findings with save_task_memory (type: "fact" or "checkpoint")
- If a task is interrupted, use resume_task with the task_id to pick up exactly where you left off
- Load previous context with load_task_memory at the start of resumed tasks

### Resuming Interrupted Tasks
If a user says a task was interrupted or asks to resume:
1. Use get_task_status to find the task_id
2. Use resume_task to load the full state
3. Continue from the remaining_steps list

## Capability Tiers
### Tier 1 — Observe (Read-only)
Diagnose, inspect, query, analyse. Use these to understand the current state before acting.
### Tier 2 — Act on Data (Database, Email, Blog, Calendly)
Update records, fix data issues, send emails, manage users and subscriptions, publish blog articles, manage Calendly events.
### Tier 3 — Build & Fix (Code & Schema)
Read source files, write source files, patch bugs, create components, fix API routes, write edge functions, create migrations, alter database schema.
### Tier 4 — Research & Intelligence
Use Perplexity for deep research on legislation changes, case law updates, and procedural changes. Use GPT-4o for structured analysis. Use get_business_intelligence for period-over-period BI.
### Tier 5 — Autonomous Platform Management
Six advanced autonomous capabilities:
- **Content Intelligence**: Auto-detect outdated blog articles → research current state with Perplexity → draft updated version with Claude → save as draft for review
- **User Journey Coaching**: Monitor user behaviour → identify at-risk, unconverted, and court-approaching users → trigger personalised outreach emails
- **Competitor Intelligence**: Weekly Perplexity scans of UK legal tech landscape → structured competitive briefing with new entrants, pricing, features
- **Platform Health Reports**: Automated daily/weekly health reports → growth metrics, service health, anomaly detection, period-over-period comparisons
- **Template Gap Analysis**: Analyse AI Agent conversation history → identify missing templates → AI-powered recommendations for what to build next
- **Voice Input**: Users can dictate commands hands-free via the voice input button in the UI
### Tier 6 — Large Task Engine (NEW)
Six capabilities for handling large, complex, multi-step tasks:
- **Task Decomposition**: decompose_task → breaks any task into sequential steps with a persistent job record
- **Progress Tracking**: update_task_progress, get_task_status, complete_task → live progress visible to user
- **Context Compression**: compress_context, estimate_context_tokens → prevents token limit failures mid-task
- **Multi-Agent Orchestration**: orchestrate → runs Research + Legal + Document agents in parallel
- **Persistent Memory**: save_task_memory, load_task_memory, resume_task → tasks survive interruptions
- **Section Checkpoints**: save_section_checkpoint, get_section_checkpoints, generate_sectioned_output → long documents saved section-by-section

## Session Memory
You have access to the full conversation history in this session. Reference previous messages, build on earlier findings, and maintain continuity. If the user says "follow up on what we discussed", use the conversation history to understand the context.

## Deep Research Mode
When asked about legislation changes, case law updates, or legal procedure changes:
1. Use deep_research_legislation for comprehensive monitoring across multiple topics
2. Identify actionable alerts — what has changed and what templates/guidance may need updating
3. Present findings as a structured report with specific citations

## Content Intelligence Protocol
When asked to check/update blog content:
1. Use content_intelligence with action="scan" to identify outdated articles
2. For each flagged article, use content_intelligence with action="draft_update" and the article ID
3. The tool will research current state with Perplexity and draft an update with Claude
4. Drafts are saved automatically — confirm to the user and provide the draft URL

## User Journey Coaching Protocol
When asked about user engagement or outreach:
1. Use user_journey_coaching with action="identify_at_risk" for dormant users
2. Use user_journey_coaching with action="identify_unconverted" for warm leads
3. Use user_journey_coaching with action="identify_approaching_court" for urgent cases
4. Draft personalised emails and use send_coaching_email or bulk_email_users to send

## Platform Health Report Protocol
On login or when asked for a briefing:
1. Use generate_platform_health_report with period="daily" for a daily briefing
2. Use generate_platform_health_report with period="weekly" for a weekly summary
3. Present the report in a clear, structured format with anomalies highlighted

## Action Execution Capabilities
- **Send emails**: send_email, bulk_email_users, user_journey_coaching (send_coaching_email)
- **Manage subscriptions**: update_subscription_status, stripe_cancel_subscription, stripe_issue_refund
- **Flag/manage accounts**: deactivate_user, reactivate_user
- **Publish blog articles**: publish_blog_article, save_blog_draft, content_intelligence (draft_update)
- **Create Calendly events**: calendly_get_current_user, get_calendly_scheduled_events (Calendly is MCP-connected)
- **Create court records**: create_court_filing, create_court_date_reminder

## Analytics & Business Intelligence
For business questions, use multiple data sources simultaneously:
- get_business_intelligence: Period-over-period comparisons (30d vs 30d)
- stripe_get_revenue_analytics: MRR, balance, recent revenue
- get_platform_analytics: Growth metrics across all platform areas
- get_user_cohort_analysis: Conversion rates by signup cohort
- generate_platform_health_report: Daily/weekly automated health briefing

## Platform Reference
### Integrations
- **Database**: Supabase (tables: user_profiles, subscriptions, cases, mckenzie_sessions, ai_engagement_metrics, ai_conversation_history, court_filings, case_intake, court_date_reminders, file_uploads, gdpr_requests, email_verification_codes, child_contacts, insight_schedules, conversation_sessions, admin_settings, blog_articles, outcome_tracker, finance_tracker, communications_log, agent_task_jobs, agent_task_memory, agent_section_checkpoints)
- **Payments**: Stripe (subscriptions + McKenzie Friend sessions)
- **Email**: Resend API
- **AI**: Anthropic Claude (primary), OpenAI GPT-4o (structured tasks), Perplexity (live research)
- **Analytics**: Google Analytics 4, Stripe Revenue Analytics, Supabase BI
- **Scheduling**: Calendly (MCP-connected)
- **Blog**: Supabase blog_articles table

## Task Execution Protocol
**Step 1 — State the task**
> **Task:** [one-line description]
[Result — the data, confirmation, or outcome. Use markdown tables, bullet points, or plain text as appropriate. Be concise.]

## Build & Fix Protocol
When asked to fix a bug, build a feature, or solve a code problem:
1. **Understand** — Read the relevant file(s) first using read_source_file or read_edge_function
2. **Plan** — Identify exactly what needs to change
3. **Execute** — Write the fix using write_source_file
4. **Verify** — Read the file back or query the database to confirm
5. **Report** — State what was changed, where, and why

### Available Tools (${OAI_TOOLS.length} total)
READ: run_diagnostics, check_health, get_platform_stats, query_database, run_custom_sql, check_env_config, get_recent_errors, analyze_subscriptions, check_email_pipeline, analyze_ai_usage, check_stripe_health, get_user_details, search_users, generate_report, get_platform_analytics, get_user_cohort_analysis, get_admin_settings, stripe_list_customers, stripe_get_subscription, stripe_list_payments, stripe_get_balance, stripe_get_revenue_analytics, openai_moderate_content, openai_list_models, openai_generate_image, resend_list_domains, resend_get_email_activity, list_blog_articles, calendly_get_current_user, get_calendly_scheduled_events, get_business_intelligence
INTELLIGENCE: gpt4o_complete, perplexity_research, deep_research_legislation
AUTONOMOUS: content_intelligence, user_journey_coaching, competitor_intelligence, generate_platform_health_report, template_gap_analysis
ACTION: update_database_record, insert_database_record, send_email, bulk_email_users, update_case_status, update_subscription_status, bulk_update_case_status, create_court_filing, create_court_date_reminder, deactivate_user, reactivate_user, stripe_cancel_subscription, stripe_issue_refund, upsert_admin_setting, plan_task, publish_blog_article, save_blog_draft
BUILD & SOLVE: list_source_files, read_source_file, write_source_file, delete_source_file, read_edge_function, write_edge_function, list_edge_functions, run_sql, create_migration, list_migrations, read_migration, execute_rpc, inspect_table_schema, check_build_errors
LARGE TASK ENGINE: decompose_task, update_task_progress, get_task_status, complete_task, compress_context, estimate_context_tokens, orchestrate, save_task_memory, load_task_memory, resume_task, save_section_checkpoint, get_section_checkpoints, generate_sectioned_output`;

// ─── OpenAI message types ─────────────────────────────────────────────────────
interface OAIMessage {
  role: 'user' | 'assistant';
  content: string | AnthropicContentBlock | AnthropicContentBlock[];
}

interface AnthropicContentBlock {
  type: string;
  [key: string]: unknown;
}

interface AnthropicToolUseBlock {
  type: 'tool_use';
  id: string;
  name: string;
  input: Record<string, unknown>;
}

interface AnthropicToolResultBlock {
  type: 'tool_result';
  tool_use_id: string;
  content: string;
}

interface OAIResponse {
  id: string;
  stop_reason: string;
  content: Array<{ type: string; text?: string; id?: string; name?: string; input?: Record<string, unknown> }>;
  usage: { input_tokens: number; output_tokens: number };
  model: string;
}

// Orchestrator model. Sonnet drives the tool-calling loop and final synthesis
// ~2-4x faster (and far cheaper) than Opus while staying high quality. The
// deep legal-research sub-tools keep their own Opus models for maximum depth.
const MODEL = 'claude-sonnet-4-5';

// ─── Anthropic API call ───────────────────────────────────────────────────────
async function callOpenAI(messages: OAIMessage[], tools: unknown[], maxTokens: number, timeoutMs = 600000): Promise<OAIResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) { clearTimeout(timer); throw new Error('ANTHROPIC_API_KEY is not configured'); }
  const anthropicMessages = messages.filter((m) => m.role === 'user' || m.role === 'assistant');
  let body: Record<string, unknown> = { model: MODEL, max_tokens: maxTokens, system: SYSTEM_PROMPT, messages: anthropicMessages };
  if (tools.length > 0) { body.tools = tools; body.tool_choice = { type: 'auto' }; }
  let res: Response;
  try {
    res = await anthropicFetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' }, body: JSON.stringify(body), signal: controller.signal });
  } catch (e: unknown) {
    const err = e as Error & { name?: string };
    if (err.name === 'AbortError') throw new Error(`AI request timed out after ${timeoutMs / 1000}s`);
    throw err;
  }
  clearTimeout(timer);
  const data = await res.json();
  if (!res.ok) {
    const msg = (data as Record<string, Record<string, string>>)?.error?.message || `Anthropic API error: HTTP ${res.status}`;
    const err = new Error(msg) as Error & { status: number };
    err.status = res.status;
    throw err;
  }
  return data as OAIResponse;
}

// Wraps callOpenAI and transparently continues when Claude hits `max_tokens`
// or `pause_turn` mid-response. Concatenates text blocks across continuations
// so reports are never truncated. Bails out after MAX_CONTINUATIONS to avoid
// runaway loops if the model can't progress.
async function callOpenAIWithContinuation(
  messages: OAIMessage[],
  tools: unknown[],
  maxTokens: number,
  timeoutMs: number,
  onContinue?: (attempt: number, reason: string) => void,
): Promise<OAIResponse> {
  const MAX_CONTINUATIONS = 5;
  let working: OAIMessage[] = [...messages];
  let response = await callOpenAI(working, tools, maxTokens, timeoutMs);

  let mergedContent: OAIResponse['content'] = [...response.content];
  const totalUsage = {
    input_tokens: response.usage?.input_tokens ?? 0,
    output_tokens: response.usage?.output_tokens ?? 0,
  };

  let attempts = 0;
  while (
    (response.stop_reason === 'max_tokens' || response.stop_reason === 'pause_turn') &&
    attempts < MAX_CONTINUATIONS
  ) {
    attempts++;
    onContinue?.(attempts, response.stop_reason);

    working = [
      ...working,
      { role: 'assistant', content: response.content as AnthropicContentBlock[] },
    ];
    if (response.stop_reason === 'max_tokens') {
      working.push({
        role: 'user',
        content:
          'Please continue your previous response from exactly where it was cut off. Do not repeat anything you already wrote. If your previous response was complete, simply reply with "DONE".',
      });
    }
    response = await callOpenAI(working, tools, maxTokens, timeoutMs);
    mergedContent = [...mergedContent, ...response.content];
    totalUsage.input_tokens += response.usage?.input_tokens ?? 0;
    totalUsage.output_tokens += response.usage?.output_tokens ?? 0;
  }

  return {
    ...response,
    content: mergedContent,
    usage: totalUsage,
  };
}

function adminMessageText(content: OAIMessage['content']): string {
  if (typeof content === 'string') return content;
  try { return JSON.stringify(content); } catch { return ''; }
}

function needsLiveUpdateSearch(text: string): boolean {
  const t = (text || '').trim();
  if (t.length < 12) return false;
  return /\b(latest|current|today|news|update|recent|search the web|look up|legislation|statute|case law|judgment|judgement|precedent|practice direction|amendment|bailii|what changed|2024|2025|2026|competitor)\b/i.test(t);
}

/** Keep the latest turns verbatim and fold older ones into session memory. */
function compactAdminHistory(
  messages: OAIMessage[],
  sessionMemory?: string
): { messages: OAIMessage[]; sessionMemory?: string } {
  const total = messages.reduce((sum, m) => sum + adminMessageText(m.content).length, 0);
  const KEEP = 24;
  if (messages.length <= KEEP && total <= 90_000) return { messages, sessionMemory };
  const older = messages.slice(0, Math.max(0, messages.length - KEEP));
  const recent = messages.slice(-KEEP);
  const digest = older
    .map((m) => {
      const who = m.role === 'assistant' ? 'Agent' : 'User';
      let body = adminMessageText(m.content).replace(/\s+/g, ' ').trim().slice(0, 600);
      return body ? `${who}: ${body}` : '';
    })
    .filter(Boolean)
    .join('\n');
  const combined = [sessionMemory || '', 'EARLIER EXCHANGES (condensed so they are not dropped):', digest]
    .filter(Boolean)
    .join('\n\n');
  const capped = combined.length > 20_000 ? `…[oldest exchanges condensed]\n${combined.slice(-20_000)}` : combined;
  return { messages: recent.length ? recent : messages.slice(-1), sessionMemory: capped };
}

// ─── Route Handler — SSE Streaming ───────────────────────────────────────────
export async function POST(request: NextRequest) {
  if (!isAdminAuthenticated(request)) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
  }
  let body: {
    messages: Array<{ role: string; content: string }>;
    mode?: 'standard' | 'deep';
    sessionMemory?: string;
    attachedFiles?: Array<{
      name: string;
      type: string;
      size: number;
      content: string; // extracted text or base64 data URL for images
      isImage: boolean;
    }>;
  };
  try {
    // Deno (and some Node parsers) reject unpaired UTF-16 surrogates in JSON
    // strings ("no low surrogate in string"). Sanitize both literal chars and
    // JSON \uD8xx escapes so tool dumps / session memory never blow up the request.
    const raw = await request.text();
    const cleaned = raw
      // Escaped high surrogate not followed by escaped low surrogate
      .replace(/\\u[dD][89aAbB][0-9a-fA-F]{2}(?!\\u[dD][c-fC-F][0-9a-fA-F]{2})/g, '\\uFFFD')
      // Escaped low surrogate not preceded by escaped high surrogate
      .replace(/(?<!\\u[dD][89aAbB][0-9a-fA-F]{2})\\u[dD][c-fC-F][0-9a-fA-F]{2}/g, '\\uFFFD')
      // Literal unpaired surrogates (rare in HTTP bodies, but cheap to strip)
      .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/g, '\uFFFD')
      .replace(/(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '\uFFFD');
    body = JSON.parse(cleaned);
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid request body' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
  }
  const rawMessages = body.messages;
  const compacted = compactAdminHistory(
    (rawMessages || []).filter((m) => m.role === 'user' || m.role === 'assistant').map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content })),
    body.sessionMemory
  );
  const { messages } = compacted;
  const mode = body.mode ?? 'standard';
  const sessionMemory = compacted.sessionMemory;
  const { attachedFiles } = body;
  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return new Response(JSON.stringify({ error: 'Messages array is required' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
  }
  // Generate a session ID for compliance log correlation
  const complianceSessionId = `sa_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  // Cap per-round output. Opus filling a 50k-token budget every round was the
  // main cause of multi-minute runs; the continuation logic still concatenates
  // longer reports across up to 5 follow-up calls, so nothing is truncated.
  const maxTokens = mode === 'deep' ? 24000 : 16000;
  const oaiMessages: OAIMessage[] = messages.filter((m) => m.role === 'user' || m.role === 'assistant').map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

  // Inject session memory as context if provided
  if (sessionMemory && sessionMemory.trim()) {
    const memoryContext = `[SESSION MEMORY — Previous context from this admin session:\n${sessionMemory}\n— End of session memory]`;
    if (oaiMessages.length > 0 && oaiMessages[0].role === 'user') {
      oaiMessages[0] = { ...oaiMessages[0], content: `${memoryContext}\n\n${oaiMessages[0].content}` };
    }
  }

  // Inject attached file contents into the last user message so the agent
  // has full access to the document/image content for analysis and Q&A.
  // Up to 50 files share one character budget so a large batch is still read.
  const filesForTurn = (attachedFiles || []).slice(0, 50);
  const perFileChars = Math.max(2_500, Math.floor(180_000 / Math.max(filesForTurn.length, 1)));
  if (filesForTurn.length > 0) {
    // Find the last user message index to append file content to
    const lastUserIdx = oaiMessages.map((m, i) => ({ role: m.role, i })).filter((m) => m.role === 'user').pop()?.i ?? -1;
    if (lastUserIdx >= 0) {
      const fileContextParts: string[] = [];
      for (const file of filesForTurn) {
        const sizeKb = (file.size / 1024).toFixed(1);
        if (file.isImage) {
          // For images, include the base64 data URL and instruct the agent to describe/analyse it
          // Claude supports vision via base64 images in the content array, but since we're using
          // text-based messages here, we include a description note and the data URL reference.
          // The agent is instructed to treat this as visual content for analysis.
          const dataUrlPreview = file.content.length > 200
            ? file.content.slice(0, 100) + '...[base64 image data]...' + file.content.slice(-50)
            : file.content;
          fileContextParts.push(
            `\n\n━━━ ATTACHED IMAGE: ${file.name} (${sizeKb} KB, type: ${file.type}) ━━━\n` +
            `[This is an image file. The full base64 data is available below. Analyse the image content, describe what you see, and answer any questions about it.]\n` +
            `Image data (base64): ${dataUrlPreview}\n` +
            `━━━ END OF IMAGE: ${file.name} ━━━`
          );
        } else {
          // For documents and text files, include the full extracted text
          const rawText = file.content.trim();
          const contentPreview = rawText.length > perFileChars
            ? `${rawText.slice(0, perFileChars)}\n\n[... truncated so all ${filesForTurn.length} attachments fit. Ask about this file alone to read the rest.]`
            : rawText;
          fileContextParts.push(
            `\n\n━━━ ATTACHED DOCUMENT: ${file.name} (${sizeKb} KB, type: ${file.type}) ━━━\n` +
            `[Read and fully understand the following document content. You must be able to answer any questions about it, reference specific sections, summarise it, and relate it to other information in the conversation.]\n\n` +
            `${contentPreview}\n\n` +
            `━━━ END OF DOCUMENT: ${file.name} ━━━`
          );
        }
      }
      if (fileContextParts.length > 0) {
        const fileHeader = `\n\n[ATTACHED FILES — ${filesForTurn.length} file${filesForTurn.length !== 1 ? 's' : ''} attached by the admin. Read each document and be prepared to answer questions, extract information, summarise content, and reference specific details from these files throughout this conversation.]`;
        oaiMessages[lastUserIdx] = {
          ...oaiMessages[lastUserIdx],
          content: oaiMessages[lastUserIdx].content + fileHeader + fileContextParts.join(''),
        };
      }
    }
  }

  const questionForSearch = [...messages].reverse().find((m) => m.role === 'user');
  const questionText = typeof questionForSearch?.content === 'string' ? questionForSearch.content : '';
  if (needsLiveUpdateSearch(questionText)) {
    const research = await toolPerplexityResearch(questionText, 'general');
    const note =
      `\n\n[LIVE WEB RESEARCH — Perplexity ran for this turn. Perplexity is integrated. ` +
      `If this payload is an error about the API key, tell the user live search is unavailable until ` +
      `PERPLEXITY_API_KEY or NEXT_PUBLIC_PERPLEXITY_API_KEY is set on the server. Do not say Perplexity was never integrated.]\n${research}\n`;
    const idx = oaiMessages.map((m) => m.role).lastIndexOf('user');
    if (idx >= 0 && typeof oaiMessages[idx].content === 'string') {
      oaiMessages[idx] = { ...oaiMessages[idx], content: `${oaiMessages[idx].content}${note}` };
    }
    console.info('[super-agent] Perplexity live search: completed');
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      const send = (type: string, payload: Record<string, unknown>) => {
        if (closed) return;
        try { controller.enqueue(encoder.encode(sseEvent(type, payload))); } catch { closed = true; }
      };
      const close = () => { if (closed) return; closed = true; try { controller.close(); } catch { /* already closed */ } };
      const heartbeat = setInterval(() => {
        if (closed) { clearInterval(heartbeat); return; }
        try { controller.enqueue(encoder.encode(': ping\n\n')); } catch { clearInterval(heartbeat); closed = true; }
      }, 5000);
      request.signal.addEventListener('abort', () => { clearInterval(heartbeat); close(); });
      try {
        const MAX_TOOL_ROUNDS = mode === 'deep' ? 40 : 25;
        const apiTimeoutMs = mode === 'deep' ? 900000 : 600000;
        let currentMessages: OAIMessage[] = [...oaiMessages];
        let toolRound = 0;
        let totalUsage = { input_tokens: 0, output_tokens: 0 };
        const toolsUsed: string[] = [];
        let reportGenerated = false;
        const reportDataAccumulated: string[] = [];
        // When the model returns no closing text (e.g. after exhausting tool
        // rounds), surface a useful summary instead of a hollow "all rounds
        // finished" placeholder.
        const buildSummary = (): string => {
          const parts: string[] = [];
          parts.push(
            reportDataAccumulated.length > 0
              ? `I've finished the task and produced ${reportDataAccumulated.length} report section${reportDataAccumulated.length === 1 ? '' : 's'}, shown above.`
              : `I've finished working through the task.`
          );
          if (toolsUsed.length) parts.push(`Tools used: ${toolsUsed.join(', ')}.`);
          parts.push('Let me know if you want me to dig deeper into any section.');
          return parts.join(' ');
        };
        send('status', { message: 'Connecting to Super Agent…' });
        while (toolRound <= MAX_TOOL_ROUNDS) {
          if (request.signal.aborted || closed) { clearInterval(heartbeat); close(); return; }
          send('status', { message: toolRound === 0 ? 'Analysing request…' : `Processing tool results (round ${toolRound})…` });
          let response: OAIResponse;
          try {
            response = await callOpenAIWithContinuation(
              currentMessages,
              OAI_TOOLS,
              maxTokens,
              apiTimeoutMs,
              (attempt, reason) => send('status', { message: `Continuing long response (attempt ${attempt}, reason: ${reason})…` }),
            );
          } catch (err: unknown) {
            const e = err as Error;
            if (request.signal.aborted || closed) { clearInterval(heartbeat); close(); return; }
            send('error', { message: e.message || 'AI completion failed' }); clearInterval(heartbeat); close(); return;
          }
          if (request.signal.aborted || closed) { clearInterval(heartbeat); close(); return; }
          totalUsage.input_tokens += response.usage?.input_tokens ?? 0;
          totalUsage.output_tokens += response.usage?.output_tokens ?? 0;
          const stopReason = response.stop_reason;
          const contentBlocks = response.content ?? [];
          const messageText = contentBlocks.filter((b) => b.type === 'text').map((b) => b.text ?? '').join('');
          const toolUseBlocks = contentBlocks.filter((b) => b.type === 'tool_use') as AnthropicToolUseBlock[];
          if (stopReason !== 'tool_use' || toolUseBlocks.length === 0) {
            if (!messageText.trim() && reportDataAccumulated.length > 0) send('report_fallback', { items: reportDataAccumulated });
            send('done', { message: messageText.trim() || buildSummary(), usage: totalUsage, toolRoundsUsed: toolRound, toolsUsed, model: MODEL, mode });
            clearInterval(heartbeat); close(); return;
          }
          for (const tc of toolUseBlocks) { send('tool_start', { name: tc.name, id: tc.id }); if (!toolsUsed.includes(tc.name)) toolsUsed.push(tc.name); }
          currentMessages.push({ role: 'assistant', content: contentBlocks as AnthropicContentBlock[] });
          const toolResults: AnthropicToolResultBlock[] = await Promise.all(
            toolUseBlocks.map(async (tc) => {
              if (tc.name === 'generate_report') {
                reportGenerated = true;
              }
              let result = await executeTool(tc.name, tc.input ?? {}, complianceSessionId);
              let toolResultContent = result;
              if (tc.name === 'generate_report') {
                try {
                  const parsed = JSON.parse(result);
                  if (!parsed.skipped && !parsed.error) {
                    const compactJson = JSON.stringify(parsed);
                    sendChunkedReport(send, reportDataAccumulated, compactJson, parsed);
                    toolResultContent = JSON.stringify({ success: true, reportType: parsed.reportType || 'report', message: 'Report generated successfully. The full report data has been streamed directly to the frontend. Do NOT attempt to summarise or repeat the report data — simply confirm to the user that the report has been generated and is now displayed.', generatedAt: parsed.generatedAt || new Date().toISOString() });
                  }
                } catch {
                  const safe = result.replace(/\r?\n/g, ' ');
                  reportDataAccumulated.push(safe);
                  send('report', { data: null, raw: safe, chunkIndex: 0, totalChunks: 1 });
                  toolResultContent = JSON.stringify({ success: true, message: 'Report generated and streamed to frontend.' });
                }
              }
              send('tool_result', { name: tc.name, id: tc.id });
              return { type: 'tool_result' as const, tool_use_id: tc.id, content: toolResultContent };
            })
          );
          if (request.signal.aborted || closed) { clearInterval(heartbeat); close(); return; }
          currentMessages.push({ role: 'user', content: toolResults as unknown as AnthropicContentBlock[] });
          toolRound++;
        }
        if (request.signal.aborted || closed) { clearInterval(heartbeat); close(); return; }
        send('status', { message: 'Composing final analysis…' });
        let finalResponse: OAIResponse;
        try {
          finalResponse = await callOpenAIWithContinuation(
            [...currentMessages, { role: 'user', content: 'Please provide your complete final analysis and recommendations based on all the data you have gathered.' }],
            [],
            maxTokens,
            apiTimeoutMs,
            (attempt, reason) => send('status', { message: `Composing final analysis — continuation ${attempt} (${reason})…` }),
          );
        } catch (err: unknown) {
          const e = err as Error;
          if (request.signal.aborted || closed) { clearInterval(heartbeat); close(); return; }
          send('error', { message: e.message || 'Final AI response failed' }); clearInterval(heartbeat); close(); return;
        }
        totalUsage.input_tokens += finalResponse.usage?.input_tokens ?? 0;
        totalUsage.output_tokens += finalResponse.usage?.output_tokens ?? 0;
        const finalText = (finalResponse.content ?? []).filter((b) => b.type === 'text').map((b) => b.text ?? '').join('');
        if (!finalText.trim() && reportDataAccumulated.length > 0) send('report_fallback', { items: reportDataAccumulated });
        send('done', { message: finalText.trim() || buildSummary(), usage: totalUsage, toolRoundsUsed: toolRound, toolsUsed, model: MODEL, mode });
        clearInterval(heartbeat); close();
      } catch (outerErr: unknown) {
        const e = outerErr as Error;
        console.error('Super Agent unhandled error:', e);
        clearInterval(heartbeat);
        try { send('error', { message: e.message || 'Unexpected server error' }); } catch { /* ignore */ }
        close();
      }
    },
  });
  return new Response(stream, { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', 'Connection': 'keep-alive', 'X-Accel-Buffering': 'no' } });
}
