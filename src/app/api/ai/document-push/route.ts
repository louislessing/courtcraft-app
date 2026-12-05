import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { materialiseDocuments, type SyncableDocument, type ToolSyncResult } from '@/lib/toolSync';

// ─── Prompt Block 8.2 — Push Evaluation Rules ────────────────────────────────
// Maps doc_type keywords to applicable tools

const TOOL_NAMES: Record<string, string> = {
  case_management: 'Case Management',
  court_filing_tracker: 'Court Filing Tracker',
  document_investigator: 'Document Investigator',
  court_report_builder: 'Court Report Builder',
  outcome_tracker: 'Outcome Tracker',
  secure_vault: 'Secure Vault',
  case_insights: 'Case Insights',
  navigation_expert: 'Navigation Expert',
  finance_tracker: 'Finance Tracker',
  communications_logger: 'Communications Logger',
  chronology: 'Chronology',
};

function evaluatePushTargets(
  docType: string,
  category: string,
  fileName: string
): string[] {
  const targets = new Set<string>();
  const combined = `${docType} ${category} ${fileName}`.toLowerCase();

  // ── court_order / non_molestation_order / occupation_order ──────────────
  if (
    combined.includes('court order') ||
    combined.includes('court_order') ||
    combined.includes('non-molestation') ||
    combined.includes('non_molestation') ||
    combined.includes('occupation order') ||
    combined.includes('occupation_order')
  ) {
    targets.add('case_management');
    targets.add('court_filing_tracker');
    targets.add('document_investigator');
    targets.add('court_report_builder');
    targets.add('outcome_tracker');
  }

  // ── position_statement / witness_statement / skeleton_argument ───────────
  if (
    combined.includes('position statement') ||
    combined.includes('position_statement') ||
    combined.includes('witness statement') ||
    combined.includes('witness_statement') ||
    combined.includes('skeleton argument') ||
    combined.includes('skeleton_argument')
  ) {
    targets.add('court_report_builder');
    targets.add('document_investigator');
    targets.add('case_management');
  }

  // ── section7 / section37 / cafcass_report / expert_report ───────────────
  if (
    combined.includes('section 7') ||
    combined.includes('section7') ||
    combined.includes('s7') ||
    combined.includes('section 37') ||
    combined.includes('section37') ||
    combined.includes('cafcass') ||
    combined.includes('expert report') ||
    combined.includes('expert_report')
  ) {
    targets.add('court_report_builder');
    targets.add('document_investigator');
    targets.add('case_insights');
    targets.add('case_management');
  }

  // ── c100 / fl401 / c1a / c79 / form_a / application ─────────────────────
  if (
    combined.includes('c100') ||
    combined.includes('fl401') ||
    combined.includes('c1a') ||
    combined.includes('c79') ||
    combined.includes('form a') ||
    combined.includes('form_a') ||
    combined.includes('application')
  ) {
    targets.add('case_management');
    targets.add('court_filing_tracker');
    targets.add('navigation_expert');
  }

  // ── form_e / cost_schedule / invoice / financial_document ────────────────
  if (
    combined.includes('form e') ||
    combined.includes('form_e') ||
    combined.includes('cost schedule') ||
    combined.includes('cost_schedule') ||
    combined.includes('invoice') ||
    combined.includes('financial') ||
    combined.includes('finance')
  ) {
    targets.add('finance_tracker');
    targets.add('document_investigator');
    targets.add('court_report_builder');
  }

  // ── correspondence / evidence / police_disclosure / medical_record ────────
  if (
    combined.includes('correspondence') ||
    combined.includes('evidence') ||
    combined.includes('police') ||
    combined.includes('disclosure') ||
    combined.includes('medical') ||
    combined.includes('letter') ||
    combined.includes('email')
  ) {
    targets.add('communications_logger');
    targets.add('document_investigator');
    targets.add('court_report_builder');
  }

  // ── chronology ────────────────────────────────────────────────────────────
  if (combined.includes('chronology') || combined.includes('timeline')) {
    targets.add('court_report_builder');
    targets.add('case_management');
  }

  // ── ALL doc_types — Secure Vault always ──────────────────────────────────
  targets.add('secure_vault');

  return Array.from(targets);
}

// ── Article 9 special category detection (mirrors secure-vault route) ─────────
const ARTICLE9_KEYWORDS = [
  'domestic abuse', 'domestic violence', 'coercive control',
  'health', 'medical', 'mental health', 'psychiatric', 'therapy', 'diagnosis',
  'ethnicity', 'race', 'racial', 'nationality',
  'sexual orientation', 'sexuality', 'lgbtq', 'transgender',
  'religion', 'belief', 'faith', 'church', 'mosque', 'temple',
  'immigration', 'visa', 'asylum', 'refugee',
  'criminal conviction', 'criminal record', 'offence', 'arrest',
  'disability', 'biometric', 'genetic',
];

