'use client';

import { useRouter } from 'next/navigation';
import WelcomeHeader from './components/WelcomeHeader';
import KeyMetrics from './components/KeyMetrics';
import NextHearingCard from './components/NextHearingCard';
import RecentActivity from './components/RecentActivity';
import DashboardIntelligenceBar from './components/DashboardIntelligenceBar';
import AIAgentHero from './components/AIAgentHero';
import { useDashboardSummary } from './hooks/useDashboardSummary';
import { useDashboardIntegration } from '@/contexts/DashboardIntegrationContext';
import SessionContinuityBanner, { SessionCheckpoint, analyseCheckpoint, estimateRemaining } from './components/SessionContinuityBanner';
import { TOOL_SECTIONS, SECTION_COLORS } from './toolSections';
import { getSafeUser } from '@/lib/supabase/client';
import { useEffect, useState } from 'react';

/* ── Important Points to Remember ───────────────────────────────────────── */
const IMPORTANT_POINTS = [
  {
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>
    ),
    text: 'Always start by uploading your documents and setting up your case in the "Start Here" section before using any other tools.',
  },
  {
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
    ),
    text: 'CourtCraft AI provides legal information and guidance only — it is not a substitute for qualified legal advice. Always verify critical information with a solicitor.',
  },
  {
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    ),
    text: 'Keep your hearing dates and deadlines up to date in the Scheduler to receive timely reminders and avoid missing critical court dates.',
  },
  {
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
    ),
    text: 'Store all sensitive evidence and documents in the Secure Vault — files are encrypted and only accessible by you.',
  },
  {
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
      </svg>
    ),
    text: 'Log all communications with the other party, solicitors, and the court using the Communications Logger — a complete record strengthens your case.',
  },
];

