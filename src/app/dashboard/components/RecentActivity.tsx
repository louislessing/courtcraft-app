'use client';

import React from 'react';
import DashboardCard from './DashboardCard';
import { ActivityItem } from '../hooks/useDashboardSummary';

interface RecentActivityProps {
  items: ActivityItem[];
  loading?: boolean;
  compact?: boolean;
}

const typeIcon: Record<ActivityItem['type'], string> = {
  timeline: '📋',
  contact: '👤',
  document: '📄',
  filing: '⚖️',
};

const badgeClassMap: Record<string, string> = {
  gold: 'badge-gold',
  green: 'badge-green',
  red: 'badge-red',
  blue: 'badge-blue',
};

export default function RecentActivity({ items, loading, compact }: RecentActivityProps) {
  // In compact mode show at most 3 items
  const displayItems = compact ? items.slice(0, 3) : items;

  return (
    <DashboardCard variant="default" className="dash-activity-card" style={compact ? { padding: '10px 14px' } : undefined}>
      <div className="dash-activity-header" style={compact ? { marginBottom: '8px' } : undefined}>
        <div>
          <p className="dash-label" style={{ color: 'var(--gold-600)', marginBottom: compact ? '1px' : '4px', fontSize: compact ? '10px' : undefined }}>
            Recent Activity
          </p>
          {!compact && (
            <h3 className="dash-heading" style={{ fontSize: '16px' }}>
              Latest Updates
            </h3>
          )}
        </div>
        {!loading && items.length > 0 && (
          <span className="badge badge-gold" style={compact ? { fontSize: '9px', padding: '1px 6px' } : undefined}>{items.length}</span>
        )}
      </div>

      <div className="dash-activity-list" style={compact ? { gap: '6px' } : undefined}>
        {loading ? (
          Array.from({ length: compact ? 2 : 4 }).map((_, i) => (
            <div key={i} className="dash-activity-item-skeleton" style={compact ? { gap: '8px' } : undefined}>
              <div className="dash-skeleton" style={{ width: compact ? '24px' : '36px', height: compact ? '24px' : '36px', borderRadius: '8px', flexShrink: 0 }} />
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div className="dash-skeleton" style={{ width: '70%', height: '11px', borderRadius: '4px' }} />
                <div className="dash-skeleton" style={{ width: '50%', height: '10px', borderRadius: '4px' }} />
              </div>
            </div>
          ))
        ) : displayItems.length === 0 ? (
          <div className="dash-activity-empty" style={compact ? { padding: '8px 0', gap: '6px' } : undefined}>
            <span style={{ fontSize: compact ? '18px' : '28px', opacity: 0.4 }}>📋</span>
            <p className="dash-body" style={{ color: 'rgba(26, 53, 96, 0.45)', textAlign: 'center', fontSize: compact ? '11px' : undefined }}>
              No recent activity yet.
            </p>
          </div>
        ) : (
          displayItems.map((item, idx) => (
            <div
              key={item.id}
              className="dash-activity-item"
              style={{ animationDelay: `${idx * 60}ms`, ...(compact ? { gap: '8px', padding: '4px 0' } : {}) }}
            >
              <div className="dash-activity-icon" style={compact ? { width: '24px', height: '24px', borderRadius: '6px', fontSize: '12px' } : undefined}>
                <span style={{ fontSize: compact ? '12px' : '16px' }}>{typeIcon[item.type]}</span>
              </div>
              <div className="dash-activity-body">
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '6px' }}>
                  <p className="dash-body" style={{ fontWeight: 600, color: 'var(--navy-800)', fontSize: compact ? '11px' : '13px', lineHeight: '1.3', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.title}
                  </p>
                  {item.badge && !compact && (
                    <span
                      className={`badge ${badgeClassMap[item.badgeVariant ?? 'gold']}`}
                      style={{ fontSize: '9px', padding: '2px 8px', whiteSpace: 'nowrap', flexShrink: 0 }}
                    >
                      {item.badge}
                    </span>
                  )}
                </div>
                {!compact && (
                  <p className="dash-body" style={{ color: 'rgba(26, 53, 96, 0.50)', fontSize: '12px', marginTop: '2px', lineHeight: '1.4' }}>
                    {item.subtitle}
                  </p>
                )}
                <p className="dash-label" style={{ color: 'rgba(26, 53, 96, 0.35)', fontSize: '10px', marginTop: compact ? '1px' : '4px' }}>
                  {item.timestamp}
                </p>
              </div>
            </div>
          ))
        )}
      </div>
    </DashboardCard>
  );
}
