import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/* ── Checklist definitions ─────────────────────────────────────────────────── */

const FHDRA_ITEMS = [
  'C100 application filed and served on all parties',
  'C1A (allegations of harm) filed if domestic abuse or harm alleged',
  'MIAM certificate attached or valid exemption confirmed (FPR 2010 r.3.8)',
  'CAFCASS safeguarding letter received and reviewed',
  'PD12J 2026 compliance assessed — domestic abuse / harm allegations identified: YES / NO',
  'Allegations Schedule prepared if PD12J 2026 applies (NOT Scott Schedule — removed 05/01/2026)',
  'DASH risk indicator completed if domestic abuse alleged (PD12J 2026)',
  'Position statement filed (typically 7 days before hearing per standard directions)',
  'Chronology prepared (concise, 1 page maximum for FHDRA)',
  'Proposed recitals / draft order prepared',
  "Child\'s current living arrangements confirmed in writing",
  'Without notice order / injunction documentation included if relevant',
  'Contact / child arrangements proposals clearly stated in position statement',
  'Expert instruction proposals prepared if expert evidence is anticipated',
  'Court bundle filed — 5 working days before hearing per PD27A 2026',
];

const DRA_ITEMS = [
  'Updated position statement filed per directions',
  'Section 7 report received, reviewed, and response filed (if ordered)',
  'Response to Section 7 report filed within ordered timeframe',
  'Full updated chronology prepared',
  'Schedule of findings sought prepared (if fact-finding ordered)',
  'Allegations Schedule updated if PD12J 2026 applies',
  'Updated DASH risk assessment if domestic abuse case (PD12J 2026)',
  'Updated contact / child arrangements proposals',
  'Expert reports received, disclosed to all parties, and responded to',
  'Compliance with ALL previous court directions confirmed and documented',
  'Disputed issues schedule — agreed vs contested matters',
  'Parenting plan (agreed elements if any)',
  'Witness list prepared with availability dates',
  'Skeleton argument drafted if complex legal issues are anticipated',
  'Court bundle filed — 5 working days before hearing per PD27A 2026',
];

const FINAL_HEARING_ITEMS = [
  'Complete court bundle filed — 5 working days before hearing (PD27A 2026)',
  'All witness statements filed, paginated, and served on all parties',
  'All expert reports filed and disclosed to all parties',
  'Section 7 / Section 37 report included in bundle (if applicable)',
  'Final position statement filed — 3 working days before hearing',
  'Skeleton argument filed (if complex legal arguments, applicable)',
  'Schedule of proposed final orders prepared',
  'Disputed issues schedule (agreed and not agreed matters)',
  'Complete chronology — full case history, DD/MM/YYYY format, court-compliant',
  'Allegations Schedule finalised if PD12J 2026 applies',
  'DASH risk assessment (final update) if domestic abuse case (PD12J 2026)',
  'Parenting plan — agreed or proposed in full',
  'Detailed contact schedule — all proposed arrangements set out',
  'Financial schedule / costs schedule (if costs sought)',
  'All previous orders bundle — every court order made, chronological',
  'Witness availability confirmed in writing for hearing dates',
  'McKenzie Friend notification filed with court if applicable (Practice Note [2010])',
  'Interpreter arrangements confirmed and filed if required',
  'Vulnerable witness / special measures application filed if applicable (PD3AA)',
  'Full compliance with all previous court directions confirmed and documented',
  'Welfare checklist analysis prepared — all 7 factors under CA 1989 s.1(3) addressed',
];

const ITEMS_BY_TYPE: Record<string, string[]> = {
  FHDRA: FHDRA_ITEMS,
  DRA: DRA_ITEMS,
  'Final Hearing': FINAL_HEARING_ITEMS,
};

/* ── Working days calculator ───────────────────────────────────────────────── */
function workingDaysUntil(targetDate: Date): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(targetDate);
  target.setHours(0, 0, 0, 0);

  let count = 0;
  const current = new Date(today);
  while (current < target) {
    current.setDate(current.getDate() + 1);
    const day = current.getDay();
    if (day !== 0 && day !== 6) count++;
  }
  return count;
}

