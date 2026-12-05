import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// ─── Working Days Calculator ──────────────────────────────────────────────────
function addWorkingDays(date: Date, days: number): Date {
  const result = new Date(date);
  let added = 0;
  const direction = days >= 0 ? 1 : -1;
  const target = Math.abs(days);
  while (added < target) {
    result.setDate(result.getDate() + direction);
    const dow = result.getDay();
    if (dow !== 0 && dow !== 6) added++;
  }
  return result;
}

function workingDaysBetween(from: Date, to: Date): number {
  let count = 0;
  const current = new Date(from);
  current.setHours(0, 0, 0, 0);
  const end = new Date(to);
  end.setHours(0, 0, 0, 0);
  while (current < end) {
    current.setDate(current.getDate() + 1);
    const dow = current.getDay();
    if (dow !== 0 && dow !== 6) count++;
  }
  return count;
}

// ─── Deadline Calculator (Prompt Block 5.5 rules) ────────────────────────────
function calculateDeadline(documentName: string, hearingDate: Date | null, fdaDate: Date | null): Date | null {
  const name = documentName.toLowerCase();

  // Court bundle: 5 working days before hearing (PD27A 2026) — NEVER 2 days
  if (name.includes('bundle') || name.includes('court bundle')) {
    if (!hearingDate) return null;
    return addWorkingDays(hearingDate, -5);
  }

  // Form E: 28 days from FDA date (FPR 2010 r.9.14)
  if (name.includes('form e') || name.includes('forme')) {
    if (!fdaDate) return null;
    const d = new Date(fdaDate);
    d.setDate(d.getDate() + 28);
    return d;
  }

  // C100 urgent: same day as application if without notice
  if (name.includes('c100') && (name.includes('urgent') || name.includes('without notice'))) {
    return new Date();
  }

  // Position statements: typically 7 days before hearing (per directions order)
  if (name.includes('position statement')) {
    if (!hearingDate) return null;
    return addWorkingDays(hearingDate, -7);
  }

  // Witness statements, expert reports, S7 response: per directions order (no auto-calc)
  return null;
}

