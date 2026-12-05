'use client';

import React from 'react';
import DashboardCard from './DashboardCard';
import { NextHearing } from '../hooks/useDashboardSummary';
import { formatDateFull } from '@/lib/dateUtils';

interface NextHearingCardProps {
  nextHearing: NextHearing | null;
  loading?: boolean;
  compact?: boolean;
}

function formatHearingDate(dateStr: string): string {
  return formatDateFull(dateStr);
}

function getDaysLabel(days: number): { text: string; variant: 'urgent' | 'soon' | 'normal' } {
  if (days < 0) return { text: 'Passed', variant: 'urgent' };
  if (days === 0) return { text: 'Today', variant: 'urgent' };
  if (days === 1) return { text: 'Tomorrow', variant: 'urgent' };
  if (days <= 7) return { text: `${days} days`, variant: 'soon' };
  return { text: `${days} days`, variant: 'normal' };
}

export default function NextHearingCard({ nextHearing, loading, compact }: NextHearingCardProps) {
  if (loading) {
    return (
      <DashboardCard variant="highlight" className="dash-next-hearing-card" style={compact ? { padding: '10px 14px' } : undefined}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div className="dash-skeleton" style={{ width: '100px', height: '11px', borderRadius: '4px' }} />
          <div className="dash-skeleton" style={{ width: '70%', height: compact ? '16px' : '28px', borderRadius: '6px' }} />
          <div className="dash-skeleton" style={{ width: '50%', height: '12px', borderRadius: '4px' }} />
        </div>
      </DashboardCard>
    );
  }

  if (!nextHearing) {
    return (
      <DashboardCard variant="flat" className="dash-next-hearing-card dash-next-hearing-card--empty" style={compact ? { padding: '10px 14px' } : undefined}>
        <div className="dash-next-hearing-empty" style={compact ? { gap: '8px' } : undefined}>
          <span style={{ fontSize: compact ? '18px' : '32px', opacity: 0.4 }}>📅</span>
          <div>
            <p className="dash-label" style={{ color: 'rgba(26, 53, 96, 0.45)', marginBottom: '2px', fontSize: compact ? '10px' : undefined }}>
              Next Hearing
            </p>
            <p className="dash-body" style={{ color: 'rgba(26, 53, 96, 0.60)', fontSize: compact ? '12px' : undefined }}>
              No upcoming court dates scheduled.
            </p>
            {!compact && (
              <p className="dash-body" style={{ color: 'rgba(26, 53, 96, 0.45)', fontSize: '12px', marginTop: '4px' }}>
                Add a court date in the Court Filing Tracker to see it here.
              </p>
            )}
          </div>
        </div>
      </DashboardCard>
    );
  }

  const { text: daysText, variant: daysVariant } = getDaysLabel(nextHearing.days_until);
  const countdownColor =
    daysVariant === 'urgent' ? 'var(--danger)' :
    daysVariant === 'soon' ? 'var(--warning)' :
    'var(--gold-600)';

  if (compact) {
    return (
      <DashboardCard variant="highlight" className="dash-next-hearing-card" style={{ padding: '10px 14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
          <div style={{ minWidth: 0 }}>
            <p style={{ fontSize: '10px', color: 'var(--gold-600)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '2px' }}>
              Next Hearing
            </p>
            <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--navy-800)', lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {nextHearing.event_title}
            </p>
            <p style={{ fontSize: '11px', color: 'rgba(26, 53, 96, 0.50)', marginTop: '2px' }}>
              {formatHearingDate(nextHearing.event_date)}
            </p>
          </div>
          <div style={{ textAlign: 'center', flexShrink: 0 }}>
            <p style={{ fontSize: '22px', fontWeight: 700, color: countdownColor, lineHeight: 1 }}>
              {nextHearing.days_until <= 0 ? (nextHearing.days_until === 0 ? '!' : '↩') : nextHearing.days_until}
            </p>
            <p style={{ fontSize: '10px', color: countdownColor, marginTop: '2px' }}>{daysText}</p>
          </div>
        </div>
      </DashboardCard>
    );
  }

  return (
    <DashboardCard variant="highlight" className="dash-next-hearing-card">
      <div className="dash-next-hearing-inner">
        <div className="dash-next-hearing-left">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <p className="dash-label" style={{ color: 'var(--gold-600)' }}>Next Hearing</p>
            {nextHearing.is_urgent && (
              <span className="badge badge-red" style={{ fontSize: '9px', padding: '2px 8px' }}>Urgent</span>
            )}
          </div>
          <h2 className="dash-heading" style={{ fontSize: '20px', lineHeight: '1.2', marginBottom: '8px' }}>
            {nextHearing.event_title}
          </h2>
          {nextHearing.case_title && (
            <p className="dash-body" style={{ color: 'rgba(26, 53, 96, 0.60)', fontSize: '13px', marginBottom: '6px' }}>
              {nextHearing.case_title}
            </p>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', marginTop: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '13px' }}>📅</span>
              <span className="dash-body" style={{ fontSize: '13px', color: 'var(--navy-800)' }}>
                {formatHearingDate(nextHearing.event_date)}
              </span>
            </div>
            {nextHearing.location && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '13px' }}>📍</span>
                <span className="dash-body" style={{ fontSize: '13px', color: 'var(--navy-800)' }}>
                  {nextHearing.location}
                </span>
              </div>
            )}
            {nextHearing.event_type && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '13px' }}>⚖️</span>
                <span className="dash-body" style={{ fontSize: '13px', color: 'var(--navy-800)' }}>
                  {nextHearing.event_type}
                </span>
              </div>
            )}
          </div>
        </div>
        <div className="dash-next-hearing-countdown">
          <p className="dash-value" style={{ color: countdownColor, fontSize: '42px', lineHeight: '1' }}>
            {nextHearing.days_until <= 0 ? (nextHearing.days_until === 0 ? '!' : '↩') : nextHearing.days_until}
          </p>
          <p className="dash-label" style={{ color: countdownColor, marginTop: '4px' }}>
            {daysText}
          </p>
          <p className="dash-body" style={{ color: 'rgba(26, 53, 96, 0.45)', fontSize: '11px', marginTop: '2px' }}>
            {nextHearing.days_until > 0 ? 'until hearing' : ''}
          </p>
        </div>
      </div>
    </DashboardCard>
  );
}
