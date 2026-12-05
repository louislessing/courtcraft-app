'use client';

import React, { useEffect, useRef } from 'react';
import Icon from '@/components/ui/AppIcon';

interface AIAgentOnboardingTooltipProps {
  anchorRef: React.RefObject<HTMLButtonElement | null>;
  onDismiss: () => void;
  onGoToAgent: () => void;
}

const TIPS = [
{
  icon: 'CheckCircleIcon',
  good: true,
  text: '"My ex breached a Child Arrangements Order twice this month — what are my options under the Children Act 1989?"'
},
{
  icon: 'CheckCircleIcon',
  good: true,
  text: '"I need to complete Form C100 — what evidence should I include regarding domestic abuse?"'
},
{
  icon: 'XCircleIcon',
  good: false,
  text: '"What should I do about my case?" — too vague, always include specifics'
}];


export default function AIAgentOnboardingTooltip({
  anchorRef,
  onDismiss,
  onGoToAgent
}: AIAgentOnboardingTooltipProps) {
  const tooltipRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (
      tooltipRef.current &&
      !tooltipRef.current.contains(e.target as Node) &&
      (!anchorRef || !anchorRef.current || !anchorRef.current.contains(e.target as Node)))
      {
        onDismiss();
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [onDismiss, anchorRef]);

  // Close on Escape
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onDismiss();
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onDismiss]);

  return (
    <>
      {/* Backdrop overlay */}
      <div
        className="fixed inset-0 z-40"
        style={{ background: 'rgba(0,0,0,0.45)' }}
        onClick={onDismiss}
        aria-hidden="true" />


      {/* Tooltip card */}
      <div
        ref={tooltipRef}
        role="dialog"
        aria-modal="true"
        aria-label="AI Agent onboarding guide"
        className="fixed z-50 w-[calc(100vw-32px)] max-w-sm rounded-2xl shadow-2xl"
        style={{
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          background: '#ffffff',
          border: '1px solid rgba(245,158,11,0.35)'
        }}>

        {/* Gold top accent bar */}
        <div
          className="h-1 w-full rounded-t-2xl"
          style={{ background: 'linear-gradient(90deg, #f59e0b, #ef4444)' }} />


        <div className="p-5">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: 'linear-gradient(135deg, #f59e0b, #ef4444)' }}>

                <Icon name="ChatBubbleLeftRightIcon" size={18} className="text-white" />
              </div>
              <div>
                <p className="text-xs font-700 uppercase tracking-widest mb-0.5" style={{ color: '#f59e0b' }}>
                  New Feature
                </p>
                <h2 className="font-700 text-sm leading-tight" style={{ color: '#111827' }}>
                  CourtCraft Core AI Agent
                </h2>
              </div>
            </div>
            <button
              onClick={onDismiss}
              className="transition-colors flex-shrink-0 mt-0.5"
              style={{ color: '#6b7280' }}
              aria-label="Dismiss tooltip">

              <Icon name="XMarkIcon" size={18} />
            </button>
          </div>

          {/* Description */}
          <p className="text-xs leading-relaxed mb-4" style={{ color: '#374151' }}>Your personal UK family law specialist — powered by multiple AI Agents to give you precise and professional support. Ask it anything about your case and get detailed, cited answers.

          </p>

          {/* How to ask section */}
          <div
            className="rounded-xl p-3.5 mb-4"
            style={{ background: '#f9fafb', border: '1px solid #e5e7eb' }}>

            <p className="text-xs font-700 uppercase tracking-widest mb-3" style={{ color: '#f59e0b' }}>
              How to get the best answers
            </p>
            <ul className="space-y-2.5">
              {TIPS.map((tip, i) =>
              <li key={i} className="flex items-start gap-2.5">
                  <Icon
                  name={tip.icon as any}
                  size={14}
                  className="flex-shrink-0 mt-0.5"
                  style={{ color: tip.good ? '#22c55e' : '#ef4444' } as React.CSSProperties} />

                  <p className="text-xs leading-relaxed" style={{ color: '#111827' }}>{tip.text}</p>
                </li>
              )}
            </ul>

            {/* Formula hint */}
            <div
              className="mt-3 rounded-lg px-3 py-2"
              style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.2)' }}>

              <p className="text-xs leading-relaxed" style={{ color: '#92400e' }}>
                <span className="font-700">Formula:</span> Situation + specific law/form + what you need = quality answer
              </p>
            </div>
          </div>

          {/* CTA buttons */}
          <div className="flex gap-2">
            <button
              onClick={onGoToAgent}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-700 text-white transition-all duration-150 hover:opacity-90 active:scale-95"
              style={{ background: 'linear-gradient(135deg, #f59e0b, #ef4444)' }}>

              <Icon name="ChatBubbleLeftRightIcon" size={13} />
              Open AI Agent
            </button>
            <button
              onClick={onDismiss}
              className="px-4 py-2.5 rounded-xl text-xs font-700 transition-all duration-150"
              style={{ color: '#374151', border: '1px solid #d1d5db' }}>

              Dismiss
            </button>
          </div>
        </div>
      </div>
    </>);

}