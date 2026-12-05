'use client';

/**
 * DashboardShell — shared layout wrapper for the entire dashboard.
 */

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { DrawerProvider } from '../contexts/DrawerContext';
import DrawerEngine from './DrawerEngine';
import DashboardSidebar from './DashboardSidebar';
import GlobalSearchBar from './GlobalSearchBar';
import ToolRenderer from '../ToolRenderer';
import { JurisdictionProvider } from '@/contexts/JurisdictionContext';
import { DashboardIntegrationProvider } from '@/contexts/DashboardIntegrationContext';
import { ActiveCaseProvider } from '@/contexts/ActiveCaseContext';


import Icon from '@/components/ui/AppIcon';
import { useDrawer } from '../contexts/DrawerContext';

interface DashboardShellProps {
  children: React.ReactNode;
  renderDrawerContent?: (drawerId: string) => React.ReactNode;
}

/** McKenzie Friend disclaimer — slim bar on mobile, full text on desktop */
function McKenzieFriendBanner() {
  const [sheetOpen, setSheetOpen] = React.useState(false);

  const fullText =
    'CourtCraft Advocate provides McKenzie Friend lay support services within the bounds of Practice Guidance (McKenzie Friends) issued by the President of the Family Division on 12 July 2010. We are NOT a law firm, solicitors, or barristers. We do NOT provide legal advice, legal representation, or regulated legal services as defined by the Legal Services Act 2007.';

  return (
    <>
      {/* ── Mobile: slim 32px bar ── */}
      <div className="mckenzie-slim-bar">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#c9a84c" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
          <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
        <span style={{ flex: 1, fontSize: '11px', fontWeight: 700, color: '#c9a84c', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          McKenzie Friend Service — Not a law firm
        </span>
        <button
          onClick={() => setSheetOpen(true)}
          aria-label="View full McKenzie Friend disclaimer"
          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0 2px', display: 'flex', alignItems: 'center', flexShrink: 0 }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#c9a84c" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        </button>
      </div>

      {/* ── Desktop: full text bar ── */}
      <div
        className="mckenzie-full-bar"
        style={{
          background: 'rgba(201,168,76,0.08)',
          borderBottom: '1px solid rgba(201,168,76,0.2)',
          padding: '6px 16px',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '8px',
        }}
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#c9a84c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: '1px' }} aria-hidden="true">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
        <p style={{ fontSize: '11px', color: 'rgba(26,53,96,0.72)', lineHeight: '1.5', margin: 0 }}>
          <span style={{ color: '#c9a84c', fontWeight: 700 }}>McKenzie Friend Service: </span>
          {fullText}
        </p>
      </div>

      {/* ── Bottom sheet modal (mobile only) ── */}
      {sheetOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9000,
            background: 'rgba(6,13,26,0.6)',
            display: 'flex',
            alignItems: 'flex-end',
          }}
          onClick={() => setSheetOpen(false)}
        >
          <div
            style={{
              width: '100%',
              background: '#fff',
              borderRadius: '20px 20px 0 0',
              padding: '0 0 env(safe-area-inset-bottom, 16px)',
              maxHeight: '70vh',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* Drag handle */}
            <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0 4px' }}>
              <div style={{ width: '36px', height: '4px', borderRadius: '2px', background: 'rgba(26,53,96,0.15)' }} />
            </div>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 20px 12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#c9a84c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
                <span style={{ fontFamily: 'Fraunces, serif', fontSize: '15px', fontWeight: 700, color: '#c9a84c' }}>
                  McKenzie Friend Service
                </span>
              </div>
              <button
                onClick={() => setSheetOpen(false)}
                aria-label="Close disclaimer"
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', color: 'rgba(26,53,96,0.5)' }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <div style={{ height: '1px', background: 'rgba(201,168,76,0.2)', margin: '0 20px' }} />
            {/* Body */}
            <div style={{ padding: '16px 20px 20px', overflowY: 'auto', flex: 1 }}>
              <p style={{ fontSize: '13px', color: 'rgba(26,53,96,0.75)', lineHeight: '1.65', margin: 0 }}>
                {fullText}
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Mobile bottom navigation — 5 primary tabs + More overflow */
function MobileBottomNav() {
  const router = useRouter();
  const pathname = usePathname();
  const { openDrawer } = useDrawer();
  const [showMore, setShowMore] = React.useState(false);

  const primaryTabs = [
    {
      id: 'home',
      label: 'Home',
      href: '/dashboard',
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" />
        </svg>
      ),
    },
    {
      id: 'ai-agent',
      label: 'AI Agent',
      drawerId: 'ai-agent',
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 2a10 10 0 1 0 10 10" /><path d="M12 8v4l3 3" /><circle cx="18" cy="6" r="3" />
        </svg>
      ),
    },
    {
      id: 'document-builder',
      label: 'Documents',
      drawerId: 'document-builder',
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" />
        </svg>
      ),
    },
    {
      id: 'scheduler',
      label: 'Scheduler',
      drawerId: 'scheduler',
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      ),
    },
    {
      id: 'secure-vault',
      label: 'Vault',
      drawerId: 'secure-vault',
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
      ),
    },
  ];

  const moreItems = [
    { id: 'case-management', label: 'Case Management', drawerId: 'case-management' },
    { id: 'document-uploader', label: 'Document Uploader', drawerId: 'document-uploader' },
    { id: 'case-insights', label: 'Case Insights', drawerId: 'case-insights' },
    { id: 'chronological-timeline-builder', label: 'Timeline Builder', drawerId: 'chronological-timeline-builder' },
    { id: 'communications-logger', label: 'Comms Logger', drawerId: 'communications-logger' },
    { id: 'court-filing-tracker', label: 'Court Filings', drawerId: 'court-filing-tracker' },
    { id: 'finance-tracker', label: 'Finance Tracker', drawerId: 'finance-tracker' },
    { id: 'hearing-prep-checklist', label: 'Hearing Prep', drawerId: 'hearing-prep-checklist' },
    { id: 'outcome-tracker', label: 'Outcome Tracker', drawerId: 'outcome-tracker' },
    { id: 'document-investigator', label: 'Doc Investigator', drawerId: 'document-investigator' },
    { id: 'navigation-expert', label: 'Navigation Expert', drawerId: 'navigation-expert' },
    { id: 'court-report-builder', label: 'Court Report', drawerId: 'court-report-builder' },
    { id: 'insight-scheduler', label: 'Insight Scheduler', drawerId: 'insight-scheduler' },
    { id: 'gdpr-widget', label: 'GDPR Rights', drawerId: 'gdpr-widget' },
  ];

  const isHome = pathname === '/dashboard';

  const handleTabPress = (tab: typeof primaryTabs[0]) => {
    if (tab.href) {
      router.push(tab.href);
    } else if (tab.drawerId) {
      openDrawer(tab.drawerId as any);
    }
  };

  return (
    <>
      <nav className="mobile-bottom-nav" aria-label="Main navigation">
        {primaryTabs.map((tab) => {
          const isActive = tab.id === 'home' ? isHome : false;
          return (
            <button
              key={tab.id}
              className={`mobile-bottom-nav-item${isActive ? ' mobile-bottom-nav-item--active' : ''}`}
              onClick={() => handleTabPress(tab)}
              aria-label={tab.label}
              aria-current={isActive ? 'page' : undefined}
            >
              {tab.icon}
              <span className="mobile-bottom-nav-label">{tab.label}</span>
            </button>
          );
        })}

        {/* More button */}
        <button
          className={`mobile-bottom-nav-item${showMore ? ' mobile-bottom-nav-item--active' : ''}`}
          onClick={() => setShowMore(v => !v)}
          aria-label="More tools"
          aria-expanded={showMore}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="5" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="12" cy="19" r="1" />
          </svg>
          <span className="mobile-bottom-nav-label">More</span>
        </button>
      </nav>

      {/* More overflow sheet */}
      {showMore && (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 8000, background: 'rgba(6,13,26,0.5)' }}
          onClick={() => setShowMore(false)}
        >
          <div
            style={{
              position: 'absolute',
              bottom: 'calc(64px + env(safe-area-inset-bottom, 0px))',
              left: 0,
              right: 0,
              background: '#fff',
              borderRadius: '20px 20px 0 0',
              padding: '16px 0 8px',
              maxHeight: '60vh',
              overflowY: 'auto',
            }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '12px' }}>
              <div style={{ width: '36px', height: '4px', borderRadius: '2px', background: 'rgba(26,53,96,0.15)' }} />
            </div>
            <p style={{ fontSize: '11px', fontWeight: 700, color: 'rgba(26,53,96,0.45)', textTransform: 'uppercase', letterSpacing: '0.08em', padding: '0 20px 8px' }}>
              All Tools
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1px', background: 'rgba(26,53,96,0.06)' }}>
              {moreItems.map(item => (
                <button
                  key={item.id}
                  onClick={() => {
                    setShowMore(false);
                    openDrawer(item.drawerId as any);
                  }}
                  style={{
                    background: '#fff',
                    border: 'none',
                    padding: '14px 16px',
                    textAlign: 'left',
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: 500,
                    color: '#1a3560',
                    lineHeight: 1.3,
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Welcome modal for new users */
function WelcomeModal({ onClose }: { onClose: () => void }) {
  const tools = [
    { icon: 'SparklesIcon', name: 'AI Agent', desc: 'Ask any family law question', href: '/dashboard?tool=ai-agent' },
    { icon: 'DocumentTextIcon', name: 'Document Builder', desc: 'Create court-ready documents', href: '/dashboard?tool=document-builder' },
    { icon: 'CalendarDaysIcon', name: 'Scheduler', desc: 'Track hearings and deadlines', href: '/dashboard?tool=scheduler' },
  ];

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden">
        <div className="h-1.5 w-full" style={{ background: 'linear-gradient(90deg, #C9A84C, #e8c96a, #C9A84C)' }} />
        <div className="p-7">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-navy-400 hover:text-navy-700 transition-colors"
            aria-label="Close"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-2xl flex items-center justify-center"
              style={{ background: 'rgba(201,168,76,0.12)', border: '1px solid rgba(201,168,76,0.35)' }}>
              <svg className="w-5 h-5 text-gold-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
              </svg>
            </div>
            <div>
              <h2 className="font-display font-900 text-navy-900 text-xl leading-tight">Welcome to CourtCraft</h2>
              <p className="text-xs text-navy-500">Your account is ready</p>
            </div>
          </div>

          <p className="text-sm text-navy-700/70 leading-relaxed mb-5">
            Here&apos;s where to begin — explore these three tools first:
          </p>

          <div className="flex flex-col gap-3 mb-6">
            {tools.map((tool) => (
              <Link
                key={tool.name}
                href={tool.href}
                onClick={onClose}
                className="flex items-center gap-3 p-3 rounded-xl border border-navy-100 hover:border-gold-300 hover:bg-gold-50/30 transition-all"
              >
                <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: 'rgba(201,168,76,0.10)', border: '1px solid rgba(201,168,76,0.25)' }}>
                  <Icon name={tool.icon as any} size={16} className="text-gold-600" />
                </div>
                <div>
                  <p className="text-sm font-display font-700 text-navy-900">{tool.name}</p>
                  <p className="text-xs text-navy-500">{tool.desc}</p>
                </div>
                <Icon name="ArrowRightIcon" size={14} className="text-navy-300 ml-auto" />
              </Link>
            ))}
          </div>

          <button
            onClick={onClose}
            className="w-full btn-gold py-3 justify-center text-sm"
          >
            Start Exploring →
          </button>
        </div>
      </div>
    </div>
  );
}

/** Inner shell that uses useSearchParams — must be inside Suspense */
function DashboardShellInner({ children, renderDrawerContent }: DashboardShellProps) {
  const searchParams = useSearchParams();
  const [showWelcome, setShowWelcome] = useState(false);

  useEffect(() => {
    const isWelcome = searchParams?.get('welcome') === 'true';
    if (!isWelcome) return;
    try {
      const dismissed = localStorage.getItem('courtcraft_welcome_dismissed');
      if (!dismissed) {
        setShowWelcome(true);
      }
    } catch {
      // localStorage may not be available
    }
  }, [searchParams]);

  const handleCloseWelcome = () => {
    setShowWelcome(false);
    try {
      localStorage.setItem('courtcraft_welcome_dismissed', 'true');
    } catch {
      // ignore
    }
  };

  return (
    <JurisdictionProvider>
      <ActiveCaseProvider>
        <DashboardIntegrationProvider>
          <DrawerProvider>
            <div className="dashboard-shell">
              <McKenzieFriendBanner />
              <div className="dash-layout">
                <DashboardSidebar />
                <div className="dash-main">
                  <header className="dash-topbar">
                    <GlobalSearchBar />
                  </header>
                  {children}
                </div>
              </div>
              <MobileBottomNav />
              <DrawerEngine renderContent={renderDrawerContent ?? ((id) => <ToolRenderer toolId={id} />)} />
              {showWelcome && <WelcomeModal onClose={handleCloseWelcome} />}
            </div>
          </DrawerProvider>
        </DashboardIntegrationProvider>
      </ActiveCaseProvider>
    </JurisdictionProvider>
  );
}

export default function DashboardShell({ children, renderDrawerContent }: DashboardShellProps) {
  return (
    <Suspense fallback={
      <JurisdictionProvider>
        <ActiveCaseProvider>
          <DashboardIntegrationProvider>
            <DrawerProvider>
              <div className="dashboard-shell">
                <McKenzieFriendBanner />
                <div className="dash-layout">
                  <DashboardSidebar />
                  <div className="dash-main">
                    <header className="dash-topbar">
                      <GlobalSearchBar />
                    </header>
                    {children}
                  </div>
                </div>
                <DrawerEngine renderContent={renderDrawerContent ?? ((id) => <ToolRenderer toolId={id} />)} />
              </div>
            </DrawerProvider>
          </DashboardIntegrationProvider>
        </ActiveCaseProvider>
      </JurisdictionProvider>
    }>
      <DashboardShellInner renderDrawerContent={renderDrawerContent}>
        {children}
      </DashboardShellInner>
    </Suspense>
  );
}