function ImportantPoints() {
  return (
    <section
      className="dash-section"
      style={{
        marginBottom: '20px',
        background: 'rgba(201,168,76,0.06)',
        border: '1.5px solid rgba(201,168,76,0.35)',
        borderRadius: '10px',
        padding: '14px 16px',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
        <span style={{ color: '#c9a84c', display: 'flex', alignItems: 'center' }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        </span>
        <h2
          style={{
            fontFamily: 'var(--font-fraunces, serif)',
            fontSize: 'clamp(13px, 3.5vw, 15px)',
            fontWeight: 700,
            color: '#c9a84c',
            margin: 0,
            letterSpacing: '0.01em',
          }}
        >
          Important Points to Remember
        </h2>
      </div>

      {/* Points list */}
      <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '9px' }}>
        {IMPORTANT_POINTS.map((point, idx) => (
          <li
            key={idx}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '10px',
              padding: '8px 10px',
              background: 'rgba(255,255,255,0.55)',
              borderRadius: '7px',
              border: '1px solid rgba(201,168,76,0.18)',
            }}
          >
            <span
              style={{
                flexShrink: 0,
                marginTop: '1px',
                color: '#c9a84c',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              {point.icon}
            </span>
            <span
              style={{
                fontFamily: 'var(--font-dm-sans, sans-serif)',
                fontSize: 'clamp(11px, 2.8vw, 12.5px)',
                color: 'var(--navy-700, #2d3a4a)',
                lineHeight: 1.55,
              }}
            >
              {point.text}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ── Tools launcher grid ─────────────────────────────────────────────────── */
function ToolsLauncher() {
  const router = useRouter();
  const { badgeCounts } = useDashboardIntegration();

  return (
    <section className="dash-section">
      {TOOL_SECTIONS.map((section) => {
        const colors = SECTION_COLORS[section.id] ?? SECTION_COLORS['ai-legal-team'];
        return (
        <div key={section.id} style={{ marginBottom: '28px' }}>
          {/* Section header */}
          <div style={{ marginBottom: '12px', paddingBottom: '8px', borderBottom: `2px solid ${colors.border}` }}>
            <h2
              style={{
                fontFamily: 'var(--font-fraunces, serif)',
                fontSize: 'clamp(14px, 3.5vw, 16px)',
                fontWeight: 700,
                color: 'var(--navy-900)',
                margin: '0 0 3px 0',
                letterSpacing: '0.01em',
              }}
            >
              {section.heading}
            </h2>
            <p
              style={{
                fontFamily: 'var(--font-dm-sans, sans-serif)',
                fontSize: 'clamp(11px, 2.5vw, 12px)',
                color: 'var(--navy-600)',
                margin: 0,
                lineHeight: 1.4,
              }}
            >
              {section.info}
            </p>
          </div>

          {/* Tools grid */}
          <div className="drawer-tools-grid">
            {section.tools.map((tool) => {
              const alertCount = badgeCounts[tool.id as string] || 0;
              return (
                <button
                  key={tool.id}
                  className="drawer-trigger-btn"
                  style={{ borderLeftColor: colors.btnBorder, position: 'relative' }}
                  onClick={() => router.push(`/dashboard/${tool.id}`)}
                >
                  <span
                    className="drawer-trigger-icon"
                    style={{ background: colors.bg, borderColor: `${colors.border}30`, color: colors.icon, position: 'relative' }}
                  >
                    {tool.icon}
                    {alertCount > 0 && (
                      <span
                        style={{
                          position: 'absolute',
                          top: '-5px',
                          right: '-5px',
                          background: '#dc2626',
                          color: '#ffffff',
                          borderRadius: '50%',
                          width: '16px',
                          height: '16px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontFamily: "'DM Sans', sans-serif",
                          fontSize: '9px',
                          fontWeight: 700,
                          lineHeight: 1,
                          border: '1.5px solid #ffffff',
                          zIndex: 2,
                          flexShrink: 0,
                        }}
                        aria-label={`${alertCount} alert${alertCount !== 1 ? 's' : ''}`}
                      >
                        {alertCount > 9 ? '9+' : alertCount}
                      </span>
                    )}
                  </span>
                  <span className="drawer-trigger-label">
                    <span className="drawer-trigger-name">{tool.title}</span>
                    <span className="drawer-trigger-desc">{tool.description}</span>
                  </span>
                  <svg
                    className="drawer-trigger-arrow"
                    width="14"
                    height="14"
                    viewBox="0 0 14 14"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M5 2l5 5-5 5" />
                  </svg>
                </button>
              );
            })}
          </div>
        </div>
        );
      })}
    </section>
  );
}

/* ── Inner page — needs access to DrawerContext ──────────────────────────── */
function DashboardInner() {
  const {
    userName,
    activeCasesCount: summaryActiveCases,
    upcomingHearingsCount: summaryUpcomingHearings,
    documentsCount: summaryDocuments,
    vaultFilesCount: summaryVaultFiles,
    nextHearing: summaryNextHearing,
    recentActivity,
    loading,
    error,
    refetch,
  } = useDashboardSummary();

  // Live integration data — kept in sync by every tool/drawer that writes data.
  // We prefer integration counts when loaded so the four cards reflect real-time
  // DB state and update immediately after a user adds a case, hearing, document,
  // or vault file via any drawer.
  const { data: integrationData } = useDashboardIntegration();

  const activeCasesCount = integrationData.isLoaded
    ? integrationData.allCases.filter((c) => c.status === 'active').length
    : summaryActiveCases;
  const upcomingHearingsCount = integrationData.isLoaded
    ? integrationData.upcomingHearingsCount
    : summaryUpcomingHearings;
  const documentsCount = integrationData.isLoaded
    ? integrationData.documents.length + integrationData.uploadedDocs.length
    : summaryDocuments;
  const vaultFilesCount = integrationData.isLoaded
    ? integrationData.vaultFiles.length
    : summaryVaultFiles;

  // Convert IntegrationCourtDate -> NextHearing shape expected by NextHearingCard
  const nextHearing = (() => {
    if (!integrationData.isLoaded) return summaryNextHearing;
    const h = integrationData.nextHearing;
    if (!h) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(h.event_date);
    target.setHours(0, 0, 0, 0);
    const days_until = Math.round((target.getTime() - today.getTime()) / 86400000);
    const caseTitle = h.case_id
      ? integrationData.allCases.find((c) => c.id === h.case_id)?.title
      : undefined;
    return {
      id: h.id,
      event_title: h.event_title,
      event_date: h.event_date,
      event_type: h.event_type,
      location: h.location,
      is_urgent: h.is_urgent ?? false,
      case_title: caseTitle,
      days_until,
    };
  })();

  // When integration data refreshes (a tool wrote something), also re-pull the
  // summary so userName / recentActivity stay in sync.
  useEffect(() => {
    if (integrationData.lastRefreshed) {
      refetch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [integrationData.lastRefreshed]);

  const router = useRouter();
  const [incompleteSession, setIncompleteSession] = useState<SessionCheckpoint | null>(null);

  // Error 7 fix: Check for incomplete sessions on dashboard load
  useEffect(() => {
    async function checkIncompleteSessions() {
      try {
        const user = await getSafeUser();
        if (!user) return;
        const res = await fetch(`/api/ai/session-continuity?action=list_incomplete&user_id=${user.id}`);
        if (!res.ok) return;
        const json = await res.json();
        const sessions: SessionCheckpoint[] = json.sessions || [];
        if (sessions.length > 0) {
          setIncompleteSession(sessions[0]);
        }
      } catch {
        // silent — non-critical
      }
    }
    checkIncompleteSessions();
  }, []);

  const handleContinueSession = (checkpoint: SessionCheckpoint) => {
    setIncompleteSession(null);
    try {
      sessionStorage.setItem('cc_resume_session', JSON.stringify(checkpoint));
    } catch {
      // ignore — Document Builder will simply start fresh
    }
    router.push('/dashboard/document-builder');
  };

  return (
    <div className="dash-page">
      {/* Welcome Header */}
      <WelcomeHeader userName={userName} loading={loading} />

      {/* Session Continuity Banner — shown when an incomplete generation is detected */}
      {incompleteSession && (() => {
        const { sectionsComplete, paragraphsComplete } = analyseCheckpoint(incompleteSession.content_checkpoint);
        const remainingSections = estimateRemaining(incompleteSession.document_type, incompleteSession.last_section);
        return (
          <div style={{ padding: '0 16px' }}>
            <SessionContinuityBanner
              checkpoint={incompleteSession}
              sectionsComplete={sectionsComplete}
              paragraphsComplete={paragraphsComplete}
              remainingSections={remainingSections}
              onContinue={handleContinueSession}
              onDismiss={() => setIncompleteSession(null)}
            />
          </div>
        );
      })()}

      {/* Dashboard Intelligence Bar — cross-tool alerts */}
      <DashboardIntelligenceBar />

      {/* ── CourtCraft AI Agent — Center Feature ── */}
      <AIAgentHero />

      {/* Important Points to Remember */}
      <ImportantPoints />

      {/* Tools Launcher */}
      <ToolsLauncher />

      {/* Error state */}
      {error && !loading && (
        <div className="dash-error-banner">
          <span>⚠️</span>
          <p className="dash-body" style={{ color: 'var(--danger)', fontSize: '13px' }}>
            {error}
          </p>
        </div>
      )}

      {/* ── Compact summary section at the bottom ── */}
      <section className="dash-section" style={{ marginTop: '8px' }}>
        {/* Key Metrics — compact row */}
        <div style={{ marginBottom: '10px' }}>
          <KeyMetrics
            activeCasesCount={activeCasesCount}
            upcomingHearingsCount={upcomingHearingsCount}
            documentsCount={documentsCount}
            vaultFilesCount={vaultFilesCount}
            loading={loading}
            compact
          />
        </div>

        {/* Next Hearing + Recent Activity — compact row */}
        <div className="dash-summary-grid" style={{ gap: '10px' }}>
          <NextHearingCard nextHearing={nextHearing} loading={loading} compact />
          <RecentActivity items={recentActivity} loading={loading} compact />
        </div>
      </section>
    </div>
  );
}

/* ── Page root ───────────────────────────────────────────────────────────── */
export default function DashboardPage() {
  return <DashboardInner />;
}