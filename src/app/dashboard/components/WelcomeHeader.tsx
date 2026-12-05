'use client';

import React, { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import JurisdictionSelector from '@/components/JurisdictionSelector';

interface WelcomeHeaderProps {
  userName: string;
  loading?: boolean;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getFormattedDate(): string {
  return new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default function WelcomeHeader({ userName, loading }: WelcomeHeaderProps) {
  const [greeting, setGreeting] = useState('');
  const [dateStr, setDateStr] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const router = useRouter();

  useEffect(() => {
    setGreeting(getGreeting());
    setDateStr(getFormattedDate());
  }, []);

  const firstName = userName?.split(' ')[0] ?? '';

  const handleSignOut = async () => {
    setSigningOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/sign-in');
  };

  return (
    <div className="dash-welcome-header">
      <div className="dash-welcome-inner">
        <div className="dash-welcome-text">
          <p className="dash-label" style={{ color: 'var(--gold-600)', marginBottom: '6px' }}>
            {dateStr}
          </p>
          {loading ? (
            <div className="dash-skeleton" style={{ width: '320px', height: '44px', borderRadius: '8px' }} />
          ) : (
            <h1 className="dash-heading dash-heading--xl">
              {greeting}{firstName ? `, ${firstName}` : ''}.
            </h1>
          )}
          <p className="dash-body" style={{ marginTop: '8px', color: 'rgba(26, 53, 96, 0.55)' }}>
            Here&apos;s your case overview for today.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {/* Jurisdiction Selector */}
          <div className="hidden sm:block">
            <JurisdictionSelectorWrapper />
          </div>
          <div className="dash-welcome-badge">
            <span className="badge badge-gold">
              <span style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                background: 'var(--gold-500)',
                display: 'inline-block',
                animation: 'pulse-gold 2s infinite',
              }} />
              CourtCraft Active
            </span>
          </div>
          <button
            onClick={handleSignOut}
            disabled={signingOut}
            style={{
              fontSize: '13px',
              fontWeight: 500,
              color: 'rgba(26, 53, 96, 0.6)',
              background: 'transparent',
              border: '1px solid rgba(26, 53, 96, 0.2)',
              borderRadius: '20px',
              padding: '5px 14px',
              cursor: signingOut ? 'not-allowed' : 'pointer',
              transition: 'all 0.2s',
              whiteSpace: 'nowrap',
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLButtonElement).style.color = '#1a3560';
              (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(26, 53, 96, 0.2)';
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLButtonElement).style.color = 'rgba(26, 53, 96, 0.6)';
              (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(26, 53, 96, 0.2)';
            }}
          >
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </div>
      {/* Mobile jurisdiction selector */}
      <div className="sm:hidden px-4 pb-3">
        <JurisdictionSelectorWrapper mobile />
      </div>
      <div className="dash-welcome-divider" />
    </div>
  );
}

// Wrapper to adapt JurisdictionSelector styling for the light dashboard header
function JurisdictionSelectorWrapper({ mobile }: { mobile?: boolean }) {
  return (
    <div className={mobile ? 'w-full' : ''}>
      <style>{`
        .jurisdiction-light-wrapper button {
          background: rgba(26, 53, 96, 0.06) !important;
          border-color: rgba(26, 53, 96, 0.18) !important;
          color: rgba(26, 53, 96, 0.75) !important;
        }
        .jurisdiction-light-wrapper button:hover {
          border-color: rgba(212, 160, 23, 0.5) !important;
          color: rgba(26, 53, 96, 0.95) !important;
        }
      `}</style>
      <div className={`jurisdiction-light-wrapper ${mobile ? 'w-full' : ''}`}>
        <JurisdictionSelector compact={!mobile} showLabel className={mobile ? 'w-full' : ''} />
      </div>
    </div>
  );
}
