'use client';

/**
 * CaseChatPanel — per-case group chat with multi-user collaboration.
 *
 * The case owner invites people by email; each invitee logs in with that email
 * and the case appears in their chat. Messages stream live via Supabase Realtime.
 *
 * Requires the `case_members` / `case_messages` tables (migration
 * 20260620000000_case_chat.sql). If they are missing, a setup notice is shown.
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { createClient, getSafeUser } from '@/lib/supabase/client';

interface AccessibleCase {
  id: string;
  title: string | null;
  case_number: string | null;
  user_id: string;
  applicant_name: string | null;
  respondent_name: string | null;
}

interface CaseMember {
  id: string;
  case_id: string;
  user_id: string | null;
  email: string;
  display_name: string | null;
  role: string;
  status: string;
}

interface CaseMessage {
  id: string;
  case_id: string;
  sender_id: string | null;
  sender_email: string | null;
  sender_name: string | null;
  body: string;
  created_at: string;
}

interface CurrentUser {
  id: string;
  email: string;
  name: string;
}

const MISSING_TABLE_HINTS = ['does not exist', 'could not find the table', 'schema cache', '42p01'];

function isMissingTableError(err: unknown): boolean {
  if (!err) return false;
  const e = err as { code?: string; message?: string };
  if (e.code === '42P01') return true;
  const msg = (e.message || '').toLowerCase();
  return MISSING_TABLE_HINTS.some(h => msg.includes(h));
}

function caseLabel(c: AccessibleCase): string {
  return c.case_number || c.title || (c.applicant_name ? `${c.applicant_name} v ${c.respondent_name || '—'}` : `Case ${c.id.slice(0, 8)}`);
}

function initials(name: string): string {
  const parts = name.trim().split(/[\s@.]+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString(undefined, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

// Stable colour per sender name
function avatarColor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) % 360;
  return `hsl(${h}, 45%, 42%)`;
}

export default function CaseChatPanel() {
  const supabase = useMemo(() => createClient(), []);
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [setupNeeded, setSetupNeeded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [cases, setCases] = useState<AccessibleCase[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);

  const [members, setMembers] = useState<CaseMember[]>([]);
  const [messages, setMessages] = useState<CaseMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);

  const [showMembers, setShowMembers] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviting, setInviting] = useState(false);
  const [inviteMsg, setInviteMsg] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const selectedCase = cases.find(c => c.id === selectedCaseId) || null;
  const isOwner = !!(selectedCase && user && selectedCase.user_id === user.id);

  // ── Initial load ───────────────────────────────────────────────────────────
  const init = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const u = await getSafeUser();
      if (!u) {
        setError('Please sign in to use case chat.');
        setLoading(false);
        return;
      }
      const meta = (u.user_metadata || {}) as Record<string, string>;
      const me: CurrentUser = {
        id: u.id,
        email: u.email || '',
        name: meta.full_name || meta.name || u.email || 'You',
      };
      setUser(me);

      // Accept any pending invitations addressed to my email.
      if (me.email) {
        const { error: actErr } = await supabase
          .from('case_members')
          .update({ status: 'active', user_id: me.id, updated_at: new Date().toISOString() })
          .eq('status', 'invited')
          .ilike('email', me.email);
        if (actErr && isMissingTableError(actErr)) {
          setSetupNeeded(true);
          setLoading(false);
          return;
        }
      }

      // Load every case I can access (owned + shared via RLS).
      const { data: caseRows, error: caseErr } = await supabase
        .from('cases')
        .select('id, title, case_number, user_id, applicant_name, respondent_name')
        .order('created_at', { ascending: false });

      if (caseErr) {
        if (isMissingTableError(caseErr)) setSetupNeeded(true);
        else setError(caseErr.message);
        setLoading(false);
        return;
      }

      const accessible = (caseRows || []) as AccessibleCase[];
      setCases(accessible);
      setSelectedCaseId(prev => prev || accessible[0]?.id || null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load chat.');
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => { init(); }, [init]);

  // ── Load members + messages when the selected case changes ──────────────────
  const loadCaseData = useCallback(async (caseId: string) => {
    const [membersResult, messagesResult] = await Promise.all([
      supabase.from('case_members').select('*').eq('case_id', caseId),
      supabase.from('case_messages').select('*').eq('case_id', caseId).order('created_at', { ascending: true }),
    ]);

    const memberRows = membersResult.data;
    const memberErr = membersResult.error;
    const messageRows = messagesResult.data;
    const msgErr = messagesResult.error;

    if (memberErr && isMissingTableError(memberErr)) { setSetupNeeded(true); return; }
    if (msgErr && isMissingTableError(msgErr)) { setSetupNeeded(true); return; }

    setMembers((memberRows || []) as CaseMember[]);
    setMessages((messageRows || []) as CaseMessage[]);
  }, [supabase]);

  useEffect(() => {
    if (!selectedCaseId || setupNeeded) return;
    loadCaseData(selectedCaseId);
  }, [selectedCaseId, setupNeeded, loadCaseData]);

  // ── Realtime subscription ───────────────────────────────────────────────────
  useEffect(() => {
    if (!selectedCaseId || setupNeeded) return;
    const channel = supabase
      .channel(`case-chat-${selectedCaseId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'case_messages', filter: `case_id=eq.${selectedCaseId}` },
        (payload) => {
          const msg = payload.new as CaseMessage;
          setMessages(prev => (prev.some(m => m.id === msg.id) ? prev : [...prev, msg]));
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [selectedCaseId, setupNeeded, supabase]);

  // ── Auto-scroll to newest message ───────────────────────────────────────────
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // ── Send a message ──────────────────────────────────────────────────────────
  const handleSend = async () => {
    const body = newMessage.trim();
    if (!body || !selectedCaseId || !user || sending) return;
    setSending(true);
    setError(null);
    try {
      const { error: insErr } = await supabase.from('case_messages').insert({
        case_id: selectedCaseId,
        sender_id: user.id,
        sender_email: user.email,
        sender_name: user.name,
        body,
      });
      if (insErr) throw insErr;
      setNewMessage('');
      // Optimistic refresh in case realtime is delayed.
      loadCaseData(selectedCaseId);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Message failed to send.');
    } finally {
      setSending(false);
    }
  };

  // ── Invite a member (owner only) ────────────────────────────────────────────
  const handleInvite = async () => {
    const email = inviteEmail.trim().toLowerCase();
    if (!email || !selectedCaseId || inviting) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setInviteMsg('Please enter a valid email address.');
      return;
    }
    setInviting(true);
    setInviteMsg(null);
    try {
      const { error: invErr } = await supabase.from('case_members').insert({
        case_id: selectedCaseId,
        email,
        display_name: inviteName.trim() || null,
        role: 'member',
        status: 'invited',
        invited_by: user?.id || null,
      });
      if (invErr) {
        if (invErr.code === '23505') setInviteMsg('That person is already invited to this case.');
        else throw invErr;
      } else {
        setInviteMsg(`Invited ${email}. They can chat once they sign in with that email.`);
        setInviteEmail('');
        setInviteName('');
        loadCaseData(selectedCaseId);
      }
    } catch (err: unknown) {
      setInviteMsg(err instanceof Error ? err.message : 'Failed to invite.');
    } finally {
      setInviting(false);
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!selectedCaseId) return;
    try {
      await supabase.from('case_members').delete().eq('id', memberId);
      loadCaseData(selectedCaseId);
    } catch {
      // silent
    }
  };

  // ── Render: setup needed ────────────────────────────────────────────────────
  if (setupNeeded) {
    return (
      <div className="tool-drawer-root">
        <div style={{
          background: 'rgba(201,168,76,0.08)',
          border: '1px solid rgba(201,168,76,0.3)',
          borderRadius: '10px',
          padding: '16px 18px',
        }}>
          <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '13px', fontWeight: 700, color: 'var(--navy-900)', margin: '0 0 6px' }}>
            One-time setup required
          </p>
          <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '12.5px', color: 'var(--navy-700)', margin: 0, lineHeight: 1.6 }}>
            Case Chat needs its database tables. Open your Supabase project → SQL Editor and run the migration file
            <code style={{ background: 'rgba(26,53,96,0.08)', padding: '1px 6px', borderRadius: '4px', margin: '0 4px', fontSize: '11.5px' }}>
              supabase/migrations/20260620000000_case_chat.sql
            </code>
            then reload this page.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="tool-loading">
        <div className="tool-spinner" />
        <p className="dash-body">Loading case chat…</p>
      </div>
    );
  }

  if (cases.length === 0) {
    return (
      <div className="tool-drawer-root">
        <div className="tool-empty-state">
          <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center' }}>
            No cases yet. Create a case first (Case Management or set a Case ID on an upload), then invite members here to chat.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="tool-drawer-root" style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      {/* Case selector + members toggle */}
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '12px' }}>
        <select
          className="tool-input"
          value={selectedCaseId || ''}
          onChange={e => setSelectedCaseId(e.target.value)}
          style={{ flex: 1 }}
        >
          {cases.map(c => (
            <option key={c.id} value={c.id}>
              {caseLabel(c)}{c.user_id === user?.id ? '' : ' · shared'}
            </option>
          ))}
        </select>
        <button
          className="tool-btn-secondary"
          style={{ fontSize: '11px', padding: '7px 12px', whiteSpace: 'nowrap' }}
          onClick={() => setShowMembers(s => !s)}
        >
          👥 {members.length + 1}
        </button>
      </div>

      {/* Members / invite panel */}
      {showMembers && (
        <div style={{
          background: 'rgba(26,53,96,0.03)',
          border: '1px solid rgba(26,53,96,0.1)',
          borderRadius: '10px',
          padding: '12px 14px',
          marginBottom: '12px',
        }}>
          <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', fontWeight: 700, color: 'var(--navy-600)', margin: '0 0 8px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Group members
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: isOwner ? '12px' : 0 }}>
            {/* Owner row */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ width: 24, height: 24, borderRadius: '50%', background: avatarColor('owner' + selectedCaseId), color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: 700, flexShrink: 0 }}>★</span>
              <span className="dash-body" style={{ fontSize: '12.5px' }}>
                {isOwner ? 'You' : 'Case owner'} <span className="dash-label">· owner</span>
              </span>
            </div>
            {members.map(m => (
              <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ width: 24, height: 24, borderRadius: '50%', background: avatarColor(m.email), color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: 700, flexShrink: 0 }}>
                  {initials(m.display_name || m.email)}
                </span>
                <span className="dash-body" style={{ fontSize: '12.5px', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {m.display_name || m.email}
                  <span className="dash-label"> · {m.status === 'invited' ? 'invited' : 'member'}</span>
                </span>
                {isOwner && (
                  <button
                    onClick={() => handleRemoveMember(m.id)}
                    title="Remove member"
                    style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: '15px', lineHeight: 1, padding: '0 4px', flexShrink: 0 }}
                  >×</button>
                )}
              </div>
            ))}
          </div>

          {isOwner && (
            <div style={{ borderTop: '1px solid rgba(26,53,96,0.08)', paddingTop: '10px' }}>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <input
                  className="tool-input"
                  type="email"
                  placeholder="Email to invite"
                  value={inviteEmail}
                  onChange={e => setInviteEmail(e.target.value)}
                  style={{ flex: '2 1 160px' }}
                />
                <input
                  className="tool-input"
                  placeholder="Name (optional)"
                  value={inviteName}
                  onChange={e => setInviteName(e.target.value)}
                  style={{ flex: '1 1 100px' }}
                />
                <button className="tool-btn-primary" style={{ fontSize: '11px', padding: '7px 14px' }} onClick={handleInvite} disabled={inviting}>
                  {inviting ? '…' : 'Invite'}
                </button>
              </div>
              {inviteMsg && (
                <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', color: 'var(--navy-600)', margin: '6px 0 0' }}>{inviteMsg}</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Messages */}
      <div style={{
        flex: 1,
        minHeight: '320px',
        maxHeight: '55vh',
        overflowY: 'auto',
        border: '1px solid rgba(26,53,96,0.1)',
        borderRadius: '10px',
        padding: '12px',
        background: '#fbfaf7',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
      }}>
        {messages.length === 0 ? (
          <div style={{ margin: 'auto', textAlign: 'center' }}>
            <p className="dash-body" style={{ fontSize: '13px' }}>No messages yet.</p>
            <p className="dash-label">Start the conversation for this case below.</p>
          </div>
        ) : (
          messages.map(m => {
            const mine = m.sender_id === user?.id;
            const name = m.sender_name || m.sender_email || 'Unknown';
            return (
              <div key={m.id} style={{ display: 'flex', flexDirection: mine ? 'row-reverse' : 'row', gap: '8px', alignItems: 'flex-end' }}>
                <span style={{ width: 26, height: 26, borderRadius: '50%', background: avatarColor(name), color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: 700, flexShrink: 0 }}>
                  {initials(name)}
                </span>
                <div style={{ maxWidth: '74%' }}>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'baseline', flexDirection: mine ? 'row-reverse' : 'row' }}>
                    <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: '11px', fontWeight: 700, color: 'var(--navy-700)' }}>{mine ? 'You' : name}</span>
                    <span className="dash-label" style={{ fontSize: '10px' }}>{formatTime(m.created_at)}</span>
                  </div>
                  <div style={{
                    marginTop: '3px',
                    padding: '8px 12px',
                    borderRadius: mine ? '12px 12px 2px 12px' : '12px 12px 12px 2px',
                    background: mine ? 'var(--gold-400, #c9a84c)' : '#fff',
                    color: mine ? '#fff' : 'var(--navy-900)',
                    border: mine ? 'none' : '1px solid rgba(26,53,96,0.1)',
                    fontFamily: "'DM Sans', sans-serif",
                    fontSize: '13px',
                    lineHeight: 1.5,
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                  }}>
                    {m.body}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {error && (
        <div className="ai-drawer-error" style={{ marginTop: '8px' }}>
          <span>{error}</span>
        </div>
      )}

      {/* Composer */}
      <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
        <textarea
          className="tool-input"
          placeholder="Write a message…"
          value={newMessage}
          onChange={e => setNewMessage(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
          }}
          rows={1}
          style={{ flex: 1, resize: 'none', maxHeight: '120px' }}
        />
        <button className="tool-btn-primary" onClick={handleSend} disabled={sending || !newMessage.trim()} style={{ flexShrink: 0 }}>
          {sending ? '…' : 'Send'}
        </button>
      </div>
    </div>
  );
}
