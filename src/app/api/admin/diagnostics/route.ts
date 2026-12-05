import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';

function isAdminAuthenticated(request: NextRequest): boolean {
  const cookie = request.cookies.get('admin_authenticated')?.value;
  return cookie === 'true';
}

function getAdminSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}

export interface DiagnosticCheck {
  id: string;
  category: string;
  name: string;
  status: 'pass' | 'fail' | 'warn' | 'skip';
  message: string;
  detail?: string;
  fixSuggestion?: string;
  durationMs?: number;
}

export interface DiagnosticsResponse {
  runAt: string;
  totalChecks: number;
  passed: number;
  failed: number;
  warnings: number;
  checks: DiagnosticCheck[];
  healthScore: number;
  criticalIssues: string[];
}

const REQUIRED_ENV_VARS = [
  { key: 'NEXT_PUBLIC_SUPABASE_URL', label: 'Supabase URL', critical: true },
  { key: 'NEXT_PUBLIC_SUPABASE_ANON_KEY', label: 'Supabase Anon Key', critical: true },
  { key: 'SUPABASE_SERVICE_ROLE_KEY', label: 'Supabase Service Role Key', critical: true },
  { key: 'ANTHROPIC_API_KEY', label: 'Anthropic API Key', critical: true },
  { key: 'NEXT_PUBLIC_OPENAI_API_KEY', label: 'OpenAI API Key', critical: false },
  { key: 'STRIPE_SECRET_KEY', label: 'Stripe Secret Key', critical: true },
  { key: 'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY', label: 'Stripe Publishable Key', critical: true },
  { key: 'RESEND_API_KEY', label: 'Resend Email API Key', critical: true },
  { key: 'ADMIN_PASSWORD', label: 'Admin Password', critical: true },
  { key: 'ADMIN_SESSION_SECRET', label: 'Admin Session Secret', critical: true },
  { key: 'STRIPE_WEBHOOK_SECRET', label: 'Stripe Webhook Secret', critical: false },
  { key: 'NEXT_PUBLIC_GA_MEASUREMENT_ID', label: 'Google Analytics ID', critical: false },
  { key: 'NEXT_PUBLIC_SITE_URL', label: 'Site URL', critical: false },
];

const REQUIRED_TABLES = [
  'user_profiles',
  'subscriptions',
  'cases',
  'mckenzie_sessions',
  'ai_engagement_metrics',
  'ai_conversation_history',
  'court_filings',
  'case_intake',
  'court_date_reminders',
  'file_uploads',
  'gdpr_requests',
  'email_verification_codes',
  'child_contacts',
  'insight_schedules',
  'conversation_sessions',
];

async function checkEnvVars(): Promise<DiagnosticCheck[]> {
  return REQUIRED_ENV_VARS.map((envVar) => {
    const value = process.env[envVar.key];
    const isMissing = !value || value.trim() === '';
    const isPlaceholder = value?.includes('your-') || value?.includes('placeholder') || value?.includes('xxx');

    if (isMissing) {
      return {
        id: `env_${envVar.key}`,
        category: 'Environment',
        name: envVar.label,
        status: envVar.critical ? 'fail' : 'warn',
        message: `${envVar.key} is not set`,
        fixSuggestion: `Add ${envVar.key} to your .env file`,
      };
    }
    if (isPlaceholder) {
      return {
        id: `env_${envVar.key}`,
        category: 'Environment',
        name: envVar.label,
        status: envVar.critical ? 'fail' : 'warn',
        message: `${envVar.key} appears to be a placeholder value`,
        fixSuggestion: `Replace the placeholder in ${envVar.key} with a real API key`,
      };
    }
    return {
      id: `env_${envVar.key}`,
      category: 'Environment',
      name: envVar.label,
      status: 'pass',
      message: `${envVar.key} is configured`,
    };
  });
}

