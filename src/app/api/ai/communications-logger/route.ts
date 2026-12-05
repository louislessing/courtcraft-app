import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// ─── Communication Types ──────────────────────────────────────────────────────
export const COMMUNICATION_TYPES = [
  'Email',
  'Letter',
  'Text Message / WhatsApp / Signal',
  'Phone Call',
  'In-Person Meeting',
  'Court Correspondence',
  'Solicitor Correspondence',
  'CAFCASS Contact',
  'Social Services Contact',
  'School Communication',
  'Medical Communication',
  'Police Communication',
] as const;

// ─── Auto-Flagging Rules ──────────────────────────────────────────────────────
function evaluateAutoFlag(entry: {
  communication_type: string;
  summary: string;
  verbatim_extract?: string;
  response_required: boolean;
  response_date?: string | null;
  date: string;
}): { flagged: boolean; flag_reasons: string[] } {
  const reasons: string[] = [];
  const content = `${entry.summary} ${entry.verbatim_extract || ''}`.toLowerCase();

  // Rule (b): Contains allegations
  const allegationKeywords = ['allege', 'allegation', 'accuse', 'accused', 'claim', 'lied', 'abuse', 'assault', 'threat', 'harass'];
  if (allegationKeywords.some(k => content.includes(k))) {
    reasons.push('(b) Communication contains allegations');
  }

  // Rule (c): Child safety, welfare, or whereabouts
  const childSafetyKeywords = ['child safety', 'child welfare', 'whereabouts', 'missing', 'safeguarding', 'at risk', 'harm', 'neglect', 'child protection'];
  if (childSafetyKeywords.some(k => content.includes(k))) {
    reasons.push('(c) Communication relates to child safety, welfare, or whereabouts');
  }

  // Rule (d): From court, CAFCASS, police, or social services
  const authorityTypes = ['Court Correspondence', 'CAFCASS Contact', 'Police Communication', 'Social Services Contact'];
  if (authorityTypes.includes(entry.communication_type)) {
    reasons.push('(d) Communication is from court, CAFCASS, police, or social services');
  }

  // Rule (e): Threat or hostile language
  const threatKeywords = ['threat', 'threaten', 'will regret', 'you will pay', 'hostile', 'aggressive', 'intimidat', 'warn you', 'consequences'];
  if (threatKeywords.some(k => content.includes(k))) {
    reasons.push('(e) Communication contains a threat or hostile language');
  }

  // Rule (f): Contradicts court order or undertaking
  const orderKeywords = ['court order', 'undertaking', 'breach', 'violat', 'contrary to', 'in breach', 'prohibited', 'injunction', 'penal notice'];
  if (orderKeywords.some(k => content.includes(k))) {
    reasons.push('(f) Communication contradicts a court order or undertaking');
  }

  return {
    flagged: reasons.length > 0,
    flag_reasons: reasons,
  };
}

