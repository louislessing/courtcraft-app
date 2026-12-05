'use client';

import React from 'react';
import Link from 'next/link';

const badges = [
  {
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <polyline points="9 12 11 14 15 10" />
      </svg>
    ),
    label: 'GDPR Compliant',
    sub: 'UK & EU Data Protection',
    color: '#22c55e',
    href: '/privacy',
  },
  {
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
    ),
    label: 'End-to-End Encrypted',
    sub: 'Your data stays private',
    color: '#3a74c8',
    href: '/privacy',
  },
  {
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="8" x2="12" y2="12" />
        <line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>
    ),
    label: 'AI Transparency',
    sub: 'Clear AI limitations disclosed',
    color: '#c9a84c',
    href: '/disclaimer',
  },
  {
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
    label: 'Human Oversight',
    sub: 'McKenzie Friend backup available',
    color: '#a78bfa',
    href: '/mckenzie-friend',
  },
];

interface ComplianceTrustBadgeProps {
  variant?: 'homepage' | 'footer';
}

const ComplianceTrustBadge: React.FC<ComplianceTrustBadgeProps> = ({ variant = 'homepage' }) => {
  if (variant === 'footer') {
    return (
      <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '20px', marginTop: '4px' }}>
        <p style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.3)', marginBottom: '10px', textAlign: 'center' }}>
          Compliance &amp; Trust
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center' }}>
          {badges.map((badge) => (
            <Link
              key={badge.label}
              href={badge.href}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 10px',
                borderRadius: '20px',
                border: `1px solid ${badge.color}33`,
                background: `${badge.color}11`,
                textDecoration: 'none',
                transition: 'all 0.15s',
              }}
            >
              <span style={{ color: badge.color, display: 'flex', alignItems: 'center', flexShrink: 0 }}>{badge.icon}</span>
              <span style={{ fontSize: '11px', fontWeight: 600, color: 'rgba(255,255,255,0.65)', whiteSpace: 'nowrap' }}>{badge.label}</span>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  return (
    <section className="py-8 sm:py-10 px-4 sm:px-6 bg-white" id="compliance-trust">
      <div className="max-w-4xl mx-auto">
        <div
          style={{
            background: 'linear-gradient(135deg, #0f1f3d 0%, #1a3560 100%)',
            border: '1px solid rgba(201,168,76,0.2)',
            borderRadius: '16px',
            padding: '20px 24px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#c9a84c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#c9a84c' }}>
              Compliance &amp; Trust Standards
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
            {badges.map((badge) => (
              <Link
                key={badge.label}
                href={badge.href}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '10px',
                  padding: '12px',
                  borderRadius: '10px',
                  border: `1px solid ${badge.color}33`,
                  background: `${badge.color}0d`,
                  textDecoration: 'none',
                  transition: 'all 0.15s',
                }}
              >
                <span style={{ color: badge.color, display: 'flex', alignItems: 'center', flexShrink: 0, marginTop: '1px' }}>{badge.icon}</span>
                <div>
                  <p style={{ fontSize: '12px', fontWeight: 700, color: 'rgba(255,255,255,0.85)', marginBottom: '2px' }}>{badge.label}</p>
                  <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.45)', lineHeight: 1.3 }}>{badge.sub}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default ComplianceTrustBadge;