/* ── GET ───────────────────────────────────────────────────────────────────── */
export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const action = searchParams.get('action');
    const hearingId = searchParams.get('hearing_id');
    const checklistId = searchParams.get('checklist_id');

    if (action === 'get_checklist' && hearingId) {
      const { data: checklist } = await supabase
        .from('hearing_prep_checklists')
        .select('*')
        .eq('user_id', user.id)
        .eq('hearing_id', hearingId)
        .maybeSingle();

      if (!checklist) {
        return NextResponse.json({ checklist: null, items: [] });
      }

      const { data: items } = await supabase
        .from('hearing_prep_checklist_items')
        .select('*')
        .eq('checklist_id', checklist.checklist_id)
        .order('item_number', { ascending: true });

      return NextResponse.json({ checklist, items: items || [] });
    }

    if (action === 'list_checklists') {
      const { data: checklists } = await supabase
        .from('hearing_prep_checklists')
        .select('*')
        .eq('user_id', user.id)
        .order('hearing_date', { ascending: true });

      return NextResponse.json({ checklists: checklists || [] });
    }

    if (action === 'get_incomplete_alerts') {
      // Fetch all checklists with upcoming hearings within 5 working days
      const { data: checklists } = await supabase
        .from('hearing_prep_checklists')
        .select('*')
        .eq('user_id', user.id)
        .not('hearing_date', 'is', null);

      const alerts: Array<{
        checklist_id: string;
        hearing_id: string;
        hearing_type: string;
        hearing_date: string;
        incomplete_count: number;
        total_count: number;
        working_days_remaining: number;
      }> = [];

      for (const cl of checklists || []) {
        if (!cl.hearing_date) continue;
        const hearingDate = new Date(cl.hearing_date);
        const wdRemaining = workingDaysUntil(hearingDate);
        if (wdRemaining > 5 || wdRemaining < 0) continue;

        const { data: items } = await supabase
          .from('hearing_prep_checklist_items')
          .select('completed')
          .eq('checklist_id', cl.checklist_id);

        const total = items?.length || 0;
        const incomplete = items?.filter(i => !i.completed).length || 0;

        if (incomplete > 0) {
          alerts.push({
            checklist_id: cl.checklist_id,
            hearing_id: cl.hearing_id,
            hearing_type: cl.hearing_type,
            hearing_date: cl.hearing_date,
            incomplete_count: incomplete,
            total_count: total,
            working_days_remaining: wdRemaining,
          });
        }
      }

      return NextResponse.json({ alerts });
    }

    if (action === 'get_items' && checklistId) {
      const { data: items } = await supabase
        .from('hearing_prep_checklist_items')
        .select('*')
        .eq('checklist_id', checklistId)
        .eq('user_id', user.id)
        .order('item_number', { ascending: true });

      return NextResponse.json({ items: items || [] });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err) {
    console.error('[hearing-prep-checklist GET]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/* ── POST ──────────────────────────────────────────────────────────────────── */
export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { action } = body;

    /* ── create_checklist ─────────────────────────────────────────────────── */
    if (action === 'create_checklist') {
      const { hearing_id, hearing_type, hearing_date, case_id } = body;

      if (!hearing_id || !hearing_type) {
        return NextResponse.json({ error: 'hearing_id and hearing_type required' }, { status: 400 });
      }

      const items = ITEMS_BY_TYPE[hearing_type];
      if (!items) {
        return NextResponse.json({ error: `Unknown hearing_type: ${hearing_type}` }, { status: 400 });
      }

      // Upsert checklist
      const { data: checklist, error: clErr } = await supabase
        .from('hearing_prep_checklists')
        .upsert({
          user_id: user.id,
          hearing_id,
          hearing_type,
          hearing_date: hearing_date || null,
          case_id: case_id || null,
        }, { onConflict: 'user_id,hearing_id' })
        .select()
        .single();

      if (clErr || !checklist) {
        return NextResponse.json({ error: clErr?.message || 'Failed to create checklist' }, { status: 500 });
      }

      // Check if items already exist
      const { data: existingItems } = await supabase
        .from('hearing_prep_checklist_items')
        .select('item_id')
        .eq('checklist_id', checklist.checklist_id)
        .limit(1);

      if (!existingItems || existingItems.length === 0) {
        // Insert all items
        const itemRows = items.map((label, idx) => ({
          checklist_id: checklist.checklist_id,
          user_id: user.id,
          item_number: idx + 1,
          item_label: label,
          completed: false,
        }));

        const { error: itemsErr } = await supabase
          .from('hearing_prep_checklist_items')
          .insert(itemRows);

        if (itemsErr) {
          return NextResponse.json({ error: itemsErr.message }, { status: 500 });
        }
      }

      // Fetch items
      const { data: allItems } = await supabase
        .from('hearing_prep_checklist_items')
        .select('*')
        .eq('checklist_id', checklist.checklist_id)
        .order('item_number', { ascending: true });

      return NextResponse.json({ checklist, items: allItems || [] });
    }

    /* ── update_item ──────────────────────────────────────────────────────── */
    if (action === 'update_item') {
      const { item_id, completed, completed_by, notes } = body;

      if (!item_id) {
        return NextResponse.json({ error: 'item_id required' }, { status: 400 });
      }

      const updateData: Record<string, unknown> = { completed: !!completed };
      if (completed) {
        updateData.completed_date = new Date().toISOString();
        if (completed_by) updateData.completed_by = completed_by;
      } else {
        updateData.completed_date = null;
        updateData.completed_by = null;
      }
      if (notes !== undefined) updateData.notes = notes;

      const { data: item, error } = await supabase
        .from('hearing_prep_checklist_items')
        .update(updateData)
        .eq('item_id', item_id)
        .eq('user_id', user.id)
        .select()
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ item });
    }

    /* ── update_item_notes ────────────────────────────────────────────────── */
    if (action === 'update_item_notes') {
      const { item_id, notes } = body;
      if (!item_id) return NextResponse.json({ error: 'item_id required' }, { status: 400 });

      const { data: item, error } = await supabase
        .from('hearing_prep_checklist_items')
        .update({ notes })
        .eq('item_id', item_id)
        .eq('user_id', user.id)
        .select()
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ item });
    }

    /* ── reset_checklist ──────────────────────────────────────────────────── */
    if (action === 'reset_checklist') {
      const { checklist_id } = body;
      if (!checklist_id) return NextResponse.json({ error: 'checklist_id required' }, { status: 400 });

      const { error } = await supabase
        .from('hearing_prep_checklist_items')
        .update({ completed: false, completed_date: null, completed_by: null, notes: null })
        .eq('checklist_id', checklist_id)
        .eq('user_id', user.id);

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err) {
    console.error('[hearing-prep-checklist POST]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
