import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const type = searchParams.get('type');
  const next = searchParams.get('next') ?? '/dashboard';

  // Use the configured site URL as canonical base — falls back to published domain
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    'https://courtcraftadvocate.com';

  if (code) {
    const supabase = await createClient();
    const { data: sessionData, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Redirect to reset-password if this is a password recovery flow
      if (type === 'recovery') {
        return NextResponse.redirect(`${siteUrl}/reset-password`);
      }

      // Also detect recovery via the session's AMR (authentication method reference)
      const amr = (sessionData?.session as any)?.user?.amr;
      const isRecovery =
        Array.isArray(amr) && amr.some((a: any) => a?.method === 'recovery');
      if (isRecovery) {
        return NextResponse.redirect(`${siteUrl}/reset-password`);
      }

      // Check onboarding status — new users must complete onboarding first
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase
          .from('user_profiles')
          .select('onboarding_completed')
          .eq('id', user.id)
          .single();

        // Not yet onboarded — send to onboarding first
        if (profile && profile.onboarding_completed === false) {
          return NextResponse.redirect(`${siteUrl}/onboarding`);
        }
      }

      // Onboarding done (or no profile yet) — go to the requested destination
      // Subscription gating is handled by middleware on each protected route
      return NextResponse.redirect(`${siteUrl}${next}`);
    }
  }

  // If no code but type=recovery is in the URL, still redirect to reset-password
  if (type === 'recovery') {
    return NextResponse.redirect(`${siteUrl}/reset-password`);
  }

  return NextResponse.redirect(`${siteUrl}/sign-in`);
}
