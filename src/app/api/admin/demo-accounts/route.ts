import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { DEMO_ACCOUNTS } from '@/lib/demo-accounts';

function isAdminAuthenticated(req: Request): boolean {
  const cookieHeader = req.headers.get('cookie') || '';
  return cookieHeader.includes('admin_authenticated=true');
}

export async function GET(req: Request) {
  if (!isAdminAuthenticated(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Return the demo account list (passwords shown since this is admin-only)
  return NextResponse.json({ accounts: DEMO_ACCOUNTS });
}

export async function POST(req: Request) {
  if (!isAdminAuthenticated(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const results: { email: string; status: string; error?: string }[] = [];

  for (const account of DEMO_ACCOUNTS) {
    try {
      // Check if user already exists
      const { data: listData } = await adminClient.auth.admin.listUsers();
      const existingUser = listData?.users?.find((u) => u.email === account.email);

      let userId: string;

      if (!existingUser) {
        // Create the demo user
        const { data: created, error: createError } = await adminClient.auth.admin.createUser({
          email: account.email,
          password: account.password,
          email_confirm: true,
          user_metadata: {
            full_name: account.name,
            is_demo: true,
          },
        });

        if (createError || !created?.user) {
          results.push({ email: account.email, status: 'error', error: createError?.message });
          continue;
        }
        userId = created.user.id;

        // Insert into user_profiles table (the canonical profile table in this schema)
        await adminClient.from('user_profiles').upsert({
          id: userId,
          email: account.email,
          full_name: account.name,
          is_active: true,
          email_verified: true,
          onboarding_completed: true,
        }, { onConflict: 'id' });

      } else {
        userId = existingUser.id;
        // Ensure password is up to date
        await adminClient.auth.admin.updateUserById(userId, {
          password: account.password,
          email_confirm: true,
          user_metadata: { full_name: account.name, is_demo: true },
        });
      }

      // Upsert an active subscription for this demo user.
      // `stripe_subscription_id` is the only UNIQUE column on subscriptions, so
      // we conflict on the deterministic per-user value instead of `user_id`.
      const { error: subError } = await adminClient.from('subscriptions').upsert({
        user_id: userId,
        status: 'active',
        plan: 'demo',
        amount: 0,
        currency: 'gbp',
        stripe_subscription_id: `demo_sub_${userId}`,
        stripe_customer_id: `demo_cus_${userId}`,
        current_period_start: new Date().toISOString(),
        current_period_end: new Date(Date.now() + 10 * 365 * 24 * 60 * 60 * 1000).toISOString(), // 10 years
      }, { onConflict: 'stripe_subscription_id' });

      if (subError) {
        results.push({ email: account.email, status: 'partial', error: `User created but subscription failed: ${subError.message}` });
      } else {
        results.push({ email: account.email, status: 'success' });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      results.push({ email: account.email, status: 'error', error: msg });
    }
  }

  const allSuccess = results.every((r) => r.status === 'success');
  const anySuccess = results.some((r) => r.status === 'success');

  return NextResponse.json({
    success: anySuccess,
    allProvisioned: allSuccess,
    results,
  });
}
