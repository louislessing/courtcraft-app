/**
 * PROMPT BLOCK 5.3 — TOOL 9: DOCUMENT INVESTIGATOR
 * API Route — Deep intelligent analysis of uploaded documents
 *
 * FROZEN DOCUMENT RULE: This tool reads and analyses only.
 * It NEVER modifies, edits, paraphrases the content of, restructures,
 * or changes any source document under any circumstance.
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { processInvestigation, type InvestigationPayload } from '@/lib/ai/runInvestigation';

// On Netlify the synchronous request is killed at ~30s (504 "Inactivity
// Timeout") long before a full analysis (60–90s) finishes. So POST no longer
// runs the analysis inline: it creates an investigation_reports row, hands the
// work to a Netlify Background Function (15 min limit) in production — or runs
// it inline on the long-lived dev/preview server — and returns a job id the
// browser polls via GET.
export const maxDuration = 800;
export const dynamic = 'force-dynamic';

function getSiteUrl(req: NextRequest): string {
  return (
    process.env.URL ||
    process.env.DEPLOY_PRIME_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    new URL(req.url).origin
  );
}

// ─── START a new investigation job ───────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      documentContent,
      documentName,
      documentId,
      caseId,
      userId,
      allVaultDocuments,
    } = body;

    if (!documentContent || !userId) {
      return NextResponse.json({ error: 'Missing documentContent or userId' }, { status: 400 });
    }

    const supabase = createSupabaseAdmin(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const investigatedDate = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    const reportTitle = `Investigation Report — ${documentName || 'Document'} — ${investigatedDate}`;

    // Create the placeholder row the background job (and the poller) will use.
    const { data: jobRow, error: jobErr } = await supabase
      .from('investigation_reports')
      .insert({
        user_id: userId,
        case_id: caseId || null,
        source_file_id: documentId || null,
        doc_name: reportTitle,
        source_doc_name: documentName || null,
        report_content: '',
        status: 'processing',
        pushed_to: ['case_insights', 'court_report_builder'],
      })
      .select('id')
      .single();

    if (jobErr || !jobRow) {
      return NextResponse.json(
        { error: 'Could not start investigation', details: jobErr?.message || 'insert failed' },
        { status: 500 }
      );
    }

    const reportId: string = jobRow.id;
    const payload: InvestigationPayload = {
      reportId,
      documentContent,
      documentName: documentName || null,
      documentId: documentId || null,
      caseId: caseId || null,
      userId,
      allVaultDocuments,
    };

    // In a production build the request runs inside a serverless function that
    // is frozen the moment we respond, so fire-and-forget work would be killed.
    // Hand off to the Netlify Background Function instead. The dev/preview
    // server (`next dev`) is long-lived, so there we just run it inline.
    const isServerless =
      process.env.NODE_ENV === 'production' ||
      !!process.env.AWS_LAMBDA_FUNCTION_NAME ||
      !!process.env.NETLIFY;

    if (isServerless) {
      // Production: hand off to the Netlify Background Function (15 min limit).
      // It returns 202 immediately, so this await resolves fast.
      try {
        const bgUrl = `${getSiteUrl(req)}/.netlify/functions/investigate-background`;
        const bgRes = await fetch(bgUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!bgRes.ok && bgRes.status !== 202) {
          throw new Error(`Background function returned ${bgRes.status}`);
        }
      } catch (dispatchErr: any) {
        await supabase
          .from('investigation_reports')
          .update({
            status: 'error',
            error_message: `Could not start background analysis: ${dispatchErr?.message || dispatchErr}`,
          })
          .eq('id', reportId);
        return NextResponse.json(
          { error: 'Could not start background analysis', details: dispatchErr?.message || String(dispatchErr) },
          { status: 502 }
        );
      }
    } else {
      // Dev / preview (long-lived Node server): run it without blocking the
      // response. The promise keeps running after we reply.
      void processInvestigation(payload);
    }

    return NextResponse.json({ jobId: reportId, status: 'processing' });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}

// ─── Poll a job / fetch a saved report / list history ────────────────────────
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const caseId = searchParams.get('caseId');
    const userId = searchParams.get('userId');
    const reportId = searchParams.get('reportId');

    if (!userId) {
      return NextResponse.json({ error: 'Missing userId' }, { status: 400 });
    }

    const supabase = createSupabaseAdmin(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // Fetch a single report/job (full text + status) — used for polling and to
    // re-open a saved report from History.
    if (reportId) {
      const { data, error } = await supabase
        .from('investigation_reports')
        .select('id, case_id, source_file_id, doc_name, source_doc_name, report_content, status, error_message, pushed_to, investigated_at, created_at')
        .eq('user_id', userId)
        .eq('id', reportId)
        .maybeSingle();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      if (!data) {
        return NextResponse.json({ error: 'Report not found' }, { status: 404 });
      }
      return NextResponse.json({ report: data });
    }

    // List past reports (completed only — keeps History clean and the payload
    // small). Legacy rows default to status='complete'.
    let query = supabase
      .from('investigation_reports')
      .select('id, case_id, source_file_id, doc_name, source_doc_name, pushed_to, investigated_at, created_at, status')
      .eq('user_id', userId)
      .eq('status', 'complete')
      .order('created_at', { ascending: false });

    if (caseId) {
      query = query.eq('case_id', caseId);
    }

    const { data, error } = await query.limit(50);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ reports: data || [] });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}
