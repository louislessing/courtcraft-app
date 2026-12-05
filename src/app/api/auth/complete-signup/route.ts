import { getClientIp, RATE_LIMITS, rateLimit } from '@/lib/rateLimit';
import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';

function createServiceRoleClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function POST(request: NextRequest) {
  // Rate limiting — prevent signup spam
  const ip = getClientIp(request);
  const rl = rateLimit(`auth:signup:${ip}`, RATE_LIMITS.auth);
  if (!rl.success) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait before trying again.' },
      {
        status: 429,
        headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) },
      }
    );
  }

  try {
    const { email, password, fullName, country, currency, amount, stripeSessionId } = await request.json();

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }

    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceRoleKey || serviceRoleKey === 'your-supabase-service-role-key-here') {
      return NextResponse.json({ error: 'Server configuration error.' }, { status: 500 });
    }

    const adminSupabase = createServiceRoleClient();

    // ── Part 3.1: Duplicate user detection ──────────────────────────────────
    const normalizedEmail = email.trim().toLowerCase();

    // Check 1 — Email duplicate
    const { data: existingByEmail } = await adminSupabase
      .from('user_profiles')
      .select('id, full_name')
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (existingByEmail) {
      // Log duplicate flag
      await adminSupabase.from('duplicate_flags').insert({
        flagged_user_id: existingByEmail.id,
        flag_type: 'duplicate_email',
        details: { email: normalizedEmail, attempted_name: fullName || '' },
      }).then(undefined, () => {});
      return NextResponse.json({
        error: 'An account with this email already exists. Please sign in instead.',
        redirect: '/sign-in',
      }, { status: 409 });
    }

    // Check 2 — Name + email combination
    if (fullName) {
      const { data: existingByNameEmail } = await adminSupabase
        .from('user_profiles')
        .select('id')
        .eq('full_name', fullName.trim())
        .eq('email', normalizedEmail)
        .maybeSingle();

      if (existingByNameEmail) {
        await adminSupabase.from('duplicate_flags').insert({
          flagged_user_id: existingByNameEmail.id,
          flag_type: 'duplicate_name_email',
          details: { email: normalizedEmail, full_name: fullName.trim() },
        }).then(undefined, () => {});
        return NextResponse.json({
          error: 'This account already exists.',
          redirect: '/sign-in',
        }, { status: 409 });
      }
    }

    // Create user with email already confirmed
    const { data, error } = await adminSupabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName || '',
        country: country || 'GB',
      },
    });

    if (error) {
      if (error.message?.toLowerCase().includes('already registered') || error.message?.toLowerCase().includes('already been registered')) {
        return NextResponse.json({ error: 'An account with this email already exists. Please sign in.', redirect: '/sign-in' }, { status: 409 });
      }
      const lowerMsg = (error.message ?? '').toLowerCase();
      if (
        lowerMsg.includes('rate limit') ||
        lowerMsg.includes('too many') ||
        lowerMsg.includes('over_request_rate_limit') ||
        (error as any).status === 429
      ) {
        return NextResponse.json(
          { error: 'Too many requests. Please wait a moment and try again.' },
          { status: 429 }
        );
      }
      console.error('Create user error:', error);
      return NextResponse.json({ error: error.message || 'Failed to create account' }, { status: 500 });
    }

    const userId = data.user?.id;

    if (userId) {
      // The 7-day free trial was removed at the client's request — new accounts
      // no longer get trial dates or a 'trial' subscription_status. Access to the
      // dashboard is open; paid subscription (Stripe) can be layered on later.
      let profileSet = false;
      for (let attempt = 0; attempt < 3; attempt++) {
        if (attempt > 0) {
          await sleep(attempt * 500);
        }
        try {
          const { error: upsertError } = await adminSupabase
            .from('user_profiles')
            .upsert(
              {
                id: userId,
                email: normalizedEmail,
                full_name: fullName || '',
                country: country || 'GB',
                email_verified: true,
                subscription_status: 'inactive',
              },
              { onConflict: 'id' }
            );

          if (!upsertError) {
            profileSet = true;
            break;
          }
          console.warn(`Profile upsert attempt ${attempt + 1} failed:`, upsertError.message);
        } catch (profileErr) {
          console.warn(`Profile upsert attempt ${attempt + 1} threw:`, profileErr);
        }
      }

      if (!profileSet) {
        console.error('Failed to set profile after 3 attempts');
      }

      // ── Subscription backfill (existing logic) ───────────────────────────
      try {
        const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
        if (stripeSecretKey) {
          const stripe = new Stripe(stripeSecretKey, { apiVersion: '2023-10-16' });
          const customers = await stripe.customers.list({ email, limit: 5 });
          const customer = customers.data[0];

          if (customer) {
            await adminSupabase
              .from('user_profiles')
              .update({
                stripe_customer_id: customer.id,
                subscription_status: 'active',
                updated_at: new Date().toISOString(),
              })
              .eq('id', userId);

            const subscriptions = await stripe.subscriptions.list({
              customer: customer.id,
              status: 'active',
              limit: 5,
            });

            const activeSub = subscriptions.data[0];
            if (activeSub) {
              const subCurrency = activeSub.currency?.toUpperCase() || currency?.toUpperCase() || 'GBP';
              const subAmount = activeSub.items.data[0]?.price?.unit_amount
                ? activeSub.items.data[0].price.unit_amount / 100
                : (amount || 35);

              const { data: existingSub } = await adminSupabase
                .from('subscriptions')
                .select('id')
                .eq('stripe_subscription_id', activeSub.id)
                .maybeSingle();

              if (!existingSub) {
                await adminSupabase
                  .from('subscriptions')
                  .insert({
                    user_id: userId,
                    stripe_subscription_id: activeSub.id,
                    stripe_customer_id: customer.id,
                    status: 'active',
                    payment_status: 'paid',
                    currency: subCurrency,
                    amount: subAmount,
                    current_period_start: new Date(activeSub.current_period_start * 1000).toISOString(),
                    current_period_end: new Date(activeSub.current_period_end * 1000).toISOString(),
                    plan: 'monthly',
                    updated_at: new Date().toISOString(),
                  });
              } else {
                await adminSupabase
                  .from('subscriptions')
                  .update({ user_id: userId, updated_at: new Date().toISOString() })
                  .eq('stripe_subscription_id', activeSub.id)
                  .is('user_id', null);
              }
            }
          }
        }
      } catch (stripeErr) {
        console.warn('[complete-signup] Stripe subscription backfill failed:', stripeErr);
      }

      // ── Send Welcome Email (Email 1 of onboarding sequence) ─────────────
      try {
        await adminSupabase.functions.invoke('send-email', {
          body: {
            type: 'trial_welcome',
            to: normalizedEmail,
            fullName: fullName || normalizedEmail,
            dashboardUrl: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://courtcraftadvocate.com'}/dashboard`,
          },
        });
      } catch (e) {
        console.warn('Welcome email failed:', e);
      }
    }

    // Redirect to dashboard with welcome param
    return NextResponse.json({ success: true, userId, redirectTo: '/dashboard?welcome=true' });
  } catch (error: unknown) {
    console.error('Complete signup error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}



