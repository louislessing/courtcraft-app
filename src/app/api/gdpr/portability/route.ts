import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

/**
 * GET /api/gdpr/portability
 * Article 20 UK GDPR — Right to Data Portability
 * Returns all user data in machine-readable JSON format.
 * Logs the export in portability_export_log.
 */
export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll: () => cookieStore.getAll(),
          setAll: () => {},
        },
      }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    }

    const serviceClient = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      {
        cookies: {
          getAll: () => [],
          setAll: () => {},
        },
      }
    );

    // Gather all user data in parallel
    const [
      profileRes,
      casesRes,
      documentsRes,
      chatRes,
      financeRes,
      contactLogsRes,
      timelineRes,
      consentRes,
      gdprRequestsRes,
      courtFilingsRes,
      remindersRes,
    ] = await Promise.all([
      serviceClient.from('user_profiles').select('*').eq('id', user.id).maybeSingle(),
      serviceClient.from('cases').select('*').eq('user_id', user.id),
      serviceClient.from('documents').select('id, title, template_name, status, created_at, updated_at').eq('user_id', user.id),
      serviceClient.from('chat_messages').select('role, content, created_at').eq('user_id', user.id).limit(1000),
      serviceClient.from('finance_entries').select('*').eq('user_id', user.id),
      serviceClient.from('contact_logs').select('*').eq('user_id', user.id),
      serviceClient.from('timeline_events').select('*').eq('user_id', user.id),
      serviceClient.from('user_consent_preferences').select('*').eq('user_id', user.id).maybeSingle(),
      serviceClient.from('gdpr_requests').select('request_type, status, created_at, completed_at').eq('user_id', user.id),
      serviceClient.from('court_filings').select('*').eq('user_id', user.id).limit(200),
      serviceClient.from('court_date_reminders').select('*').eq('user_id', user.id).limit(200),
    ]);

    const tablesExported: string[] = [];
    let recordsExported = 0;

    const addTable = (name: string, data: any[] | null) => {
      if (data && data.length > 0) {
        tablesExported.push(name);
        recordsExported += data.length;
      }
      return data || [];
    };

    const exportData = {
      export_metadata: {
        export_date: new Date().toISOString(),
        export_version: '2.0',
        format: 'json',
        legal_basis: 'Article 20 UK GDPR — Right to Data Portability',
        data_controller: 'CourtCraft Advocate Ltd',
        ico_registration: 'ZB812547',
        contact: 'privacy@courtcraftadvocate.com',
      },
      user: {
        id: user.id,
        email: user.email,
        created_at: user.created_at,
        last_sign_in_at: user.last_sign_in_at,
        profile: profileRes.data,
      },
      cases: addTable('cases', casesRes.data),
      documents: addTable('documents', documentsRes.data),
      chat_history: addTable('chat_messages', chatRes.data),
      finance_entries: addTable('finance_entries', financeRes.data),
      contact_logs: addTable('contact_logs', contactLogsRes.data),
      timeline_events: addTable('timeline_events', timelineRes.data),
      court_filings: addTable('court_filings', courtFilingsRes.data),
      court_date_reminders: addTable('court_date_reminders', remindersRes.data),
      consent_preferences: consentRes.data,
      gdpr_request_history: addTable('gdpr_requests', gdprRequestsRes.data),
    };

    const jsonString = JSON.stringify(exportData, null, 2);
    const fileSizeBytes = Buffer.byteLength(jsonString, 'utf8');

    // Log the export
    await serviceClient.from('portability_export_log').insert({
      user_id: user.id,
      export_format: 'json',
      tables_exported: tablesExported,
      records_exported: recordsExported,
      file_size_bytes: fileSizeBytes,
      downloaded_at: new Date().toISOString(),
    }); // Non-blocking — Supabase queries resolve with { error } rather than throwing

    // Also log as GDPR request
    await serviceClient.from('gdpr_requests').insert({
      user_id: user.id,
      request_type: 'portability',
      status: 'completed',
      details: `Article 20 data portability export. ${recordsExported} records from ${tablesExported.length} tables. ${Math.round(fileSizeBytes / 1024)}KB.`,
      completed_at: new Date().toISOString(),
    });

    return new NextResponse(jsonString, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="courtcraft-data-export-${new Date().toISOString().split('T')[0]}.json"`,
        'Content-Length': String(fileSizeBytes),
        'X-Export-Records': String(recordsExported),
        'X-Export-Tables': tablesExported.join(','),
      },
    });
  } catch (err: any) {
    console.error('[Article 20] Portability export error:', err);
    return NextResponse.json({ error: 'Export failed' }, { status: 500 });
  }
}
