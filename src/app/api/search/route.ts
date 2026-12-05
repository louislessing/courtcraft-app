import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

/**
 * Global search — find a case by case ID, a person's name, or a date.
 *
 * Searches across:
 *   • cases            — case_number, title, applicant/respondent names
 *   • file_uploads     — file name, AI-extracted parties (names) and dates,
 *                        summary, document type (Document Investigator data)
 *   • communications   — parties, summary, type, date
 *
 * Results are grouped by case, with the matched snippets attached so the user
 * can see *why* each case matched (e.g. "Document mentions 'Jane Doe'").
 */

type MatchKind = 'case' | 'document' | 'communication';
type MatchField = 'case_id' | 'name' | 'date' | 'text';

interface Match {
  kind: MatchKind;
  field: MatchField;
  text: string;
  source?: string | null;
}

interface CaseRow {
  id: string;
  case_number: string | null;
  title: string | null;
  applicant_name: string | null;
  respondent_name: string | null;
  court_name: string | null;
  status: string | null;
  created_at: string | null;
}

function toDDMMYYYY(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}

function hit(haystack: unknown, needle: string): boolean {
  if (!haystack) return false;
  return String(haystack).toLowerCase().includes(needle);
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const qRaw = (searchParams.get('q') || '').trim();

    if (!userId) {
      return NextResponse.json({ error: 'userId required' }, { status: 400 });
    }
    if (qRaw.length < 2) {
      return NextResponse.json({ success: true, results: [], query: qRaw });
    }

    const q = qRaw.toLowerCase();
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const [casesRes, docsRes, commsRes] = await Promise.all([
      supabase
        .from('cases')
        .select('id, case_number, title, applicant_name, respondent_name, court_name, status, created_at')
        .eq('user_id', userId)
        .limit(500),
      supabase
        .from('file_uploads')
        .select('id, case_id, file_name, ai_parties, ai_dates, ai_summary, ai_document_type, category, description, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(800),
      supabase
        .from('communications')
        .select('id, case_id, comm_date, comm_type, parties, summary')
        .eq('user_id', userId)
        .order('comm_date', { ascending: false })
        .limit(800),
    ]);

    const cases = (casesRes.data || []) as CaseRow[];
    const caseById = new Map<string, CaseRow>();
    cases.forEach(c => caseById.set(c.id, c));

    // Accumulate matches per case (plus an "unlinked" bucket for orphan docs/comms)
    const grouped = new Map<string, { case: CaseRow | null; matches: Match[] }>();
    const ensure = (caseId: string | null) => {
      const key = caseId || '__unlinked__';
      if (!grouped.has(key)) {
        grouped.set(key, { case: caseId ? caseById.get(caseId) || null : null, matches: [] });
      }
      return grouped.get(key)!;
    };

    // ── Cases ────────────────────────────────────────────────────────────────
    for (const c of cases) {
      const m: Match[] = [];
      if (hit(c.case_number, q) || hit(c.id, q)) m.push({ kind: 'case', field: 'case_id', text: c.case_number || c.id });
      if (hit(c.title, q)) m.push({ kind: 'case', field: 'text', text: c.title! });
      if (hit(c.applicant_name, q)) m.push({ kind: 'case', field: 'name', text: c.applicant_name! });
      if (hit(c.respondent_name, q)) m.push({ kind: 'case', field: 'name', text: c.respondent_name! });
      if (hit(toDDMMYYYY(c.created_at), q)) m.push({ kind: 'case', field: 'date', text: `Opened ${toDDMMYYYY(c.created_at)}` });
      if (m.length) ensure(c.id).matches.push(...m);
    }

    // ── Documents (Document Investigator AI extraction) ───────────────────────
    for (const d of (docsRes.data || []) as Record<string, unknown>[]) {
      const m: Match[] = [];
      const parties = (d.ai_parties as string[] | null) || [];
      const dates = (d.ai_dates as string[] | null) || [];
      const fileName = (d.file_name as string) || 'Document';

      for (const p of parties) if (hit(p, q)) m.push({ kind: 'document', field: 'name', text: p, source: fileName });
      for (const dt of dates) if (hit(dt, q)) m.push({ kind: 'document', field: 'date', text: dt, source: fileName });
      if (hit(d.file_name, q)) m.push({ kind: 'document', field: 'text', text: fileName, source: fileName });
      if (hit(d.ai_document_type, q)) m.push({ kind: 'document', field: 'text', text: String(d.ai_document_type), source: fileName });
      if (hit(d.category, q)) m.push({ kind: 'document', field: 'text', text: String(d.category), source: fileName });
      if (hit(d.ai_summary, q)) m.push({ kind: 'document', field: 'text', text: `Mentioned in ${fileName}`, source: fileName });
      if (hit(d.description, q)) m.push({ kind: 'document', field: 'text', text: String(d.description), source: fileName });

      if (m.length) ensure((d.case_id as string) || null).matches.push(...m);
    }

    // ── Communications ────────────────────────────────────────────────────────
    for (const c of (commsRes.data || []) as Record<string, unknown>[]) {
      const m: Match[] = [];
      const ddmm = toDDMMYYYY(c.comm_date as string);
      if (hit(c.parties, q)) m.push({ kind: 'communication', field: 'name', text: String(c.parties) });
      if (hit(c.comm_date, q) || hit(ddmm, q)) m.push({ kind: 'communication', field: 'date', text: `Communication ${ddmm}` });
      if (hit(c.comm_type, q)) m.push({ kind: 'communication', field: 'text', text: String(c.comm_type) });
      if (hit(c.summary, q)) m.push({ kind: 'communication', field: 'text', text: String(c.summary).slice(0, 80) });
      if (m.length) ensure((c.case_id as string) || null).matches.push(...m);
    }

    // ── Shape results ──────────────────────────────────────────────────────────
    const results = Array.from(grouped.entries())
      .map(([key, val]) => {
        const c = val.case;
        // De-duplicate identical matches
        const seen = new Set<string>();
        const matches = val.matches.filter(mm => {
          const sig = `${mm.kind}|${mm.field}|${mm.text}|${mm.source || ''}`;
          if (seen.has(sig)) return false;
          seen.add(sig);
          return true;
        });
        return {
          caseId: c?.id || null,
          unlinked: key === '__unlinked__',
          caseNumber: c?.case_number || null,
          title: c?.title || null,
          applicantName: c?.applicant_name || null,
          respondentName: c?.respondent_name || null,
          status: c?.status || null,
          matchCount: matches.length,
          matches: matches.slice(0, 6),
        };
      })
      .filter(r => r.matchCount > 0)
      .sort((a, b) => b.matchCount - a.matchCount)
      .slice(0, 12);

    return NextResponse.json({ success: true, query: qRaw, results });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Search failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
