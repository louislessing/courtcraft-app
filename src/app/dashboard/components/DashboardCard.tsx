'use client';

/**
 * DashboardCard — the single reusable card primitive for the dashboard.
 * Variants: default (dark navy surface), highlight (gold-bordered), flat (no shadow).
 * All dashboard sections compose from this card.
 */

import React from 'react';

interface DashboardCardProps {
  children: React.ReactNode;
  variant?: 'default' | 'highlight' | 'flat' | 'metric';
  className?: string;
  onClick?: () => void;
  as?: 'div' | 'button' | 'article' | 'section';
  style?: React.CSSProperties;
}

export default function DashboardCard({
  children,
  variant = 'default',
  className = '',
  onClick,
  as: Tag = 'div',
  style,
}: DashboardCardProps) {
  const variantClass = {
    default: 'dash-card',
    highlight: 'dash-card dash-card--highlight',
    flat: 'dash-card dash-card--flat',
    metric: 'dash-card dash-card--metric',
  }[variant];

  const Component = Tag as React.ElementType;

  return (
    <Component
      className={`${variantClass} ${className}`}
      onClick={onClick}
      style={style}
      {...(onClick ? { role: 'button', tabIndex: 0 } : {})}
    >
      {children}
    </Component>
  );
}
