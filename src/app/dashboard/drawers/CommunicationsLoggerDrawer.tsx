'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createClient, getSafeUser } from '@/lib/supabase/client';

import { useDashboardIntegration } from '@/contexts/DashboardIntegrationContext';
import CaseChatPanel from '@/app/dashboard/components/CaseChatPanel';

// ─── Types ────────────────────────────────────────────────────────────────────

interface CommunicationEntry {
  id: string;
  case_id: string;
  comm_date: string;
  comm_time: string | null;
  comm_type: string | null;
  channel: string;
  parties: string | null;
  summary: string | null;
  verbatim_extract: string | null;
  message: string;
  flagged: boolean;
  is_flagged: boolean;
  flag_reasons: string[] | null;
  response_required: boolean;
  requires_response: boolean;
  response_deadline: string | null;
  response_date: string | null;
  responded: boolean;
  content_type: string | null;
  created_at: string;
}

interface CaseInfo {
  id: string;
  applicant_name: string | null;
  respondent_name: string | null;
  case_number: string | null;
  court_name: string | null;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const COMMUNICATION_TYPES = [
  'Email',
  'Letter',
  'Text Message / WhatsApp / Signal',
  'Phone Call',
  'In-Person Meeting',
  'Court Correspondence',
  'Solicitor Correspondence',
  'CAFCASS Contact',
  'Social Services Contact',
  'School Communication',
  'Medical Communication',
  'Police Communication',
];

const COMM_TYPE_ICONS: Record<string, string> = {
  'Email': '📧',
  'Letter': '✉️',
  'Text Message / WhatsApp / Signal': '💬',
  'Phone Call': '📞',
  'In-Person Meeting': '🤝',
  'Court Correspondence': '🏛️',
  'Solicitor Correspondence': '⚖️',
  'CAFCASS Contact': '👶',
  'Social Services Contact': '🏢',
  'School Communication': '🏫',
  'Medical Communication': '🏥',
  'Police Communication': '🚔',
};

// Authority types that auto-flag per Rule (d)
const AUTHORITY_TYPES = ['Court Correspondence', 'CAFCASS Contact', 'Police Communication', 'Social Services Contact'];

// Map the detailed UI communication type → the `channel` enum (comm_channel).
// The precise label is preserved separately in the `comm_type` text column.
const CHANNEL_ENUM_MAP: Record<string, string> = {
  'Email': 'Email',
  'Letter': 'Letter',
  'Text Message / WhatsApp / Signal': 'Text Message',
  'Phone Call': 'Phone Call',
  'In-Person Meeting': 'In Person',
  'Court Correspondence': 'Court',
  'Solicitor Correspondence': 'Solicitor',
  'CAFCASS Contact': 'CAFCASS',
  'Social Services Contact': 'Other',
  'School Communication': 'Other',
  'Medical Communication': 'Other',
  'Police Communication': 'Other',
};

function toChannelEnum(commType: string): string {
  return CHANNEL_ENUM_MAP[commType] || 'Other';
}

// ─── Auto-flag preview ────────────────────────────────────────────────────────

function previewAutoFlag(commType: string, summary: string, verbatim: string): string[] {
  const reasons: string[] = [];
  const content = `${summary} ${verbatim}`.toLowerCase();

  const allegationKw = ['allege', 'allegation', 'accuse', 'accused', 'claim', 'lied', 'abuse', 'assault', 'threat', 'harass'];
  if (allegationKw.some(k => content.includes(k))) reasons.push('(b) Contains allegations');

  const childKw = ['child safety', 'child welfare', 'whereabouts', 'missing', 'safeguarding', 'at risk', 'harm', 'neglect', 'child protection'];
  if (childKw.some(k => content.includes(k))) reasons.push('(c) Child safety / welfare / whereabouts');

  if (AUTHORITY_TYPES.includes(commType)) reasons.push('(d) From court, CAFCASS, police, or social services');

  const threatKw = ['threat', 'threaten', 'will regret', 'you will pay', 'hostile', 'aggressive', 'intimidat', 'warn you', 'consequences'];
  if (threatKw.some(k => content.includes(k))) reasons.push('(e) Threat or hostile language');

  const orderKw = ['court order', 'undertaking', 'breach', 'violat', 'contrary to', 'in breach', 'prohibited', 'injunction', 'penal notice'];
  if (orderKw.some(k => content.includes(k))) reasons.push('(f) Contradicts court order or undertaking');

  return reasons;
}

// ─── Court-ready export ───────────────────────────────────────────────────────

function generateCourtReadyExport(comms: CommunicationEntry[], caseInfo: CaseInfo | null): string {
  const today = new Date();
  const dd = String(today.getDate()).padStart(2, '0');
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const yyyy = today.getFullYear();
  const preparedDate = `${dd}/${mm}/${yyyy}`;

  const applicant = caseInfo?.applicant_name || '[Applicant]';
  const respondent = caseInfo?.respondent_name || '[Respondent]';
  const caseNo = caseInfo?.case_number || '[Case Number]';

  let output = '';
  output += `COMMUNICATION LOG — ${applicant} v ${respondent} — Case No: ${caseNo} — Prepared: ${preparedDate}\n`;
  output += `${'─'.repeat(100)}\n\n`;
  output += `Formatted for court bundle per PD27A 2026\n\n`;

  // Table header
  const col = (s: string, w: number) => s.substring(0, w).padEnd(w);
  output += col('Date', 12) + col('Time', 8) + col('Type', 36) + col('Parties', 28) + col('Flagged', 9) + col('Response', 12) + '\n';
  output += `${'─'.repeat(105)}\n`;

  for (const c of [...comms].sort((a, b) => a.comm_date.localeCompare(b.comm_date))) {
    const dateStr = formatDateForExport(c.comm_date);
    const timeStr = c.comm_time ? c.comm_time.substring(0, 5) : '—';
    const typeStr = c.comm_type || c.channel || '—';
    const partiesStr = c.parties || '—';
    const flaggedStr = (c.flagged || c.is_flagged) ? '🚩 YES' : 'No';
    const responseStr = c.response_required
      ? (c.responded ? `Received ${c.response_date ? formatDateForExport(c.response_date) : ''}` : 'PENDING')
      : 'N/A';

    output += col(dateStr, 12) + col(timeStr, 8) + col(typeStr, 36) + col(partiesStr, 28) + col(flaggedStr, 9) + col(responseStr, 12) + '\n';

    // Summary / Extract
    const content = c.verbatim_extract || c.summary || c.message || '';
    if (content) {
      const isUserSummary = c.content_type === 'user_summary' || content.startsWith('USER SUMMARY');
      const label = isUserSummary ? '  [USER SUMMARY — Original content not provided — verify with source]' : '  [VERBATIM EXTRACT]';
      output += `${label}\n`;
      // Word-wrap at 100 chars
      const words = content.split(' ');
      let line = '  ';
      for (const word of words) {
        if ((line + word).length > 100) {
          output += line.trimEnd() + '\n';
          line = '  ' + word + ' ';
        } else {
          line += word + ' ';
        }
      }
      if (line.trim()) output += line.trimEnd() + '\n';
    }

    // Flag reasons
    if ((c.flagged || c.is_flagged) && c.flag_reasons && c.flag_reasons.length > 0) {
      output += `  ⚑ AUTO-FLAGGED: ${c.flag_reasons.join('; ')}\n`;
    }

    output += '\n';
  }

  output += `${'─'.repeat(100)}\n`;
  output += `Formatted for court bundle per PD27A 2026 — Generated by CourtCraftAdvocate\n`;
  output += `Total entries: ${comms.length} | Flagged: ${comms.filter(c => c.flagged || c.is_flagged).length} | Unanswered: ${comms.filter(c => c.response_required && !c.responded).length}\n`;

  return output;
}

function formatDateForExport(dateStr: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function CommunicationsLoggerDrawer() {
  const supabase = useMemo(() => createClient(), []);
  const { refresh: refreshIntegration } = useDashboardIntegration();

  const [activeTab, setActiveTab] = useState<'log' | 'export' | 'history' | 'chat'>('log');
  const [comms, setComms] = useState<CommunicationEntry[]>([]);
  const [caseInfo, setCaseInfo] = useState<CaseInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [caseId, setCaseId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [filterType, setFilterType] = useState('all');
  const [filterFlagged, setFilterFlagged] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [exportText, setExportText] = useState('');
  const [exportCopied, setExportCopied] = useState(false);
  const [markingResponse, setMarkingResponse] = useState<string | null>(null);

  const [newComm, setNewComm] = useState({
    date: '',
    time: '',
    communication_type: 'Email',
    parties_involved: '',
    summary: '',
    verbatim_extract: '',
    content_type: 'verbatim\' as \'verbatim\' | \'user_summary',
    response_required: false,
    response_deadline: '',
  });

  // Auto-flag preview
  const autoFlagReasons = useMemo(() =>
    previewAutoFlag(newComm.communication_type, newComm.summary, newComm.verbatim_extract),
    [newComm.communication_type, newComm.summary, newComm.verbatim_extract]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const user = await getSafeUser();
      if (!user) return;
      setUserId(user.id);

      const { data: caseData } = await supabase
        .from('cases')
        .select('id, applicant_name, respondent_name, case_number, court_name')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .limit(1)
        .maybeSingle();

      if (caseData) {
        setCaseId(caseData.id);
        setCaseInfo(caseData);

        // Bring in any documents pushed here from the Document Uploader
        await fetch('/api/documents/sync-tools', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ caseId: caseData.id }),
        }).catch(() => {});

        const { data } = await supabase
          .from('communications')
          .select('*')
          .eq('case_id', caseData.id)
          .order('comm_date', { ascending: false });

        setComms((data || []) as CommunicationEntry[]);
      }
    } catch {
      // silent — empty state shown
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleAdd = async () => {
    if (!userId || !caseId || !newComm.date || !newComm.communication_type) return;
    if (!newComm.summary.trim() && !newComm.verbatim_extract.trim()) {
      setSaveError('Please provide either a summary or verbatim extract.');
      return;
    }
    setSaving(true);
    setSaveError(null);

    try {
      const autoFlags = previewAutoFlag(newComm.communication_type, newComm.summary, newComm.verbatim_extract);
      const isAutoFlagged = autoFlags.length > 0;

      // Apply verbatim rule
      const storedVerbatim = newComm.content_type === 'user_summary'
        ? `USER SUMMARY — Original content not provided — verify with source.\n\n${newComm.summary}`
        : newComm.verbatim_extract || null;

      const payload: Record<string, unknown> = {
        user_id: userId,
        case_id: caseId,
        comm_date: newComm.date,
        comm_time: newComm.time || null,
        comm_type: newComm.communication_type,
        channel: toChannelEnum(newComm.communication_type),
        parties: newComm.parties_involved || null,
        summary: newComm.summary || null,
        verbatim_extract: storedVerbatim,
        message: newComm.summary || newComm.verbatim_extract,
        flagged: isAutoFlagged,
        is_flagged: isAutoFlagged,
        flag_reasons: autoFlags.length > 0 ? autoFlags : null,
        content_type: newComm.content_type,
        response_required: newComm.response_required,
        response_deadline: newComm.response_deadline || null,
        responded: false,
        sentiment: 'neutral',
      };

      const { data: inserted, error: insertError } = await supabase
        .from('communications')
        .insert(payload)
        .select('id')
        .single();

      if (insertError) throw insertError;

      // Write to audit_log (non-blocking — never fail the save on audit errors)
      try {
        await supabase.from('audit_log').insert({
          user_id: userId,
          case_id: caseId,
          action: 'communications_logger_entry',
          tool: 'communications_logger',
          record_id: inserted?.id,
          after_state: {
            comm_id: inserted?.id,
            communication_type: newComm.communication_type,
            date: newComm.date,
            time: newComm.time || null,
            parties_involved: newComm.parties_involved,
            flagged: isAutoFlagged,
            flag_reasons: autoFlags,
            response_required: newComm.response_required,
            response_deadline: newComm.response_deadline || null,
            content_type: newComm.content_type,
          },
        });
      } catch {
        // audit is best-effort; the communication is already saved
      }

      setNewComm({
        date: '',
        time: '',
        communication_type: 'Email',
        parties_involved: '',
        summary: '',
        verbatim_extract: '',
        content_type: 'verbatim',
        response_required: false,
        response_deadline: '',
      });
      setShowAddForm(false);
      loadData();
      refreshIntegration();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : (err && typeof err === 'object' && 'message' in err && (err as { message?: string }).message)
            ? (err as { message: string }).message
            : 'Failed to log communication.';
      setSaveError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleMarkResponse = async (commId: string) => {
    setMarkingResponse(commId);
    try {
      const today = new Date().toISOString().split('T')[0];
      await supabase.from('communications').update({
        response_date: today,
        responded: true,
      }).eq('id', commId);

      try {
        await supabase.from('audit_log').insert({
          user_id: userId,
          case_id: caseId,
          action: 'communications_logger_response_recorded',
          tool: 'communications_logger',
          record_id: commId,
          after_state: { comm_id: commId, response_date: today },
        });
      } catch {
        // audit is best-effort; the response is already recorded
      }

      loadData();
      refreshIntegration();
    } catch {
      // silent
    } finally {
      setMarkingResponse(null);
    }
  };

  const handleGenerateExport = () => {
    const text = generateCourtReadyExport(comms, caseInfo);
    setExportText(text);
    setActiveTab('export');
  };

  const handleCopyExport = async () => {
    try {
      await navigator.clipboard.writeText(exportText);
      setExportCopied(true);
      setTimeout(() => setExportCopied(false), 2000);
    } catch {
      // silent
    }
  };

  const filtered = comms.filter(c => {
    if (filterFlagged && !(c.flagged || c.is_flagged)) return false;
    if (filterType !== 'all' && (c.comm_type || c.channel) !== filterType) return false;
    return true;
  });

  const stats = {
    total: comms.length,
    flagged: comms.filter(c => c.flagged || c.is_flagged).length,
    unanswered: comms.filter(c => (c.response_required || c.requires_response) && !c.responded && !c.response_date).length,
    overdue: comms.filter(c => {
      if (!(c.response_required || c.requires_response) || c.responded || c.response_date) return false;
      if (!c.response_deadline) {
        // Rule (a): 14 days from comm_date
        const commDate = new Date(c.comm_date);
        const daysSince = Math.round((Date.now() - commDate.getTime()) / (1000 * 60 * 60 * 24));
        return daysSince >= 14;
      }
      return new Date(c.response_deadline) < new Date();
    }).length,
  };

  if (loading) {
    return (
      <div className="tool-loading">
        <div className="tool-spinner" />
        <p className="dash-body">Loading communications log…</p>
      </div>
    );
  }

  return (
    <div className="tool-drawer-root">
      {/* PD27A Notice */}
      <div style={{
        background: 'rgba(26,53,96,0.04)',
        border: '1px solid rgba(26,53,96,0.15)',
        borderRadius: '8px',
        padding: '10px 14px',
        marginBottom: '16px',
        display: 'flex',
        alignItems: 'flex-start',
        gap: '8px',
      }}>
        <span style={{ fontSize: '14px', flexShrink: 0 }}>📋</span>
        <div>
          <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', fontWeight: 700, color: 'var(--navy-900)', margin: '0 0 2px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Legal Record — Communications Logger
          </p>
          <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11.5px', color: 'var(--navy-600)', margin: 0, lineHeight: 1.4 }}>
            Every entry is a legal record. No entry may be deleted (only GDPR erasure process). Court-ready export formatted per PD27A 2026.
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="tool-stats-row" style={{ marginBottom: '16px' }}>
        <div className="tool-stat">
          <p className="dash-value" style={{ fontSize: '22px' }}>{stats.total}</p>
          <p className="dash-label">Total</p>
        </div>
        <div className="tool-stat">
          <p className="dash-value" style={{ fontSize: '22px', color: stats.flagged > 0 ? '#ef4444' : 'inherit' }}>{stats.flagged}</p>
          <p className="dash-label">Flagged</p>
        </div>
        <div className="tool-stat">
          <p className="dash-value" style={{ fontSize: '22px', color: stats.unanswered > 0 ? '#c9a84c' : 'inherit' }}>{stats.unanswered}</p>
          <p className="dash-label">Unanswered</p>
        </div>
        {stats.overdue > 0 && (
          <div className="tool-stat">
            <p className="dash-value" style={{ fontSize: '22px', color: '#ef4444' }}>{stats.overdue}</p>
            <p className="dash-label">Overdue</p>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '4px', marginBottom: '16px', borderBottom: '1px solid rgba(201,168,76,0.2)', paddingBottom: '0' }}>
        {(['log', 'export', 'history', 'chat'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              background: 'none',
              border: 'none',
              borderBottom: activeTab === tab ? '2px solid var(--gold-600, #a8832a)' : '2px solid transparent',
              padding: '8px 14px',
              cursor: 'pointer',
              fontFamily: "'DM Sans', sans-serif",
              fontSize: '12.5px',
              fontWeight: activeTab === tab ? 700 : 500,
              color: activeTab === tab ? 'var(--gold-600, #a8832a)' : 'var(--navy-600)',
              textTransform: 'capitalize',
              marginBottom: '-1px',
            }}
          >
            {tab === 'log' ? '📋 Log' : tab === 'export' ? '📄 Court Export' : tab === 'history' ? '🕐 History' : '💬 Chat'}
          </button>
        ))}
      </div>

      {/* ── TAB: LOG ── */}
      {activeTab === 'log' && (
        <>
          {/* Filters + Add */}
          <div className="tool-section-header" style={{ marginBottom: '12px' }}>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <button
                className={`tool-filter-chip${filterType === 'all' ? ' tool-filter-chip--active' : ''}`}
                onClick={() => setFilterType('all')}
              >All</button>
              <button
                className={`tool-filter-chip${filterFlagged ? ' tool-filter-chip--active' : ''}`}
                onClick={() => setFilterFlagged(!filterFlagged)}
              >🚩 Flagged</button>
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                className="tool-btn-secondary"
                style={{ fontSize: '11px', padding: '5px 10px' }}
                onClick={handleGenerateExport}
              >
                📄 Export
              </button>
              <button
                className="tool-add-btn"
                onClick={() => { setShowAddForm(!showAddForm); setSaveError(null); }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                  <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                Log
              </button>
            </div>
          </div>

          {/* Add Form */}
          {showAddForm && (
            <div className="tool-add-form" style={{ marginBottom: '16px' }}>
              <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '12px', fontWeight: 700, color: 'var(--navy-900)', margin: '0 0 10px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                New Communication Entry
              </p>

              {/* Date + Time */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <label style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', color: 'var(--navy-600)', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                    Date (DD/MM/YYYY) *
                  </label>
                  <input
                    className="tool-input"
                    type="date"
                    value={newComm.date}
                    onChange={e => setNewComm(p => ({ ...p, date: e.target.value }))}
                  />
                </div>
                <div>
                  <label style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', color: 'var(--navy-600)', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                    Time (HH:MM)
                  </label>
                  <input
                    className="tool-input"
                    type="time"
                    value={newComm.time}
                    onChange={e => setNewComm(p => ({ ...p, time: e.target.value }))}
                  />
                </div>
              </div>

              {/* Communication Type */}
              <div>
                <label style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', color: 'var(--navy-600)', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                  Communication Type *
                </label>
                <select
                  className="tool-input"
                  value={newComm.communication_type}
                  onChange={e => setNewComm(p => ({ ...p, communication_type: e.target.value }))}
                >
                  {COMMUNICATION_TYPES.map(t => (
                    <option key={t} value={t}>{COMM_TYPE_ICONS[t] || '📋'} {t}</option>
                  ))}
                </select>
                {AUTHORITY_TYPES.includes(newComm.communication_type) && (
                  <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', color: '#ef4444', margin: '4px 0 0', fontWeight: 600 }}>
                    ⚑ Auto-flag Rule (d): This type is automatically flagged
                  </p>
                )}
              </div>

              {/* Parties */}
              <div>
                <label style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', color: 'var(--navy-600)', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                  Parties Involved
                </label>
                <input
                  className="tool-input"
                  placeholder="e.g. Applicant, Respondent's solicitor, CAFCASS officer"
                  value={newComm.parties_involved}
                  onChange={e => setNewComm(p => ({ ...p, parties_involved: e.target.value }))}
                />
              </div>

              {/* Content Type Toggle */}
              <div>
                <label style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', color: 'var(--navy-600)', fontWeight: 600, display: 'block', marginBottom: '6px' }}>
                  Content Type
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {(['verbatim', 'user_summary'] as const).map(ct => (
                    <button
                      key={ct}
                      onClick={() => setNewComm(p => ({ ...p, content_type: ct }))}
                      style={{
                        padding: '5px 12px',
                        borderRadius: '6px',
                        border: `1px solid ${newComm.content_type === ct ? 'var(--gold-600, #a8832a)' : 'rgba(26,53,96,0.2)'}`,
                        background: newComm.content_type === ct ? 'rgba(201,168,76,0.1)' : 'transparent',
                        fontFamily: "'DM Sans', sans-serif",
                        fontSize: '11.5px',
                        fontWeight: newComm.content_type === ct ? 700 : 500,
                        color: newComm.content_type === ct ? 'var(--gold-600, #a8832a)' : 'var(--navy-600)',
                        cursor: 'pointer',
                      }}
                    >
                      {ct === 'verbatim' ? '📝 Verbatim (paste content)' : '📋 User Summary only'}
                    </button>
                  ))}
                </div>
                {newComm.content_type === 'user_summary' && (
                  <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', color: '#c9a84c', margin: '4px 0 0' }}>
                    Will be labelled: "USER SUMMARY — Original content not provided — verify with source."
                  </p>
                )}
              </div>

              {/* Summary */}
              <div>
                <label style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', color: 'var(--navy-600)', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                  Summary *
                </label>
                <textarea
                  className="tool-input tool-textarea"
                  placeholder="Brief summary of the communication…"
                  value={newComm.summary}
                  onChange={e => setNewComm(p => ({ ...p, summary: e.target.value }))}
                  rows={3}
                />
              </div>

              {/* Verbatim Extract */}
              {newComm.content_type === 'verbatim' && (
                <div>
                  <label style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', color: 'var(--navy-600)', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                    Verbatim Extract (paste exact content)
                  </label>
                  <textarea
                    className="tool-input tool-textarea"
                    placeholder="Paste the exact text of the communication here. It will be stored and reproduced verbatim."
                    value={newComm.verbatim_extract}
                    onChange={e => setNewComm(p => ({ ...p, verbatim_extract: e.target.value }))}
                    rows={5}
                    style={{ fontFamily: 'monospace', fontSize: '12px' }}
                  />
                </div>
              )}

              {/* Auto-flag preview */}
              {autoFlagReasons.length > 0 && (
                <div style={{
                  background: 'rgba(239,68,68,0.06)',
                  border: '1px solid rgba(239,68,68,0.25)',
                  borderRadius: '6px',
                  padding: '8px 12px',
                }}>
                  <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11.5px', fontWeight: 700, color: '#ef4444', margin: '0 0 4px' }}>
                    ⚑ Auto-flagging will apply:
                  </p>
                  {autoFlagReasons.map((r, i) => (
                    <p key={i} style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', color: '#ef4444', margin: '2px 0 0' }}>• {r}</p>
                  ))}
                </div>
              )}

              {/* Response Required */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <label className="tool-checkbox-label">
                  <input
                    type="checkbox"
                    checked={newComm.response_required}
                    onChange={e => setNewComm(p => ({ ...p, response_required: e.target.checked }))}
                  />
                  <span className="dash-body" style={{ fontSize: '13px' }}>Response required</span>
                </label>
                {newComm.response_required && (
                  <div>
                    <label style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', color: 'var(--navy-600)', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                      Response Deadline
                    </label>
                    <input
                      className="tool-input"
                      type="date"
                      value={newComm.response_deadline}
                      onChange={e => setNewComm(p => ({ ...p, response_deadline: e.target.value }))}
                    />
                  </div>
                )}
              </div>

              {newComm.response_required && (
                <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', color: '#c9a84c', margin: '-4px 0 0' }}>
                  ⚑ Auto-flag Rule (a): If no response received within 14 days, this entry will be automatically flagged as HIGH priority.
                </p>
              )}

              {saveError && (
                <div className="ai-drawer-error">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                  <span>{saveError}</span>
                </div>
              )}

              <div className="tool-form-actions">
                <button className="tool-btn-secondary" onClick={() => { setShowAddForm(false); setSaveError(null); }}>Cancel</button>
                <button className="tool-btn-primary" onClick={handleAdd} disabled={saving}>
                  {saving ? 'Saving…' : 'Log Communication'}
                </button>
              </div>
            </div>
          )}

          {/* Communications List */}
          {filtered.length === 0 ? (
            <div className="tool-empty-state">
              <div className="tool-empty-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
              </div>
              <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center' }}>
                {filterFlagged || filterType !== 'all' ?'No communications match your filters.' :'No communications logged yet. Tap Log to add the first entry.'}
              </p>
            </div>
          ) : (
            <div className="tool-comm-list">
              {filtered.map(comm => {
                const isFlagged = comm.flagged || comm.is_flagged;
                const commType = comm.comm_type || comm.channel || 'Unknown';
                const icon = COMM_TYPE_ICONS[commType] || '📋';
                const isExpanded = expandedId === comm.id;
                const needsResponse = (comm.response_required || comm.requires_response) && !comm.responded && !comm.response_date;
                const isOverdue = needsResponse && comm.response_deadline && new Date(comm.response_deadline) < new Date();
                const is14DayOverdue = needsResponse && !comm.response_deadline && (() => {
                  const daysSince = Math.round((Date.now() - new Date(comm.comm_date).getTime()) / (1000 * 60 * 60 * 24));
                  return daysSince >= 14;
                })();

                return (
                  <div
                    key={comm.id}
                    className={`tool-comm-item${isFlagged ? ' tool-comm-item--flagged' : ''}`}
                    style={{ borderLeft: isFlagged ? '3px solid #ef4444' : undefined }}
                  >
                    <div
                      className="tool-comm-header"
                      style={{ cursor: 'pointer' }}
                      onClick={() => setExpandedId(isExpanded ? null : comm.id)}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '16px' }}>{icon}</span>
                        <div>
                          <p className="dash-body" style={{ color: 'var(--navy-900)', fontWeight: 600, fontSize: '13px', margin: 0 }}>
                            {commType}
                          </p>
                          <p className="dash-label" style={{ margin: 0 }}>
                            {formatDateForExport(comm.comm_date)}
                            {comm.comm_time ? ` at ${comm.comm_time.substring(0, 5)}` : ''}
                            {comm.parties ? ` · ${comm.parties}` : ''}
                          </p>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {isFlagged && (
                          <span style={{
                            background: 'rgba(239,68,68,0.1)',
                            color: '#ef4444',
                            border: '1px solid rgba(239,68,68,0.3)',
                            borderRadius: '4px',
                            padding: '2px 6px',
                            fontFamily: "'DM Sans', sans-serif",
                            fontSize: '10px',
                            fontWeight: 700,
                          }}>🚩 FLAGGED</span>
                        )}
                        {(isOverdue || is14DayOverdue) && (
                          <span style={{
                            background: 'rgba(239,68,68,0.1)',
                            color: '#ef4444',
                            border: '1px solid rgba(239,68,68,0.3)',
                            borderRadius: '4px',
                            padding: '2px 6px',
                            fontFamily: "'DM Sans', sans-serif",
                            fontSize: '10px',
                            fontWeight: 700,
                          }}>⚠ OVERDUE</span>
                        )}
                        {needsResponse && !isOverdue && !is14DayOverdue && (
                          <span style={{
                            background: 'rgba(201,168,76,0.1)',
                            color: '#a8832a',
                            border: '1px solid rgba(201,168,76,0.3)',
                            borderRadius: '4px',
                            padding: '2px 6px',
                            fontFamily: "'DM Sans', sans-serif",
                            fontSize: '10px',
                            fontWeight: 700,
                          }}>AWAITING RESPONSE</span>
                        )}
                        <svg
                          width="12" height="12" viewBox="0 0 24 24" fill="none"
                          stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                          style={{ opacity: 0.4, transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }}
                          aria-hidden="true"
                        >
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </div>
                    </div>

                    {/* Summary preview */}
                    {!isExpanded && (
                      <p className="dash-body" style={{ fontSize: '12.5px', marginTop: '6px', lineHeight: '1.5', color: 'var(--navy-700)', opacity: 0.8 }}>
                        {(comm.summary || comm.message || '').substring(0, 120)}{(comm.summary || comm.message || '').length > 120 ? '…' : ''}
                      </p>
                    )}

                    {/* Expanded detail */}
                    {isExpanded && (
                      <div style={{ marginTop: '10px', borderTop: '1px solid rgba(26,53,96,0.08)', paddingTop: '10px' }}>
                        {comm.summary && (
                          <div style={{ marginBottom: '8px' }}>
                            <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', fontWeight: 700, color: 'var(--navy-600)', margin: '0 0 4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Summary</p>
                            <p className="dash-body" style={{ fontSize: '12.5px', lineHeight: '1.6', margin: 0 }}>{comm.summary}</p>
                          </div>
                        )}

                        {comm.verbatim_extract && (
                          <div style={{ marginBottom: '8px' }}>
                            <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', fontWeight: 700, color: 'var(--navy-600)', margin: '0 0 4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                              {comm.content_type === 'user_summary' ? 'User Summary' : 'Verbatim Extract'}
                            </p>
                            <div style={{
                              background: 'rgba(26,53,96,0.03)',
                              border: '1px solid rgba(26,53,96,0.1)',
                              borderRadius: '6px',
                              padding: '8px 12px',
                              fontFamily: 'monospace',
                              fontSize: '12px',
                              lineHeight: '1.6',
                              whiteSpace: 'pre-wrap',
                              color: 'var(--navy-800)',
                            }}>
                              {comm.verbatim_extract}
                            </div>
                          </div>
                        )}

                        {/* Flag reasons */}
                        {isFlagged && comm.flag_reasons && comm.flag_reasons.length > 0 && (
                          <div style={{
                            background: 'rgba(239,68,68,0.05)',
                            border: '1px solid rgba(239,68,68,0.2)',
                            borderRadius: '6px',
                            padding: '8px 12px',
                            marginBottom: '8px',
                          }}>
                            <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', fontWeight: 700, color: '#ef4444', margin: '0 0 4px' }}>
                              Auto-flagging reasons:
                            </p>
                            {comm.flag_reasons.map((r, i) => (
                              <p key={i} style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', color: '#ef4444', margin: '2px 0 0' }}>• {r}</p>
                            ))}
                          </div>
                        )}

                        {/* Response tracking */}
                        {(comm.response_required || comm.requires_response) && (
                          <div style={{
                            background: comm.responded ? 'rgba(34,197,94,0.05)' : 'rgba(201,168,76,0.05)',
                            border: `1px solid ${comm.responded ? 'rgba(34,197,94,0.2)' : 'rgba(201,168,76,0.2)'}`,
                            borderRadius: '6px',
                            padding: '8px 12px',
                            marginBottom: '8px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '8px',
                          }}>
                            <div>
                              <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11.5px', fontWeight: 600, color: comm.responded ? '#16a34a' : '#a8832a', margin: 0 }}>
                                {comm.responded
                                  ? `✓ Response received ${comm.response_date ? formatDateForExport(comm.response_date) : ''}`
                                  : `Response required${comm.response_deadline ? ` by ${formatDateForExport(comm.response_deadline)}` : ' (14-day rule applies)'}`}
                              </p>
                            </div>
                            {!comm.responded && (
                              <button
                                onClick={() => handleMarkResponse(comm.id)}
                                disabled={markingResponse === comm.id}
                                style={{
                                  background: 'rgba(34,197,94,0.1)',
                                  border: '1px solid rgba(34,197,94,0.3)',
                                  borderRadius: '5px',
                                  padding: '4px 10px',
                                  cursor: 'pointer',
                                  fontFamily: "'DM Sans', sans-serif",
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  color: '#16a34a',
                                  flexShrink: 0,
                                }}
                              >
                                {markingResponse === comm.id ? 'Saving…' : '✓ Mark Received'}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* GDPR notice */}
          <div style={{
            marginTop: '16px',
            padding: '8px 12px',
            background: 'rgba(26,53,96,0.03)',
            border: '1px solid rgba(26,53,96,0.1)',
            borderRadius: '6px',
          }}>
            <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '10.5px', color: 'var(--navy-600)', margin: 0, lineHeight: 1.4 }}>
              🔒 <strong>Legal Record:</strong> Communications entries cannot be deleted. Only a formal GDPR erasure request may remove data, with full audit trail preserved. To request erasure, use the GDPR Widget.
            </p>
          </div>
        </>
      )}

      {/* ── TAB: COURT EXPORT ── */}
      {activeTab === 'export' && (
        <div>
          <div style={{ marginBottom: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '13px', fontWeight: 700, color: 'var(--navy-900)', margin: '0 0 2px' }}>
                Court-Ready Communication Log
              </p>
              <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11.5px', color: 'var(--navy-600)', margin: 0 }}>
                Formatted per PD27A 2026 — Times New Roman 12pt, 1 inch margins
              </p>
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                className="tool-btn-secondary"
                style={{ fontSize: '11px', padding: '5px 10px' }}
                onClick={handleGenerateExport}
              >
                🔄 Regenerate
              </button>
              {exportText && (
                <button
                  className="tool-btn-primary"
                  style={{ fontSize: '11px', padding: '5px 10px' }}
                  onClick={handleCopyExport}
                >
                  {exportCopied ? '✓ Copied' : '📋 Copy'}
                </button>
              )}
            </div>
          </div>

          {!exportText ? (
            <div className="tool-empty-state">
              <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center' }}>
                Click "Regenerate" or go to the Log tab and click Export to generate the court-ready log.
              </p>
              <button className="tool-btn-primary" style={{ marginTop: '12px' }} onClick={handleGenerateExport}>
                Generate Court-Ready Export
              </button>
            </div>
          ) : (
            <>
              {/* Export format notice */}
              <div style={{
                background: 'rgba(201,168,76,0.06)',
                border: '1px solid rgba(201,168,76,0.2)',
                borderRadius: '6px',
                padding: '8px 12px',
                marginBottom: '10px',
              }}>
                <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', color: 'var(--navy-700)', margin: 0, lineHeight: 1.5 }}>
                  <strong>Format:</strong> Times New Roman 12pt · 1 inch margins · Page numbered · PD27A 2026<br />
                  <strong>Heading:</strong> COMMUNICATION LOG — [Applicant] v [Respondent] — Case No: [number] — Prepared: [date]<br />
                  <strong>Footer:</strong> Formatted for court bundle per PD27A 2026 — Generated by CourtCraftAdvocate
                </p>
              </div>

              <div style={{
                background: '#fafafa',
                border: '1px solid rgba(26,53,96,0.12)',
                borderRadius: '8px',
                padding: '16px',
                fontFamily: 'monospace',
                fontSize: '11.5px',
                lineHeight: '1.7',
                whiteSpace: 'pre-wrap',
                overflowX: 'auto',
                maxHeight: '500px',
                overflowY: 'auto',
                color: 'var(--navy-900)',
              }}>
                {exportText}
              </div>

              <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '10.5px', color: 'var(--navy-600)', margin: '8px 0 0', lineHeight: 1.4 }}>
                Copy this text into a Times New Roman 12pt Word document with 1 inch margins and page numbering to produce the court-ready bundle insert.
              </p>
            </>
          )}
        </div>
      )}

      {/* ── TAB: HISTORY ── */}
      {activeTab === 'history' && (
        <div>
          <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '12.5px', color: 'var(--navy-600)', marginBottom: '12px' }}>
            Full chronological log — {comms.length} entries. All entries are permanent legal records.
          </p>
          {comms.length === 0 ? (
            <div className="tool-empty-state">
              <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center' }}>No communications logged yet.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {[...comms].sort((a, b) => a.comm_date.localeCompare(b.comm_date)).map(comm => {
                const isFlagged = comm.flagged || comm.is_flagged;
                const commType = comm.comm_type || comm.channel || 'Unknown';
                return (
                  <div
                    key={comm.id}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '10px',
                      padding: '8px 12px',
                      background: isFlagged ? 'rgba(239,68,68,0.04)' : 'rgba(26,53,96,0.02)',
                      border: `1px solid ${isFlagged ? 'rgba(239,68,68,0.2)' : 'rgba(26,53,96,0.08)'}`,
                      borderRadius: '6px',
                    }}
                  >
                    <span style={{ fontSize: '14px', flexShrink: 0, marginTop: '1px' }}>{COMM_TYPE_ICONS[commType] || '📋'}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '12px', fontWeight: 600, color: 'var(--navy-900)', margin: 0 }}>
                          {formatDateForExport(comm.comm_date)}{comm.comm_time ? ` ${comm.comm_time.substring(0, 5)}` : ''}
                        </p>
                        <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11.5px', color: 'var(--navy-600)' }}>·</span>
                        <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11.5px', color: 'var(--navy-700)', margin: 0 }}>{commType}</p>
                        {isFlagged && <span style={{ fontSize: '12px' }}>🚩</span>}
                        {(comm.response_required || comm.requires_response) && (
                          <span style={{
                            fontFamily: "'DM Sans', sans-serif",
                            fontSize: '10px',
                            fontWeight: 700,
                            color: comm.responded ? '#16a34a' : '#a8832a',
                            background: comm.responded ? 'rgba(34,197,94,0.08)' : 'rgba(201,168,76,0.08)',
                            padding: '1px 5px',
                            borderRadius: '3px',
                          }}>
                            {comm.responded ? '✓ Responded' : 'Awaiting Response'}
                          </span>
                        )}
                      </div>
                      <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11.5px', color: 'var(--navy-600)', margin: '2px 0 0', lineHeight: 1.4 }}>
                        {(comm.summary || comm.message || '').substring(0, 100)}{(comm.summary || comm.message || '').length > 100 ? '…' : ''}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── TAB: CHAT ── */}
      {activeTab === 'chat' && (
        <div>
          <div style={{
            background: 'rgba(26,53,96,0.04)',
            border: '1px solid rgba(26,53,96,0.15)',
            borderRadius: '8px',
            padding: '10px 14px',
            marginBottom: '14px',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '8px',
          }}>
            <span style={{ fontSize: '14px', flexShrink: 0 }}>💬</span>
            <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11.5px', color: 'var(--navy-600)', margin: 0, lineHeight: 1.4 }}>
              Private case chat. The case owner invites members by email; everyone invited to this case can message here in real time. Chat is informal collaboration — it is <strong>not</strong> part of the court-ready Communications Log above.
            </p>
          </div>
          <CaseChatPanel />
        </div>
      )}
    </div>
  );
}
