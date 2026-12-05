'use client';

/**
 * PROMPT BLOCK 4.4 — TOOL 4: CASE INSIGHTS
 *
 * PURPOSE: Intelligent case analysis — risk flags, evidence gap identification,
 * welfare analysis, and procedural compliance monitoring. All analysis is RAG-grounded.
 *
 * GOVERNING RULES:
 * 1. ALL INSIGHTS MUST BE RAG-GROUNDED. No speculative analysis. No assertions without legal basis.
 *    Every insight carries a citation.
 * 2. Insight output format: [INSIGHT TYPE] | [SUMMARY] | [LEGAL BASIS — cited] | [RECOMMENDED ACTION]
 * 3. Insights are read-only advisory outputs. They do not modify any case data.
 * 4. Every insight written to audit_log with case_id, insight_type, timestamp.
 *
 * INSIGHT CATEGORIES:
 * A. Procedural Risk
 * B. PD12J 2026 Compliance (if pd12j_applies=TRUE)
 * C. Welfare Checklist Analysis (Children Act 1989 s.1(3)) — all 7 factors
 * D. Evidence Gaps
 * E. Financial Disclosure Gaps
 * F. CAFCASS Triggers
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import { createClient, getSafeUser } from '@/lib/supabase/client';
import { useDashboardIntegration } from '@/contexts/DashboardIntegrationContext';

// ─── Types ────────────────────────────────────────────────────────────────────

interface CaseRecord {
  id: string;
  title: string;
  case_number: string | null;
  case_type: string | null;
  court: string | null;
  status: string;
  miam_completed: boolean;
  cafcass_involved: boolean;
  pd12j_applies: boolean;
  children: any[];
}

interface InsightItem {
  category: string;
  categoryLabel: string;
  icon: string;
  color: string;
  content: string;
}

type InsightCategory = 'all' | 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

const CATEGORY_META: Record<string, { label: string; icon: string; color: string; description: string }> = {
  A: { label: 'Procedural Risk', icon: '⚠️', color: '#ef4444', description: 'Deadlines, MIAM, bundle compliance' },
  B: { label: 'PD12J 2026', icon: '🛡️', color: '#f97316', description: 'Domestic abuse compliance requirements' },
  C: { label: 'Welfare Checklist', icon: '👶', color: '#3b82f6', description: 'Children Act 1989 s.1(3) — all 7 factors' },
  D: { label: 'Evidence Gaps', icon: '🔍', color: '#8b5cf6', description: 'Missing documents for upcoming hearings' },
  E: { label: 'Financial Disclosure', icon: '💰', color: '#c9a84c', description: 'Form E gaps and undisclosed assets' },
  F: { label: 'CAFCASS Triggers', icon: '📋', color: '#06b6d4', description: 'Section 7 / Section 37 report indicators' },
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function CaseInsightsDrawer() {
  const supabase = useMemo(() => createClient(), []);
  const { data: integrationData } = useDashboardIntegration();

  const [activeCase, setActiveCase] = useState<CaseRecord | null>(null);
  const [parties, setParties] = useState<any[]>([]);
  const [hearings, setHearings] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [filings, setFilings] = useState<any[]>([]);
  const [deadlines, setDeadlines] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [outcomes, setOutcomes] = useState<any[]>([]);

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [insightText, setInsightText] = useState('');
  const [hasGenerated, setHasGenerated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<InsightCategory>('all');
  const [userId, setUserId] = useState<string | null>(null);

  // ─── Load case data ──────────────────────────────────────────────────────

  const loadCaseData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const user = await getSafeUser();
      if (!user) return;
      setUserId(user.id);

      const { data: caseData } = await supabase
        .from('cases')
        .select('id, title, case_number, case_type, court, status, miam_completed, cafcass_involved, pd12j_applies, children')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .limit(1)
        .maybeSingle();

      if (!caseData) {
        setLoading(false);
        return;
      }

      setActiveCase({
        ...caseData,
        children: Array.isArray(caseData.children) ? caseData.children : [],
      });

      // Parallel fetch of all case data
      const [
        partiesRes,
        hearingsRes,
        documentsRes,
        filingsRes,
        deadlinesRes,
        alertsRes,
        outcomesRes,
      ] = await Promise.all([
        supabase.from('case_parties').select('*').eq('case_id', caseData.id),
        supabase.from('hearings').select('*').eq('case_id', caseData.id).order('hearing_date', { ascending: true }),
        supabase.from('documents').select('id, doc_type, doc_name, upload_date, frozen, vault_status').eq('case_id', caseData.id).order('upload_date', { ascending: false }),
        supabase.from('court_filings').select('*').eq('case_id', caseData.id).order('submission_date', { ascending: false }),
        supabase.from('deadline_items').select('*').eq('case_id', caseData.id).order('due_date', { ascending: true }),
        supabase.from('alerts').select('*').eq('case_id', caseData.id).eq('dismissed', false).order('priority', { ascending: true }),
        supabase.from('outcomes').select('*').eq('case_id', caseData.id).order('outcome_date', { ascending: false }),
      ]);

      setParties(partiesRes.data || []);
      setHearings(hearingsRes.data || []);
      setDocuments(documentsRes.data || []);
      setFilings(filingsRes.data || []);
      setDeadlines(deadlinesRes.data || []);
      setAlerts(alertsRes.data || []);
      setOutcomes(outcomesRes.data || []);
    } catch {
      setError('Failed to load case data. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => { loadCaseData(); }, [loadCaseData]);

  // ─── Generate insights ───────────────────────────────────────────────────

  const generateInsights = useCallback(async () => {
    if (!activeCase || generating) return;
    setGenerating(true);
    setError(null);
    setInsightText('');
    setHasGenerated(true);

    try {
      const casePayload = {
        caseId: activeCase.id,
        caseTitle: activeCase.title,
        caseNumber: activeCase.case_number,
        caseType: activeCase.case_type,
        court: activeCase.court,
        status: activeCase.status,
        miamCompleted: activeCase.miam_completed,
        cafcassInvolved: activeCase.cafcass_involved,
        pd12jApplies: activeCase.pd12j_applies,
        children: activeCase.children,
        parties,
        hearings,
        documents,
        filings,
        deadlines,
        alerts,
        outcomes,
        uploadedDocs: integrationData.isLoaded ? integrationData.uploadedDocs.slice(0, 10) : [],
      };

      const res = await fetch('/api/ai/case-insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caseData: casePayload, userId }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to generate insights');
      }

      const data = await res.json();
      setInsightText(data.insights || '');
    } catch (err: any) {
      setError(err.message || 'Failed to generate insights. Please try again.');
      setHasGenerated(false);
    } finally {
      setGenerating(false);
    }
  }, [activeCase, generating, parties, hearings, documents, filings, deadlines, alerts, outcomes, integrationData, userId]);

  // ─── Filter insight text by category ────────────────────────────────────

  const filteredInsights = useMemo(() => {
    if (!insightText || activeFilter === 'all') return insightText;

    const categoryMap: Record<InsightCategory, string> = {
      all: '',
      A: 'A. PROCEDURAL RISK',
      B: 'B. PD12J 2026',
      C: 'C. WELFARE CHECKLIST',
      D: 'D. EVIDENCE GAPS',
      E: 'E. FINANCIAL DISCLOSURE',
      F: 'F. CAFCASS TRIGGERS',
    };

    const targetHeader = categoryMap[activeFilter];
    if (!targetHeader) return insightText;

    // Extract section between this header and the next category header
    const categoryLetters = ['A', 'B', 'C', 'D', 'E', 'F'];
    const currentIdx = categoryLetters.indexOf(activeFilter);
    const nextLetter = currentIdx < categoryLetters.length - 1 ? categoryLetters[currentIdx + 1] : null;

    const lines = insightText.split('\n');
    let inSection = false;
    const sectionLines: string[] = [];

    for (const line of lines) {
      const upperLine = line.toUpperCase();
      if (upperLine.includes(targetHeader.toUpperCase()) || upperLine.includes(`## ${activeFilter}.`) || upperLine.includes(`**${activeFilter}.`)) {
        inSection = true;
        sectionLines.push(line);
        continue;
      }
      if (inSection && nextLetter) {
        const nextHeader = categoryMap[nextLetter as InsightCategory];
        if (nextHeader && (upperLine.includes(nextHeader.toUpperCase()) || upperLine.includes(`## ${nextLetter}.`) || upperLine.includes(`**${nextLetter}.`))) {
          break;
        }
      }
      if (inSection) sectionLines.push(line);
    }

    return sectionLines.length > 0 ? sectionLines.join('\n') : insightText;
  }, [insightText, activeFilter]);

  // ─── Derived stats ───────────────────────────────────────────────────────

  const nextHearing = useMemo(() => {
    const upcoming = hearings.filter(h => new Date(h.hearing_date) >= new Date());
    return upcoming.length > 0 ? upcoming[0] : null;
  }, [hearings]);

  const criticalAlerts = useMemo(() => alerts.filter(a => a.priority === 'CRITICAL').length, [alerts]);
  const overdueFilings = useMemo(() => filings.filter(f => f.overdue_flag).length, [filings]);
  const docCount = documents.length;

  // ─── Render ──────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="tool-loading">
        <div className="tool-spinner" />
        <p className="dash-body">Loading case data…</p>
      </div>
    );
  }

  if (!activeCase) {
    return (
      <div className="tool-empty-state">
        <div className="tool-empty-icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </div>
        <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center' }}>
          No active case found. Create a case in Case Management first.
        </p>
      </div>
    );
  }

  return (
    <div className="tool-drawer-root">

      {/* ── Case header ─────────────────────────────────────────────────── */}
      <div className="tool-case-header" style={{ marginBottom: '16px' }}>
        <p className="dash-label" style={{ marginBottom: '4px', fontSize: '10px', letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.6 }}>
          TOOL 4 — CASE INSIGHTS
        </p>
        <h3 className="dash-heading" style={{ fontSize: '15px', marginBottom: '4px' }}>{activeCase.title}</h3>
        {activeCase.case_type && (
          <span className="tool-badge tool-badge--gold" style={{ display: 'inline-block', marginBottom: '4px' }}>
            {activeCase.case_type}
          </span>
        )}
        {activeCase.case_number && (
          <p className="dash-label" style={{ fontSize: '11px', opacity: 0.5 }}>Case No: {activeCase.case_number}</p>
        )}
      </div>

      {/* ── Compliance flags ─────────────────────────────────────────────── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px' }}>
        {!activeCase.miam_completed && (
          <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '8px', padding: '10px 12px', display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
            <span style={{ fontSize: '14px', flexShrink: 0 }}>⚠️</span>
            <div>
              <p style={{ fontSize: '12px', fontWeight: 700, color: '#ef4444', margin: '0 0 2px' }}>MIAM: Not Completed</p>
              <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.6)', margin: 0 }}>
                MIAM is required before filing a C100 application per FPR 2010 r.3.6 unless a valid exemption applies under FPR 2010 r.3.8.
              </p>
            </div>
          </div>
        )}
        {activeCase.pd12j_applies && (
          <div style={{ background: 'rgba(249,115,22,0.1)', border: '1px solid rgba(249,115,22,0.3)', borderRadius: '8px', padding: '10px 12px', display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
            <span style={{ fontSize: '14px', flexShrink: 0 }}>🛡️</span>
            <div>
              <p style={{ fontSize: '12px', fontWeight: 700, color: '#f97316', margin: '0 0 2px' }}>PD12J 2026 Engaged</p>
              <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.6)', margin: 0 }}>
                The court must consider whether domestic abuse has occurred. An Allegations Schedule is required (Scott Schedule removed 05/01/2026 — PD12J para.19(c)).
              </p>
            </div>
          </div>
        )}
      </div>

      {/* ── Case stats grid ──────────────────────────────────────────────── */}
      <div className="tool-insights-grid" style={{ marginBottom: '16px' }}>
        {[
          { label: 'Hearings', value: hearings.length, icon: '⚖️' },
          { label: 'Documents', value: docCount, icon: '📄' },
          { label: 'Filings', value: filings.length, icon: '📬' },
          { label: 'Active Alerts', value: alerts.length, icon: '🔔', highlight: alerts.length > 0 },
          { label: 'Critical', value: criticalAlerts, icon: '🚨', highlight: criticalAlerts > 0 },
          { label: 'Overdue', value: overdueFilings, icon: '🚩', highlight: overdueFilings > 0 },
        ].map(item => (
          <div key={item.label} className={`tool-insight-stat${item.highlight ? ' tool-insight-stat--alert' : ''}`}>
            <span style={{ fontSize: '16px' }}>{item.icon}</span>
            <div>
              <p className="dash-value" style={{ fontSize: '18px' }}>{item.value}</p>
              <p className="dash-label" style={{ fontSize: '10px' }}>{item.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Next hearing ─────────────────────────────────────────────────── */}
      {nextHearing && (
        <div style={{ background: 'rgba(201,168,76,0.08)', border: '1px solid rgba(201,168,76,0.2)', borderRadius: '10px', padding: '10px 12px', marginBottom: '16px' }}>
          <p style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#c9a84c', margin: '0 0 4px', fontWeight: 700 }}>Next Hearing</p>
          <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.9)', margin: '0 0 2px', fontWeight: 600 }}>
            {nextHearing.hearing_type} — {nextHearing.hearing_date}
          </p>
          {nextHearing.bundle_deadline && (
            <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.5)', margin: 0 }}>
              Bundle deadline (PD27A 2026): {nextHearing.bundle_deadline}
            </p>
          )}
        </div>
      )}

      {/* ── Governing rules notice ───────────────────────────────────────── */}
      <div style={{ background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.15)', borderRadius: '8px', padding: '10px 12px', marginBottom: '16px' }}>
        <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.5)', margin: 0, lineHeight: 1.5 }}>
          <span style={{ color: '#3b82f6', fontWeight: 700 }}>RAG-Grounded Analysis Only.</span>{' '}
          All insights carry mandatory legal citations. Format: [TYPE] | [SUMMARY] | [LEGAL BASIS] | [ACTION].
          Insights are advisory and read-only. Every generation is written to the audit log.
        </p>
      </div>

      {/* ── Generate button ──────────────────────────────────────────────── */}
      {!hasGenerated && !generating && (
        <button
          className="tool-btn-primary"
          style={{ width: '100%', marginBottom: '16px' }}
          onClick={generateInsights}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
            <line x1="11" y1="8" x2="11" y2="14" /><line x1="8" y1="11" x2="14" y2="11" />
          </svg>
          Generate Case Insights
        </button>
      )}

      {/* ── Generating state ─────────────────────────────────────────────── */}
      {generating && (
        <div className="tool-loading" style={{ padding: '32px 0', marginBottom: '16px' }}>
          <div className="tool-spinner" />
          <p className="dash-body" style={{ fontSize: '13px', marginTop: '12px' }}>
            Analysing case data across all 6 insight categories…
          </p>
          <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', marginTop: '4px' }}>
            RAG-grounded analysis with mandatory citations
          </p>
        </div>
      )}

      {/* ── Insights output ──────────────────────────────────────────────── */}
      {insightText && !generating && (
        <>
          {/* Category filter tabs */}
          <div style={{ marginBottom: '12px' }}>
            <p style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'rgba(255,255,255,0.4)', margin: '0 0 8px', fontWeight: 700 }}>
              Filter by Category
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              <button
                onClick={() => setActiveFilter('all')}
                style={{
                  padding: '4px 10px',
                  borderRadius: '20px',
                  fontSize: '11px',
                  fontWeight: 600,
                  border: activeFilter === 'all' ? '1px solid #c9a84c' : '1px solid rgba(255,255,255,0.12)',
                  background: activeFilter === 'all' ? 'rgba(201,168,76,0.15)' : 'transparent',
                  color: activeFilter === 'all' ? '#c9a84c' : 'rgba(255,255,255,0.5)',
                  cursor: 'pointer',
                }}
              >
                All
              </button>
              {Object.entries(CATEGORY_META).map(([key, meta]) => (
                <button
                  key={key}
                  onClick={() => setActiveFilter(key as InsightCategory)}
                  title={meta.description}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '20px',
                    fontSize: '11px',
                    fontWeight: 600,
                    border: activeFilter === key ? `1px solid ${meta.color}` : '1px solid rgba(255,255,255,0.12)',
                    background: activeFilter === key ? `${meta.color}22` : 'transparent',
                    color: activeFilter === key ? meta.color : 'rgba(255,255,255,0.5)',
                    cursor: 'pointer',
                  }}
                >
                  {meta.icon} {meta.label}
                </button>
              ))}
            </div>
          </div>

          {/* Category legend */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginBottom: '14px' }}>
            {Object.entries(CATEGORY_META).map(([key, meta]) => (
              <div
                key={key}
                style={{
                  background: `${meta.color}0d`,
                  border: `1px solid ${meta.color}30`,
                  borderRadius: '8px',
                  padding: '7px 10px',
                  cursor: 'pointer',
                  opacity: activeFilter === 'all' || activeFilter === key ? 1 : 0.4,
                  transition: 'opacity 0.15s',
                }}
                onClick={() => setActiveFilter(activeFilter === key ? 'all' : key as InsightCategory)}
              >
                <p style={{ fontSize: '11px', fontWeight: 700, color: meta.color, margin: '0 0 1px' }}>
                  {meta.icon} {key}. {meta.label}
                </p>
                <p style={{ fontSize: '10px', color: 'rgba(255,255,255,0.4)', margin: 0 }}>{meta.description}</p>
              </div>
            ))}
          </div>

          {/* Insight content */}
          <div className="tool-doc-content" style={{ marginBottom: '12px' }}>
            <div className="ai-drawer-markdown">
              <ReactMarkdown>{filteredInsights}</ReactMarkdown>
            </div>
          </div>

          {/* Advisory notice */}
          <div style={{ background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.15)', borderRadius: '8px', padding: '10px 12px', marginBottom: '12px' }}>
            <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', margin: 0, lineHeight: 1.5 }}>
              <span style={{ color: '#3b82f6', fontWeight: 700 }}>Advisory Output Only.</span>{' '}
              These insights are read-only. No case data has been modified. This analysis has been written to the audit log.
              Always seek independent legal advice before acting on any insight.
            </p>
          </div>

          {/* Regenerate */}
          <button
            className="tool-btn-secondary"
            style={{ width: '100%' }}
            onClick={() => { setInsightText(''); setHasGenerated(false); setActiveFilter('all'); }}
          >
            Regenerate Insights
          </button>
        </>
      )}

      {/* ── Error state ──────────────────────────────────────────────────── */}
      {error && (
        <div className="ai-drawer-error" style={{ marginTop: '12px' }}>
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
