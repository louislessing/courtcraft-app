'use client';

/**
 * PROMPT BLOCK 7.1 — SESSION CONTINUITY PROTOCOL
 * SessionContinuityBanner — displayed when an incomplete session is detected
 *
 * Trigger conditions (evaluated by parent):
 *   a. Token budget critically low during generation
 *   b. Natural section break with low token budget
 *   c. Generation interrupted before completion
 *   d. User explicitly requests continuation of paused generation
 *
 * Displays the exact GENERATION SAVED message and "Continue Generation" CTA.
 */

import React from 'react';

export interface SessionCheckpoint {
  session_id: string;
  case_id: string;
  tool: string;
  document_type: string;
  document_name: string;
  last_section: string;
  content_checkpoint: string;
  created_at: string;
}

interface SessionContinuityBannerProps {
  checkpoint: SessionCheckpoint;
  sectionsComplete: number;
  paragraphsComplete: number;
  remainingSections: string;
  onContinue: (checkpoint: SessionCheckpoint) => void;
  onDismiss: () => void;
}

export default function SessionContinuityBanner({
  checkpoint,
  sectionsComplete,
  paragraphsComplete,
  remainingSections,
  onContinue,
  onDismiss,
}: SessionContinuityBannerProps) {
  return (
    <div
      role="alert"
      aria-live="assertive"
      style={{
        background: 'rgba(201,168,76,0.08)',
        border: '1.5px solid rgba(201,168,76,0.4)',
        borderRadius: '10px',
        padding: '16px',
        marginBottom: '16px',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#c9a84c" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="20 6 9 17 4 12" />
        </svg>
        <span style={{ fontSize: '13px', fontWeight: 700, color: '#c9a84c', letterSpacing: '0.04em' }}>
          GENERATION SAVED ✓
        </span>
      </div>

      {/* Exact message per Prompt Block 7.1 STEP 4 */}
      <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.8)', lineHeight: '1.7', marginBottom: '12px' }}>
        <p style={{ margin: '0 0 6px 0', fontWeight: 600, color: 'rgba(255,255,255,0.9)' }}>
          {checkpoint.document_name}
        </p>
        <p style={{ margin: '0 0 4px 0' }}>
          <span style={{ color: 'rgba(255,255,255,0.55)' }}>Saved up to and including: </span>
          <strong style={{ color: 'rgba(255,255,255,0.85)' }}>{checkpoint.last_section}</strong>
        </p>
        <p style={{ margin: '0 0 4px 0' }}>
          <span style={{ color: 'rgba(255,255,255,0.55)' }}>Content saved: </span>
          <strong style={{ color: 'rgba(255,255,255,0.85)' }}>
            {sectionsComplete} section{sectionsComplete !== 1 ? 's' : ''} / {paragraphsComplete} paragraph{paragraphsComplete !== 1 ? 's' : ''} complete
          </strong>
        </p>
        {remainingSections && (
          <p style={{ margin: '0 0 4px 0' }}>
            <span style={{ color: 'rgba(255,255,255,0.55)' }}>Remaining: </span>
            <span style={{ color: 'rgba(255,255,255,0.75)' }}>{remainingSections}</span>
          </p>
        )}
        <p style={{ margin: '8px 0 0 0', fontSize: '11px', color: 'rgba(255,255,255,0.5)', fontStyle: 'italic' }}>
          Nothing has been lost. Tap &apos;Continue Generation&apos; to resume from exactly this point.
        </p>
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <button
          onClick={() => onContinue(checkpoint)}
          style={{
            background: 'rgba(201,168,76,0.15)',
            border: '1px solid rgba(201,168,76,0.4)',
            borderRadius: '6px',
            padding: '7px 14px',
            fontSize: '12px',
            fontWeight: 700,
            color: '#c9a84c',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polygon points="5 3 19 12 5 21 5 3" />
          </svg>
          Continue Generation
        </button>
        <button
          onClick={onDismiss}
          style={{
            background: 'transparent',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: '6px',
            padding: '7px 12px',
            fontSize: '12px',
            color: 'rgba(255,255,255,0.45)',
            cursor: 'pointer',
          }}
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}

// ── Utility: count sections and paragraphs in checkpoint content ──────────────
export function analyseCheckpoint(content: string): {
  sectionsComplete: number;
  paragraphsComplete: number;
} {
  if (!content) return { sectionsComplete: 0, paragraphsComplete: 0 };
  const lines = content.split('\n');
  const sectionsComplete = lines.filter(l => /^#{1,3}\s/.test(l.trim())).length;
  const paragraphsComplete = lines.filter(l => l.trim().length > 40).length;
  return { sectionsComplete, paragraphsComplete };
}

// ── Utility: estimate remaining sections from document type ───────────────────
export function estimateRemaining(documentType: string, lastSection: string): string {
  const docLower = documentType.toLowerCase();
  if (docLower.includes('position statement')) {
    const sections = ['Introduction and Background', 'Issues in Dispute', 'Position on Each Issue', 'Evidence Relied Upon', 'Orders Sought', 'Conclusion'];
    const idx = sections.findIndex(s => lastSection.toLowerCase().includes(s.toLowerCase()));
    if (idx >= 0 && idx < sections.length - 1) {
      return sections.slice(idx + 1).join(', ');
    }
  }
  if (docLower.includes('witness statement')) {
    return 'Remaining evidence paragraphs, exhibits list, statement of truth';
  }
  if (docLower.includes('chronology')) {
    return 'Remaining chronological entries and conclusion';
  }
  return 'Remaining sections of the document';
}
