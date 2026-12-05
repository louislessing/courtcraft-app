'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useActiveCase } from '@/contexts/ActiveCaseContext';
import Icon from '@/components/ui/AppIcon';
import toast from 'react-hot-toast';
import Link from 'next/link';

// ─── Types ────────────────────────────────────────────────────────────────────
interface GdprRequest {
  id: string;
  request_type: string;
  right_article: string | null;
  status: string;
  details: string | null;
  created_at: string;
  completed_at: string | null;
  deadline: string | null;
  processing_restricted: boolean;
  article9_logged: boolean;
}

type RightTab =
  | 'overview' |'art15_access' |'art16_rectification' |'art17_erasure' |'art18_restriction' |'art20_portability' |'art21_objection' |'art22_automated' |'art7_withdraw' |'article9' |'history' |'compliance';

// ─── Constants ────────────────────────────────────────────────────────────────
const COMPLIANCE_LINKS = [
  { label: 'ICO Registration', value: 'ZB812547', href: 'https://ico.org.uk/ESDWebPages/Entry/ZB812547', icon: 'ShieldCheckIcon', external: true },
  { label: 'DPIA', href: '/dpia', icon: 'DocumentTextIcon', external: false },
  { label: 'Article 30 RoPA', href: '/ropa', icon: 'ClipboardDocumentListIcon', external: false },
  { label: 'Legitimate Interests', href: '/lia', icon: 'ScaleIcon', external: false },
  { label: 'Compliance Register', href: '/compliance-register', icon: 'CheckBadgeIcon', external: false },
  { label: 'Breach Notification', href: '/breach-notification', icon: 'ExclamationTriangleIcon', external: false },
  { label: 'Article 28 Register', href: '/processor-register', icon: 'BuildingOfficeIcon', external: false },
] as const;

const ARTICLE9_CATEGORIES = [
  'Domestic abuse / violence',
  'Health information',
  'Mental health',
  'Ethnicity / race',
  'Sexual orientation',
  'Religion or belief',
  'Immigration status',
  'Criminal convictions',
];

const RIGHT_TABS: { id: RightTab; label: string; article: string; icon: string; color: string }[] = [
  { id: 'art15_access', label: 'Right of Access', article: 'Art. 15', icon: 'ArrowDownTrayIcon', color: 'text-blue-600' },
  { id: 'art16_rectification', label: 'Rectification', article: 'Art. 16', icon: 'PencilSquareIcon', color: 'text-purple-600' },
  { id: 'art17_erasure', label: 'Erasure', article: 'Art. 17', icon: 'TrashIcon', color: 'text-red-600' },
  { id: 'art18_restriction', label: 'Restriction', article: 'Art. 18', icon: 'NoSymbolIcon', color: 'text-orange-600' },
  { id: 'art20_portability', label: 'Portability', article: 'Art. 20', icon: 'ArrowUpTrayIcon', color: 'text-teal-600' },
  { id: 'art21_objection', label: 'Object', article: 'Art. 21', icon: 'HandRaisedIcon', color: 'text-yellow-600' },
  { id: 'art22_automated', label: 'Automated', article: 'Art. 22', icon: 'CpuChipIcon', color: 'text-indigo-600' },
  { id: 'art7_withdraw', label: 'Withdraw Consent', article: 'Art. 7(3)', icon: 'XCircleIcon', color: 'text-rose-600' },
];