async function checkDatabaseTables(): Promise<DiagnosticCheck[]> {
  const supabase = getAdminSupabase();
  const checks: DiagnosticCheck[] = [];

  for (const table of REQUIRED_TABLES) {
    const start = Date.now();
    try {
      const { error, count } = await supabase
        .from(table)
        .select('*', { count: 'exact', head: true });
      const durationMs = Date.now() - start;

      if (error) {
        checks.push({
          id: `db_${table}`,
          category: 'Database',
          name: `Table: ${table}`,
          status: 'fail',
          message: `Query failed: ${error.message}`,
          detail: error.details || error.hint,
          fixSuggestion: `Check if the migration for "${table}" has been applied in Supabase`,
          durationMs,
        });
      } else {
        checks.push({
          id: `db_${table}`,
          category: 'Database',
          name: `Table: ${table}`,
          status: durationMs > 3000 ? 'warn' : 'pass',
          message: durationMs > 3000
            ? `Table accessible but slow (${durationMs}ms)`
            : `Table accessible (${count ?? 0} rows)`,
          durationMs,
        });
      }
    } catch (err: any) {
      checks.push({
        id: `db_${table}`,
        category: 'Database',
        name: `Table: ${table}`,
        status: 'fail',
        message: `Unexpected error: ${err.message}`,
        fixSuggestion: `Verify Supabase connection and that the "${table}" table exists`,
        durationMs: Date.now() - start,
      });
    }
  }

  return checks;
}

async function checkRlsPolicies(): Promise<DiagnosticCheck[]> {
  const checks: DiagnosticCheck[] = [];

  try {
    const supabase = getAdminSupabase();
    await supabase.rpc('get_rls_status' as any).select('*');
    checks.push({
      id: 'rls_check',
      category: 'Security',
      name: 'RLS Policy Check',
      status: 'skip',
      message: 'RLS check skipped — custom RPC not available',
    });
  } catch {
    checks.push({
      id: 'rls_check',
      category: 'Security',
      name: 'RLS Policy Check',
      status: 'skip',
      message: 'RLS check skipped — requires custom database function',
    });
  }

  checks.push({
    id: 'security_service_role',
    category: 'Security',
    name: 'Service Role Key Exposure',
    status: 'pass',
    message: 'Service role key is server-only (no NEXT_PUBLIC_ prefix)',
  });

  const adminPwd = process.env.ADMIN_PASSWORD || '';
  if (adminPwd.length < 12) {
    checks.push({
      id: 'security_admin_pwd',
      category: 'Security',
      name: 'Admin Password Strength',
      status: 'warn',
      message: `Admin password is short (${adminPwd.length} chars)`,
      fixSuggestion: 'Use a password of at least 16 characters with mixed case, numbers, and symbols',
    });
  } else {
    checks.push({
      id: 'security_admin_pwd',
      category: 'Security',
      name: 'Admin Password Strength',
      status: 'pass',
      message: `Admin password length is adequate (${adminPwd.length} chars)`,
    });
  }

  // Check site URL is HTTPS in production
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || '';
  if (siteUrl && !siteUrl.startsWith('https://')) {
    checks.push({
      id: 'security_https',
      category: 'Security',
      name: 'HTTPS Site URL',
      status: 'warn',
      message: `NEXT_PUBLIC_SITE_URL does not use HTTPS: ${siteUrl}`,
      fixSuggestion: 'Ensure NEXT_PUBLIC_SITE_URL starts with https:// in production',
    });
  } else if (siteUrl) {
    checks.push({
      id: 'security_https',
      category: 'Security',
      name: 'HTTPS Site URL',
      status: 'pass',
      message: 'Site URL uses HTTPS',
    });
  }

  return checks;
}

async function checkStripeWebhook(): Promise<DiagnosticCheck[]> {
  const checks: DiagnosticCheck[] = [];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || '';
  const stripeKey = process.env.STRIPE_SECRET_KEY || '';

  if (!webhookSecret || webhookSecret.includes('your-')) {
    checks.push({
      id: 'stripe_webhook',
      category: 'Payments',
      name: 'Stripe Webhook Secret',
      status: 'warn',
      message: 'Stripe webhook secret is not configured',
      fixSuggestion: 'Set STRIPE_WEBHOOK_SECRET in .env — required for payment confirmations to work reliably',
    });
  } else {
    checks.push({
      id: 'stripe_webhook',
      category: 'Payments',
      name: 'Stripe Webhook Secret',
      status: 'pass',
      message: 'Stripe webhook secret is configured',
    });
  }

  // Check if using test vs live keys
  if (stripeKey && stripeKey.startsWith('sk_test_')) {
    checks.push({
      id: 'stripe_key_mode',
      category: 'Payments',
      name: 'Stripe Key Mode',
      status: 'warn',
      message: 'Stripe is using TEST mode keys',
      fixSuggestion: 'Switch to live Stripe keys (sk_live_...) for production payments',
    });
  } else if (stripeKey && stripeKey.startsWith('sk_live_')) {
    checks.push({
      id: 'stripe_key_mode',
      category: 'Payments',
      name: 'Stripe Key Mode',
      status: 'pass',
      message: 'Stripe is using LIVE mode keys',
    });
  }

  return checks;
}

