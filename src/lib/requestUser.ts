import type { NextRequest } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient as createServerClient } from '@/lib/supabase/server';

/** Signed-in user id from the session cookie, falling back to a Bearer access token. */
export async function resolveRequestUserId(
  request: NextRequest,
  admin: SupabaseClient
): Promise<string | null> {
  try {
    const supabase = await createServerClient();
    const { data } = await supabase.auth.getUser();
    if (data?.user?.id) return data.user.id;
  } catch {
    // fall through to bearer token
  }
  const auth = request.headers.get('authorization') || '';
  const token = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7) : '';
  if (!token) return null;
  const { data } = await admin.auth.getUser(token);
  return data?.user?.id || null;
}
