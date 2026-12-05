'use client';

/**
 * ToolRenderer — single source of truth that maps a tool id to its component.
 *
 * Each tool was originally authored as a "…Drawer" component but renders as a
 * self-contained tool UI. We now mount these directly inside dedicated pages
 * (/dashboard/<tool>) as well as inside the legacy drawer engine, so both share
 * this mapping.
 */

import React from 'react';
import dynamic from 'next/dynamic';

const ToolLoader = () => (
  <div className="tool-loading">
    <div className="tool-spinner" />
    <p className="dash-body">Loading…</p>
  </div>
);

const AIAgentDrawer = dynamic(() => import('./drawers/AIAgentDrawer'), { loading: ToolLoader });
const CaseManagementDrawer = dynamic(() => import('./drawers/CaseManagementDrawer'), { loading: ToolLoader });
const DocumentBuilderDrawer = dynamic(() => import('./drawers/DocumentBuilderDrawer'), { loading: ToolLoader });
const SecureVaultDrawer = dynamic(() => import('./drawers/SecureVaultDrawer'), { loading: ToolLoader });
const FinanceTrackerDrawer = dynamic(() => import('./drawers/FinanceTrackerDrawer'), { loading: ToolLoader });
const CourtFilingTrackerDrawer = dynamic(() => import('./drawers/CourtFilingTrackerDrawer'), { loading: ToolLoader });
const CommunicationsLoggerDrawer = dynamic(() => import('./drawers/CommunicationsLoggerDrawer'), { loading: ToolLoader });
const CaseInsightsDrawer = dynamic(() => import('./drawers/CaseInsightsDrawer'), { loading: ToolLoader });
const SchedulerDrawer = dynamic(() => import('./drawers/SchedulerDrawer'), { loading: ToolLoader });
const GdprWidgetDrawer = dynamic(() => import('./drawers/GdprWidgetDrawer'), { loading: ToolLoader });
const DocumentInvestigatorDrawer = dynamic(() => import('./drawers/DocumentInvestigatorDrawer'), { loading: ToolLoader });
const CourtReportBuilderDrawer = dynamic(() => import('./drawers/CourtReportBuilderDrawer'), { loading: ToolLoader });
const NavigationExpertDrawer = dynamic(() => import('./drawers/NavigationExpertDrawer'), { loading: ToolLoader });
const InsightSchedulerDrawer = dynamic(() => import('./drawers/InsightSchedulerDrawer'), { loading: ToolLoader });
const LiveChatDrawer = dynamic(() => import('./drawers/LiveChatDrawer'), { loading: ToolLoader });
const DocumentUploaderDrawer = dynamic(() => import('./drawers/DocumentUploaderDrawer'), { loading: ToolLoader });
const OutcomeTrackerDrawer = dynamic(() => import('./drawers/OutcomeTrackerDrawer'), { loading: ToolLoader });
const HearingPrepChecklistDrawer = dynamic(() => import('./drawers/HearingPrepChecklistDrawer'), { loading: ToolLoader });
const ChronologicalTimelineBuilderDrawer = dynamic(() => import('./drawers/ChronologicalTimelineBuilderDrawer'), { loading: ToolLoader });

export default function ToolRenderer({ toolId }: { toolId: string }) {
  switch (toolId) {
    case 'ai-agent':        return <AIAgentDrawer />;
    case 'case-management': return <CaseManagementDrawer />;
    case 'document-builder':return <DocumentBuilderDrawer />;
    case 'secure-vault':    return <SecureVaultDrawer />;
    case 'finance-tracker': return <FinanceTrackerDrawer />;
    case 'court-filing':    return <CourtFilingTrackerDrawer />;
    case 'communications':  return <CommunicationsLoggerDrawer />;
    case 'case-insights':   return <CaseInsightsDrawer />;
    case 'scheduler':       return <SchedulerDrawer />;
    case 'gdpr':            return <GdprWidgetDrawer />;
    case 'document-investigator': return <DocumentInvestigatorDrawer />;
    case 'court-report-builder':  return <CourtReportBuilderDrawer />;
    case 'navigation-expert':     return <NavigationExpertDrawer />;
    case 'insight-scheduler':     return <InsightSchedulerDrawer />;
    case 'live-chat':             return <LiveChatDrawer />;
    case 'document-uploader':     return <DocumentUploaderDrawer />;
    case 'outcome-tracker':       return <OutcomeTrackerDrawer />;
    case 'hearing-prep-checklist': return <HearingPrepChecklistDrawer />;
    case 'chronological-timeline-builder': return <ChronologicalTimelineBuilderDrawer />;
    default:                return null;
  }
}
