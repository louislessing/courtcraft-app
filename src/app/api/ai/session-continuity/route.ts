/**
 * PROMPT BLOCK 7.1 — SESSION CONTINUITY PROTOCOL
 * API Route — Zero Truncation Guarantee
 *
 * Handles:
 *   POST action=save_checkpoint   — STEP 2 of checkpoint procedure
 *   POST action=save_vault_draft  — STEP 3 of checkpoint procedure
 *   POST action=retrieve_checkpoint — STEP 1 of continuation procedure
 *   POST action=complete_session  — merge + finalise on completion
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';

function getAdmin() {
  return createSupabaseAdmin(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

// ── STEP 2: Write checkpoint to sessions table ────────────────────────────────
async function saveCheckpoint(body: {
  session_id?: string;
  case_id: string;
  user_id: string;
  tool: string;
  document_type: string;
  document_name: string;
  last_section: string;
  content_checkpoint: string;
}) {
  const supabase = getAdmin();
  const {
    session_id,
    case_id,
    user_id,
    tool,
    document_type,
    document_name,
    last_section,
    content_checkpoint,
  } = body;

  // Upsert: if session_id provided, update existing; otherwise create new
  let result;
  if (session_id) {
    result = await supabase
      .from('sessions')
      .update({
        last_section,
        content_checkpoint,
        completed: false,
      })
      .eq('session_id', session_id)
      .eq('user_id', user_id)
      .select('session_id')
      .single();
  } else {
    result = await supabase
      .from('sessions')
      .insert({
        case_id,
        user_id,
        tool,
        document_type,
        document_name,
        last_section,
        content_checkpoint,
        completed: false,
      })
      .select('session_id')
      .single();
  }

  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: 500 });
  }

  return NextResponse.json({ session_id: result.data?.session_id });
}

// ── STEP 3: Write partial content to Secure Vault as draft_partial ────────────
async function saveVaultDraft(body: {
  case_id: string;
  user_id: string;
  document_name: string;
  content_checkpoint: string;
  session_id: string;
}) {
  const supabase = getAdmin();
  const { case_id, user_id, document_name, content_checkpoint, session_id } = body;

  const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 16);
  const draftName = `${document_name} — PARTIAL — saved ${timestamp}`;

  // Write partial document to documents table as draft_partial
  const { data: doc, error: docError } = await supabase
    .from('documents')
    .insert({
      user_id,
      case_id: case_id || null,
      title: draftName,
      template_name: 'draft_partial',
      content: { text: content_checkpoint },
      status: 'draft',
      source_tool: 'session_continuity',
      doc_type: 'draft_partial',
      doc_name: draftName,
    })
    .select('id')
    .single();

  if (docError) {
    return NextResponse.json({ error: docError.message }, { status: 500 });
  }

  // Link vault record (frozen: FALSE — draft)
  if (case_id && doc?.id) {
    await supabase.from('vault').insert({
      case_id,
      doc_id: doc.id,
      user_id,
      encryption_status: 'encrypted',
      special_category: false,
    });
  }

  // Update session with record_id
  if (session_id && doc?.id) {
    await supabase
      .from('sessions')
      .update({ record_id: doc.id })
      .eq('session_id', session_id);
  }

  return NextResponse.json({ record_id: doc?.id, draft_name: draftName });
}

// ── STEP 1 of continuation: Retrieve checkpoint ───────────────────────────────
async function retrieveCheckpoint(body: {
  session_id: string;
  user_id: string;
}) {
  const supabase = getAdmin();
  const { session_id, user_id } = body;

  const { data, error } = await supabase
    .from('sessions')
    .select('session_id, case_id, tool, document_type, document_name, last_section, content_checkpoint, completed, created_at')
    .eq('session_id', session_id)
    .eq('user_id', user_id)
    .single();

  if (error || !data) {
    return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  }

  return NextResponse.json({ session: data });
}

// ── List incomplete sessions for a user ──────────────────────────────────────
async function listIncompleteSessions(body: { user_id: string; case_id?: string }) {
  const supabase = getAdmin();
  const { user_id, case_id } = body;

  let query = supabase
    .from('sessions')
    .select('session_id, case_id, tool, document_type, document_name, last_section, created_at')
    .eq('user_id', user_id)
    .eq('completed', false)
    .order('created_at', { ascending: false })
    .limit(20);

  if (case_id) {
    query = query.eq('case_id', case_id);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ sessions: data || [] });
}

// ── Complete session: merge all segments, mark completed, update vault ────────
async function completeSession(body: {
  session_id: string;
  user_id: string;
  case_id: string;
  merged_content: string;
  document_name: string;
  document_type: string;
  tool: string;
}) {
  const supabase = getAdmin();
  const {
    session_id,
    user_id,
    case_id,
    merged_content,
    document_name,
    document_type,
    tool,
  } = body;

  // Write final completed document to documents table
  const { data: finalDoc, error: docError } = await supabase
    .from('documents')
    .insert({
      user_id,
      case_id: case_id || null,
      title: document_name,
      template_name: document_type,
      content: { text: merged_content },
      status: 'draft',
      source_tool: tool || 'document_builder',
      doc_type: document_type,
      doc_name: document_name,
    })
    .select('id')
    .single();

  if (docError) {
    return NextResponse.json({ error: docError.message }, { status: 500 });
  }

  // Push to vault as final (not draft_partial)
  if (case_id && finalDoc?.id) {
    await supabase.from('vault').insert({
      case_id,
      doc_id: finalDoc.id,
      encryption_status: 'encrypted',
      special_category: false,
    });
  }

  // Mark session completed
  await supabase
    .from('sessions')
    .update({ completed: true, record_id: finalDoc?.id })
    .eq('session_id', session_id)
    .eq('user_id', user_id);

  // Write audit log
  if (case_id) {
    await supabase.from('audit_log').insert({
      case_id,
      action: 'session_continuity_completed',
      tool: tool || 'document_builder',
      user_id,
      after_state: {
        session_id,
        document_name,
        document_id: finalDoc?.id,
        completed_at: new Date().toISOString(),
      },
    });
  }

  return NextResponse.json({
    document_id: finalDoc?.id,
    session_id,
    completed: true,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action } = body;

    switch (action) {
      case 'save_checkpoint':
        return saveCheckpoint(body);
      case 'save_vault_draft':
        return saveVaultDraft(body);
      case 'retrieve_checkpoint':
        return retrieveCheckpoint(body);
      case 'list_incomplete':
        return listIncompleteSessions(body);
      case 'complete_session':
        return completeSession(body);
      default:
        return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
    }
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const user_id = searchParams.get('user_id');
    const case_id = searchParams.get('case_id') || undefined;

    if (!user_id) {
      return NextResponse.json({ error: 'user_id required' }, { status: 400 });
    }

    return listIncompleteSessions({ user_id, case_id });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}