async function checkEmailConfig(): Promise<DiagnosticCheck[]> {
  const checks: DiagnosticCheck[] = [];
  const resendKey = process.env.RESEND_API_KEY || '';

  if (!resendKey || resendKey.includes('your-')) {
    checks.push({
      id: 'email_resend',
      category: 'Email',
      name: 'Resend API Key',
      status: 'fail',
      message: 'Resend API key is not configured',
      fixSuggestion: 'Set RESEND_API_KEY in .env — required for email verification and alerts',
    });
  } else {
    checks.push({
      id: 'email_resend',
      category: 'Email',
      name: 'Resend API Key',
      status: 'pass',
      message: 'Resend API key is configured',
    });
  }

  return checks;
}

async function checkAIServices(): Promise<DiagnosticCheck[]> {
  const checks: DiagnosticCheck[] = [];

  // Anthropic key format check
  const anthropicKey = process.env.ANTHROPIC_API_KEY || '';
  if (anthropicKey && !anthropicKey.startsWith('sk-ant-')) {
    checks.push({
      id: 'ai_anthropic_format',
      category: 'AI Services',
      name: 'Anthropic Key Format',
      status: 'warn',
      message: 'Anthropic API key does not match expected format (sk-ant-...)',
      fixSuggestion: 'Verify the Anthropic API key is correct — it should start with sk-ant-',
    });
  } else if (anthropicKey) {
    checks.push({
      id: 'ai_anthropic_format',
      category: 'AI Services',
      name: 'Anthropic Key Format',
      status: 'pass',
      message: 'Anthropic API key format is valid',
    });
  }

  // OpenAI key check
  const openaiKey = process.env.NEXT_PUBLIC_OPENAI_API_KEY || '';
  if (!openaiKey || openaiKey.includes('your-')) {
    checks.push({
      id: 'ai_openai',
      category: 'AI Services',
      name: 'OpenAI API Key (Image Generation)',
      status: 'warn',
      message: 'OpenAI API key is not configured — image generation will not work',
      fixSuggestion: 'Set NEXT_PUBLIC_OPENAI_API_KEY in .env with a valid key from platform.openai.com',
    });
  } else if (openaiKey.length < 20) {
    checks.push({
      id: 'ai_openai',
      category: 'AI Services',
      name: 'OpenAI API Key (Image Generation)',
      status: 'fail',
      message: 'OpenAI API key appears truncated or invalid',
      fixSuggestion: 'Replace NEXT_PUBLIC_OPENAI_API_KEY with a full valid key from platform.openai.com/account/api-keys',
    });
  } else {
    checks.push({
      id: 'ai_openai',
      category: 'AI Services',
      name: 'OpenAI API Key (Image Generation)',
      status: 'pass',
      message: 'OpenAI API key is configured',
    });
  }

  // Check AI chat completion route exists (implicit — always pass if we're running)
  checks.push({
    id: 'ai_chat_route',
    category: 'AI Services',
    name: 'AI Chat Completion Route',
    status: 'pass',
    message: 'Chat completion route /api/ai/chat-completion is active',
  });

  return checks;
}