function detectArticle9(text: string): boolean {
  const lower = text.toLowerCase();
  return ARTICLE9_KEYWORDS.some(kw => lower.includes(kw));
}

// ── Register a document into the Secure Vault (idempotent) ────────────────────
// Returns the vault_id when stored (or already present), or null when it could
// not be stored (e.g. the document is not linked to a case).
async function registerInVault(
  supabase: ReturnType<typeof createClient>,
  params: {
    userId: string;
    caseId: string | null;
    fileUploadId: string;
    docName: string;
    docType: string;
    description?: string | null;
  }
): Promise<{ vaultId: string | null; alreadyRegistered: boolean; specialCategory: boolean }> {
  const { userId, caseId, fileUploadId, docName, docType, description } = params;

  // The vault.case_id column is NOT NULL — a case is required to store a doc.
  if (!caseId) return { vaultId: null, alreadyRegistered: false, specialCategory: false };

  // Prevent duplicates — one active vault entry per file upload.
  const { data: existing } = await supabase
    .from('vault')
    .select('vault_id')
    .eq('file_upload_id', fileUploadId)
    .eq('gdpr_erased', false)
    .maybeSingle();

  if (existing) {
    return { vaultId: (existing as { vault_id: string }).vault_id, alreadyRegistered: true, specialCategory: false };
  }

  const isSpecialCategory = detectArticle9(`${docName} ${docType} ${description || ''}`);

  const { data: vaultRecord, error: insertError } = await supabase
    .from('vault')
    .insert({
      case_id: caseId,
      user_id: userId,
      file_upload_id: fileUploadId,
      doc_name: docName || 'Untitled',
      doc_type: docType || 'document',
      source_tool: 'document-uploader',
      description: description || null,
      encryption_status: 'encrypted',
      special_category: isSpecialCategory,
      frozen: true,
      version: 1,
      access_log: [],
      stored_at: new Date().toISOString(),
    })
    .select('vault_id')
    .single();

  if (insertError || !vaultRecord) {
    console.error('Vault registration during push failed:', insertError?.message);
    return { vaultId: null, alreadyRegistered: false, specialCategory: isSpecialCategory };
  }

  return { vaultId: (vaultRecord as { vault_id: string }).vault_id, alreadyRegistered: false, specialCategory: isSpecialCategory };
}

