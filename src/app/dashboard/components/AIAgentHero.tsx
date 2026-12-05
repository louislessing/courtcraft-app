'use client';

/**
 * AIAgentHero — makes the CourtCraft AI Agent the center feature of the dashboard.
 * A full-width hero panel with a quick-ask input that opens the AI Agent drawer
 * pre-loaded with the user's question.
 */

import React, { useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';

const AI_AGENT_ICON = (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 2a10 10 0 1 0 10 10" />
    <path d="M12 8v4l3 3" />
    <circle cx="18" cy="6" r="3" />
  </svg>
);

const QUICK_PROMPTS = [
  'What should I expect at my FHDRA hearing?',
  'How do I respond to a C1A allegation?',
  'What is a CAFCASS safeguarding letter?',
  'How do I apply for a Child Arrangements Order?',
];

export default function AIAgentHero() {
  const router = useRouter();
  const pathname = usePathname();
  const [inputValue, setInputValue] = useState('');
  const isActive = pathname === '/dashboard/ai-agent';

  function openAgent(question?: string) {
    if (question) {
      try {
        sessionStorage.setItem('cc_agent_prefill', question);
      } catch {
        // ignore
      }
    }
    router.push('/dashboard/ai-agent');
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = inputValue.trim();
    if (!q) return;
    openAgent(q);
    setInputValue('');
  }

  function handleQuickPrompt(prompt: string) {
    openAgent(prompt);
  }

  return (
    <section
      aria-label="CourtCraft AI Agent"
      className="ai-agent-hero"
      style={{
        marginBottom: '24px',
        borderRadius: '14px',
        overflow: 'hidden',
        border: isActive
          ? '2px solid var(--gold-500, #c9a84c)'
          : '1px solid rgba(201,168,76,0.3)',
        background: '#ffffff',
        boxShadow: isActive
          ? '0 0 0 3px rgba(201,168,76,0.12), 0 8px 32px rgba(26,53,96,0.1)'
          : '0 4px 20px rgba(26,53,96,0.07)',
        transition: 'border-color 0.2s, box-shadow 0.2s',
        position: 'relative',
      }}
    >
      {/* Subtle gold top accent bar */}
      <div
        aria-hidden="true"
        style={{
          height: '3px',
          background: 'linear-gradient(90deg, var(--gold-400, #d4b866), var(--gold-500, #c9a84c), transparent)',
        }}
      />

      <div style={{ padding: 'clamp(14px, 4vw, 28px)' }}>
        {/* Header row */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', marginBottom: '16px' }}>
          {/* Icon badge */}
          <div
            style={{
              flexShrink: 0,
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              background: 'rgba(201,168,76,0.1)',
              border: '1.5px solid rgba(201,168,76,0.35)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--gold-600, #a8832a)',
            }}
          >
            {AI_AGENT_ICON}
          </div>

          {/* Title + badge */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
              <h2
                style={{
                  fontFamily: "'Fraunces', serif",
                  fontSize: 'clamp(16px, 4.5vw, 22px)',
                  fontWeight: 700,
                  color: 'var(--navy-900, #1a3560)',
                  margin: 0,
                  letterSpacing: '-0.01em',
                }}
              >
                CourtCraft AI Agent
              </h2>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '2px 9px',
                  borderRadius: '20px',
                  background: 'rgba(34,197,94,0.1)',
                  border: '1px solid rgba(34,197,94,0.35)',
                  fontFamily: "'DM Sans', sans-serif",
                  fontSize: '10px',
                  fontWeight: 700,
                  color: '#16a34a',
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                }}
              >
                <span
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    background: '#16a34a',
                    display: 'inline-block',
                    animation: 'cc-pulse 2s infinite',
                  }}
                />
                Online
              </span>
            </div>
            <p
              style={{
                fontFamily: "'DM Sans', sans-serif",
                fontSize: 'clamp(13px, 3vw, 13.5px)',
                color: 'var(--navy-600, #1e3a5f)',
                opacity: 0.75,
                margin: 0,
                lineHeight: 1.5,
              }}
            >
              AI-powered legal research, case strategy &amp; procedural guidance — grounded in your case data.
            </p>
          </div>

          {/* Open full agent button */}
          <button
            onClick={() => openAgent()}
            style={{
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '10px 14px',
              minHeight: '44px',
              borderRadius: '100px',
              background: isActive
                ? 'linear-gradient(135deg, var(--gold-400, #d4b866), var(--gold-500, #c9a84c))'
                : 'transparent',
              border: isActive
                ? 'none' :'1.5px solid rgba(201,168,76,0.5)',
              color: isActive ? 'var(--navy-900, #1a3560)' : 'var(--gold-600, #a8832a)',
              fontFamily: "'DM Sans', sans-serif",
              fontSize: '11px',
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              whiteSpace: 'nowrap',
              touchAction: 'manipulation',
            }}
            aria-label="Open CourtCraft AI Agent"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            {isActive ? 'Active' : 'Open'}
          </button>
        </div>

        {/* Quick-ask input */}
        <form onSubmit={handleSubmit} className="ai-agent-hero-form" style={{ marginBottom: '12px' }}>
          <div
            style={{
              display: 'flex',
              gap: '8px',
              background: 'rgba(26,53,96,0.03)',
              border: '1.5px solid rgba(201,168,76,0.3)',
              borderRadius: '10px',
              padding: '4px 4px 4px 14px',
              transition: 'border-color 0.15s',
            }}
          >
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask a legal question — e.g. What is a FHDRA hearing?"
              style={{
                flex: 1,
                background: 'transparent',
                border: 'none',
                outline: 'none',
                fontFamily: "'DM Sans', sans-serif",
                fontSize: 'clamp(15px, 3vw, 15px)',
                color: 'var(--navy-900, #1a3560)',
                padding: '10px 0',
                minWidth: 0,
              }}
              aria-label="Ask the CourtCraft AI Agent a question"
            />
            <button
              type="submit"
              disabled={!inputValue.trim()}
              style={{
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '10px 16px',
                minHeight: '44px',
                borderRadius: '7px',
                background: inputValue.trim()
                  ? 'linear-gradient(135deg, var(--gold-400, #d4b866), var(--gold-500, #c9a84c))'
                  : 'rgba(201,168,76,0.12)',
                border: 'none',
                color: inputValue.trim() ? 'var(--navy-900, #1a3560)' : 'rgba(201,168,76,0.5)',
                fontFamily: "'DM Sans', sans-serif",
                fontSize: '12px',
                fontWeight: 700,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                cursor: inputValue.trim() ? 'pointer' : 'not-allowed',
                transition: 'background 0.15s, color 0.15s',
                touchAction: 'manipulation',
              }}
              aria-label="Send question to AI Agent"
            >
              Ask AI
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            </button>
          </div>
        </form>

        {/* Quick prompt chips — horizontal scroll on mobile */}
        <div className="ai-agent-quick-prompts" style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
          <span
            style={{
              fontFamily: "'DM Sans', sans-serif",
              fontSize: '11px',
              fontWeight: 600,
              color: 'var(--navy-600, #1e3a5f)',
              opacity: 0.5,
              alignSelf: 'center',
              marginRight: '2px',
              whiteSpace: 'nowrap',
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
            }}
          >
            Try:
          </span>
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              onClick={() => handleQuickPrompt(prompt)}
              style={{
                padding: '7px 12px',
                minHeight: '36px',
                borderRadius: '20px',
                background: 'rgba(201,168,76,0.07)',
                border: '1px solid rgba(201,168,76,0.25)',
                color: 'var(--navy-800, #0f1f3d)',
                fontFamily: "'DM Sans', sans-serif",
                fontSize: '12px',
                fontWeight: 500,
                cursor: 'pointer',
                transition: 'background 0.15s, border-color 0.15s',
                textAlign: 'left',
                lineHeight: 1.4,
                touchAction: 'manipulation',
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLButtonElement).style.background = 'rgba(201,168,76,0.15)';
                (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(201,168,76,0.5)';
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLButtonElement).style.background = 'rgba(201,168,76,0.07)';
                (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(201,168,76,0.25)';
              }}
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Capability pills row */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '6px',
            marginTop: '16px',
            paddingTop: '14px',
            borderTop: '1px solid rgba(201,168,76,0.15)',
          }}
        >
          {[
            { icon: '⚖️', label: 'UK Family Law' },
            { icon: '📄', label: 'Document Analysis' },
            { icon: '🔍', label: 'Case Research' },
            { icon: '📅', label: 'Hearing Prep' },
            { icon: '🧠', label: 'Case Strategy' },
            { icon: '📊', label: 'Case Insights' },
          ].map(({ icon, label }) => (
            <span
              key={label}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '5px 11px',
                borderRadius: '20px',
                background: 'rgba(26,53,96,0.05)',
                border: '1px solid rgba(26,53,96,0.12)',
                fontFamily: "'DM Sans', sans-serif",
                fontSize: '11px',
                fontWeight: 500,
                color: 'var(--navy-700, #142847)',
              }}
            >
              <span aria-hidden="true">{icon}</span>
              {label}
            </span>
          ))}
        </div>
      </div>

      {/* Pulse animation keyframes */}
      <style>{`
        @keyframes cc-pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.5; transform: scale(0.85); }
        }
      `}</style>
    </section>
  );
}
