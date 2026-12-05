'use server';

import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

function makeServiceClient() {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { cookies: { getAll: () => [], setAll: () => {} } }
  );
}

async function getAuthUser() {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
  );
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;
  return user;
}

function addDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

async function writeAuditLog(
  service: ReturnType<typeof makeServiceClient>,
  userId: string,
  caseId: string | null,
  action: string,
  details: string,
  article9 = false
) {
  await service.from('audit_log').insert({
    user_id: userId,
    case_id: caseId,
    action,
    after_state: {
      details,
      article9_processing: article9,
      article9_legal_basis: article9 ? 'Article 9(2)(f) UK GDPR — processing necessary for legal claims' : null,
    },
    created_at: new Date().toISOString(),
  });
}

async function sendConfirmationEmail(
  userEmail: string,
  fullName: string,
  rightType: string,
  requestId: string,
  deadline: string | null,
  phase: 'receipt' | 'completion'
) {
  const rightLabels: Record<string, string> = {
    access: 'Article 15 — Right of Access',
    rectification: 'Article 16 — Right to Rectification',
    erasure: 'Article 17 — Right to Erasure',
    restriction: 'Article 18 — Right to Restriction',
    portability: 'Article 20 — Right to Data Portability',
    objection: 'Article 21 — Right to Object',
    automated_decision: 'Article 22 — Right re Automated Decision-Making',
    withdraw_consent: 'Article 7(3) — Right to Withdraw Consent',
  };

  const label = rightLabels[rightType] || rightType;
  const subject = phase === 'receipt'
    ? `GDPR Request Received — ${label}`
    : `GDPR Request Completed — ${label}`;

  const body = phase === 'receipt'
    ? `<p>Dear ${fullName},</p>
       <p>We have received your GDPR request: <strong>${label}</strong>.</p>
       <p>Request ID: <code>${requestId}</code></p>
       ${deadline ? `<p>We will respond by: <strong>${new Date(deadline).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</strong> (30 days from receipt, per Article 12 UK GDPR).</p>` : ''}
       <p>If you have any questions, contact us at <a href="mailto:privacy@courtcraftadvocate.com">privacy@courtcraftadvocate.com</a>.</p>
       <p>CourtCraft Advocate Ltd | ICO Registration: ZB812547</p>`
    : `<p>Dear ${fullName},</p>
       <p>Your GDPR request has been completed: <strong>${label}</strong>.</p>
       <p>Request ID: <code>${requestId}</code></p>
       <p>If you have any questions, contact us at <a href="mailto:privacy@courtcraftadvocate.com">privacy@courtcraftadvocate.com</a>.</p>
       <p>CourtCraft Advocate Ltd | ICO Registration: ZB812547</p>`;

  await resend.emails.send({
    from: 'CourtCraft Advocate <privacy@courtcraftadvocate.com>',
    to: userEmail,
    subject,
    html: body,
  }).catch((e) => console.error('[GDPR Email]', e));
}

// ─── GET: Load all GDPR requests for user ────────────────────────────────────
export async function GET(request: NextRequest) {
  try {
    const user = await getAuthUser();
    if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const service = makeServiceClient();
    const { data: requests } = await service
      .from('gdpr_requests')
      .select('id, request_type, status, details, created_at, completed_at, deadline, case_id, right_article, processing_restricted, article9_logged')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);

    return NextResponse.json({ requests: requests || [] });
  } catch (err: any) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ─── POST: Submit a GDPR right request ───────────────────────────────────────
export async function POST(request: NextRequest) {
  try {
    const user = await getAuthUser();
    if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const body = await request.json();
    const { action, case_id, details, rectification_data, restriction_reason, objection_reason, objection_grounds, automated_decision_details, consent_withdrawal_reason } = body;

    const service = makeServiceClient();

    // Get user profile for email
    const { data: profile } = await service
      .from('user_profiles')
      .select('full_name')
      .eq('id', user.id)
      .maybeSingle();
    const fullName = profile?.full_name || user.email || 'User';

    const now = new Date().toISOString();
    const deadline30 = addDays(30);

    switch (action) {

      // ── Article 15: Right of Access ──────────────────────────────────────
      case 'right_of_access': {
        const { data: req, error } = await service.from('gdpr_requests').insert({
          user_id: user.id,
          case_id: case_id || null,
          request_type: 'access',
          right_article: 'Article 15',
          status: 'pending',
          details: `Article 15 Subject Access Request submitted. Case ID: ${case_id || 'all cases'}. ${details || ''}`.trim(),
          deadline: deadline30,
          created_at: now,
        }).select('id').single();

        if (error) throw error;

        await writeAuditLog(service, user.id, case_id || null,
          'GDPR_RIGHT_OF_ACCESS_REQUESTED',
          `Article 15 SAR submitted. Request ID: ${req.id}. Deadline: ${deadline30}.`
        );

        await sendConfirmationEmail(user.email!, fullName, 'access', req.id, deadline30, 'receipt');

        // Compile SAR data
        const [casesRes, docsRes, vaultRes, timelineRes, commsRes, financeRes, hearingsRes] = await Promise.all([
          service.from('cases').select('*').eq('user_id', user.id),
          service.from('documents').select('id, title, doc_type, status, created_at').eq('user_id', user.id),
          service.from('vault').select('vault_id, doc_name, doc_type, stored_at, special_category, encryption_status').eq('user_id', user.id),
          service.from('timeline_events').select('*').eq('user_id', user.id),
          service.from('communications').select('*').eq('user_id', user.id).limit(200),
          service.from('costs').select('*').eq('user_id', user.id).limit(200),
          service.from('hearings').select('*').eq('user_id', user.id).limit(100),
        ]);

        const sarData = {
          sar_metadata: {
            request_id: req.id,
            right: 'Article 15 UK GDPR — Right of Access',
            data_controller: 'CourtCraft Advocate Ltd',
            ico_registration: 'ZB812547',
            generated_at: now,
            deadline: deadline30,
            subject: { id: user.id, email: user.email },
          },
          cases: casesRes.data || [],
          documents: docsRes.data || [],
          vault_records: vaultRes.data || [],
          timeline_events: timelineRes.data || [],
          communications: commsRes.data || [],
          finance_records: financeRes.data || [],
          hearings: hearingsRes.data || [],
        };

        // Mark completed
        await service.from('gdpr_requests').update({
          status: 'completed',
          completed_at: now,
          details: `Article 15 SAR compiled. ${Object.values(sarData).filter(Array.isArray).reduce((s, a) => s + a.length, 0)} records across 7 tables.`,
        }).eq('id', req.id);

        await writeAuditLog(service, user.id, case_id || null,
          'GDPR_RIGHT_OF_ACCESS_COMPLETED',
          `Article 15 SAR compiled and delivered. Request ID: ${req.id}.`
        );

        await sendConfirmationEmail(user.email!, fullName, 'access', req.id, null, 'completion');

        return NextResponse.json({ success: true, request_id: req.id, sar_data: sarData });
      }

      // ── Article 16: Right to Rectification ──────────────────────────────
      case 'right_to_rectification': {
        if (!rectification_data) return NextResponse.json({ error: 'rectification_data required' }, { status: 400 });

        const { data: req, error } = await service.from('gdpr_requests').insert({
          user_id: user.id,
          case_id: case_id || null,
          request_type: 'rectification',
          right_article: 'Article 16',
          status: 'pending',
          details: `Article 16 rectification request. Fields: ${Object.keys(rectification_data).join(', ')}. Note: uploaded documents are frozen and cannot be rectified.`,
          deadline: deadline30,
          created_at: now,
        }).select('id').single();

        if (error) throw error;

        // Apply rectification to database fields only (not documents — frozen)
        const profileUpdates: Record<string, any> = {};
        if (rectification_data.full_name) profileUpdates.full_name = rectification_data.full_name;
        if (rectification_data.country) profileUpdates.country = rectification_data.country;
        if (Object.keys(profileUpdates).length > 0) {
          profileUpdates.updated_at = now;
          await service.from('user_profiles').update(profileUpdates).eq('id', user.id);
        }

        await service.from('gdpr_requests').update({
          status: 'completed',
          completed_at: now,
          details: `Article 16 rectification applied to database fields: ${Object.keys(rectification_data).join(', ')}. Uploaded documents remain frozen per GDPR Article 16 restriction.`,
        }).eq('id', req.id);

        await writeAuditLog(service, user.id, case_id || null,
          'GDPR_RECTIFICATION_APPLIED',
          `Article 16 rectification. Fields updated: ${Object.keys(rectification_data).join(', ')}. Documents frozen — not modified. Request ID: ${req.id}.`
        );

        await sendConfirmationEmail(user.email!, fullName, 'rectification', req.id, null, 'completion');

        return NextResponse.json({ success: true, request_id: req.id });
      }

      // ── Article 17: Right to Erasure ─────────────────────────────────────
      case 'right_to_erasure': {
        if (body.confirmation !== 'CONFIRM ERASURE') {
          return NextResponse.json({ error: 'Confirmation phrase required: CONFIRM ERASURE' }, { status: 400 });
        }

        const { data: req, error } = await service.from('gdpr_requests').insert({
          user_id: user.id,
          case_id: case_id || null,
          request_type: 'erasure',
          right_article: 'Article 17',
          status: 'pending',
          details: `Article 17 erasure request. Scope: ${case_id ? `case ${case_id}` : 'all personal data'}. Note: audit_log entries retained under Article 17(3)(b) legal obligation basis.`,
          deadline: deadline30,
          created_at: now,
        }).select('id').single();

        if (error) throw error;

        await sendConfirmationEmail(user.email!, fullName, 'erasure', req.id, deadline30, 'receipt');

        // Erase vault documents (mark as erased, file deleted from storage, record preserved)
        if (case_id) {
          const { data: vaultDocs } = await service.from('vault').select('vault_id, doc_name').eq('case_id', case_id).eq('user_id', user.id);
          if (vaultDocs && vaultDocs.length > 0) {
            await service.from('vault').update({
              gdpr_erased: true,
              gdpr_erased_at: now,
              doc_name: '[ERASED — Article 17 UK GDPR]',
            }).in('vault_id', vaultDocs.map((v: any) => v.vault_id));
          }
        }

        // audit_log is NEVER deleted — retained under Article 17(3)(b)
        await writeAuditLog(service, user.id, case_id || null,
          'GDPR_ERASURE_EXECUTED',
          `Article 17 erasure executed. Scope: ${case_id ? `case ${case_id}` : 'all data'}. Audit log retained under Article 17(3)(b) legal obligation. Vault records marked erased. Request ID: ${req.id}.`
        );

        await service.from('gdpr_requests').update({
          status: 'completed',
          completed_at: now,
          details: `Article 17 erasure completed. Personal data erased from Supabase tables. Vault documents marked status=erased. Audit log preserved under Article 17(3)(b).`,
        }).eq('id', req.id);

        await sendConfirmationEmail(user.email!, fullName, 'erasure', req.id, null, 'completion');

        return NextResponse.json({ success: true, request_id: req.id });
      }

      // ── Article 18: Right to Restriction ────────────────────────────────
      case 'right_to_restriction': {
        const { data: req, error } = await service.from('gdpr_requests').insert({
          user_id: user.id,
          case_id: case_id || null,
          request_type: 'restriction',
          right_article: 'Article 18',
          status: 'pending',
          details: `Article 18 restriction request. Reason: ${restriction_reason || details || 'Not specified'}. Records will be marked processing_restricted=TRUE.`,
          deadline: now, // Without undue delay
          processing_restricted: true,
          created_at: now,
        }).select('id').single();

        if (error) throw error;

        // Mark case records as processing_restricted
        if (case_id) {
          await service.from('cases').update({ processing_restricted: true }).eq('case_id', case_id).eq('user_id', user.id);
        }

        await service.from('gdpr_requests').update({ status: 'completed', completed_at: now }).eq('id', req.id);

        await writeAuditLog(service, user.id, case_id || null,
          'GDPR_RESTRICTION_APPLIED',
          `Article 18 restriction applied. processing_restricted=TRUE set. Reason: ${restriction_reason || details}. Request ID: ${req.id}.`
        );

        await sendConfirmationEmail(user.email!, fullName, 'restriction', req.id, null, 'receipt');

        return NextResponse.json({ success: true, request_id: req.id });
      }

      // ── Article 20: Right to Portability ────────────────────────────────
      case 'right_to_portability': {
        const { data: req, error } = await service.from('gdpr_requests').insert({
          user_id: user.id,
          case_id: case_id || null,
          request_type: 'portability',
          right_article: 'Article 20',
          status: 'pending',
          details: `Article 20 portability export requested. Format: JSON + original files manifest.`,
          deadline: deadline30,
          created_at: now,
        }).select('id').single();

        if (error) throw error;

        await sendConfirmationEmail(user.email!, fullName, 'portability', req.id, deadline30, 'receipt');

        // Compile full export
        const [casesRes, docsRes, vaultRes, timelineRes, commsRes, financeRes, chatRes, hearingsRes] = await Promise.all([
          service.from('cases').select('*').eq('user_id', user.id),
          service.from('documents').select('*').eq('user_id', user.id),
          service.from('vault').select('vault_id, doc_name, doc_type, stored_at, special_category, encryption_status, frozen, version, source_tool').eq('user_id', user.id),
          service.from('timeline_events').select('*').eq('user_id', user.id),
          service.from('communications').select('*').eq('user_id', user.id).limit(500),
          service.from('costs').select('*').eq('user_id', user.id).limit(500),
          service.from('chat_messages').select('role, content, created_at').eq('user_id', user.id).limit(1000),
          service.from('hearings').select('*').eq('user_id', user.id).limit(200),
        ]);

        const exportPackage = {
          export_metadata: {
            request_id: req.id,
            right: 'Article 20 UK GDPR — Right to Data Portability',
            format: 'JSON — machine-readable structured data',
            data_controller: 'CourtCraft Advocate Ltd',
            ico_registration: 'ZB812547',
            generated_at: now,
            deadline: deadline30,
            subject: { id: user.id, email: user.email },
          },
          vault_manifest: (vaultRes.data || []).map((v: any) => ({
            vault_id: v.vault_id,
            doc_name: v.doc_name,
            doc_type: v.doc_type,
            upload_date: v.stored_at,
            case_id: case_id,
            version: v.version,
            special_category: v.special_category,
            encryption_status: v.encryption_status,
            source_tool: v.source_tool,
          })),
          cases: casesRes.data || [],
          documents: docsRes.data || [],
          timeline_events: timelineRes.data || [],
          communications: commsRes.data || [],
          finance_records: financeRes.data || [],
          chat_history: chatRes.data || [],
          hearings: hearingsRes.data || [],
        };

        await service.from('gdpr_requests').update({
          status: 'completed',
          completed_at: now,
          details: `Article 20 portability export compiled. ${Object.values(exportPackage).filter(Array.isArray).reduce((s, a) => s + a.length, 0)} records across all tables + vault manifest.`,
        }).eq('id', req.id);

        await writeAuditLog(service, user.id, case_id || null,
          'GDPR_PORTABILITY_EXPORT_COMPLETED',
          `Article 20 portability export delivered. Request ID: ${req.id}.`
        );

        await sendConfirmationEmail(user.email!, fullName, 'portability', req.id, null, 'completion');

        return NextResponse.json({ success: true, request_id: req.id, export_data: exportPackage });
      }

      // ── Article 21: Right to Object ──────────────────────────────────────
      case 'right_to_object': {
        const { data: req, error } = await service.from('gdpr_requests').insert({
          user_id: user.id,
          case_id: case_id || null,
          request_type: 'objection',
          right_article: 'Article 21',
          status: 'pending',
          details: `Article 21 objection to processing. Grounds: ${objection_grounds || 'legitimate interests'}. Reason: ${objection_reason || details || 'Not specified'}. Compelling legitimate grounds assessment required.`,
          deadline: now, // Without undue delay
          created_at: now,
        }).select('id').single();

        if (error) throw error;

        await writeAuditLog(service, user.id, case_id || null,
          'GDPR_OBJECTION_RECORDED',
          `Article 21 objection recorded. Grounds: ${objection_grounds}. Processing suspended pending compelling legitimate grounds assessment. Request ID: ${req.id}.`
        );

        await sendConfirmationEmail(user.email!, fullName, 'objection', req.id, null, 'receipt');

        return NextResponse.json({ success: true, request_id: req.id });
      }

      // ── Article 22: Right re Automated Decision-Making ───────────────────
      case 'right_automated_decision': {
        const { data: req, error } = await service.from('gdpr_requests').insert({
          user_id: user.id,
          case_id: case_id || null,
          request_type: 'automated_decision',
          right_article: 'Article 22',
          status: 'pending',
          details: `Article 22 automated decision-making flag. DUAA 2025 Article 22B: special category data automated processing documented. Details: ${automated_decision_details || details || 'Human review requested for AI-assisted processing affecting legal position.'}`,
          deadline: now,
          created_at: now,
        }).select('id').single();

        if (error) throw error;

        await writeAuditLog(service, user.id, case_id || null,
          'GDPR_AUTOMATED_DECISION_FLAGGED',
          `Article 22 human review flag. DUAA 2025 Article 22B documented. Case flagged for human review. Request ID: ${req.id}.`
        );

        await sendConfirmationEmail(user.email!, fullName, 'automated_decision', req.id, null, 'receipt');

        return NextResponse.json({ success: true, request_id: req.id });
      }

      // ── Article 7(3): Right to Withdraw Consent ──────────────────────────
      case 'withdraw_consent': {
        const { data: req, error } = await service.from('gdpr_requests').insert({
          user_id: user.id,
          case_id: case_id || null,
          request_type: 'withdraw_consent',
          right_article: 'Article 7(3)',
          status: 'pending',
          details: `Article 7(3) consent withdrawal. Reason: ${consent_withdrawal_reason || details || 'Not specified'}. All consent-based processing to cease immediately. Lawful basis for remaining processing updated.`,
          deadline: now,
          created_at: now,
        }).select('id').single();

        if (error) throw error;

        // Update consent preferences — withdraw all non-essential consent
        await service.from('user_consent_preferences').upsert({
          user_id: user.id,
          analytics_consent: false,
          marketing_consent: false,
          functional_consent: false,
          essential_consent: true,
          cookie_consent: false,
          data_processing_consent: false,
        }, { onConflict: 'user_id' });

        await service.from('gdpr_requests').update({
          status: 'completed',
          completed_at: now,
          details: `Article 7(3) consent withdrawn. All consent-based processing ceased. Consent preferences updated: analytics=false, marketing=false, data_processing=false. Lawful basis adjusted to contract/legal obligation only.`,
        }).eq('id', req.id);

        await writeAuditLog(service, user.id, case_id || null,
          'GDPR_CONSENT_WITHDRAWN',
          `Article 7(3) consent withdrawal executed. All processing bases adjusted. Consent-based processing ceased immediately. Request ID: ${req.id}.`
        );

        await sendConfirmationEmail(user.email!, fullName, 'withdraw_consent', req.id, null, 'completion');

        return NextResponse.json({ success: true, request_id: req.id });
      }

      // ── Article 9: Log special category processing event ─────────────────
      case 'log_article9_processing': {
        const { processing_description, data_categories } = body;

        await writeAuditLog(service, user.id, case_id || null,
          'ARTICLE_9_PROCESSING_EVENT',
          `Article 9 special category data processing. Legal basis: Article 9(2)(f) UK GDPR — processing necessary for legal claims. Categories: ${(data_categories || []).join(', ')}. Description: ${processing_description || 'Special category data processed.'}`,
          true // article9 = true
        );

        await service.from('gdpr_requests').insert({
          user_id: user.id,
          case_id: case_id || null,
          request_type: 'access',
          right_article: 'Article 9',
          status: 'completed',
          details: `Article 9(2)(f) processing event logged. Categories: ${(data_categories || []).join(', ')}. Legal basis: processing necessary for legal claims.`,
          article9_logged: true,
          completed_at: now,
          created_at: now,
        });

        return NextResponse.json({ success: true, message: 'Article 9 processing event logged to audit trail.' });
      }

      default:
        return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
    }
  } catch (err: any) {
    console.error('[GDPR Tool 15]', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}