async function writeAuditLog(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  caseId: string | null,
  action: string,
  recordId: string,
  afterState: Record<string, unknown>
) {
  await supabase.from('audit_log').insert({
    user_id: userId,
    case_id: caseId || null,
    action,
    tool: 'document-push-system',
    timestamp: new Date().toISOString(),
    record_id: recordId,
    after_state: afterState,
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, userId, fileUploadId, docName, docType, category, fileName, caseId } = body;

    if (!userId || !action) {
      return NextResponse.json({ error: 'userId and action required' }, { status: 400 });
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // ── PUSH: Execute push evaluation and distribute to all applicable tools ──
    if (action === 'push') {
      if (!fileUploadId) {
        return NextResponse.json({ error: 'fileUploadId required for push' }, { status: 400 });
      }

      // Evaluate which tools this document should be pushed to
      const pushedTo = evaluatePushTargets(
        docType || '',
        category || '',
        fileName || docName || ''
      );
      const pushedToLabels = pushedTo.map(t => TOOL_NAMES[t] || t.replace(/_/g, ' '));

      // ── Materialise the document in the Secure Vault ──────────────────────
      // secure_vault is always among the targets, so register the file as an
      // actual vault record (idempotent) — this is what makes it appear in the
      // Secure Vault tool, not just a tag in pushed_to.
      let vaultRegistered = false;
      let vaultBlockedNoCase = false;
      if (pushedTo.includes('secure_vault')) {
        const vaultResult = await registerInVault(supabase, {
          userId,
          caseId: caseId || null,
          fileUploadId,
          docName: docName || fileName || 'Untitled',
          docType: docType || category || 'document',
          description: body.description || null,
        });
        vaultRegistered = !!vaultResult.vaultId;
        vaultBlockedNoCase = !caseId;

        if (vaultResult.vaultId && !vaultResult.alreadyRegistered) {
          await writeAuditLog(supabase, userId, caseId || null, 'VAULT_DOCUMENT_REGISTERED', vaultResult.vaultId, {
            doc_name: docName || fileName,
            doc_type: docType || category,
            source_tool: 'document-uploader',
            special_category: vaultResult.specialCategory,
            file_upload_id: fileUploadId,
            via: 'document-push',
          });
        }

        // If the vault couldn't accept it (no case), drop the secure_vault tag
        // so the confirmation doesn't claim it was stored.
        if (!vaultRegistered) {
          const idx = pushedTo.indexOf('secure_vault');
          if (idx > -1) pushedTo.splice(idx, 1);
          const lblIdx = pushedToLabels.indexOf('Secure Vault');
          if (lblIdx > -1) pushedToLabels.splice(lblIdx, 1);
        }
      }

      // Update pushed_to field on file_uploads (merge with existing)
      const { data: existing } = await supabase
        .from('file_uploads')
        .select('id, file_name, case_id, created_at, pushed_to, ai_summary, ai_dates, ai_document_type, category, description')
        .eq('id', fileUploadId)
        .maybeSingle();

      const existingPushed: string[] = existing?.pushed_to || [];
      const mergedPushed = Array.from(new Set([...existingPushed, ...pushedTo]));

      const { error: updateError } = await supabase
        .from('file_uploads')
        .update({
          pushed_to: mergedPushed,
          last_pushed_at: new Date().toISOString(),
        })
        .eq('id', fileUploadId);

      if (updateError) {
        console.error('Failed to update pushed_to:', updateError);
      }

      // Write the rows each target tool actually reads (Communications Logger,
      // timeline, vault) — pushed_to alone never made the document appear there.
      let toolSync: ToolSyncResult | null = null;
      if (existing) {
        toolSync = await materialiseDocuments(
          supabase,
          userId,
          [{ ...(existing as SyncableDocument), case_id: existing.case_id || caseId || null, pushed_to: mergedPushed }],
          { activeCaseId: caseId || null }
        );
        if (toolSync.errors.length) console.error('Push materialise errors:', toolSync.errors);
      }

      // Write push log entry
      const { data: logEntry, error: logError } = await supabase
        .from('document_push_log')
        .insert({
          file_upload_id: fileUploadId,
          user_id: userId,
          doc_name: docName || fileName || 'Untitled',
          doc_type: docType || category || 'unknown',
          pushed_to: pushedTo,
          push_source: body.pushSource || 'manual',
          case_id: caseId || null,
          pushed_at: new Date().toISOString(),
        })
        .select('id')
        .single();

      if (logError) {
        console.error('Failed to write push log:', logError);
      }

      // Write to audit_log
      await writeAuditLog(supabase, userId, caseId || null, 'DOCUMENT_PUSHED_TO_TOOLS', fileUploadId, {
        doc_name: docName || fileName,
        doc_type: docType || category,
        pushed_to: pushedTo,
        pushed_to_labels: pushedToLabels,
        push_log_id: logEntry?.id || null,
        pushed_at: new Date().toISOString(),
      });

      // Confirmation message per spec
      let confirmationMessage = pushedToLabels.length
        ? `Document pushed to: ${pushedToLabels.join(', ')}. Available immediately in each tool.`
        : 'Document push completed.';
      if (vaultBlockedNoCase) {
        confirmationMessage += ' Tip: assign a Case ID to this document (in Upload & Analyse) so it can be stored in the Secure Vault.';
      }

      return NextResponse.json({
        success: true,
        pushed_to: pushedTo,
        pushed_to_labels: pushedToLabels,
        confirmation: confirmationMessage,
        vault_registered: vaultRegistered,
        vault_blocked_no_case: vaultBlockedNoCase,
        push_log_id: logEntry?.id || null,
        merged_pushed_to: mergedPushed,
        tool_sync: toolSync
          ? {
              communications_created: toolSync.communicationsCreated,
              timeline_created: toolSync.timelineCreated,
              errors: toolSync.errors,
            }
          : null,
      });
    }

    // ── EVALUATE: Return which tools a document would be pushed to (dry run) ──
    if (action === 'evaluate') {
      const pushedTo = evaluatePushTargets(
        docType || '',
        category || '',
        fileName || docName || ''
      );
      const pushedToLabels = pushedTo.map(t => TOOL_NAMES[t] || t.replace(/_/g, ' '));
      return NextResponse.json({ success: true, pushed_to: pushedTo, pushed_to_labels: pushedToLabels });
    }

    // ── GET PUSH HISTORY: Retrieve push log for a document ───────────────────
    if (action === 'get_push_history') {
      if (!fileUploadId) {
        return NextResponse.json({ error: 'fileUploadId required' }, { status: 400 });
      }
      const { data, error } = await supabase
        .from('document_push_log')
        .select('*')
        .eq('file_upload_id', fileUploadId)
        .order('pushed_at', { ascending: false });

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ success: true, history: data || [] });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const fileUploadId = searchParams.get('fileUploadId');

    if (!userId) {
      return NextResponse.json({ error: 'userId required' }, { status: 400 });
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    if (fileUploadId) {
      const { data, error } = await supabase
        .from('document_push_log')
        .select('*')
        .eq('file_upload_id', fileUploadId)
        .eq('user_id', userId)
        .order('pushed_at', { ascending: false });

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ success: true, history: data || [] });
    }

    // List all push logs for user
    const { data, error } = await supabase
      .from('document_push_log')
      .select('*')
      .eq('user_id', userId)
      .order('pushed_at', { ascending: false })
      .limit(50);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ success: true, logs: data || [] });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}
