'use client';

/**
 * Case detail / full history page.
 * Reached from the global header search. Shows the complete dossier for a case:
 * header, key people, key dates (timeline), documents and communications.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { getSafeUser } from '@/lib/supabase/client';

interface CaseInfo {
  id: string;
  case_number: string | null;
  title: string | null;
  case_type: string | null;
  court_name: string | null;
  applicant_name: string | null;
  respondent_name: string | null;
  status: string | null;
  notes: string | null;
  created_at: string | null;
}

interface DocItem {
  id: string;
  file_name: string;
  ai_document_type: string | null;
  ai_summary: string | null;
  ai_parties: string[] | null;
  ai_dates: string[] | null;
  category: string | null;
  created_at: string;
}

interface CommItem {
  id: string;
  comm_date: string;
  comm_type: string | null;
  channel: string | null;
  parties: string | null;
  summary: string | null;
  flagged?: boolean;
  is_flagged?: boolean;
}

interface KeyPerson { name: string; sources: string[] }
interface KeyDate { date: string; label: string; source: string }

interface CaseDetail {
  case: CaseInfo;
  documents: DocItem[];
  communications: CommItem[];
  keyPeople: KeyPerson[];
  keyDates: KeyDate[];
  counts: { documents: number; communications: number; people: number; dates: number };
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

// Parse a leading DD/MM/YYYY into a sortable number (for the key-dates timeline)
function dateSortKey(d: string): number {
  const m = d.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (!m) return Number.MAX_SAFE_INTEGER;
  const [, dd, mm, yy] = m;
  const year = yy.length === 2 ? 2000 + parseInt(yy, 10) : parseInt(yy, 10);
  return new Date(year, parseInt(mm, 10) - 1, parseInt(dd, 10)).getTime();
}

export default function CaseDetailPage() {
  const params = useParams();
  const router = useRouter();
  const caseId = (params?.caseId as string) || '';

  const [data, setData] = useState<CaseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const u = await getSafeUser();
      if (!u) { setError('Please sign in to view this case.'); setLoading(false); return; }
      const res = await fetch(`/api/case-detail?userId=${encodeURIComponent(u.id)}&caseId=${encodeURIComponent(caseId)}`);
      const json = await res.json();
      if (!res.ok || !json.success) { setError(json.error || 'Failed to load case.'); setLoading(false); return; }
      setData(json as CaseDetail);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load case.');
    } finally {
      setLoading(false);
    }
  }, [caseId]);

  useEffect(() => { if (caseId) load(); }, [caseId, load]);

  const sortedDates = data ? [...data.keyDates].sort((a, b) => dateSortKey(a.date) - dateSortKey(b.date)) : [];

  return (
    <div className="tool-page">
      <div className="tool-page-header">
        <button className="tool-back-btn" onClick={() => router.push('/dashboard')}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" />
          </svg>
          Dashboard
        </button>
      </div>

      <div className="tool-page-body">
        {loading ? (
          <div className="tool-loading"><div className="tool-spinner" /><p className="dash-body">Loading case history…</p></div>
        ) : error ? (
          <div className="ai-drawer-error" style={{ maxWidth: 560 }}><span>{error}</span></div>
        ) : data ? (
          <div className="case-detail">
            {/* Header */}
            <div className="case-detail-hero">
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="case-detail-eyebrow">
                  Case file{data.case.case_number ? ` · ${data.case.case_number}` : ''}
                </div>
                <h1 className="case-detail-title">
                  {data.case.title || (data.case.applicant_name ? `${data.case.applicant_name} v ${data.case.respondent_name || '—'}` : 'Untitled case')}
                </h1>
                <div className="case-detail-meta">
                  {data.case.applicant_name && <span>👤 {data.case.applicant_name} <em>(applicant)</em></span>}
                  {data.case.respondent_name && <span>👤 {data.case.respondent_name} <em>(respondent)</em></span>}
                  {data.case.court_name && <span>🏛️ {data.case.court_name}</span>}
                  {data.case.case_type && <span>⚖️ {data.case.case_type}</span>}
                  <span>📅 Opened {fmtDate(data.case.created_at)}</span>
                </div>
              </div>
              {data.case.status && (
                <span className={`case-detail-status status-${data.case.status}`}>{data.case.status.replace(/_/g, ' ')}</span>
              )}
            </div>

            {/* Stat counts */}
            <div className="case-detail-stats">
              <div className="case-detail-stat"><span className="num">{data.counts.documents}</span><span className="lbl">Documents</span></div>
              <div className="case-detail-stat"><span className="num">{data.counts.communications}</span><span className="lbl">Communications</span></div>
              <div className="case-detail-stat"><span className="num">{data.keyPeople.length}</span><span className="lbl">People</span></div>
              <div className="case-detail-stat"><span className="num">{sortedDates.length}</span><span className="lbl">Key dates</span></div>
            </div>

            <div className="case-detail-grid">
              {/* Key People */}
              <section className="case-detail-card">
                <h2 className="case-detail-h2">👤 Key People</h2>
                {data.keyPeople.length === 0 ? (
                  <p className="dash-label">No names recorded yet.</p>
                ) : (
                  <div className="case-people-list">
                    {data.keyPeople.map((p, i) => (
                      <div className="case-person" key={i}>
                        <span className="case-person-name">{p.name}</span>
                        <span className="case-person-src">{p.sources.join(', ')}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Key Dates timeline */}
              <section className="case-detail-card">
                <h2 className="case-detail-h2">📅 Key Dates</h2>
                {sortedDates.length === 0 ? (
                  <p className="dash-label">No dates recorded yet.</p>
                ) : (
                  <div className="case-timeline">
                    {sortedDates.map((d, i) => (
                      <div className="case-timeline-item" key={i}>
                        <span className="case-timeline-dot" />
                        <div>
                          <span className="case-timeline-date">{d.date}</span>
                          <span className="case-timeline-label">{d.label}</span>
                          <span className="case-timeline-src">{d.source}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Documents */}
            <section className="case-detail-card">
              <h2 className="case-detail-h2">📄 Documents ({data.documents.length})</h2>
              {data.documents.length === 0 ? (
                <p className="dash-label">No documents uploaded for this case.</p>
              ) : (
                <div className="case-doc-list">
                  {data.documents.map(d => (
                    <div className="case-doc" key={d.id}>
                      <div className="case-doc-head">
                        <span className="case-doc-name">{d.file_name}</span>
                        {d.ai_document_type && <span className="case-doc-type">{d.ai_document_type}</span>}
                        <span className="dash-label">{fmtDate(d.created_at)}</span>
                      </div>
                      {d.ai_summary && <p className="case-doc-summary">{d.ai_summary}</p>}
                      {(d.ai_parties?.length || d.ai_dates?.length) ? (
                        <div className="case-doc-tags">
                          {(d.ai_parties || []).slice(0, 8).map((p, i) => <span className="case-tag case-tag-person" key={`p${i}`}>👤 {p}</span>)}
                          {(d.ai_dates || []).slice(0, 8).map((dt, i) => <span className="case-tag case-tag-date" key={`d${i}`}>📅 {dt}</span>)}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Communications */}
            <section className="case-detail-card">
              <h2 className="case-detail-h2">💬 Communications ({data.communications.length})</h2>
              {data.communications.length === 0 ? (
                <p className="dash-label">No communications logged for this case.</p>
              ) : (
                <div className="case-comm-list">
                  {data.communications.map(c => (
                    <div className="case-comm" key={c.id}>
                      <div className="case-comm-head">
                        <span className="case-comm-type">{c.comm_type || c.channel || 'Communication'}</span>
                        <span className="dash-label">{fmtDate(c.comm_date)}</span>
                        {(c.flagged || c.is_flagged) && <span className="case-comm-flag">🚩 Flagged</span>}
                      </div>
                      {c.parties && <div className="case-comm-parties">👤 {c.parties}</div>}
                      {c.summary && <p className="case-comm-summary">{c.summary}</p>}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : null}
      </div>
    </div>
  );
}