// ─── Component ────────────────────────────────────────────────────────────────
export default function GdprWidgetDrawer() {
  const { user, profile } = useAuth();
  const { activeCase } = useActiveCase();
  const supabase = useMemo(() => createClient(), []);

  const [activeTab, setActiveTab] = useState<RightTab>('overview');
  const [requests, setRequests] = useState<GdprRequest[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form states
  const [rectificationData, setRectificationData] = useState({
    full_name: profile?.full_name || '',
    country: profile?.country || 'GB',
  });
  const [erasureConfirm, setErasureConfirm] = useState('');
  const [restrictionReason, setRestrictionReason] = useState('');
  const [objectionReason, setObjectionReason] = useState('');
  const [objectionGrounds, setObjectionGrounds] = useState('legitimate_interest');
  const [automatedDetails, setAutomatedDetails] = useState('');
  const [withdrawReason, setWithdrawReason] = useState('');
  const [article9Categories, setArticle9Categories] = useState<string[]>([]);
  const [article9Description, setArticle9Description] = useState('');

  // SAR result
  const [sarData, setSarData] = useState<any>(null);
  const [portabilityData, setPortabilityData] = useState<any>(null);

  const loadRequests = useCallback(async () => {
    if (!user) return;
    setRequestsLoading(true);
    try {
      const res = await fetch('/api/ai/gdpr-tool15', { credentials: 'include' });
      const json = await res.json();
      setRequests(json.requests || []);
    } catch {
      // silent
    } finally {
      setRequestsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) loadRequests();
  }, [user, loadRequests]);

  useEffect(() => {
    if (profile) {
      setRectificationData({ full_name: profile.full_name || '', country: profile.country || 'GB' });
    }
  }, [profile]);

  const submitRight = useCallback(async (action: string, payload: Record<string, any> = {}) => {
    if (!user) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/ai/gdpr-tool15', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action, case_id: activeCase?.case_id || null, ...payload }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Request failed');
      return json;
    } catch (err: any) {
      toast.error(err.message || 'Request failed');
      return null;
    } finally {
      setSubmitting(false);
    }
  }, [user, activeCase]);

  const statusBadge = (status: string) => {
    const map: Record<string, string> = {
      completed: 'bg-green-50 text-green-700 border-green-200',
      pending: 'bg-yellow-50 text-yellow-700 border-yellow-200',
      in_progress: 'bg-blue-50 text-blue-700 border-blue-200',
      rejected: 'bg-red-50 text-red-700 border-red-200',
    };
    return `text-xs px-2 py-0.5 rounded-full border font-600 ${map[status] || 'bg-gray-50 text-gray-600 border-gray-200'}`;
  };

  const rightLabel = (type: string) => {
    const map: Record<string, string> = {
      access: 'Art. 15 — Access',
      rectification: 'Art. 16 — Rectification',
      erasure: 'Art. 17 — Erasure',
      restriction: 'Art. 18 — Restriction',
      portability: 'Art. 20 — Portability',
      objection: 'Art. 21 — Objection',
      automated_decision: 'Art. 22 — Automated',
      withdraw_consent: 'Art. 7(3) — Withdraw',
      consent_update: 'Consent Update',
    };
    return map[type] || type;
  };

  const deadlineDays = (deadline: string | null) => {
    if (!deadline) return null;
    const diff = Math.ceil((new Date(deadline).getTime() - Date.now()) / 86400000);
    if (diff < 0) return <span className="text-red-600 font-600">Overdue</span>;
    if (diff <= 7) return <span className="text-orange-600 font-600">{diff}d remaining</span>;
    return <span className="text-navy-500">{diff}d remaining</span>;
  };

  return (
    <div className="flex flex-col h-full bg-white">
      {/* ── Header ── */}
      <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-3 flex-shrink-0">
        <div className="w-9 h-9 rounded-xl bg-gold-500 bg-opacity-10 flex items-center justify-center flex-shrink-0">
          <Icon name="ShieldCheckIcon" size={18} className="text-gold-600" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-display font-700 text-navy-900 text-sm leading-tight">GDPR &amp; Privacy Rights</h3>
          <p className="text-navy-500 mt-0.5" style={{ fontSize: '10px' }}>
            Tool 15 — UK GDPR &amp; DPA 2018 &nbsp;|&nbsp; ICO Reg. ZB812547 &nbsp;|&nbsp; All 8 Rights
          </p>
        </div>
        <span className="px-2 py-0.5 rounded-md bg-green-500 bg-opacity-10 text-green-700 font-700 uppercase tracking-wider flex-shrink-0" style={{ fontSize: '9px' }}>
          GDPR Active
        </span>
      </div>

      {/* ── Nav tabs ── */}
      <div className="flex overflow-x-auto border-b border-gray-100 px-2 gap-0.5 flex-shrink-0" style={{ scrollbarWidth: 'none' }}>
        {[
          { id: 'overview' as RightTab, label: 'Overview', icon: 'HomeIcon' },
          { id: 'history' as RightTab, label: 'History', icon: 'ClockIcon' },
          { id: 'article9' as RightTab, label: 'Article 9', icon: 'LockClosedIcon' },
          { id: 'compliance' as RightTab, label: 'Compliance', icon: 'LinkIcon' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`flex items-center gap-1.5 px-3 py-3 text-xs font-600 whitespace-nowrap transition-colors border-b-2 -mb-px ${
              activeTab === t.id ? 'text-gold-700 border-gold-500' : 'text-navy-500 border-transparent hover:text-navy-700'
            }`}
          >
            <Icon name={t.icon as any} size={13} />
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Content ── */}
      <div className="flex-1 overflow-y-auto p-6">

        {/* ── Overview: 8 Rights Grid ── */}
        {activeTab === 'overview' && (
          <div className="space-y-5">
            <div className="rounded-xl bg-blue-50 border border-blue-100 p-4">
              <div className="flex items-start gap-3">
                <Icon name="InformationCircleIcon" size={18} className="text-blue-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-display font-700 text-navy-900 mb-1">All 8 UK GDPR Rights — One Interface</p>
                  <p className="text-xs text-navy-600 leading-relaxed">
                    Exercise any of your 8 rights under UK GDPR from this panel. All requests are logged to an immutable audit trail, confirmation emails sent automatically, and 30-day deadlines tracked per Article 12 UK GDPR.
                  </p>
                  {activeCase && (
                    <p className="text-xs text-gold-700 mt-1.5 font-600">Active case: {activeCase.case_number || activeCase.id}</p>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {RIGHT_TABS.map((right) => (
                <button
                  key={right.id}
                  onClick={() => setActiveTab(right.id)}
                  className="flex flex-col gap-2 p-4 rounded-xl bg-white border border-gray-200 hover:border-gold-300 hover:shadow-sm transition-all text-left group"
                >
                  <div className="flex items-center gap-2">
                    <Icon name={right.icon as any} size={15} className={right.color} />
                    <span className="text-xs font-700 text-navy-400">{right.article}</span>
                  </div>
                  <p className="text-xs font-display font-600 text-navy-900 leading-tight">{right.label}</p>
                </button>
              ))}
            </div>

            {/* Article 9 notice */}
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4">
              <div className="flex items-start gap-3">
                <Icon name="LockClosedIcon" size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-display font-700 text-navy-900 mb-1">Article 9 Special Category Data Protocol</p>
                  <p className="text-xs text-navy-600 leading-relaxed">
                    This platform processes special category data (domestic abuse, health, ethnicity, religion, sexual orientation, criminal convictions, immigration) under <strong>Article 9(2)(f) UK GDPR</strong> — processing necessary for legal claims. Every Article 9 processing event is logged to the immutable audit trail with legal basis cited.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Article 15: Right of Access ── */}
        {activeTab === 'art15_access' && (
          <div className="space-y-4">
            <div className="rounded-xl bg-blue-50 border border-blue-100 p-4">
              <p className="text-xs font-700 text-blue-700 mb-1">Article 15 UK GDPR — Right of Access</p>
              <p className="text-xs text-navy-600 leading-relaxed">
                Request a Subject Access Response (SAR) compiling all personal data held for your case across all tables. Deadline: 30 days from request per Article 12 UK GDPR. Confirmation email sent on receipt and completion.
              </p>
            </div>
            <div className="rounded-xl bg-gray-50 border border-gray-200 p-4 space-y-2">
              <p className="text-xs font-700 text-navy-700">Data included in your SAR:</p>
              {['Cases & case details', 'Documents & vault records', 'Timeline events', 'Communications log', 'Finance records', 'Hearing records', 'Chat history'].map((item) => (
                <div key={item} className="flex items-center gap-2">
                  <Icon name="CheckCircleIcon" size={13} className="text-green-500 flex-shrink-0" />
                  <span className="text-xs text-navy-600">{item}</span>
                </div>
              ))}
            </div>
            {sarData && (
              <div className="rounded-xl bg-green-50 border border-green-200 p-4">
                <p className="text-xs font-700 text-green-700 mb-2">SAR Compiled — Download Ready</p>
                <button
                  onClick={() => {
                    const blob = new Blob([JSON.stringify(sarData, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `SAR-Article15-${new Date().toISOString().split('T')[0]}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="btn-gold text-xs py-2 px-4 flex items-center gap-2"
                >
                  <Icon name="ArrowDownTrayIcon" size={13} className="text-navy-900" />
                  Download Subject Access Response
                </button>
              </div>
            )}
            <button
              onClick={async () => {
                const result = await submitRight('right_of_access');
                if (result?.success) {
                  setSarData(result.sar_data);
                  toast.success('SAR compiled — confirmation email sent');
                  loadRequests();
                }
              }}
              disabled={submitting}
              className="btn-gold text-xs py-2.5 px-5 w-full justify-center disabled:opacity-50 flex items-center gap-2"
            >
              {submitting ? <><span className="w-3.5 h-3.5 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" /> Processing…</> : <><Icon name="ArrowDownTrayIcon" size={14} className="text-navy-900" /> Submit Subject Access Request</>}
            </button>
          </div>
        )}

        {/* ── Article 16: Right to Rectification ── */}
        {activeTab === 'art16_rectification' && (
          <div className="space-y-4">
            <div className="rounded-xl bg-purple-50 border border-purple-100 p-4">
              <p className="text-xs font-700 text-purple-700 mb-1">Article 16 UK GDPR — Right to Rectification</p>
              <p className="text-xs text-navy-600 leading-relaxed">
                Correct inaccurate personal data held in database fields. Deadline: 30 days. <strong>Note: Uploaded documents are frozen</strong> — rectification applies to database fields only, not document content.
              </p>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-600 text-navy-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={rectificationData.full_name}
                  onChange={(e) => setRectificationData((p) => ({ ...p, full_name: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-400"
                  placeholder="Your full legal name"
                />
              </div>
              <div>
                <label className="block text-xs font-600 text-navy-700 mb-1">Country</label>
                <select
                  value={rectificationData.country}
                  onChange={(e) => setRectificationData((p) => ({ ...p, country: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-400"
                >
                  <option value="GB">United Kingdom</option>
                  <option value="IE">Ireland</option>
                  <option value="US">United States</option>
                  <option value="AU">Australia</option>
                  <option value="CA">Canada</option>
                </select>
              </div>
            </div>
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
              <div className="flex items-start gap-2">
                <Icon name="LockClosedIcon" size={13} className="text-amber-600 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-amber-700">Uploaded documents are frozen and cannot be modified. Rectification applies to database fields only.</p>
              </div>
            </div>
            <button
              onClick={async () => {
                const result = await submitRight('right_to_rectification', { rectification_data: rectificationData });
                if (result?.success) {
                  toast.success('Rectification applied — confirmation email sent');
                  loadRequests();
                }
              }}
              disabled={submitting || !rectificationData.full_name.trim()}
              className="btn-gold text-xs py-2.5 px-5 w-full justify-center disabled:opacity-50 flex items-center gap-2"
            >
              {submitting ? <><span className="w-3.5 h-3.5 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" /> Processing…</> : <><Icon name="PencilSquareIcon" size={14} className="text-navy-900" /> Apply Rectification</>}
            </button>
          </div>
        )}

        {/* ── Article 17: Right to Erasure ── */}
        {activeTab === 'art17_erasure' && (
          <div className="space-y-4">
            <div className="rounded-xl bg-red-50 border border-red-100 p-4">
              <p className="text-xs font-700 text-red-700 mb-1">Article 17 UK GDPR — Right to Erasure</p>
              <p className="text-xs text-navy-600 leading-relaxed">
                Delete personal data from Supabase tables where no overriding legal basis for retention exists. Deadline: 30 days.
              </p>
            </div>
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-1.5">
              <div className="flex items-start gap-2">
                <Icon name="ExclamationTriangleIcon" size={13} className="text-amber-600 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-amber-700 font-600">Audit log entries are NEVER deleted — retained under Article 17(3)(b) legal obligation basis.</p>
              </div>
              <div className="flex items-start gap-2">
                <Icon name="ExclamationTriangleIcon" size={13} className="text-amber-600 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-amber-700">Vault documents: file deleted from storage, vault record updated to status=erased, audit entry preserved.</p>
              </div>
            </div>
            <div>
              <label className="block text-xs font-600 text-navy-700 mb-1">Type <span className="text-red-600">CONFIRM ERASURE</span> to proceed</label>
              <input
                type="text"
                value={erasureConfirm}
                onChange={(e) => setErasureConfirm(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-400"
                placeholder="CONFIRM ERASURE"
              />
            </div>
            <button
              onClick={async () => {
                const result = await submitRight('right_to_erasure', { confirmation: 'CONFIRM ERASURE' });
                if (result?.success) {
                  toast.success('Erasure executed — confirmation email sent');
                  setErasureConfirm('');
                  loadRequests();
                }
              }}
              disabled={submitting || erasureConfirm !== 'CONFIRM ERASURE'}
              className="w-full py-2.5 px-5 rounded-xl bg-red-600 text-white text-xs font-700 hover:bg-red-700 disabled:opacity-50 flex items-center justify-center gap-2 transition-colors"
            >
              {submitting ? <><span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> Processing…</> : <><Icon name="TrashIcon" size={14} /> Submit Erasure Request</>}
            </button>
          </div>
        )}

        {/* ── Article 18: Right to Restriction ── */}
        {activeTab === 'art18_restriction' && (
          <div className="space-y-4">
            <div className="rounded-xl bg-orange-50 border border-orange-100 p-4">
              <p className="text-xs font-700 text-orange-700 mb-1">Article 18 UK GDPR — Right to Restriction</p>
              <p className="text-xs text-navy-600 leading-relaxed">
                Mark records as processing_restricted=TRUE. Restricted records are readable but not actively processed. Response: without undue delay.
              </p>
            </div>
            <div>
              <label className="block text-xs font-600 text-navy-700 mb-1">Reason for restriction</label>
              <textarea
                value={restrictionReason}
                onChange={(e) => setRestrictionReason(e.target.value)}
                rows={4}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400 resize-none"
                placeholder="Explain why you are requesting restriction of processing…"
              />
            </div>
            <button
              onClick={async () => {
                const result = await submitRight('right_to_restriction', { restriction_reason: restrictionReason });
                if (result?.success) {
                  toast.success('Restriction applied — processing_restricted=TRUE set');
                  setRestrictionReason('');
                  loadRequests();
                }
              }}
              disabled={submitting || !restrictionReason.trim()}
              className="btn-gold text-xs py-2.5 px-5 w-full justify-center disabled:opacity-50 flex items-center gap-2"
            >
              {submitting ? <><span className="w-3.5 h-3.5 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" /> Processing…</> : <><Icon name="NoSymbolIcon" size={14} className="text-navy-900" /> Apply Restriction</>}
            </button>
          </div>
        )}

        {/* ── Article 20: Right to Portability ── */}
        {activeTab === 'art20_portability' && (
          <div className="space-y-4">
            <div className="rounded-xl bg-teal-50 border border-teal-100 p-4">
              <p className="text-xs font-700 text-teal-700 mb-1">Article 20 UK GDPR — Right to Data Portability</p>
              <p className="text-xs text-navy-600 leading-relaxed">
                Export all data held for your case in structured, machine-readable format (JSON + original files manifest from Secure Vault). Deadline: 30 days.
              </p>
            </div>
            <div className="rounded-xl bg-gray-50 border border-gray-200 p-4 space-y-2">
              <p className="text-xs font-700 text-navy-700">Export package includes:</p>
              {['All case records (JSON)', 'Vault manifest (doc_id, doc_type, upload_date, case_id, version, special_category)', 'Timeline events', 'Communications log', 'Finance records', 'Chat history', 'Hearing records'].map((item) => (
                <div key={item} className="flex items-center gap-2">
                  <Icon name="CheckCircleIcon" size={13} className="text-teal-500 flex-shrink-0" />
                  <span className="text-xs text-navy-600">{item}</span>
                </div>
              ))}
            </div>
            {portabilityData && (
              <div className="rounded-xl bg-green-50 border border-green-200 p-4">
                <p className="text-xs font-700 text-green-700 mb-2">Export Ready — Download</p>
                <button
                  onClick={() => {
                    const blob = new Blob([JSON.stringify(portabilityData, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `Article20-Portability-${new Date().toISOString().split('T')[0]}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="btn-gold text-xs py-2 px-4 flex items-center gap-2"
                >
                  <Icon name="ArrowDownTrayIcon" size={13} className="text-navy-900" />
                  Download Portability Export
                </button>
              </div>
            )}
            <button
              onClick={async () => {
                const result = await submitRight('right_to_portability');
                if (result?.success) {
                  setPortabilityData(result.export_data);
                  toast.success('Portability export compiled — confirmation email sent');
                  loadRequests();
                }
              }}
              disabled={submitting}
              className="btn-gold text-xs py-2.5 px-5 w-full justify-center disabled:opacity-50 flex items-center gap-2"
            >
              {submitting ? <><span className="w-3.5 h-3.5 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" /> Compiling…</> : <><Icon name="ArrowUpTrayIcon" size={14} className="text-navy-900" /> Request Portability Export</>}
            </button>
          </div>
        )}

        {/* ── Article 21: Right to Object ── */}
        {activeTab === 'art21_objection' && (
          <div className="space-y-4">
            <div className="rounded-xl bg-yellow-50 border border-yellow-100 p-4">
              <p className="text-xs font-700 text-yellow-700 mb-1">Article 21 UK GDPR — Right to Object</p>
              <p className="text-xs text-navy-600 leading-relaxed">
                Record objection to processing based on legitimate interests. We will assess whether compelling legitimate grounds override the objection. Response: without undue delay.
              </p>
            </div>
            <div>
              <label className="block text-xs font-600 text-navy-700 mb-1">Grounds for objection</label>
              <select
                value={objectionGrounds}
                onChange={(e) => setObjectionGrounds(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-yellow-400"
              >
                <option value="legitimate_interest">Legitimate interests</option>
                <option value="direct_marketing">Direct marketing</option>
                <option value="research_statistics">Research / statistics</option>
                <option value="public_task">Public task</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-600 text-navy-700 mb-1">Reason for objection</label>
              <textarea
                value={objectionReason}
                onChange={(e) => setObjectionReason(e.target.value)}
                rows={4}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-yellow-400 resize-none"
                placeholder="Explain your grounds for objecting to this processing…"
              />
            </div>
            <button
              onClick={async () => {
                const result = await submitRight('right_to_object', { objection_reason: objectionReason, objection_grounds: objectionGrounds });
                if (result?.success) {
                  toast.success('Objection recorded — processing suspended pending review');
                  setObjectionReason('');
                  loadRequests();
                }
              }}
              disabled={submitting || !objectionReason.trim()}
              className="btn-gold text-xs py-2.5 px-5 w-full justify-center disabled:opacity-50 flex items-center gap-2"
            >
              {submitting ? <><span className="w-3.5 h-3.5 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" /> Processing…</> : <><Icon name="HandRaisedIcon" size={14} className="text-navy-900" /> Submit Objection</>}
            </button>
          </div>
        )}

        {/* ── Article 22: Right re Automated Decision-Making ── */}
        {activeTab === 'art22_automated' && (
          <div className="space-y-4">
            <div className="rounded-xl bg-indigo-50 border border-indigo-100 p-4">
              <p className="text-xs font-700 text-indigo-700 mb-1">Article 22 UK GDPR — Right re Automated Decision-Making</p>
              <p className="text-xs text-navy-600 leading-relaxed">
                Flag your case for human review where automated processing affects your legal position. DUAA 2025 Article 22B: special category data automated processing documented with safeguards in DPIA.
              </p>
            </div>
            <div>
              <label className="block text-xs font-600 text-navy-700 mb-1">Details of automated processing concern</label>
              <textarea
                value={automatedDetails}
                onChange={(e) => setAutomatedDetails(e.target.value)}
                rows={4}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 resize-none"
                placeholder="Describe the automated decision-making that has affected or may affect your legal position…"
              />
            </div>
            <div className="rounded-xl bg-gray-50 border border-gray-200 p-3">
              <p className="text-xs text-navy-600">
                <strong>DUAA 2025 Article 22B:</strong> Special category data automated processing is documented with safeguards in the DPIA. Your case will be flagged for human review.
              </p>
            </div>
            <button
              onClick={async () => {
                const result = await submitRight('right_automated_decision', { automated_decision_details: automatedDetails });
                if (result?.success) {
                  toast.success('Case flagged for human review — confirmation email sent');
                  setAutomatedDetails('');
                  loadRequests();
                }
              }}
              disabled={submitting}
              className="btn-gold text-xs py-2.5 px-5 w-full justify-center disabled:opacity-50 flex items-center gap-2"
            >
              {submitting ? <><span className="w-3.5 h-3.5 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" /> Processing…</> : <><Icon name="CpuChipIcon" size={14} className="text-navy-900" /> Flag for Human Review</>}
            </button>
          </div>
        )}

        {/* ── Article 7(3): Withdraw Consent ── */}
        {activeTab === 'art7_withdraw' && (
          <div className="space-y-4">
            <div className="rounded-xl bg-rose-50 border border-rose-100 p-4">
              <p className="text-xs font-700 text-rose-700 mb-1">Article 7(3) UK GDPR — Right to Withdraw Consent</p>
              <p className="text-xs text-navy-600 leading-relaxed">
                Withdraw consent for all consent-based processing. Consent-based processing will cease immediately. Lawful basis for all remaining processing will be updated. Response: without undue delay.
              </p>
            </div>
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
              <div className="flex items-start gap-2">
                <Icon name="ExclamationTriangleIcon" size={13} className="text-amber-600 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-amber-700">Withdrawing consent will disable analytics, marketing, and AI data processing. Essential processing (contract/legal obligation) will continue.</p>
              </div>
            </div>
            <div>
              <label className="block text-xs font-600 text-navy-700 mb-1">Reason for withdrawal (optional)</label>
              <textarea
                value={withdrawReason}
                onChange={(e) => setWithdrawReason(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-400 resize-none"
                placeholder="Optional: explain why you are withdrawing consent…"
              />
            </div>
            <button
              onClick={async () => {
                const result = await submitRight('withdraw_consent', { consent_withdrawal_reason: withdrawReason });
                if (result?.success) {
                  toast.success('Consent withdrawn — all consent-based processing ceased');
                  setWithdrawReason('');
                  loadRequests();
                }
              }}
              disabled={submitting}
              className="w-full py-2.5 px-5 rounded-xl bg-rose-600 text-white text-xs font-700 hover:bg-rose-700 disabled:opacity-50 flex items-center justify-center gap-2 transition-colors"
            >
              {submitting ? <><span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> Processing…</> : <><Icon name="XCircleIcon" size={14} /> Withdraw Consent</>}
            </button>
          </div>
        )}

        {/* ── Article 9 Special Category Protocol ── */}
        {activeTab === 'article9' && (
          <div className="space-y-4">
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4">
              <div className="flex items-start gap-3">
                <Icon name="LockClosedIcon" size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-700 text-amber-800 mb-1">Article 9 Special Category Data Protocol</p>
                  <p className="text-xs text-navy-600 leading-relaxed">
                    All processing of special category data requires explicit legal basis under Article 9(2) UK GDPR. Lawful basis for this platform: <strong>Article 9(2)(f) — processing necessary for legal claims</strong>. Every Article 9 processing event is logged to the immutable audit trail with basis cited.
                  </p>
                </div>
              </div>
            </div>

            <div>
              <p className="text-xs font-700 text-navy-700 mb-2">Special category data categories present in this case:</p>
              <div className="grid grid-cols-2 gap-2">
                {ARTICLE9_CATEGORIES.map((cat) => (
                  <label key={cat} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={article9Categories.includes(cat)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setArticle9Categories((p) => [...p, cat]);
                        } else {
                          setArticle9Categories((p) => p.filter((c) => c !== cat));
                        }
                      }}
                      className="w-3.5 h-3.5 rounded border-gray-300 text-gold-500 focus:ring-gold-400"
                    />
                    <span className="text-xs text-navy-700">{cat}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-600 text-navy-700 mb-1">Processing description</label>
              <textarea
                value={article9Description}
                onChange={(e) => setArticle9Description(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none"
                placeholder="Describe the special category data processing event…"
              />
            </div>

            <div className="rounded-xl bg-gray-50 border border-gray-200 p-3">
              <p className="text-xs text-navy-600">
                <strong>Legal basis applied:</strong> Article 9(2)(f) UK GDPR — processing necessary for the establishment, exercise or defence of legal claims.
              </p>
            </div>

            <button
              onClick={async () => {
                if (article9Categories.length === 0) {
                  toast.error('Select at least one special category data category');
                  return;
                }
                const result = await submitRight('log_article9_processing', {
                  data_categories: article9Categories,
                  processing_description: article9Description,
                });
                if (result?.success) {
                  toast.success('Article 9 processing event logged to immutable audit trail');
                  setArticle9Categories([]);
                  setArticle9Description('');
                  loadRequests();
                }
              }}
              disabled={submitting || article9Categories.length === 0}
              className="btn-gold text-xs py-2.5 px-5 w-full justify-center disabled:opacity-50 flex items-center gap-2"
            >
              {submitting ? <><span className="w-3.5 h-3.5 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" /> Logging…</> : <><Icon name="LockClosedIcon" size={14} className="text-navy-900" /> Log Article 9 Processing Event</>}
            </button>
          </div>
        )}

        {/* ── Request History ── */}
        {activeTab === 'history' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-700 text-navy-700">GDPR Request History</p>
              <button onClick={loadRequests} className="text-xs text-gold-600 hover:text-gold-700 font-600 flex items-center gap-1">
                <Icon name="ArrowPathIcon" size={12} />
                Refresh
              </button>
            </div>

            {requestsLoading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => <div key={i} className="h-16 rounded-xl bg-gray-100 animate-pulse" />)}
              </div>
            ) : requests.length === 0 ? (
              <div className="text-center py-10">
                <Icon name="ClockIcon" size={32} className="text-gray-300 mx-auto mb-2" />
                <p className="text-xs text-navy-400">No GDPR requests submitted yet</p>
              </div>
            ) : (
              <div className="space-y-2">
                {requests.map((req) => (
                  <div key={req.id} className="rounded-xl bg-white border border-gray-200 p-4">
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div>
                        <p className="text-xs font-700 text-navy-900">{rightLabel(req.request_type)}</p>
                        {req.right_article && <p className="text-xs text-navy-400">{req.right_article}</p>}
                      </div>
                      <span className={statusBadge(req.status)}>{req.status}</span>
                    </div>
                    {req.details && <p className="text-xs text-navy-500 leading-relaxed mb-2 line-clamp-2">{req.details}</p>}
                    <div className="flex items-center justify-between text-xs text-navy-400">
                      <span>{new Date(req.created_at).toLocaleDateString('en-GB')}</span>
                      <div className="flex items-center gap-3">
                        {req.article9_logged && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 text-xs font-600">Art. 9</span>
                        )}
                        {req.deadline && deadlineDays(req.deadline)}
                        {req.completed_at && <span className="text-green-600">Completed {new Date(req.completed_at).toLocaleDateString('en-GB')}</span>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Compliance Links ── */}
        {activeTab === 'compliance' && (
          <div className="space-y-4">
            <div className="rounded-xl bg-gray-50 border border-gray-200 p-4">
              <p className="text-xs font-700 text-navy-700 mb-1">Compliance Documentation</p>
              <p className="text-xs text-navy-500 leading-relaxed">
                All compliance documents and registrations for CourtCraft Advocate Ltd under UK GDPR, DPA 2018, and DUAA 2025.
              </p>
            </div>

            {/* ICO Registration — prominent */}
            <div className="rounded-xl bg-gold-50 border border-gold-200 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-gold-100 flex items-center justify-center flex-shrink-0">
                    <Icon name="ShieldCheckIcon" size={16} className="text-gold-600" />
                  </div>
                  <div>
                    <p className="text-xs font-700 text-navy-900">ICO Registration</p>
                    <p className="text-sm font-display font-700 text-gold-700">ZB812547</p>
                  </div>
                </div>
                <a
                  href="https://ico.org.uk/ESDWebPages/Entry/ZB812547"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-gold-600 hover:text-gold-700 font-600 flex items-center gap-1"
                >
                  Verify <Icon name="ArrowTopRightOnSquareIcon" size={12} />
                </a>
              </div>
            </div>

            {/* Other compliance links */}
            <div className="space-y-2">
              {COMPLIANCE_LINKS.slice(1).map((link) => (
                <div key={link.href} className="flex items-center justify-between p-3 rounded-xl bg-white border border-gray-200 hover:border-gold-300 transition-colors">
                  <div className="flex items-center gap-3">
                    <Icon name={link.icon as any} size={15} className="text-navy-400" />
                    <span className="text-xs font-600 text-navy-700">{link.label}</span>
                  </div>
                  {link.external ? (
                    <a href={link.href} target="_blank" rel="noopener noreferrer" className="text-xs text-gold-600 hover:text-gold-700 font-600 flex items-center gap-1">
                      Open <Icon name="ArrowTopRightOnSquareIcon" size={11} />
                    </a>
                  ) : (
                    <Link href={link.href} className="text-xs text-gold-600 hover:text-gold-700 font-600 flex items-center gap-1">
                      Open <Icon name="ChevronRightIcon" size={11} />
                    </Link>
                  )}
                </div>
              ))}
            </div>

            {/* Legal basis summary */}
            <div className="rounded-xl bg-blue-50 border border-blue-100 p-4 space-y-2">
              <p className="text-xs font-700 text-navy-700">Lawful Bases for Processing</p>
              {[
                { basis: 'Contract performance', desc: 'Account management, case management, service delivery' },
                { basis: 'Legitimate interest', desc: 'Service improvement, security, fraud prevention' },
                { basis: 'Legal obligation', desc: 'Audit log retention, compliance records' },
                { basis: 'Consent', desc: 'Analytics, marketing, AI data processing' },
                { basis: 'Art. 9(2)(f)', desc: 'Special category data — processing for legal claims' },
              ].map((item) => (
                <div key={item.basis} className="flex items-start gap-2">
                  <span className="text-xs px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 font-600 flex-shrink-0 mt-0.5">{item.basis}</span>
                  <span className="text-xs text-navy-600">{item.desc}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
