import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { DEMO_ACCOUNTS, LEGACY_DEMO } from '@/lib/demo-accounts';

export async function POST(req: Request) {
  try {
    // Only allow provisioning for demo emails — read the target email from body
    const body = await req.json().catch(() => ({}));
    const targetEmail: string | undefined = body?.email?.trim().toLowerCase();

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Determine which accounts to provision
    const allAccounts = [...DEMO_ACCOUNTS, LEGACY_DEMO];
    const accountsToProvision = targetEmail
      ? allAccounts.filter((a) => a.email === targetEmail)
      : allAccounts;

    if (accountsToProvision.length === 0) {
      return NextResponse.json({ error: 'Not a demo account' }, { status: 400 });
    }

    // Validate it's actually a demo email
    const isDemoEmail = (email: string) =>
      email.endsWith('@courtcraft.io') &&
      (email.startsWith('demo') || email === 'demo@courtcraft.io');

    for (const acc of accountsToProvision) {
      if (!isDemoEmail(acc.email)) {
        return NextResponse.json({ error: 'Not a demo account' }, { status: 400 });
      }
    }

    const results: { email: string; status: string; error?: string }[] = [];

    for (const account of accountsToProvision) {
      try {
        // List users to check existence
        const { data: listData } = await adminClient.auth.admin.listUsers({ perPage: 1000 });
        const existingUser = listData?.users?.find((u) => u.email === account.email);

        let userId: string;

        if (!existingUser) {
          // Create the demo user with email already confirmed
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
        } else {
          userId = existingUser.id;
          // Ensure password and confirmation are correct
          await adminClient.auth.admin.updateUserById(userId, {
            password: account.password,
            email_confirm: true,
            user_metadata: { full_name: account.name, is_demo: true },
          });
        }

        // Upsert profile (real table is `user_profiles`, not `profiles`)
        await adminClient.from('user_profiles').upsert(
          {
            id: userId,
            email: account.email,
            full_name: account.name,
            is_active: true,
            email_verified: true,
            onboarding_completed: true,
            subscription_status: 'active',
          },
          { onConflict: 'id' }
        );

        // Upsert active subscription (10-year demo subscription, no Stripe required).
        // Only `stripe_subscription_id` is UNIQUE in the schema, so we conflict on
        // a deterministic per-user value rather than `user_id` (which has no unique constraint).
        const { error: subError } = await adminClient.from('subscriptions').upsert(
          {
            user_id: userId,
            status: 'active',
            plan: 'demo',
            amount: 0,
            currency: 'gbp',
            stripe_subscription_id: `demo_sub_${userId}`,
            stripe_customer_id: `demo_cus_${userId}`,
            current_period_start: new Date().toISOString(),
            current_period_end: new Date(
              Date.now() + 10 * 365 * 24 * 60 * 60 * 1000
            ).toISOString(),
          },
          { onConflict: 'stripe_subscription_id' }
        );

        if (subError) {
          results.push({
            email: account.email,
            status: 'partial',
            error: `User ready but subscription failed: ${subError.message}`,
          });
        } else {
          results.push({ email: account.email, status: 'success' });
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unknown error';
        results.push({ email: account.email, status: 'error', error: msg });
      }
    }

    const anySuccess = results.some((r) => r.status === 'success' || r.status === 'partial');
    return NextResponse.json({ success: anySuccess, results });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
