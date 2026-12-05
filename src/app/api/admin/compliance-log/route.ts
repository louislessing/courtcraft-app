import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

function isAdminAuthenticated(request: NextRequest): boolean {
  const cookie = request.cookies.get('admin_authenticated')?.value;
  return cookie === 'true';
}

function getAdminSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}

export async function GET(request: NextRequest) {
  if (!isAdminAuthenticated(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const limit = Math.min(parseInt(searchParams.get('limit') || '100', 10), 200);
  const category = searchParams.get('category') || undefined;
  const toolName = searchParams.get('tool_name') || undefined;
  const since = searchParams.get('since') || undefined;

  try {
    const supabase = getAdminSupabase();
    let query = supabase
      .from('super_agent_compliance_log')
      .select('id, timestamp, tool_name, category, inputs, outcome, outcome_status, session_id')
      .order('timestamp', { ascending: false })
      .limit(limit);

    if (category) query = query.eq('category', category);
    if (toolName) query = query.eq('tool_name', toolName);
    if (since) query = query.gte('timestamp', since);

    const { data, error } = await query;
    if (error) {
      // Table may not exist yet if migration hasn't run
      if (error.message.includes('does not exist') || error.code === '42P01') {
        return NextResponse.json({ entries: [], total: 0, note: 'Compliance log table not yet created. Run migrations to enable.' });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const categoryCounts: Record<string, number> = {};
    const toolCounts: Record<string, number> = {};
    for (const row of data ?? []) {
      categoryCounts[row.category] = (categoryCounts[row.category] || 0) + 1;
      toolCounts[row.tool_name] = (toolCounts[row.tool_name] || 0) + 1;
    }

    return NextResponse.json({
      total: data?.length ?? 0,
      categorySummary: categoryCounts,
      toolSummary: toolCounts,
      entries: data ?? [],
      fetchedAt: new Date().toISOString(),
    });
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
