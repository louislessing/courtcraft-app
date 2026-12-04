/**
 * Netlify Background Function — Document Investigator analysis.
 *
 * Background functions run for up to 15 minutes (vs. the ~30s synchronous
 * limit that was killing the analysis with a 504 "Inactivity Timeout"). The
 * `-background` filename suffix makes Netlify return a 202 to the caller
 * immediately and keep this running in the background.
 *
 * Invoked by /api/ai/document-investigator (the "start" endpoint) with the
 * investigation_reports row id to fill in. The result is written back to that
 * row; the browser polls it for completion.
 */

import type { Config, Context } from '@netlify/functions';
import { processInvestigation, type InvestigationPayload } from '../../src/lib/ai/runInvestigation';

export default async (req: Request, _context: Context): Promise<Response> => {
  try {
    const payload = (await req.json()) as InvestigationPayload;

    if (!payload?.reportId || !payload?.documentContent || !payload?.userId) {
      return new Response('Missing reportId, documentContent or userId', { status: 400 });
    }

    await processInvestigation(payload);
    return new Response('ok');
  } catch (err) {
    // The error is also recorded on the investigation_reports row by
    // processInvestigation; this catch just prevents an unhandled rejection.
    console.error('[investigate-background] failed:', err);
    return new Response('error', { status: 500 });
  }
};

export const config: Config = {
  // `-background` suffix already enables background mode; keep the default
  // invocation path (/.netlify/functions/investigate-background).
};
