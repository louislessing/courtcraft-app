'use client';

import React, { createContext, useContext, useState, useCallback, useRef } from 'react';

export type DrawerId =
  | 'ai-agent' |'case-management' |'document-builder' |'secure-vault' |'finance-tracker' |'court-filing' |'communications' |'case-insights' |'scheduler'
  | 'gdpr' | 'document-investigator' | 'court-report-builder' | 'navigation-expert' | 'insight-scheduler' | 'live-chat' | 'document-uploader'
  | 'outcome-tracker' | 'hearing-prep-checklist' | 'chronological-timeline-builder'
  | null;

export interface DrawerConfig {
  id: DrawerId;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  /** Any data payload the opener wants to pass into the drawer */
  payload?: Record<string, unknown>;
}

interface DrawerContextValue {
  /** Currently open drawer config, or null if closed */
  activeDrawer: DrawerConfig | null;
  /** Whether the drawer is in its open state (controls animation) */
  isOpen: boolean;
  /** Open a drawer by config */
  openDrawer: (config: DrawerConfig) => void;
  /** Close the currently open drawer */
  closeDrawer: () => void;
  /** Toggle a drawer — opens if different from current, closes if same */
  toggleDrawer: (config: DrawerConfig) => void;
}

const DrawerContext = createContext<DrawerContextValue | null>(null);

export function DrawerProvider({ children }: { children: React.ReactNode }) {
  const [activeDrawer, setActiveDrawer] = useState<DrawerConfig | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  // Preserve the last config during close animation so content doesn't vanish mid-slide
  const lastConfig = useRef<DrawerConfig | null>(null);

  const openDrawer = useCallback((config: DrawerConfig) => {
    lastConfig.current = config;
    setActiveDrawer(config);
    setIsOpen(true);
  }, []);

  const closeDrawer = useCallback(() => {
    setIsOpen(false);
    // Keep activeDrawer populated during the exit animation (300ms), then clear
    setTimeout(() => {
      setActiveDrawer(null);
      lastConfig.current = null;
    }, 320);
  }, []);

  const toggleDrawer = useCallback(
    (config: DrawerConfig) => {
      if (isOpen && activeDrawer?.id === config.id) {
        closeDrawer();
      } else {
        openDrawer(config);
      }
    },
    [isOpen, activeDrawer, openDrawer, closeDrawer]
  );

  return (
    <DrawerContext.Provider value={{ activeDrawer, isOpen, openDrawer, closeDrawer, toggleDrawer }}>
      {children}
    </DrawerContext.Provider>
  );
}

export function useDrawer(): DrawerContextValue {
  const ctx = useContext(DrawerContext);
  if (!ctx) throw new Error('useDrawer must be used inside <DrawerProvider>');
  return ctx;
}
