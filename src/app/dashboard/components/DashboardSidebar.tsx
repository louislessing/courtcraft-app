'use client';

/**
 * DashboardSidebar — persistent left navigation for the dashboard.
 *
 * Lists every tool grouped by section. Clicking an item opens the matching
 * slide-out drawer via DrawerContext, so all tool functionality is reused.
 * - Desktop: fixed sidebar, collapsible to an icon rail.
 * - Mobile: off-canvas panel toggled by a hamburger button, with backdrop.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useDashboardIntegration } from '@/contexts/DashboardIntegrationContext';
import { useAuth } from '@/contexts/AuthContext';
import { TOOL_SECTIONS, SECTION_COLORS } from '../toolSections';

export default function DashboardSidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const { badgeCounts } = useDashboardIntegration();
  const { signOut } = useAuth();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth <= 900);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // Close the mobile panel on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const handleSelect = useCallback(
    (toolId: string) => {
      router.push(`/dashboard/${toolId}`);
      setMobileOpen(false);
    },
    [router]
  );

  const handleDashboardHome = useCallback(() => {
    router.push('/dashboard');
    setMobileOpen(false);
  }, [router]);

  const handleLogout = useCallback(async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await signOut();
    } catch {
      // ignore — we navigate away regardless
    } finally {
      router.replace('/sign-in');
    }
  }, [loggingOut, signOut, router]);

  const railCollapsed = collapsed && !isMobile;
  const onDashboardHome = pathname === '/dashboard';

  return (
    <>
      {/* Mobile hamburger toggle */}
      <button
        type="button"
        className="dash-sidebar-mobile-toggle"
        aria-label="Open navigation menu"
        aria-expanded={mobileOpen}
        onClick={() => setMobileOpen(true)}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
        </svg>
        <span>Menu</span>
      </button>

      {/* Mobile backdrop */}
      {isMobile && mobileOpen && (
        <div className="dash-sidebar-backdrop" aria-hidden="true" onClick={() => setMobileOpen(false)} />
      )}

      <aside
        className="dash-sidebar"
        data-collapsed={railCollapsed}
        data-mobile-open={isMobile ? mobileOpen : undefined}
        aria-label="Dashboard navigation"
      >
        {/* Brand / header */}
        <div className="dash-sidebar-head">
          <div className="dash-sidebar-brand">
            <span className="dash-sidebar-brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3 2 9l10 6 10-6-10-6z" /><path d="M2 15l10 6 10-6" />
              </svg>
            </span>
            {!railCollapsed && (
              <span className="dash-sidebar-brand-text">
                <strong>CourtCraft</strong>
                <small>Advocate</small>
              </span>
            )}
          </div>

          {/* Desktop collapse toggle */}
          {!isMobile && (
            <button
              type="button"
              className="dash-sidebar-collapse"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              onClick={() => setCollapsed((c) => !c)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
                style={{ transform: collapsed ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>
          )}

          {/* Mobile close */}
          {isMobile && (
            <button
              type="button"
              className="dash-sidebar-collapse"
              aria-label="Close navigation menu"
              onClick={() => setMobileOpen(false)}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          )}
        </div>

        {/* Nav */}
        <nav className="dash-sidebar-nav">
          {/* Dashboard home — quick return to the overview */}
          <ul className="dash-sidebar-list">
            <li>
              <button
                type="button"
                className={`dash-sidebar-item${onDashboardHome ? ' dash-sidebar-item--active' : ''}`}
                style={{ ['--item-accent' as string]: '#c9a84c' }}
                onClick={handleDashboardHome}
                aria-current={onDashboardHome ? 'page' : undefined}
                title={railCollapsed ? 'Dashboard' : undefined}
              >
                <span className="dash-sidebar-item-icon" style={{ color: '#c9a84c' }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" />
                    <rect x="14" y="14" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" />
                  </svg>
                </span>
                {!railCollapsed && <span className="dash-sidebar-item-label">Dashboard</span>}
              </button>
            </li>
          </ul>

          {TOOL_SECTIONS.map((section) => {
            const colors = SECTION_COLORS[section.id] ?? SECTION_COLORS['ai-legal-team'];
            return (
              <div key={section.id} className="dash-sidebar-group">
                {!railCollapsed && (
                  <p className="dash-sidebar-group-label" style={{ color: colors.icon }}>
                    {section.heading}
                  </p>
                )}
                <ul className="dash-sidebar-list">
                  {section.tools.map((tool) => {
                    const toolId = tool.id as string;
                    const active = pathname === `/dashboard/${toolId}`;
                    const alertCount = badgeCounts[toolId] || 0;
                    return (
                      <li key={toolId}>
                        <button
                          type="button"
                          className={`dash-sidebar-item${active ? ' dash-sidebar-item--active' : ''}`}
                          style={{ ['--item-accent' as string]: colors.icon }}
                          onClick={() => handleSelect(toolId)}
                          aria-current={active ? 'page' : undefined}
                          title={railCollapsed ? tool.title : undefined}
                        >
                          <span className="dash-sidebar-item-icon" style={{ color: colors.icon }}>
                            {tool.icon}
                            {alertCount > 0 && (
                              <span className="dash-sidebar-item-badge" aria-label={`${alertCount} alert${alertCount !== 1 ? 's' : ''}`}>
                                {alertCount > 9 ? '9+' : alertCount}
                              </span>
                            )}
                          </span>
                          {!railCollapsed && <span className="dash-sidebar-item-label">{tool.title}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        {/* Footer — logout */}
        <div className="dash-sidebar-foot">
          <button
            type="button"
            className="dash-sidebar-logout"
            onClick={handleLogout}
            disabled={loggingOut}
            title={railCollapsed ? 'Log out' : undefined}
          >
            <span className="dash-sidebar-item-icon" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </span>
            {!railCollapsed && <span>{loggingOut ? 'Logging out…' : 'Log Out'}</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
