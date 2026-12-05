import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { rateLimit, getClientIp, RATE_LIMITS } from '@/lib/rateLimit';

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'CourtCraftAdmin2024!';
const VAULT_PASSWORD_KEY = 'vault_password';
const VAULT_FIRST_LOGIN_KEY = 'vault_first_login_done';

// See /api/admin/auth/route.ts for an explanation of why these attributes
// are required for the cookie to round-trip through cross-site preview iframes.
const CROSS_SITE_COOKIE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  partitioned: true,
  path: '/',
};

// Helper: get supabase service client
function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

// Helper: verify admin session cookie is present
function isAdminAuthenticated(request: NextRequest): boolean {
  return request.cookies.get('admin_authenticated')?.value === 'true';
}

// GET — check vault auth status.
// Returns 200 in all "known" states ({authenticated:true} or {authenticated:false})
// rather than 401, because the client uses this as a routine status probe on every
// page load to decide whether to show the password screen. A 401 here causes
// noisy red errors in the browser devtools network panel even though it's the
// expected "needs to log in" state. We still 401 for the genuine error case
// (admin cookie missing entirely), since that should never happen for someone
// viewing the admin dashboard.
export async function GET(request: NextRequest) {
  if (!isAdminAuthenticated(request)) {
    return NextResponse.json(
      { authenticated: false, error: 'Admin authentication required' },
      { status: 401 },
    );
  }
  const vaultCookie = request.cookies.get('vault_authenticated')?.value;
  if (vaultCookie === 'true') {
    const supabase = getSupabase();
    const { data } = await supabase
      .from('admin_settings')
      .select('value')
      .eq('key', VAULT_FIRST_LOGIN_KEY)
      .single();
    const firstLoginDone = data?.value === 'true';
    return NextResponse.json({ authenticated: true, firstLoginDone });
  }
  return NextResponse.json({ authenticated: false });
}

// POST — vault login
export async function POST(request: NextRequest) {
  // Rate limiting — prevent vault brute force
  const ip = getClientIp(request);
  const rl = rateLimit(`admin:vault:${ip}`, RATE_LIMITS.admin);
  if (!rl.success) {
    return NextResponse.json(
      { error: 'Too many attempts. Please wait before trying again.' },
      {
        status: 429,
        headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) },
      }
    );
  }

  if (!isAdminAuthenticated(request)) {
    return NextResponse.json({ error: 'Admin authentication required' }, { status: 401 });
  }

  try {
    const { password } = await request.json();
    if (!password) {
      return NextResponse.json({ error: 'Password required' }, { status: 400 });
    }

    const supabase = getSupabase();

    // Get stored vault password (falls back to admin password on first use)
    const { data: vaultPwRow } = await supabase
      .from('admin_settings')
      .select('value')
      .eq('key', VAULT_PASSWORD_KEY)
      .single();

    const storedVaultPassword = vaultPwRow?.value || ADMIN_PASSWORD;

    if (password !== storedVaultPassword) {
      return NextResponse.json({ error: 'Invalid vault password. Access denied.' }, { status: 401 });
    }

    // Check if this is first login
    const { data: firstLoginRow } = await supabase
      .from('admin_settings')
      .select('value')
      .eq('key', VAULT_FIRST_LOGIN_KEY)
      .single();

    const firstLoginDone = firstLoginRow?.value === 'true';

    // If first login hasn't been done yet, mark it as in-progress (user must change password)
    const response = NextResponse.json({
      success: true,
      firstLoginDone,
      requirePasswordChange: !firstLoginDone,
    });

    response.cookies.set('vault_authenticated', 'true', {
      ...CROSS_SITE_COOKIE,
      maxAge: 60 * 60 * 4, // 4 hours
    });

    return response;
  } catch {
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

// PATCH — change vault password
export async function PATCH(request: NextRequest) {
  if (!isAdminAuthenticated(request)) {
    return NextResponse.json({ error: 'Admin authentication required' }, { status: 401 });
  }
  if (request.cookies.get('vault_authenticated')?.value !== 'true') {
    return NextResponse.json({ error: 'Vault authentication required' }, { status: 401 });
  }

  try {
    const { currentPassword, newPassword } = await request.json();
    if (!newPassword) {
      return NextResponse.json({ error: 'New password required' }, { status: 400 });
    }
    if (newPassword.length < 12) {
      return NextResponse.json({ error: 'New password must be at least 12 characters' }, { status: 400 });
    }

    const supabase = getSupabase();

    // Check if this is first-time setup (vault password never been set)
    const { data: firstLoginRow } = await supabase
      .from('admin_settings')
      .select('value')
      .eq('key', VAULT_FIRST_LOGIN_KEY)
      .single();

    const firstLoginDone = firstLoginRow?.value === 'true';

    // Only verify current password if vault has been set up before
    if (firstLoginDone) {
      if (!currentPassword) {
        return NextResponse.json({ error: 'Current and new password required' }, { status: 400 });
      }

      const { data: vaultPwRow } = await supabase
        .from('admin_settings')
        .select('value')
        .eq('key', VAULT_PASSWORD_KEY)
        .single();

      const storedVaultPassword = vaultPwRow?.value || ADMIN_PASSWORD;
      if (currentPassword !== storedVaultPassword) {
        return NextResponse.json({ error: 'Current password is incorrect' }, { status: 401 });
      }
    }

    // Update vault password
    await supabase
      .from('admin_settings')
      .upsert({ key: VAULT_PASSWORD_KEY, value: newPassword, updated_at: new Date().toISOString() }, { onConflict: 'key' });

    // Mark first login as done
    await supabase
      .from('admin_settings')
      .upsert({ key: VAULT_FIRST_LOGIN_KEY, value: 'true', updated_at: new Date().toISOString() }, { onConflict: 'key' });

    return NextResponse.json({ success: true, message: 'Vault password updated successfully' });
  } catch {
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

// DELETE — logout from vault
export async function DELETE() {
  const response = NextResponse.json({ success: true });
  response.cookies.set('vault_authenticated', '', {
    ...CROSS_SITE_COOKIE,
    maxAge: 0,
  });
  return response;
}
