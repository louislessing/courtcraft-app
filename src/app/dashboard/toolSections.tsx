/**
 * Shared dashboard tool catalogue.
 *
 * Single source of truth for the 5 tool sections and 19 tools surfaced on the
 * dashboard. Consumed by both the in-page tools launcher (page.tsx) and the
 * persistent sidebar navigation (DashboardSidebar.tsx) so the two stay in sync.
 */
import React from 'react';
import type { DrawerConfig } from './contexts/DrawerContext';

export interface ToolDef extends DrawerConfig {
  description: string;
}

export interface ToolSection {
  id: string;
  heading: string;
  info: string;
  tools: ToolDef[];
}

export const TOOL_SECTIONS: ToolSection[] = [
  {
    id: 'start-here',
    heading: 'Start Here',
    info: 'Set up your case and upload your documents before using any other tool.',
    tools: [
      {
        id: 'document-uploader',
        title: 'Document Uploader',
        subtitle: 'AI-powered document intake',
        description: 'Upload & AI-analyse all file types',
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /><circle cx="18" cy="18" r="3" /><path d="M18 16v2l1 1" />
          </svg>
        ),
      },
      {
        id: 'case-management',
        title: 'Case Management',
        subtitle: 'Track & organise your cases',
        description: 'Cases, hearings & timelines',
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
          </svg>
        ),
      },
      {
        id: 'scheduler',
        title: 'Scheduler',
        subtitle: 'Hearings & appointments',
        description: 'Calendar & reminders',
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
          </svg>
        ),
      },
    ],
  },
  {
    id: 'ai-legal-team',
    heading: 'Your AI Legal Team',
    info: 'Research, strategy, and procedural guidance — powered by AI and available 24/7.',
    tools: [
      {
        id: 'ai-agent',
        title: 'CourtCraft AI Agent',
        subtitle: 'Legal research & strategy',
        description: 'AI-powered legal research',
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 2a10 10 0 1 0 10 10" /><path d="M12 8v4l3 3" /><circle cx="18" cy="6" r="3" />
          </svg>
        ),
      },
      {
        id: 'case-insights',
        title: 'Case Insights',
        subtitle: 'AI analysis & reports',
        description: 'Patterns & strategic insights',
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" />
          </svg>
        ),
      },
      {
        id: 'navigation-expert',
        title: 'Navigation Expert',
        subtitle: 'Platform guide & help',
        description: 'Get help navigating the platform',
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" /><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
          </svg>
        ),
      },
      {
        id: 'live-chat',
        title: 'Live Chat',
        subtitle: 'AI legal assistant chat',
        description: 'Chat with AI legal support',
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /><line x1="9" y1="10" x2="15" y2="10" /><line x1="9" y1="14" x2="13" y2="14" />
          </svg>
        ),
      },
    ],
  },
  {
    id: 'build-your-case',
    heading: 'Build Your Case',
    info: 'Draft submissions, build court reports, and investigate documents to strengthen your position.',
    tools: [
      {
        id: 'document-builder',
        title: 'Document Builder',
        subtitle: 'Draft legal documents',
        description: 'Templates & custom drafts',
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" />
          </svg>
        ),
      },
      {
        id: 'court-report-builder',
        title: 'Court Report Builder',
        subtitle: 'Structured court reports',
        description: 'Build & export court bundles',
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="13" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" />
          </svg>
        ),
      },
      {
        id: 'document-investigator',
        title: 'Document Investigator',
        subtitle: 'Analyse & cross-reference',
        description: 'Evidence gaps & contradictions',
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /><line x1="11" y1="8" x2="11" y2="14" /><line x1="8" y1="11" x2="14" y2="11" />
          </svg>
        ),
      },
      {
        id: 'hearing-prep-checklist',
        title: 'Hearing Preparation Checklist',
        subtitle: 'Pre-hearing readiness',
        description: 'Dynamic checklist by hearing type',
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
          </svg>
        ),
      },
      {
        id: 'chronological-timeline-builder',
        title: 'Chronological Timeline Builder',
        subtitle: 'Court-ready chronology',
        description: 'Extract & order all case events',
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" />
          </svg>
        ),
      },
    ],
  },
  {
    id: 'evidence-records',
    heading: 'Evidence & Records',
    info: 'Log every interaction, track filings, protect your evidence, and monitor legal costs.',
    tools: [
      {
        id: 'communications',
        title: 'Communications Logger',
        subtitle: 'Calls, emails & contacts',
        description: 'Log all correspondence',
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
        ),
      },
      {
        id: 'court-filing',
        title: 'Court Filing Tracker',
        subtitle: 'Deadlines & submissions',
        description: 'Filing status & deadlines',
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
          </svg>
        ),
      },
      {
        id: 'secure-vault',
        title: 'Secure Vault',
        subtitle: 'Encrypted file storage',
        description: 'Evidence & sensitive files',
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        ),
      },
      {
        id: 'finance-tracker',
        title: 'Finance Tracker',
        subtitle: 'Costs, payments & budgets',
        description: 'Legal costs & expenses',
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
          </svg>
        ),
      },
    ],
  },
  {
    id: 'compliance-support',
    heading: 'Compliance & Support',
    info: 'Stay protected under data law, automate AI reports, and access direct support.',
    tools: [
      {
        id: 'gdpr',
        title: 'GDPR & Privacy',
        subtitle: 'Consent & data rights',
        description: 'Manage your data & consent',
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
        ),
      },
      {
        id: 'insight-scheduler',
        title: 'Insight Scheduler',
        subtitle: 'Automated case insights',
        description: 'Schedule AI insight reports',
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
        ),
      },
      {
        id: 'outcome-tracker',
        title: 'Outcome Tracker',
        subtitle: 'Log & track case outcomes',
        description: 'Won, settled, ongoing & more',
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
          </svg>
        ),
      },
    ],
  },
];

export const SECTION_COLORS: Record<string, { border: string; bg: string; icon: string; btnBorder: string }> = {
  'start-here':        { border: '#3a74c8', bg: 'rgba(58,116,200,0.08)',  icon: '#3a74c8', btnBorder: 'rgba(58,116,200,0.55)' },
  'ai-legal-team':     { border: '#c9a84c', bg: 'rgba(201,168,76,0.10)', icon: '#c9a84c', btnBorder: 'rgba(201,168,76,0.65)' },
  'build-your-case':   { border: '#22c55e', bg: 'rgba(34,197,94,0.08)',  icon: '#22c55e', btnBorder: 'rgba(34,197,94,0.55)' },
  'evidence-records':  { border: '#a78bfa', bg: 'rgba(167,139,250,0.08)', icon: '#a78bfa', btnBorder: 'rgba(167,139,250,0.55)' },
  'compliance-support':{ border: '#f97316', bg: 'rgba(249,115,22,0.08)',  icon: '#f97316', btnBorder: 'rgba(249,115,22,0.55)' },
};
