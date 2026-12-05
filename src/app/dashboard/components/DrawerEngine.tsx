'use client';

import React, { useEffect, useRef, useCallback, useState } from 'react';
import { useDrawer } from '../contexts/DrawerContext';

interface DrawerEngineProps {
  /** Content rendered inside the drawer panel */
  children?: React.ReactNode;
  /**
   * Optional render-prop pattern — receives the active drawer id so callers
   * can switch which tool component to render.
   */
  renderContent?: (drawerId: string) => React.ReactNode;
  /** Width of the drawer panel. Defaults to 560px. */
  width?: number | string;
}

/**
 * DrawerEngine
 * ─────────────
 * A single, reusable slide-out drawer that every dashboard tool lives inside.
 *
 * Features:
 * - Smooth slide-in / slide-out from the right (CSS transform + opacity)
 * - On mobile: bottom-sheet pattern — slides up from bottom with drag handle
 * - Semi-transparent overlay that closes the drawer on click
 * - Keyboard: Escape closes the drawer
 * - Focus trap: first focusable element inside receives focus on open
 * - Context preservation: dashboard content stays mounted behind the overlay
 * - Scroll lock on <body> while drawer is open
 * - Accessible: role="dialog", aria-modal, aria-labelledby
 */
export default function DrawerEngine({ children, renderContent, width = 560 }: DrawerEngineProps) {
  const { activeDrawer, isOpen, closeDrawer } = useDrawer();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [isMobile, setIsMobile] = useState(false);

  // Detect mobile on mount and resize
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth <= 640);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // ── Keyboard handler ──────────────────────────────────────────────────────
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeDrawer();
      }
      // Basic focus trap
      if (e.key === 'Tab' && panelRef.current) {
        const focusable = panelRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabIndex="-1"])'
        );
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        }
      }
    },
    [isOpen, closeDrawer]
  );

  // ── Effects ───────────────────────────────────────────────────────────────
  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  // Scroll lock
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  // Focus management — move focus into panel when it opens
  useEffect(() => {
    if (isOpen && panelRef.current) {
      // Small delay to let the animation start before stealing focus
      const t = setTimeout(() => {
        closeButtonRef.current?.focus();
      }, 80);
      return () => clearTimeout(t);
    }
  }, [isOpen]);

  // Don't render anything if there's no active drawer config
  if (!activeDrawer) return null;

  const panelWidth = typeof width === 'number' ? `${width}px` : width;
  const isAiAgent = activeDrawer.id === 'ai-agent';
  const fullScreenClass = isMobile && isAiAgent ? ' ai-agent-fullscreen-drawer' : '';

  return (
    <>
      {/* ── Overlay ── */}
      <div
        className="drawer-overlay"
        data-open={isOpen}
        aria-hidden="true"
        onClick={closeDrawer}
      />

      {/* ── Drawer Panel ── */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        className={`drawer-panel${fullScreenClass}`}
        data-open={isOpen}
        style={isMobile ? undefined : { width: panelWidth, maxWidth: '100vw' }}
      >
        {/* ── Mobile drag handle ── */}
        {isMobile && (
          <div
            aria-hidden="true"
            style={{
              display: 'flex',
              justifyContent: 'center',
              paddingTop: '10px',
              paddingBottom: '2px',
              flexShrink: 0,
            }}
          >
            <div
              style={{
                width: '36px',
                height: '4px',
                borderRadius: '2px',
                background: 'rgba(26, 53, 96, 0.15)',
              }}
            />
          </div>
        )}

        {/* ── Header ── */}
        <div className="drawer-header">
          <div className="drawer-header-left">
            {activeDrawer.icon && (
              <div className="drawer-header-icon">{activeDrawer.icon}</div>
            )}
            <div className="drawer-header-text">
              <h2 id="drawer-title" className="drawer-title">
                {activeDrawer.title}
              </h2>
              {activeDrawer.subtitle && (
                <p className="drawer-subtitle">{activeDrawer.subtitle}</p>
              )}
            </div>
          </div>

          <button
            ref={closeButtonRef}
            className="drawer-close-btn"
            onClick={closeDrawer}
            aria-label="Close drawer"
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
              <path
                d="M13.5 4.5L4.5 13.5M4.5 4.5L13.5 13.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        {/* ── Divider ── */}
        <div className="drawer-divider" />

        {/* ── Body ── */}
        <div className="drawer-body">
          {renderContent
            ? renderContent(activeDrawer.id as string)
            : children}
        </div>
      </div>
    </>
  );
}
