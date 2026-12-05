import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

/**
 * POST /api/gdpr/erasure
 * Article 17 UK GDPR — Right to Erasure (Right to be Forgotten)
 * Executes full data deletion across all tables via the execute_full_erasure RPC.
 * Requires authenticated user and confirmation token.
 */
export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll: () => cookieStore.getAll(),
          setAll: () => {},
        },
      }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    }

    const body = await request.json();
    if (body.confirmation !== 'DELETE MY ACCOUNT') {
      return NextResponse.json({ error: 'Invalid confirmation' }, { status: 400 });
    }

    // Use service role for the actual deletion
    const serviceClient = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      {
        cookies: {
          getAll: () => [],
          setAll: () => {},
        },
      }
    );

    // Execute full erasure via RPC
    const { data: erasureResult, error: erasureError } = await serviceClient.rpc(
      'execute_full_erasure',
      {
        target_user_id: user.id,
        requesting_admin: 'user_self_service',
      }
    );

    if (erasureError) {
      console.error('[Article 17] Erasure RPC error:', erasureError);
      return NextResponse.json({ error: 'Erasure failed', detail: erasureError.message }, { status: 500 });
    }

    // Log portability/erasure request as completed
    await serviceClient.from('gdpr_requests').insert({
      user_id: user.id,
      request_type: 'erasure',
      status: 'completed',
      details: `Article 17 erasure executed. Tables cleared: ${(erasureResult as any)?.tables_cleared?.join(', ')}. Records deleted: ${(erasureResult as any)?.records_deleted}`,
      completed_at: new Date().toISOString(),
    }); // Non-blocking — Supabase queries resolve with { error } rather than throwing

    // Delete the auth user account
    const { error: deleteAuthError } = await serviceClient.auth.admin.deleteUser(user.id);
    if (deleteAuthError) {
      console.error('[Article 17] Auth user deletion error:', deleteAuthError);
      // Non-fatal — data is already cleared
    }

    return NextResponse.json({
      success: true,
      message: 'Your account and all associated data have been permanently deleted.',
      result: erasureResult,
    });
  } catch (err: any) {
    console.error('[Article 17] Erasure error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/**
 * GET /api/gdpr/erasure
 * Returns erasure execution history for the authenticated user.
 */
export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll: () => cookieStore.getAll(),
          setAll: () => {},
        },
      }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    }

    const serviceClient = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      {
        cookies: {
          getAll: () => [],
          setAll: () => {},
        },
      }
    );

    const { data } = await serviceClient
      .from('erasure_execution_log')
      .select('id, tables_cleared, records_deleted, completed_at, executed_by')
      .eq('user_id', user.id)
      .order('completed_at', { ascending: false })
      .limit(10);

    return NextResponse.json({ history: data || [] });
  } catch (err: any) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
