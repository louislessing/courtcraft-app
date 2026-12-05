'use client';

/**
 * CaseIdBadge — compact pill showing which case a document belongs to.
 *
 * Rendered beside documents across every tool (Document Uploader library,
 * Secure Vault, Document Investigator, Document Builder) so the associated
 * Case ID is always visible next to the document.
 *
 * Resolves the case_id (UUID) to a human-readable reference using the cases
 * already loaded in the dashboard integration context:
 *   case_number  →  preferred ("Case ID" / court reference)
 *   title        →  fallback when no reference number is recorded
 *   short UUID   →  last-resort fallback
 */

import React from 'react';
import { useDashboardIntegrationOptional } from '@/contexts/DashboardIntegrationContext';

interface CaseIdBadgeProps {
  caseId?: string | null;
  /** Optional explicit cases list (when used outside the integration provider) */
  cases?: { id: string; title: string; case_number: string | null }[];
  className?: string;
  style?: React.CSSProperties;
}

const FolderIcon = (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
  </svg>
);

export default function CaseIdBadge({ caseId, cases, className, style }: CaseIdBadgeProps) {
  const ctx = useDashboardIntegrationOptional();
  const allCases = cases ?? ctx?.data.allCases ?? [];

  const matched = caseId ? allCases.find((c) => c.id === caseId) : undefined;

  const unassigned = !caseId;
  const label = matched
    ? (matched.case_number || matched.title || `#${matched.id.slice(0, 8)}`)
    : caseId
      ? `#${caseId.slice(0, 8)}`
      : 'No case linked';

  const tooltip = matched
    ? `Case: ${matched.title}${matched.case_number ? ` · ${matched.case_number}` : ''}`
    : unassigned
      ? 'This document is not linked to a case'
      : `Case ID: ${caseId}`;

  const accent = unassigned ? 'rgba(100,116,139,0.85)' : '#3a74c8';
  const bg = unassigned ? 'rgba(100,116,139,0.10)' : 'rgba(58,116,200,0.10)';
  const border = unassigned ? 'rgba(100,116,139,0.25)' : 'rgba(58,116,200,0.28)';

  return (
    <span
      className={className}
      title={tooltip}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        maxWidth: '170px',
        padding: '1px 7px',
        borderRadius: '5px',
        background: bg,
        border: `1px solid ${border}`,
        color: accent,
        fontFamily: "'DM Sans', sans-serif",
        fontSize: '10px',
        fontWeight: 700,
        lineHeight: 1.5,
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      <span style={{ display: 'inline-flex', flexShrink: 0 }}>{FolderIcon}</span>
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {unassigned ? label : `Case: ${label}`}
      </span>
    </span>
  );
}
