import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { LEGACY_DEMO } from '@/lib/demo-accounts';

/**
 * Legacy demo-login provisioning endpoint.
 * Kept for backwards compatibility with any old client code that still calls it.
 * New code should use `/api/auth/provision-demo` which provisions the full
 * DEMO_ACCOUNTS array and is wired into the sign-in fallback flow.
 *
 * This route now reads its credentials from the single source of truth in
 * `src/lib/demo-accounts.ts` rather than duplicating them inline.
 */
export async function POST() {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: listData } = await adminClient.auth.admin.listUsers();
    const existingUser = listData?.users?.find((u) => u.email === LEGACY_DEMO.email);

    if (!existingUser) {
      const { error: createError } = await adminClient.auth.admin.createUser({
        email: LEGACY_DEMO.email,
        password: LEGACY_DEMO.password,
        email_confirm: true,
        user_metadata: {
          full_name: LEGACY_DEMO.name,
          is_demo: true,
        },
      });

      if (createError) {
        return NextResponse.json(
          { error: `Failed to create demo user: ${createError.message}` },
          { status: 500 },
        );
      }
    } else {
      const { error: updateError } = await adminClient.auth.admin.updateUserById(existingUser.id, {
        password: LEGACY_DEMO.password,
        email_confirm: true,
      });

      if (updateError) {
        return NextResponse.json(
          { error: `Failed to update demo user: ${updateError.message}` },
          { status: 500 },
        );
      }
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
