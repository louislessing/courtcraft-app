'use client';

/**
 * CourtCraft Advocate™ — DASH Crisis Modal
 * © 2024–2026 CourtCraft Advocate Ltd. All rights reserved.
 *
 * NON-DISMISSIBLE crisis escalation modal for CRITICAL-tier DASH triggers.
 * This modal CANNOT be closed by clicking outside, pressing Escape, or any
 * other dismissal mechanism. The user MUST click "I have noted these resources"
 * before the modal closes.
 *
 * Regulatory basis: SafeLives DASH Risk Checklist; PD12J 2026 (holistic
 * assessment of domestic abuse allegations); DASH (2009, updated 2021).
 */

import React, { useEffect, useRef } from 'react';

export interface DashCrisisResource {
  name: string;
  phone?: string;
  text?: string;
  url?: string;
  available: string;
}

interface DashCrisisModalProps {
  isOpen: boolean;
  onAcknowledge: () => void;
  resources: DashCrisisResource[];
}

export default function DashCrisisModal({ isOpen, onAcknowledge, resources }: DashCrisisModalProps) {
  const acknowledgeButtonRef = useRef<HTMLButtonElement>(null);

  // Prevent all keyboard dismissal (Escape key)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);
    // Focus the acknowledge button for accessibility
    acknowledgeButtonRef.current?.focus();

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen]);

  // Prevent body scroll while modal is open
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

  if (!isOpen) return null;

  return (
    // Backdrop — pointer-events-none on click to prevent dismissal
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="dash-crisis-title"
      aria-describedby="dash-crisis-desc"
      // Intentionally NOT calling onAcknowledge on backdrop click
      onClick={(e) => e.stopPropagation()}
    >
      {/* Dark overlay — non-interactive */}
      <div className="absolute inset-0 bg-black/80" aria-hidden="true" />

      {/* Modal panel */}
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Red header bar */}
        <div className="bg-red-600 px-6 py-5 flex-shrink-0">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
              <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
              </svg>
            </div>
            <div>
              <h2 id="dash-crisis-title" className="text-white font-display font-800 text-lg leading-tight">
                Immediate Safety Concern
              </h2>
              <p className="text-red-100 text-sm mt-0.5">
                Your safety is the absolute priority right now
              </p>
            </div>
          </div>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          <div id="dash-crisis-desc">
            <p className="text-gray-800 text-sm leading-relaxed font-600">
              If you are in immediate danger, call <span className="text-red-600 font-800">999</span> now.
            </p>
            <p className="text-gray-600 text-sm leading-relaxed mt-2">
              If you cannot speak when you call 999, press <strong>55</strong> when prompted — this activates the Silent Solution.
            </p>
            <p className="text-gray-600 text-sm leading-relaxed mt-2">
              Please review the specialist support services below. They are free, confidential, and available 24/7.
              Once you are safe, CourtCraft can help you with the legal steps to protect yourself and your children.
            </p>
          </div>

          {/* Non-dismissible notice */}
          <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200">
            <svg className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-amber-800 text-xs leading-relaxed">
              <strong>This notice cannot be dismissed.</strong> Please read the resources below and click the button at the bottom to confirm you have seen them.
            </p>
          </div>

          {/* Emergency resources list */}
          <div className="space-y-3">
            <p className="text-xs font-700 text-gray-500 uppercase tracking-wider">Specialist Support Services</p>
            {resources.map((resource, idx) => (
              <div key={idx} className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                <p className="font-700 text-sm text-gray-900 mb-1">{resource.name}</p>
                <div className="space-y-1">
                  {resource.phone && (
                    <div className="flex items-center gap-2">
                      <svg className="w-3.5 h-3.5 text-red-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z" />
                      </svg>
                      <a
                        href={`tel:${resource.phone.replace(/\s/g, '')}`}
                        className="text-sm font-700 text-red-600 hover:text-red-700 underline"
                      >
                        {resource.phone}
                      </a>
                    </div>
                  )}
                  {resource.text && (
                    <p className="text-xs text-gray-600">📱 Text: {resource.text}</p>
                  )}
                  {resource.url && (
                    <a
                      href={resource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-blue-600 hover:text-blue-700 underline block"
                    >
                      {resource.url}
                    </a>
                  )}
                  <p className="text-xs text-gray-500 italic">{resource.available}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Sticky acknowledge footer */}
        <div className="flex-shrink-0 px-6 py-4 border-t border-gray-200 bg-white">
          <button
            ref={acknowledgeButtonRef}
            type="button"
            onClick={onAcknowledge}
            className="w-full py-3 px-6 rounded-xl bg-red-600 hover:bg-red-700 text-white font-700 text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
          >
            I have noted these resources — continue
          </button>
          <p className="text-center text-xs text-gray-400 mt-2">
            Your safety comes first. These services are free and confidential.
          </p>
        </div>
      </div>
    </div>
  );
}
