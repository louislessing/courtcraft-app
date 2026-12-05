import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// ── Article 9 special category keywords ──────────────────────────────────────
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

// ── Write access log entry to vault record ────────────────────────────────────
async function appendAccessLog(
  supabase: ReturnType<typeof createClient>,
  vaultId: string,
  userId: string,
  action: string,
  tool: string
) {
  const entry = { user_id: userId, timestamp: new Date().toISOString(), action, tool };
  // Append to access_log JSONB array (non-blocking — rpc resolves with an
  // { error } object rather than throwing)
  await supabase.rpc('vault_append_access_log', {
    p_vault_id: vaultId,
    p_entry: entry,
  });
}

// ── Write to immutable audit_log ──────────────────────────────────────────────
async function writeAuditLog(
  supabase: ReturnType<typeof createClient>,
  caseId: string,
  userId: string,
  action: string,
  tool: string,
  recordId?: string,
  afterState?: Record<string, unknown>
) {
  await supabase.from('audit_log').insert({
    case_id: caseId,
    action,
    tool,
    user_id: userId,
    timestamp: new Date().toISOString(),
    record_id: recordId || null,
    after_state: afterState || null,
  });
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const caseId = searchParams.get('caseId');
    const action = searchParams.get('action') || 'list';

    if (!userId) {
      return NextResponse.json({ error: 'userId required' }, { status: 400 });
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    if (action === 'portability' && caseId) {
      // GDPR Article 20 — Right to Portability
      const { data: vaultDocs } = await supabase
        .from('vault')
        .select('vault_id, case_id, doc_id, doc_name, doc_type, stored_at, encryption_status, special_category, source_tool, version, file_upload_id, gdpr_erased')
        .eq('case_id', caseId)
        .eq('user_id', userId)
        .eq('gdpr_erased', false)
        .order('stored_at', { ascending: true });

      const manifest = (vaultDocs || []).map(doc => ({
        doc_id: doc.doc_id || doc.vault_id,
        vault_id: doc.vault_id,
        doc_name: doc.doc_name || 'Untitled',
        doc_type: doc.doc_type || 'document',
        upload_date: doc.stored_at,
        case_id: doc.case_id,
        source_tool: doc.source_tool,
        version: doc.version,
        special_category: doc.special_category,
        encryption_status: doc.encryption_status,
      }));

      // Log portability request to audit_log
      await writeAuditLog(supabase, caseId, userId, 'GDPR_PORTABILITY_EXPORT', 'secure-vault', undefined, {
        doc_count: manifest.length,
        requested_at: new Date().toISOString(),
      });

      // Record in portability exports table
      await supabase.from('vault_portability_exports').insert({
        case_id: caseId,
        user_id: userId,
        completed_at: new Date().toISOString(),
        doc_count: manifest.length,
        manifest,
        status: 'completed',
      });

      return NextResponse.json({
        success: true,
        case_id: caseId,
        exported_at: new Date().toISOString(),
        doc_count: manifest.length,
        manifest,
        format: 'GDPR Article 20 Structured Export — CourtCraftAdvocate Platform',
      });
    }

    // Default: list vault documents for case
    let query = supabase
      .from('vault')
      .select(`
        vault_id, case_id, doc_id, doc_name, doc_type, stored_at,
        encryption_status, special_category, source_tool, version,
        file_upload_id, description, frozen, gdpr_erased,
        file_uploads(id, file_name, mime_type, file_size, storage_path, category)
      `)
      .eq('user_id', userId)
      .eq('gdpr_erased', false)
      .order('stored_at', { ascending: false });

    if (caseId) {
      query = query.eq('case_id', caseId);
    }

    const { data: vaultDocs, error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, documents: vaultDocs || [] });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, userId, caseId, fileUploadId, docName, docType, sourceTool, description, vaultId } = body;

    if (!userId || !action) {
      return NextResponse.json({ error: 'userId and action required' }, { status: 400 });
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // ── UNIVERSAL RECEIPT: Register document in vault ─────────────────────────
    if (action === 'register') {
      if (!caseId || !fileUploadId) {
        return NextResponse.json({ error: 'caseId and fileUploadId required for register' }, { status: 400 });
      }

      // Check if already registered (prevent duplicates)
      const { data: existing } = await supabase
        .from('vault')
        .select('vault_id')
        .eq('file_upload_id', fileUploadId)
        .eq('gdpr_erased', false)
        .maybeSingle();

      if (existing) {
        return NextResponse.json({ success: true, vault_id: existing.vault_id, already_registered: true });
      }

      // Detect Article 9 special category from doc name + type + description
      const textToCheck = `${docName || ''} ${docType || ''} ${description || ''} ${sourceTool || ''}`;
      const isSpecialCategory = detectArticle9(textToCheck);

      // Insert vault record — frozen=TRUE always
      const { data: vaultRecord, error: insertError } = await supabase
        .from('vault')
        .insert({
          case_id: caseId,
          user_id: userId,
          file_upload_id: fileUploadId,
          doc_name: docName || 'Untitled',
          doc_type: docType || 'document',
          source_tool: sourceTool || 'unknown',
          description: description || null,
          encryption_status: 'encrypted',
          special_category: isSpecialCategory,
          frozen: true,
          version: 1,
          access_log: [],
          stored_at: new Date().toISOString(),
        })
        .select('vault_id, special_category')
        .single();

      if (insertError) {
        return NextResponse.json({ error: insertError.message }, { status: 500 });
      }

      // Write to immutable audit_log
      await writeAuditLog(supabase, caseId, userId, 'VAULT_DOCUMENT_REGISTERED', 'secure-vault', vaultRecord.vault_id, {
        doc_name: docName,
        doc_type: docType,
        source_tool: sourceTool,
        special_category: isSpecialCategory,
        file_upload_id: fileUploadId,
      });

      // If Article 9 special category — enhanced audit log entry
      if (isSpecialCategory) {
        await writeAuditLog(supabase, caseId, userId, 'VAULT_ARTICLE9_SPECIAL_CATEGORY_FLAGGED', 'secure-vault', vaultRecord.vault_id, {
          doc_name: docName,
          special_category: true,
          article9_trigger: 'content_classification',
        });
      }

      return NextResponse.json({
        success: true,
        vault_id: vaultRecord.vault_id,
        special_category: vaultRecord.special_category,
      });
    }

    // ── LOG ACCESS EVENT ──────────────────────────────────────────────────────
    if (action === 'log_access') {
      if (!vaultId || !caseId) {
        return NextResponse.json({ error: 'vaultId and caseId required' }, { status: 400 });
      }

      const accessEntry = {
        user_id: userId,
        timestamp: new Date().toISOString(),
        action: body.accessAction || 'READ',
        tool: sourceTool || 'secure-vault',
      };

      // Append to access_log array on vault record
      const { data: current } = await supabase
        .from('vault')
        .select('access_log, special_category')
        .eq('vault_id', vaultId)
        .eq('user_id', userId)
        .single();

      if (current) {
        const updatedLog = [...(current.access_log || []), accessEntry];
        await supabase
          .from('vault')
          .update({ access_log: updatedLog })
          .eq('vault_id', vaultId);

        // Write to immutable audit_log
        await writeAuditLog(supabase, caseId, userId, `VAULT_ACCESS_${body.accessAction || 'READ'}`, 'secure-vault', vaultId, {
          tool: sourceTool,
          special_category: current.special_category,
        });

        // Enhanced logging for Article 9 documents
        if (current.special_category) {
          await writeAuditLog(supabase, caseId, userId, 'VAULT_ARTICLE9_ACCESS_LOGGED', 'secure-vault', vaultId, {
            access_action: body.accessAction || 'READ',
            tool: sourceTool,
          });
        }
      }

      return NextResponse.json({ success: true });
    }

    // ── VERSION CONTROL: New version of existing document ────────────────────
    if (action === 'new_version') {
      if (!caseId || !fileUploadId || !vaultId) {
        return NextResponse.json({ error: 'caseId, fileUploadId, and vaultId required' }, { status: 400 });
      }

      // Get current version number
      const { data: currentDoc } = await supabase
        .from('vault')
        .select('version, doc_name, doc_type, special_category')
        .eq('vault_id', vaultId)
        .eq('user_id', userId)
        .single();

      if (!currentDoc) {
        return NextResponse.json({ error: 'Original vault record not found' }, { status: 404 });
      }

      const newVersion = (currentDoc.version || 1) + 1;
      const textToCheck = `${docName || currentDoc.doc_name || ''} ${docType || currentDoc.doc_type || ''} ${description || ''}`;
      const isSpecialCategory = detectArticle9(textToCheck) || currentDoc.special_category;

      const { data: newRecord, error: versionError } = await supabase
        .from('vault')
        .insert({
          case_id: caseId,
          user_id: userId,
          file_upload_id: fileUploadId,
          doc_name: docName || currentDoc.doc_name,
          doc_type: docType || currentDoc.doc_type,
          source_tool: sourceTool || 'secure-vault',
          description: description || null,
          encryption_status: 'encrypted',
          special_category: isSpecialCategory,
          frozen: true,
          version: newVersion,
          previous_vault_id: vaultId,
          access_log: [],
          stored_at: new Date().toISOString(),
        })
        .select('vault_id')
        .single();

      if (versionError) {
        return NextResponse.json({ error: versionError.message }, { status: 500 });
      }

      await writeAuditLog(supabase, caseId, userId, 'VAULT_NEW_VERSION_CREATED', 'secure-vault', newRecord.vault_id, {
        previous_vault_id: vaultId,
        version: newVersion,
        doc_name: docName || currentDoc.doc_name,
      });

      return NextResponse.json({ success: true, vault_id: newRecord.vault_id, version: newVersion });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}
