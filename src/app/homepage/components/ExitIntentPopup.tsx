'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
import Link from 'next/link';

export default function ExitIntentPopup() {
  const [isVisible, setIsVisible] = useState(false);
  const [hasShown, setHasShown] = useState(false);
  const triggered = useRef(false);

  const handleMouseLeave = useCallback(
    (e: MouseEvent) => {
      if (triggered.current || hasShown) return;
      if (e.clientY <= 10) {
        triggered.current = true;
        setHasShown(true);
        setIsVisible(true);
      }
    },
    [hasShown]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      document.addEventListener('mouseleave', handleMouseLeave);
    }, 3000);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [handleMouseLeave]);

  const handleClose = () => {
    setIsVisible(false);
  };

  if (!isVisible) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.65)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden"
        style={{ animation: 'exitPopupIn 0.35s cubic-bezier(0.34,1.56,0.64,1) both' }}
      >
        {/* Gold top bar */}
        <div className="h-1.5 w-full" style={{ background: 'linear-gradient(90deg, #C9A84C, #e8c96a, #C9A84C)' }} />

        {/* Header */}
        <div className="px-8 pt-7 pb-5" style={{ background: 'linear-gradient(135deg, #1a3560 0%, #234a85 100%)' }}>
          <button
            onClick={handleClose}
            aria-label="Close"
            className="absolute top-4 right-4 text-white/60 hover:text-white transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          <div className="flex items-center gap-3 mb-3">
            <span className="text-2xl">✋</span>
            <span
              className="text-xs font-bold tracking-widest uppercase"
              style={{ color: '#C9A84C' }}
            >
              Wait — Before You Go
            </span>
          </div>
          <h2 className="text-white text-xl font-bold leading-snug">
            Don&apos;t go unprepared — get court-ready with CourtCraft.
          </h2>
          <p className="text-white/70 text-sm mt-2 leading-relaxed">
            Access every CourtCraft tool — AI legal assistant, document builder, and McKenzie Friend support.
          </p>
        </div>

        {/* Body */}
        <div className="px-8 py-6">
          <div className="flex flex-col gap-3 mb-5">
            {[
              'Access to 18 AI tools',
              'Court-ready documents in minutes',
              'Cancel anytime',
            ].map((item) => (
              <div key={item} className="flex items-center gap-2.5">
                <div className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(201,168,76,0.15)' }}>
                  <svg className="w-2.5 h-2.5 text-gold-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <span className="text-sm text-navy-700">{item}</span>
              </div>
            ))}
          </div>

          <Link
            href="/register"
            onClick={handleClose}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-bold text-navy-900 transition-all hover:opacity-90"
            style={{ background: 'linear-gradient(135deg, #C9A84C, #D4B866)', boxShadow: '0 4px 14px rgba(201,168,76,0.35)' }}
          >
            Register Now →
          </Link>

        </div>
      </div>
    </div>
  );
}