// ─── POST: Create Filing Record ───────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      case_id,
      document_id,
      document_name,
      filing_date,
      filing_method,
      confirmation_ref,
      deadline,
      status,
      hearing_date,
      fda_date,
      user_id,
    } = body;

    if (!case_id || !document_name || !filing_date || !filing_method || !user_id) {
      return NextResponse.json({ error: 'Missing required fields: case_id, document_name, filing_date, filing_method, user_id' }, { status: 400 });
    }

    // Validate filing method
    const VALID_METHODS = ['HMCTS Online Portal', 'Email to Court Office', 'Personal Delivery', 'Recorded Post'];
    if (!VALID_METHODS.includes(filing_method)) {
      return NextResponse.json({ error: `Invalid filing_method. Must be one of: ${VALID_METHODS.join(', ')}` }, { status: 400 });
    }

    // Validate status
    const VALID_STATUSES = ['Pending', 'Submitted', 'Confirmed', 'Overdue', 'Rejected', 'Re-filed'];
    const filingStatus = status || 'Pending';
    if (!VALID_STATUSES.includes(filingStatus)) {
      return NextResponse.json({ error: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}` }, { status: 400 });
    }

    // Auto-calculate deadline if not provided
    let resolvedDeadline = deadline || null;
    if (!resolvedDeadline) {
      const hDate = hearing_date ? new Date(hearing_date) : null;
      const fDate = fda_date ? new Date(fda_date) : null;
      const calc = calculateDeadline(document_name, hDate, fDate);
      if (calc) resolvedDeadline = calc.toISOString().split('T')[0];
    }

    // Determine overdue flag
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let overdueFlag = false;
    if (resolvedDeadline && filingStatus !== 'Confirmed') {
      const deadlineDate = new Date(resolvedDeadline);
      deadlineDate.setHours(0, 0, 0, 0);
      if (deadlineDate < today) overdueFlag = true;
    }

    // Governing Rule 4: confirmation_ref is immutable once entered
    // (enforced at DB level via trigger in migration — API never allows update of confirmation_ref)

    // Write to court_filings table (unified with DashboardIntegrationContext, CaseManagementDrawer, DocumentUploaderDrawer)
    const { data: filing, error: filingError } = await supabase
      .from('court_filings')
      .insert({
        case_id,
        document_id: document_id || null,
        document_name,
        document_title: document_name,
        document_type: body.document_type || null,
        filing_date,
        submission_date: filing_date,
        filing_method,
        court_name: body.court_name || null,
        confirmation_ref: confirmation_ref || null,
        deadline: resolvedDeadline,
        status: filingStatus,
        response_status: filingStatus,
        overdue_flag: overdueFlag,
        user_id,
      })
      .select()
      .single();

    if (filingError) throw filingError;

    // Write to audit_log (Governing Rule 1)
    await supabase.from('audit_log').insert({
      case_id,
      user_id,
      action: 'filing_created',
      tool: 'court_filing_tracker',
      record_id: filing.filing_id,
      after_state: {
        document_name,
        filing_method,
        status: filingStatus,
        deadline: resolvedDeadline,
        overdue_flag: overdueFlag,
      },
    });

    // Governing Rule 2: Overdue filings → CRITICAL alert on Dashboard Intelligence Bar
    if (overdueFlag) {
      const deadlineFormatted = resolvedDeadline
        ? new Date(resolvedDeadline).toLocaleDateString('en-GB')
        : 'unknown';
      await supabase.from('alerts').insert({
        case_id,
        user_id,
        priority: 'CRITICAL',
        type: 'filing_overdue',
        message: `${document_name} OVERDUE — deadline was ${deadlineFormatted} — file immediately`,
        tool: 'court_filing_tracker',
        record_id: filing.filing_id,
        resolved: false,
      });
    }

    // Missing bundle alert: 10 working days before hearing (Prompt Block 5.5)
    if (hearing_date) {
      const hDate = new Date(hearing_date);
      const workingDaysRemaining = workingDaysBetween(today, hDate);
      const bundleDeadline = addWorkingDays(hDate, -5);
      const bundleDeadlineFormatted = bundleDeadline.toLocaleDateString('en-GB');

      if (workingDaysRemaining <= 10 && workingDaysRemaining >= 0) {
        // Check if bundle has been filed for this hearing
        const { data: bundleFilings } = await supabase
          .from('court_filings')
          .select('id, response_status')
          .eq('case_id', case_id)
          .ilike('document_title', '%bundle%')
          .neq('response_status', 'Confirmed');

        if (!bundleFilings || bundleFilings.length === 0) {
          const hearingType = body.hearing_type || 'Hearing';
          const hearingDateFormatted = hDate.toLocaleDateString('en-GB');
          await supabase.from('alerts').insert({
            case_id,
            user_id,
            priority: 'HIGH',
            type: 'bundle_not_filed',
            message: `⚠ BUNDLE NOT FILED — ${hearingType} on ${hearingDateFormatted} — ${workingDaysRemaining} working days remaining — PD27A 2026 deadline: ${bundleDeadlineFormatted}. Action required immediately.`,
            tool: 'court_filing_tracker',
            record_id: filing.filing_id,
            resolved: false,
          });
        }
      }
    }

    // Store confirmation in Secure Vault if confirmation_ref provided
    if (confirmation_ref) {
      await supabase.from('vault').insert({
        case_id,
        user_id,
        file_name: `Filing Confirmation — ${document_name}`,
        category: 'filing_confirmation',
        description: JSON.stringify({
          reference_number: confirmation_ref,
          date_confirmed: filing_date,
          method_confirmed: filing_method,
          filing_id: filing.filing_id,
          document_name,
        }),
        doc_id: document_id || null,
        encryption_status: 'encrypted',
      });
    }

    return NextResponse.json({ success: true, filing });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// ─── PATCH: Update Filing Status / Add Confirmation ──────────────────────────
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { filing_id, status, confirmation_ref, user_id, case_id } = body;

    if (!filing_id) {
      return NextResponse.json({ error: 'filing_id required' }, { status: 400 });
    }

    // Governing Rule 4: confirmation_ref is IMMUTABLE once entered
    if (confirmation_ref) {
      const { data: existing } = await supabase
        .from('court_filings')
        .select('confirmation_ref')
        .eq('filing_id', filing_id)
        .single();

      if (existing?.confirmation_ref) {
        return NextResponse.json({
          error: 'Confirmation reference is immutable — cannot be modified once entered (Governing Rule 4)',
        }, { status: 403 });
      }
    }

    const VALID_STATUSES = ['Pending', 'Submitted', 'Confirmed', 'Overdue', 'Rejected', 'Re-filed'];
    if (status && !VALID_STATUSES.includes(status)) {
      return NextResponse.json({ error: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}` }, { status: 400 });
    }

    // Determine overdue flag
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { data: currentFiling } = await supabase
      .from('court_filings')
      .select('deadline, document_name')
      .eq('filing_id', filing_id)
      .single();

    const newStatus = status || undefined;
    let overdueFlag: boolean | undefined;
    if (currentFiling?.deadline && newStatus && newStatus !== 'Confirmed') {
      const deadlineDate = new Date(currentFiling.deadline);
      deadlineDate.setHours(0, 0, 0, 0);
      overdueFlag = deadlineDate < today;
    } else if (newStatus === 'Confirmed') {
      overdueFlag = false;
    }

    const updatePayload: Record<string, unknown> = {};
    if (status) updatePayload.status = status;
    if (confirmation_ref) updatePayload.confirmation_ref = confirmation_ref;
    if (overdueFlag !== undefined) updatePayload.overdue_flag = overdueFlag;

    const { data: updated, error } = await supabase
      .from('court_filings')
      .update(updatePayload)
      .eq('filing_id', filing_id)
      .select()
      .single();

    if (error) throw error;

    // Write to audit_log
    if (user_id && case_id) {
      await supabase.from('audit_log').insert({
        case_id,
        user_id,
        action: 'filing_updated',
        tool: 'court_filing_tracker',
        record_id: filing_id,
        detail: JSON.stringify({ status, confirmation_ref: confirmation_ref ? '[SET]' : undefined }),
      });
    }

    // If confirmation_ref added, store in Secure Vault
    if (confirmation_ref && user_id && case_id) {
      await supabase.from('vault').insert({
        case_id,
        user_id,
        file_name: `Filing Confirmation — ${currentFiling?.document_name || 'Document'}`,
        category: 'filing_confirmation',
        description: JSON.stringify({
          reference_number: confirmation_ref,
          date_confirmed: new Date().toISOString().split('T')[0],
          method_confirmed: updated?.filing_method || 'Unknown',
          filing_id,
        }),
        encryption_status: 'encrypted',
      });
    }

    // If status changed to Confirmed, resolve any overdue alerts
    if (status === 'Confirmed') {
      await supabase
        .from('alerts')
        .update({ resolved: true })
        .eq('record_id', filing_id)
        .eq('type', 'filing_overdue');
    }

    return NextResponse.json({ success: true, filing: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

const FILING_STATUSES = ['Pending', 'Submitted', 'Confirmed', 'Overdue', 'Rejected', 'Re-filed'];

function normaliseStatus(raw: unknown): string {
  const value = String(raw || '').trim().toLowerCase();
  return FILING_STATUSES.find((s) => s.toLowerCase() === value) || 'Pending';
}

function normaliseFiling(r: Record<string, any>) {
  return {
    filing_id: (r.filing_id || r.id) as string,
    case_id: (r.case_id ?? null) as string | null,
    document_id: (r.document_id ?? null) as string | null,
    document_name: (r.document_name || r.document_title || 'Untitled filing') as string,
    document_title: (r.document_title || r.document_name || null) as string | null,
    filing_date: (r.filing_date || r.submission_date || null) as string | null,
    submission_date: (r.submission_date || r.filing_date || null) as string | null,
    filing_method: (r.filing_method ?? null) as string | null,
    confirmation_ref: (r.confirmation_ref ?? null) as string | null,
    deadline: (r.deadline ?? null) as string | null,
    status: normaliseStatus(r.status || r.response_status),
    response_status: (r.response_status ?? null) as string | null,
    overdue_flag: Boolean(r.overdue_flag),
    hearing_date: (r.hearing_date ?? null) as string | null,
    confirmation_locked: Boolean(r.confirmation_locked || r.confirmation_ref),
    created_at: r.created_at as string,
  };
}

// ─── GET: Fetch Filings + Check Overdue ──────────────────────────────────────
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('user_id');
    const caseId = searchParams.get('case_id');

    if (!userId) {
      return NextResponse.json({ error: 'user_id required' }, { status: 400 });
    }

    // Fetch from court_filings (unified table). select('*') because older
    // databases lack the Tool 11 columns (document_name, filing_date, status…).
    let query = supabase
      .from('court_filings')
      .select('*')
      .order('submission_date', { ascending: false });

    if (caseId) {
      query = query.eq('case_id', caseId);
    } else {
      // Filter by user_id directly
      query = query.eq('user_id', userId);
    }

    const { data: rows, error } = await query;
    if (error) throw error;

    const hasTool11Columns = (rows || []).some((r: Record<string, unknown>) => 'overdue_flag' in r);
    const filings = (rows || []).map((r: Record<string, any>) => normaliseFiling(r));

    // Auto-check overdue: update any filing where deadline passed and status ≠ Confirmed
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const overdueToUpdate = filings.filter((f) => {
      if (!hasTool11Columns || !f.deadline || f.status === 'Confirmed') return false;
      const dl = new Date(f.deadline);
      dl.setHours(0, 0, 0, 0);
      return dl < today && !f.overdue_flag;
    });

    for (const f of overdueToUpdate) {
      await supabase
        .from('court_filings')
        .update({ status: 'Overdue', overdue_flag: true })
        .eq('filing_id', f.filing_id);
      f.status = 'Overdue';
      f.overdue_flag = true;

      // Write CRITICAL alert (Governing Rule 2)
      const deadlineFormatted = new Date(f.deadline as string).toLocaleDateString('en-GB');
      await supabase.from('alerts').insert({
        case_id: f.case_id,
        user_id: userId,
        priority: 'CRITICAL',
        type: 'filing_overdue',
        message: `${f.document_name} OVERDUE — deadline was ${deadlineFormatted} — file immediately`,
        tool: 'court_filing_tracker',
        record_id: f.filing_id,
        resolved: false,
      });
    }

    // Fetch active alerts for this user
    const { data: activeAlerts } = await supabase
      .from('alerts')
      .select('*')
      .eq('user_id', userId)
      .eq('resolved', false)
      .in('type', ['filing_overdue', 'bundle_not_filed'])
      .order('created_at', { ascending: false });

    return NextResponse.json({
      filings,
      alerts: activeAlerts || [],
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
