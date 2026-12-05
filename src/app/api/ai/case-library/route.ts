import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { buildCaseLibrary } from '@/lib/caseLibrary';
import { resolveRequestUserId } from '@/lib/requestUser';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
    const userId = await resolveRequestUserId(request, admin);
    if (!userId) {
      return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const query = typeof body.query === 'string' ? body.query.slice(0, 4000) : '';
    const activeCaseId = typeof body.caseId === 'string' ? body.caseId : null;

    const library = await buildCaseLibrary(admin, { userId, activeCaseId, query });
    return NextResponse.json({ success: true, ...library });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Could not load case library' }, { status: 500 });
  }
}
