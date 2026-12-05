'use client';

/**
 * GlobalSearchBar — header search across the whole case file.
 *
 * Searches cases, uploaded documents (AI-extracted names & dates from the
 * Document Investigator) and communications by Case ID, person name or date.
 * Selecting a result opens that case's full history at /dashboard/case/[id].
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { getSafeUser } from '@/lib/supabase/client';

interface SearchMatch {
  kind: 'case' | 'document' | 'communication';
  field: 'case_id' | 'name' | 'date' | 'text';
  text: string;
  source?: string | null;
}

interface SearchResult {
  caseId: string | null;
  unlinked: boolean;
  caseNumber: string | null;
  title: string | null;
  applicantName: string | null;
  respondentName: string | null;
  status: string | null;
  matchCount: number;
  matches: SearchMatch[];
}

function fieldIcon(field: SearchMatch['field']) {
  if (field === 'name') return '👤';
  if (field === 'date') return '📅';
  if (field === 'case_id') return '🏷️';
  return '📄';
}

function caseTitle(r: SearchResult): string {
  if (r.unlinked) return 'Unlinked documents & communications';
  return r.caseNumber || r.title || (r.applicantName ? `${r.applicantName} v ${r.respondentName || '—'}` : 'Untitled case');
}

export default function GlobalSearchBar() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    getSafeUser().then(u => setUserId(u?.id || null));
  }, []);

  // Close on outside click
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const runSearch = useCallback(async (q: string) => {
    if (!userId || q.trim().length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/search?userId=${encodeURIComponent(userId)}&q=${encodeURIComponent(q)}`);
      const data = await res.json();
      setResults(data.results || []);
      setActiveIdx(0);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (query.trim().length < 2) { setResults([]); setLoading(false); return; }
    setLoading(true);
    debounceRef.current = setTimeout(() => runSearch(query), 250);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query, runSearch]);

  const goToResult = (r: SearchResult) => {
    setOpen(false);
    setQuery('');
    setResults([]);
    if (r.caseId) router.push(`/dashboard/case/${r.caseId}`);
    else router.push('/dashboard/document-uploader');
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { setOpen(false); return; }
    if (!open || results.length === 0) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIdx(i => Math.min(i + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIdx(i => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); goToResult(results[activeIdx]); }
  };

  return (
    <div className="global-search" ref={containerRef}>
      <span className="global-search-icon" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
      </span>
      <input
        className="global-search-input"
        type="text"
        placeholder="Search by Case ID, name or date…"
        value={query}
        onChange={e => { setQuery(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        aria-label="Search cases, documents and communications"
      />
      {query && (
        <button className="global-search-clear" onClick={() => { setQuery(''); setResults([]); }} aria-label="Clear search">×</button>
      )}

      {open && query.trim().length >= 2 && (
        <div className="global-search-dropdown">
          {loading ? (
            <div className="global-search-empty">Searching…</div>
          ) : results.length === 0 ? (
            <div className="global-search-empty">No matches for “{query}”.</div>
          ) : (
            results.map((r, idx) => (
              <button
                key={r.caseId || 'unlinked'}
                className={`global-search-result${idx === activeIdx ? ' is-active' : ''}`}
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => goToResult(r)}
              >
                <div className="global-search-result-head">
                  <span className="global-search-result-title">{caseTitle(r)}</span>
                  {r.status && !r.unlinked && <span className={`global-search-status status-${r.status}`}>{r.status.replace(/_/g, ' ')}</span>}
                  <span className="global-search-count">{r.matchCount} match{r.matchCount !== 1 ? 'es' : ''}</span>
                </div>
                {(r.applicantName || r.respondentName) && !r.unlinked && (
                  <div className="global-search-parties">{r.applicantName || '—'} v {r.respondentName || '—'}</div>
                )}
                <div className="global-search-matches">
                  {r.matches.map((m, i) => (
                    <span className="global-search-chip" key={i} title={m.source || undefined}>
                      <span aria-hidden="true">{fieldIcon(m.field)}</span> {m.text}
                      {m.source && m.kind === 'document' ? <span className="global-search-chip-src"> · {m.source}</span> : null}
                    </span>
                  ))}
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
