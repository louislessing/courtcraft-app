/**
 * Dashboard Intelligence Bar API
 * Handles alert CRUD, dismiss with audit_log, and badge counts for all 18 tools.
 */
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action') || 'get_alerts';

  if (action === 'get_alerts') {
    const { data: alerts, error } = await supabase
      .from('alerts')
      .select('*')
      .eq('user_id', user.id)
      .eq('dismissed', false)
      .order('priority', { ascending: true }) // CRITICAL < HIGH < MEDIUM < LOW alphabetically — we sort in JS
      .order('due_date', { ascending: true, nullsFirst: false });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    // Sort by priority order: CRITICAL → HIGH → MEDIUM → LOW
    const PRIORITY_ORDER: Record<string, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
    const sorted = (alerts || []).sort((a, b) => {
      const pa = PRIORITY_ORDER[a.priority] ?? 99;
      const pb = PRIORITY_ORDER[b.priority] ?? 99;
      if (pa !== pb) return pa - pb;
      // Then by due_date soonest first
      if (a.due_date && b.due_date) return new Date(a.due_date).getTime() - new Date(b.due_date).getTime();
      if (a.due_date) return -1;
      if (b.due_date) return 1;
      return 0;
    });

    // Normalise field names. Historic rows (e.g. from the insight scheduler)
    // populate `alert_message`, `tool` and `tool_link` rather than the
    // `message`/`tool_id`/`tool_name` the Intelligence Bar UI expects, which
    // made those alerts render with a blank message and a dead "OPEN" button.
    const normalised = sorted.map((a: any) => ({
      ...a,
      message: a.message ?? a.alert_message ?? '',
      tool_name: a.tool_name ?? a.tool ?? null,
    }));

    return NextResponse.json({ alerts: normalised });
  }

  if (action === 'get_badge_counts') {
    const { data: alerts } = await supabase
      .from('alerts')
      .select('tool_id, priority')
      .eq('user_id', user.id)
      .eq('dismissed', false);

    const counts: Record<string, number> = {};
    (alerts || []).forEach(a => {
      counts[a.tool_id] = (counts[a.tool_id] || 0) + 1;
    });

    return NextResponse.json({ counts });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const { action } = body;

  // ── Dismiss alert ──────────────────────────────────────────────────────────
  if (action === 'dismiss_alert') {
    const { alert_id } = body;
    if (!alert_id) return NextResponse.json({ error: 'alert_id required' }, { status: 400 });

    // Verify alert belongs to user and check priority
    const { data: alert } = await supabase
      .from('alerts')
      .select('alert_id, priority, alert_type, message, case_id, tool_id')
      .eq('alert_id', alert_id)
      .eq('user_id', user.id)
      .maybeSingle();

    if (!alert) return NextResponse.json({ error: 'Alert not found' }, { status: 404 });

    // CRITICAL and HIGH alerts cannot be dismissed
    if (alert.priority === 'CRITICAL' || alert.priority === 'HIGH') {
      return NextResponse.json({
        error: 'CRITICAL and HIGH priority alerts cannot be dismissed until the underlying condition is resolved.',
        priority: alert.priority,
      }, { status: 403 });
    }

    // Dismiss
    const { error: dismissError } = await supabase
      .from('alerts')
      .update({ dismissed: true, dismissed_at: new Date().toISOString(), dismissed_by: user.id })
      .eq('alert_id', alert_id)
      .eq('user_id', user.id);

    if (dismissError) return NextResponse.json({ error: dismissError.message }, { status: 500 });

    // Write to audit_log
    try {
      await supabase.from('audit_log').insert({
        user_id: user.id,
        action: 'alert_dismissed',
        entity_type: 'alert',
        entity_id: alert_id,
        details: {
          alert_type: alert.alert_type,
          priority: alert.priority,
          message: alert.message,
          case_id: alert.case_id,
          tool_id: alert.tool_id,
          dismissed_at: new Date().toISOString(),
        },
      });
    } catch { /* audit_log write failure is non-critical */ }

    return NextResponse.json({ success: true });
  }

  // ── Upsert alert (from tools) ──────────────────────────────────────────────
  if (action === 'upsert_alert') {
    const { alert } = body;
    if (!alert) return NextResponse.json({ error: 'alert required' }, { status: 400 });

    const { error } = await supabase.from('alerts').upsert({
      ...alert,
      user_id: user.id,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'alert_id' });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  }

  // ── Bulk upsert alerts ─────────────────────────────────────────────────────
  if (action === 'bulk_upsert_alerts') {
    const { alerts } = body;
    if (!Array.isArray(alerts)) return NextResponse.json({ error: 'alerts array required' }, { status: 400 });

    const rows = alerts.map(a => ({ ...a, user_id: user.id, updated_at: new Date().toISOString() }));
    const { error } = await supabase.from('alerts').upsert(rows, { onConflict: 'alert_id' });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true, count: rows.length });
  }

  // ── Delete resolved alert ──────────────────────────────────────────────────
  if (action === 'delete_alert') {
    const { alert_id } = body;
    const { error } = await supabase
      .from('alerts')
      .delete()
      .eq('alert_id', alert_id)
      .eq('user_id', user.id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
