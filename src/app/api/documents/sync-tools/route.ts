import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { syncPushedDocumentsToTools } from '@/lib/toolSync';
import { resolveRequestUserId } from '@/lib/requestUser';

export const dynamic = 'force-dynamic';

// Called when a tool opens: makes sure every document pushed to it from the
// Document Uploader actually exists inside that tool.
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
    const activeCaseId = typeof body.caseId === 'string' ? body.caseId : null;

    const result = await syncPushedDocumentsToTools(admin, userId, { activeCaseId });
    if (result.errors.length) console.error('sync-tools errors:', result.errors.slice(0, 5));
    return NextResponse.json({ success: true, ...result });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Sync failed' }, { status: 500 });
  }
}