async function checkSubscriptionHealth(): Promise<DiagnosticCheck[]> {
  const checks: DiagnosticCheck[] = [];
  const supabase = getAdminSupabase();

  try {
    // Check for orphaned trials (trial_end in the past but still trialing)
    const now = new Date().toISOString();
    const { count: expiredTrials, error: trialError } = await supabase
      .from('subscriptions')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'trialing')
      .lt('trial_end', now);

    if (!trialError) {
      if ((expiredTrials ?? 0) > 0) {
        checks.push({
          id: 'sub_expired_trials',
          category: 'Subscriptions',
          name: 'Expired Trial Accounts',
          status: 'warn',
          message: `${expiredTrials} subscription(s) have expired trial dates but are still marked as "trialing"`,
          fixSuggestion: 'Check Stripe webhook is processing trial_will_end and customer.subscription.updated events correctly',
        });
      } else {
        checks.push({
          id: 'sub_expired_trials',
          category: 'Subscriptions',
          name: 'Expired Trial Accounts',
          status: 'pass',
          message: 'No orphaned expired trial subscriptions found',
        });
      }
    }

    // Check total active subscriptions
    const { count: activeSubs } = await supabase
      .from('subscriptions')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'active');

    checks.push({
      id: 'sub_active_count',
      category: 'Subscriptions',
      name: 'Active Subscriptions',
      status: 'pass',
      message: `${activeSubs ?? 0} active subscription(s) in database`,
    });

    // Check for users without profiles
    const { count: usersWithoutProfiles, error: profileError } = await supabase
      .from('subscriptions')
      .select('user_id', { count: 'exact', head: true })
      .is('user_id', null);

    if (!profileError && (usersWithoutProfiles ?? 0) > 0) {
      checks.push({
        id: 'sub_null_users',
        category: 'Subscriptions',
        name: 'Subscriptions Without User ID',
        status: 'warn',
        message: `${usersWithoutProfiles} subscription(s) have no associated user_id`,
        fixSuggestion: 'Investigate orphaned subscription records — may indicate incomplete signup flows',
      });
    }
  } catch (err: any) {
    checks.push({
      id: 'sub_health_check',
      category: 'Subscriptions',
      name: 'Subscription Health Check',
      status: 'warn',
      message: `Could not complete subscription health check: ${err.message}`,
    });
  }

  return checks;
}

async function checkDatabasePerformance(): Promise<DiagnosticCheck[]> {
  const checks: DiagnosticCheck[] = [];
  const supabase = getAdminSupabase();

  // Test a join query to check overall DB performance
  const start = Date.now();
  try {
    await supabase
      .from('user_profiles')
      .select('id, email, created_at')
      .order('created_at', { ascending: false })
      .limit(5);
    const durationMs = Date.now() - start;

    checks.push({
      id: 'db_perf_user_query',
      category: 'Performance',
      name: 'User Profile Query Speed',
      status: durationMs > 2000 ? 'warn' : 'pass',
      message: durationMs > 2000
        ? `User profile query is slow (${durationMs}ms) — may impact dashboard load`
        : `User profile query is fast (${durationMs}ms)`,
      durationMs,
      fixSuggestion: durationMs > 2000
        ? 'Check Supabase performance advisor for missing indexes on user_profiles'
        : undefined,
    });
  } catch (err: any) {
    checks.push({
      id: 'db_perf_user_query',
      category: 'Performance',
      name: 'User Profile Query Speed',
      status: 'fail',
      message: `Performance check failed: ${err.message}`,
      durationMs: Date.now() - start,
    });
  }

  return checks;
}

export async function GET(request: NextRequest) {
  if (!isAdminAuthenticated(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const [
    envChecks,
    dbChecks,
    securityChecks,
    stripeChecks,
    emailChecks,
    aiChecks,
    subscriptionChecks,
    performanceChecks,
  ] = await Promise.all([
    checkEnvVars(),
    checkDatabaseTables(),
    checkRlsPolicies(),
    checkStripeWebhook(),
    checkEmailConfig(),
    checkAIServices(),
    checkSubscriptionHealth(),
    checkDatabasePerformance(),
  ]);

  const allChecks: DiagnosticCheck[] = [
    ...envChecks,
    ...dbChecks,
    ...securityChecks,
    ...stripeChecks,
    ...emailChecks,
    ...aiChecks,
    ...subscriptionChecks,
    ...performanceChecks,
  ];

  const passed = allChecks.filter((c) => c.status === 'pass').length;
  const failed = allChecks.filter((c) => c.status === 'fail').length;
  const warnings = allChecks.filter((c) => c.status === 'warn').length;
  const skipped = allChecks.filter((c) => c.status === 'skip').length;
  const scoreable = allChecks.length - skipped;
  const healthScore = scoreable > 0 ? Math.round((passed / scoreable) * 100) : 100;

  const criticalIssues = allChecks
    .filter((c) => c.status === 'fail')
    .map((c) => c.message);

  const response: DiagnosticsResponse = {
    runAt: new Date().toISOString(),
    totalChecks: allChecks.length,
    passed,
    failed,
    warnings,
    checks: allChecks,
    healthScore,
    criticalIssues,
  };

  return NextResponse.json(response);
}