// ─── POST — Log a communication ──────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const body = await req.json();
    const {
      case_id,
      date,
      time,
      communication_type,
      parties_involved,
      summary,
      verbatim_extract,
      response_required = false,
      response_deadline,
      response_date,
      content_type = 'verbatim', // 'verbatim' | 'user_summary'
    } = body;

    if (!case_id || !date || !communication_type || !summary) {
      return NextResponse.json({ error: 'Missing required fields: case_id, date, communication_type, summary' }, { status: 400 });
    }

    // Apply verbatim rule
    const storedVerbatim = content_type === 'verbatim' && verbatim_extract
      ? verbatim_extract
      : content_type === 'user_summary'
      ? `USER SUMMARY — Original content not provided — verify with source.\n\n${summary}`
      : verbatim_extract || null;

    // Auto-flagging evaluation
    const { flagged: autoFlagged, flag_reasons } = evaluateAutoFlag({
      communication_type,
      summary,
      verbatim_extract: storedVerbatim || '',
      response_required,
      response_date,
      date,
    });

    // Rule (a): No response within 14 days — checked at query time, not insert time
    // We store response_required and response_deadline; the dashboard checks for overdue

    const commPayload = {
      user_id: user.id,
      case_id,
      comm_date: date,
      comm_time: time || null,
      comm_type: communication_type,
      channel: communication_type, // keep channel in sync for legacy queries
      parties: parties_involved || null,
      summary,
      verbatim_extract: storedVerbatim,
      message: summary, // legacy field
      flagged: autoFlagged,
      is_flagged: autoFlagged, // legacy field
      flag_reasons: flag_reasons.length > 0 ? flag_reasons : null,
      response_required,
      requires_response: response_required, // legacy field
      response_deadline: response_deadline || null,
      response_date: response_date || null,
      responded: !!response_date,
      sentiment: 'neutral', // default; can be updated
    };

    const { data: commData, error: commError } = await supabase
      .from('communications')
      .insert(commPayload)
      .select('id')
      .single();

    if (commError) throw commError;

    const comm_id = commData.id;

    // Write to audit_log (every entry — Governing Rule 2)
    await supabase.from('audit_log').insert({
      user_id: user.id,
      case_id,
      action: 'communications_logger_entry',
      tool: 'communications_logger',
      record_id: comm_id,
      after_state: {
        comm_id,
        communication_type,
        date,
        time: time || null,
        parties_involved,
        flagged: autoFlagged,
        flag_reasons,
        response_required,
        response_deadline: response_deadline || null,
        content_type,
      },
    });

    return NextResponse.json({
      success: true,
      comm_id,
      flagged: autoFlagged,
      flag_reasons,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// ─── GET — Retrieve communications for a case ─────────────────────────────────
export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const case_id = searchParams.get('case_id');
    const flagged_only = searchParams.get('flagged_only') === 'true';
    const export_format = searchParams.get('export'); // 'court_ready'

    if (!case_id) return NextResponse.json({ error: 'case_id required' }, { status: 400 });

    let query = supabase
      .from('communications')
      .select('*')
      .eq('case_id', case_id)
      .order('comm_date', { ascending: false });

    if (flagged_only) {
      query = query.eq('is_flagged', true);
    }

    const { data: comms, error } = await query;
    if (error) throw error;

    // Rule (a): Check for unanswered comms past 14 days — flag them
    const today = new Date();
    const unansweredOverdue = (comms || []).filter(c => {
      if (!c.response_required || c.responded || c.response_date) return false;
      const commDate = new Date(c.comm_date);
      const daysSince = Math.round((today.getTime() - commDate.getTime()) / (1000 * 60 * 60 * 24));
      return daysSince >= 14;
    });

    // Auto-update flag for rule (a) overdue items
    if (unansweredOverdue.length > 0) {
      for (const c of unansweredOverdue) {
        if (!c.is_flagged) {
          await supabase.from('communications').update({
            is_flagged: true,
            flagged: true,
          }).eq('id', c.id);
        }
      }
    }

    if (export_format === 'court_ready') {
      // Return structured data for court-ready export
      return NextResponse.json({
        success: true,
        export_data: comms,
        unanswered_overdue_count: unansweredOverdue.length,
      });
    }

    return NextResponse.json({
      success: true,
      communications: comms || [],
      unanswered_overdue_count: unansweredOverdue.length,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// ─── PATCH — Mark response received (no deletion permitted) ──────────────────
export async function PATCH(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const body = await req.json();
    const { comm_id, response_date, notes } = body;

    if (!comm_id) return NextResponse.json({ error: 'comm_id required' }, { status: 400 });

    const { error } = await supabase
      .from('communications')
      .update({
        response_date: response_date || new Date().toISOString().split('T')[0],
        responded: true,
      })
      .eq('id', comm_id);

    if (error) throw error;

    // Audit log the response
    await supabase.from('audit_log').insert({
      user_id: user.id,
      action: 'communications_logger_response_recorded',
      tool: 'communications_logger',
      record_id: comm_id,
      details: { comm_id, response_date, notes },
    });

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
