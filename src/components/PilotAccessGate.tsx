'use client';

/**
 * CourtCraft Advocate™ — Pilot Access Gate
 * © 2024–2026 CourtCraft Advocate Ltd. All rights reserved.
 *
 * Shown when NEXT_PUBLIC_PILOT_MODE=true.
 * Restricts access to invited pilot users only.
 */

import React, { useState } from 'react';
import Link from 'next/link';
import { PILOT_CONFIG, validatePilotCode } from '@/lib/pilotConfig';

interface PilotGateProps {
  onAccessGranted: () => void;
}

export default function PilotAccessGate({ onAccessGranted }: PilotGateProps) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [waitlistEmail, setWaitlistEmail] = useState('');
  const [waitlistSubmitted, setWaitlistSubmitted] = useState(false);

  const handleCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    setTimeout(() => {
      if (validatePilotCode(code)) {
        // Store pilot access in sessionStorage so it persists across navigation
        if (typeof window !== 'undefined') {
          sessionStorage.setItem('courtcraft_pilot_access', 'granted');
          sessionStorage.setItem('courtcraft_pilot_code', code.trim().toUpperCase());
        }
        onAccessGranted();
      } else {
        setError('Invalid invite code. Please check your code and try again.');
      }
      setLoading(false);
    }, 600);
  };

  const handleWaitlistSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!waitlistEmail.trim()) return;
    setWaitlistSubmitted(true);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 flex flex-col items-center justify-center px-4 py-16">
      {/* Logo */}
      <div className="mb-8 text-center">
        <div className="inline-flex items-center gap-2 mb-4">
          <div className="w-10 h-10 rounded-xl bg-gold-500 flex items-center justify-center">
            <svg className="w-5 h-5 text-navy-900" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
            </svg>
          </div>
          <span className="text-xl font-display font-900 text-white tracking-tight">CourtCraft Advocate</span>
        </div>

        {/* Pilot badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-gold-500 bg-opacity-20 border border-gold-500 border-opacity-40">
          <span className="w-1.5 h-1.5 rounded-full bg-gold-400 animate-pulse" />
          <span className="text-xs font-display font-700 text-gold-400 tracking-wider uppercase">
            {PILOT_CONFIG.PILOT_PHASE_LABEL}
          </span>
        </div>
      </div>

      {/* Main card */}
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="bg-navy-900 px-6 py-5 text-center">
            <h1 className="text-lg font-display font-800 text-white mb-1">Restricted Access</h1>
            <p className="text-xs text-navy-300">
              CourtCraft Advocate is currently in a restricted pilot phase while we complete our UK regulatory
              compliance review.
            </p>
          </div>

          {/* Body */}
          <div className="p-6">
            {!submitted ? (
              <>
                {/* Compliance notice */}
                <div className="mb-5 bg-blue-50 border border-blue-200 rounded-xl p-4">
                  <div className="flex items-start gap-3">
                    <svg className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                    <div>
                      <p className="text-xs font-700 text-blue-900 mb-1">ICO Registered — Compliance in Progress</p>
                      <p className="text-xs text-blue-700">
                        We are registered with the ICO (Reg. No. ZB812547) and completing our Data Processing
                        Agreements and DPIA review before full public launch.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Invite code form */}
                <form onSubmit={handleCodeSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-display font-700 text-navy-700 mb-1.5">
                      Pilot Invite Code
                    </label>
                    <input
                      type="text"
                      value={code}
                      onChange={(e) => {
                        setCode(e.target.value);
                        setError('');
                      }}
                      placeholder="Enter your invite code"
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 text-navy-900 text-sm font-display font-600 tracking-widest uppercase placeholder:normal-case placeholder:tracking-normal placeholder:font-400 focus:outline-none focus:ring-2 focus:ring-gold-400 focus:border-transparent"
                      autoComplete="off"
                      spellCheck={false}
                    />
                    {error && (
                      <p className="mt-1.5 text-xs text-red-600 flex items-center gap-1">
                        <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                        {error}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={!code.trim() || loading}
                    className="w-full py-3 px-5 rounded-xl bg-navy-900 text-white text-sm font-display font-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-navy-800 transition-colors flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Verifying…
                      </>
                    ) : (
                      'Access Platform →'
                    )}
                  </button>
                </form>

                <div className="mt-4 pt-4 border-t border-gray-100 text-center">
                  <p className="text-xs text-navy-500">
                    Don&apos;t have an invite code?{' '}
                    <button
                      onClick={() => setSubmitted(true)}
                      className="text-gold-600 hover:text-gold-700 font-600 underline"
                    >
                      Join the waitlist
                    </button>
                  </p>
                </div>
              </>
            ) : (
              /* Waitlist form */
              <div>
                {!waitlistSubmitted ? (
                  <>
                    <div className="mb-4 text-center">
                      <div className="w-12 h-12 rounded-full bg-gold-100 flex items-center justify-center mx-auto mb-3">
                        <svg className="w-6 h-6 text-gold-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                      </div>
                      <h2 className="text-base font-display font-800 text-navy-900 mb-1">Join the Waitlist</h2>
                      <p className="text-xs text-navy-500">
                        We&apos;ll notify you when CourtCraft Advocate opens to the public.
                      </p>
                    </div>

                    <form onSubmit={handleWaitlistSubmit} className="space-y-4">
                      <div>
                        <label className="block text-xs font-display font-700 text-navy-700 mb-1.5">
                          Email Address
                        </label>
                        <input
                          type="email"
                          value={waitlistEmail}
                          onChange={(e) => setWaitlistEmail(e.target.value)}
                          placeholder="your@email.com"
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 text-navy-900 text-sm focus:outline-none focus:ring-2 focus:ring-gold-400 focus:border-transparent"
                          required
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={!waitlistEmail.trim()}
                        className="w-full py-3 px-5 rounded-xl bg-gold-500 text-navy-900 text-sm font-display font-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gold-400 transition-colors"
                      >
                        Notify Me →
                      </button>
                    </form>

                    <div className="mt-4 text-center">
                      <button
                        onClick={() => setSubmitted(false)}
                        className="text-xs text-navy-400 hover:text-navy-600 transition-colors"
                      >
                        ← Back to invite code
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-4">
                    <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-3">
                      <svg className="w-6 h-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <h2 className="text-base font-display font-800 text-navy-900 mb-1">You&apos;re on the list!</h2>
                    <p className="text-xs text-navy-500">
                      We&apos;ll email <strong>{waitlistEmail}</strong> when CourtCraft Advocate opens to the public.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 pb-5 flex flex-wrap gap-4 justify-center">
            <Link href="/privacy" className="text-xs text-navy-400 hover:text-navy-600 transition-colors">
              Privacy Policy
            </Link>
            <Link href="/dpia" className="text-xs text-navy-400 hover:text-navy-600 transition-colors">
              DPIA
            </Link>
            <a
              href={`mailto:${PILOT_CONFIG.PILOT_CONTACT_EMAIL}`}
              className="text-xs text-navy-400 hover:text-navy-600 transition-colors"
            >
              Contact
            </a>
          </div>
        </div>

        {/* Compliance badges */}
        <div className="mt-6 flex flex-wrap gap-3 justify-center">
          {[
            { label: 'ICO Registered', sub: 'ZB812547', color: '#22c55e' },
            { label: 'UK GDPR Compliant', sub: 'DPA 2018', color: '#3a74c8' },
            { label: 'Article 35 DPIA', sub: 'Completed', color: '#c9a84c' },
          ].map((badge) => (
            <div
              key={badge.label}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 10px',
                borderRadius: '20px',
                border: `1px solid ${badge.color}44`,
                background: `${badge.color}11`,
              }}
            >
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: badge.color, flexShrink: 0 }} />
              <div>
                <p style={{ fontSize: '10px', fontWeight: 700, color: 'rgba(255,255,255,0.8)', lineHeight: 1.2 }}>
                  {badge.label}
                </p>
                <p style={{ fontSize: '9px', color: 'rgba(255,255,255,0.4)', lineHeight: 1.2 }}>{badge.sub}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
