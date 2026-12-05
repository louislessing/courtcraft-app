'use client';

/**
 * Dynamic tool page — /dashboard/<tool>.
 *
 * Renders a single tool as a full page (replacing the old slide-out drawers).
 * The tool component is resolved via the shared ToolRenderer; the title,
 * subtitle and icon come from the shared tool catalogue.
 */

import React from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import ToolRenderer from '../ToolRenderer';
import { TOOL_SECTIONS, type ToolDef } from '../toolSections';

const TOOL_LOOKUP: Record<string, ToolDef> = TOOL_SECTIONS.reduce((acc, section) => {
  section.tools.forEach((t) => {
    acc[t.id as string] = t;
  });
  return acc;
}, {} as Record<string, ToolDef>);

export default function ToolPage() {
  const params = useParams<{ tool: string }>();
  const router = useRouter();
  const toolId = String(params?.tool || '');
  const tool = TOOL_LOOKUP[toolId];

  if (!tool) {
    return (
      <div className="tool-page">
        <div className="tool-page-empty">
          <h1 className="dash-heading">Tool not found</h1>
          <p className="dash-body" style={{ margin: '8px 0 18px', color: 'rgba(26,53,96,0.6)' }}>
            We couldn&apos;t find a tool called &ldquo;{toolId}&rdquo;.
          </p>
          <Link href="/dashboard" className="tool-page-back">
            ← Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="tool-page">
      {/* Page header */}
      <div className="tool-page-header">
        <button
          type="button"
          className="tool-page-back"
          onClick={() => router.push('/dashboard')}
          aria-label="Back to dashboard"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" />
          </svg>
          Dashboard
        </button>

        <div className="tool-page-title-row">
          {tool.icon && <span className="tool-page-icon">{tool.icon}</span>}
          <div className="tool-page-title-text">
            <h1 className="tool-page-title">{tool.title}</h1>
            {tool.subtitle && <p className="tool-page-subtitle">{tool.subtitle}</p>}
          </div>
        </div>
      </div>

      {/* Tool body — reuses drawer-body styling so tool layouts render unchanged */}
      <div className="drawer-body tool-page-body">
        <ToolRenderer toolId={toolId} />
      </div>
    </div>
  );
}
