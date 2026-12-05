'use client';

import React from 'react';
import DashboardCard from './DashboardCard';

interface KeyMetricsProps {
  activeCasesCount: number;
  upcomingHearingsCount: number;
  documentsCount: number;
  vaultFilesCount: number;
  loading?: boolean;
  compact?: boolean;
}

interface MetricItem {
  label: string;
  value: number;
  icon: string;
  accent: string;
  description: string;
}

export default function KeyMetrics({
  activeCasesCount,
  upcomingHearingsCount,
  documentsCount,
  vaultFilesCount,
  loading,
  compact,
}: KeyMetricsProps) {
  const metrics: MetricItem[] = [
    {
      label: 'Active Cases',
      value: activeCasesCount,
      icon: '⚖️',
      accent: 'var(--gold-500)',
      description: 'Cases in progress',
    },
    {
      label: 'Upcoming Hearings',
      value: upcomingHearingsCount,
      icon: '📅',
      accent: '#3a74c8',
      description: 'Scheduled court dates',
    },
    {
      label: 'Documents',
      value: documentsCount,
      icon: '📄',
      accent: '#22c55e',
      description: 'Drafted & submitted',
    },
    {
      label: 'Vault Files',
      value: vaultFilesCount,
      icon: '🔒',
      accent: '#a78bfa',
      description: 'Secure evidence store',
    },
  ];

  if (compact) {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }} className="sm:grid-cols-4" >
        {metrics.map((metric) => (
          <DashboardCard key={metric.label} variant="metric" className="dash-metric-card" style={{ padding: '10px 12px', borderTop: `3px solid ${metric.accent}` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '14px' }}>{metric.icon}</span>
              <div style={{ minWidth: 0 }}>
                <p style={{ fontSize: '10px', color: 'rgba(26, 53, 96, 0.50)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '1px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {metric.label}
                </p>
                {loading ? (
                  <div className="dash-skeleton" style={{ width: '28px', height: '18px', borderRadius: '4px' }} />
                ) : (
                  <p style={{ fontSize: '18px', fontWeight: 700, color: metric.accent, lineHeight: 1 }}>
                    {metric.value}
                  </p>
                )}
              </div>
            </div>
            <div
              className="dash-metric-accent-bar"
              style={{ background: `linear-gradient(90deg, ${metric.accent}, transparent)` }}
            />
          </DashboardCard>
        ))}
      </div>
    );
  }

  return (
    <div className="dash-metrics-grid">
      {metrics.map((metric) => (
        <DashboardCard key={metric.label} variant="metric" className="dash-metric-card" style={{ borderTop: `3px solid ${metric.accent}` }}>
          <div className="dash-metric-icon-wrap" style={{ background: `${metric.accent}22`, boxShadow: `0 2px 8px ${metric.accent}30` }}>
            <span style={{ fontSize: '20px' }}>{metric.icon}</span>
          </div>
          <div className="dash-metric-content">
            <p className="dash-label" style={{ color: 'rgba(26, 53, 96, 0.55)', marginBottom: '4px' }}>
              {metric.label}
            </p>
            {loading ? (
              <div className="dash-skeleton" style={{ width: '48px', height: '36px', borderRadius: '6px' }} />
            ) : (
              <p className="dash-value" style={{ color: metric.accent }}>
                {metric.value}
              </p>
            )}
            <p className="dash-body" style={{ fontSize: '11px', color: 'rgba(26, 53, 96, 0.45)', marginTop: '2px' }}>
              {metric.description}
            </p>
          </div>
          <div
            className="dash-metric-accent-bar"
            style={{ background: `linear-gradient(90deg, ${metric.accent}, transparent)` }}
          />
        </DashboardCard>
      ))}
    </div>
  );
}
