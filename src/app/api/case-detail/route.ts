import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

/**
 * Case detail — the complete history/dossier for a single case.
 *
 * Aggregates the case record, its documents (with AI-extracted parties & dates
 * from the Document Investigator), communications and timeline, then derives a
 * de-duplicated list of "key people" and "key dates" across everything.
 */

function toDDMMYYYY(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const caseId = searchParams.get('caseId');

    if (!userId || !caseId) {
      return NextResponse.json({ error: 'userId and caseId required' }, { status: 400 });
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const { data: caseRow, error: caseErr } = await supabase
      .from('cases')
      .select('id, user_id, case_number, title, case_type, court_name, applicant_name, respondent_name, status, notes, created_at')
      .eq('id', caseId)
      .maybeSingle();

    if (caseErr) return NextResponse.json({ error: caseErr.message }, { status: 500 });
    if (!caseRow) return NextResponse.json({ error: 'Case not found' }, { status: 404 });

    // Authorisation: owner, or an active member of the case chat.
    let authorised = caseRow.user_id === userId;
    if (!authorised) {
      const { data: membership } = await supabase
        .from('case_members')
        .select('id')
        .eq('case_id', caseId)
        .eq('user_id', userId)
        .eq('status', 'active')
        .maybeSingle()
        .then(r => r, () => ({ data: null }));
      authorised = !!membership;
    }
    if (!authorised) {
      return NextResponse.json({ error: 'Not authorised for this case' }, { status: 403 });
    }

    const [docsRes, commsRes, timelineRes] = await Promise.all([
      supabase
        .from('file_uploads')
        .select('id, file_name, mime_type, file_size, category, ai_document_type, ai_summary, ai_parties, ai_dates, ai_key_facts, ai_legal_significance, created_at')
        .eq('case_id', caseId)
        .order('created_at', { ascending: false }),
      supabase
        .from('communications')
        .select('id, comm_date, comm_time, comm_type, channel, parties, summary, flagged, is_flagged, response_required, responded')
        .eq('case_id', caseId)
        .order('comm_date', { ascending: false }),
      supabase
        .from('timeline_events')
        .select('id, event_date, title, description')
        .eq('case_id', caseId)
        .order('event_date', { ascending: true })
        .then(r => r, () => ({ data: [] })),
    ]);

    const documents = docsRes.data || [];
    const communications = commsRes.data || [];
    const timeline = (timelineRes.data || []) as Record<string, unknown>[];

    // ── Derive key people ──────────────────────────────────────────────────────
    const peopleMap = new Map<string, { name: string; sources: Set<string> }>();
    const addPerson = (name: string | null | undefined, source: string) => {
      const n = (name || '').trim();
      if (!n) return;
      const key = n.toLowerCase();
      if (!peopleMap.has(key)) peopleMap.set(key, { name: n, sources: new Set() });
      peopleMap.get(key)!.sources.add(source);
    };
    addPerson(caseRow.applicant_name, 'Applicant');
    addPerson(caseRow.respondent_name, 'Respondent');
    for (const d of documents) {
      for (const p of ((d.ai_parties as string[] | null) || [])) addPerson(p, (d.file_name as string) || 'Document');
    }
    for (const c of communications) {
      if (c.parties) String(c.parties).split(/[;,]/).forEach(p => addPerson(p, 'Communication'));
    }

    const keyPeople = Array.from(peopleMap.values())
      .map(p => ({ name: p.name, sources: Array.from(p.sources).slice(0, 5) }))
      .sort((a, b) => b.sources.length - a.sources.length)
      .slice(0, 40);

    // ── Derive key dates ───────────────────────────────────────────────────────
    interface KeyDate { date: string; label: string; source: string }
    const keyDates: KeyDate[] = [];
    keyDates.push({ date: toDDMMYYYY(caseRow.created_at), label: 'Case opened', source: 'Case' });
    for (const d of documents) {
      for (const dt of ((d.ai_dates as string[] | null) || [])) {
        // ai_dates are formatted "DD/MM/YYYY: description"
        const parts = String(dt).split(':');
        const datePart = parts[0];
        const rest = parts.slice(1);
        keyDates.push({ date: datePart.trim(), label: rest.join(':').trim() || 'Mentioned', source: (d.file_name as string) || 'Document' });
      }
    }
    for (const c of communications) {
      keyDates.push({ date: toDDMMYYYY(c.comm_date as string), label: `${c.comm_type || c.channel || 'Communication'}`, source: 'Communication' });
    }
    for (const t of timeline) {
      keyDates.push({ date: toDDMMYYYY(t.event_date as string), label: String(t.title || 'Event'), source: 'Timeline' });
    }

    return NextResponse.json({
      success: true,
      case: caseRow,
      documents,
      communications,
      timeline,
      keyPeople,
      keyDates: keyDates.filter(k => k.date),
      counts: {
        documents: documents.length,
        communications: communications.length,
        people: keyPeople.length,
        dates: keyDates.length,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to load case';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
