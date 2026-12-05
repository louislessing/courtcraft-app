'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Icon from '@/components/ui/AppIcon';

export interface WalkthroughStep {
  id: string;
  label: string;
  title: string;
  subtitle: string;
  icon: string;
  accentColor: string;
  accentBg: string;
  accentBorder: string;
  preview: React.ReactNode;
}

/* ─────────────────────────────────────────────
   STEP 1 — AI ASSISTANT (extended conversation)
───────────────────────────────────────────── */
const AIConversationPreview: React.FC = () => {
  const [visibleMessages, setVisibleMessages] = useState(0);
  const [isTyping, setIsTyping] = useState(false);
  const [showCapabilities, setShowCapabilities] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const messages = [
    { role: 'user', text: 'My ex is refusing contact again. What can I do?' },
    {
      role: 'ai',
      text: 'This is a breach of your court order. You have three immediate options:\n\n1. File a C79 enforcement application\n2. Apply for a Prohibited Steps Order\n3. Request an urgent hearing\n\nI can draft the C79 application for you right now. Shall I proceed?',
      badge: 'Breach Detected',
    },
    { role: 'user', text: 'Yes, please draft the C79 for me.' },
    {
      role: 'ai',
      text: 'Drafting your C79 Enforcement Application now. I\'ll pre-fill it with your case details, the specific breach dates, and the relevant court order reference. This will be court-ready in under 2 minutes.',
      badge: 'Document Ready',
    },
    { role: 'user', text: 'What are my chances at the hearing?' },
    {
      role: 'ai',
      text: 'Based on your case history and the 4 documented breaches, your position is strong. Courts take repeated non-compliance seriously. I\'ve found 3 precedent cases — Re W [2012], Re L [2019], and Re C [2021] — where similar patterns led to enforcement orders.\n\nShall I add these to your case bundle?',
      badge: '3 Precedents Found',
    },
  ];

  useEffect(() => {
    setVisibleMessages(0);
    setIsTyping(false);
    setShowCapabilities(false);
    let cancelled = false;

    const run = async () => {
      for (let i = 0; i < messages.length; i++) {
        if (cancelled) return;
        await new Promise(r => setTimeout(r, i === 0 ? 500 : 800));
        if (cancelled) return;
        if (messages[i].role === 'ai') {
          setIsTyping(true);
          await new Promise(r => setTimeout(r, 900));
          if (cancelled) return;
          setIsTyping(false);
        }
        setVisibleMessages(i + 1);
        if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      }
      await new Promise(r => setTimeout(r, 600));
      if (!cancelled) setShowCapabilities(true);
    };
    run();
    return () => { cancelled = true; };
  }, []);

  const capabilities = [
    { icon: 'DocumentTextIcon', label: 'Draft C79 Application', color: 'text-blue-500', href: '/register' },
    { icon: 'BookOpenIcon', label: 'Find Case Precedents', color: 'text-purple-500', href: '/register' },
    { icon: 'CalendarDaysIcon', label: 'Deadline Calculator', color: 'text-orange-500', href: '/register' },
    { icon: 'ScaleIcon', label: 'Legal Strategy Advisor', color: 'text-emerald-500', href: '/register' },
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Chat header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-gold-200/40" style={{ background: 'rgba(201,168,76,0.06)' }}>
        <div className="w-8 h-8 rounded-full bg-gold-100 flex items-center justify-center">
          <Icon name="SparklesIcon" size={16} className="text-gold-600" />
        </div>
        <div>
          <p className="text-xs font-display font-700 text-navy-900">CourtCraft AI</p>
          <div className="flex items-center gap-1">
            <div className="w-1.5 h-1.5 rounded-full bg-green-400" style={{ animation: 'pulse 2s ease infinite' }} />
            <p className="text-xs text-navy-600/60">UK Family Law Specialist · Online</p>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-1.5 px-2.5 py-1 rounded-full" style={{ background: 'rgba(201,168,76,0.12)', border: '1px solid rgba(201,168,76,0.3)' }}>
          <Icon name="ShieldCheckIcon" size={10} className="text-gold-600" />
          <span className="text-gold-700 font-display font-600" style={{ fontSize: '9px' }}>GDPR Secure</span>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3 scrollbar-hide">
        {messages.slice(0, visibleMessages).map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`} style={{ animation: 'fadeSlideUp 0.35s cubic-bezier(0.34,1.56,0.64,1) both' }}>
            {msg.role === 'ai' && (
              <div className="w-6 h-6 rounded-full bg-gold-100 flex items-center justify-center mr-2 mt-0.5 flex-shrink-0">
                <Icon name="SparklesIcon" size={12} className="text-gold-600" />
              </div>
            )}
            <div className="flex flex-col gap-1 max-w-[82%]">
              {msg.role === 'ai' && (msg as any).badge && (
                <div className="flex items-center gap-1 px-2 py-0.5 rounded-full w-fit" style={{ background: 'rgba(201,168,76,0.15)', border: '1px solid rgba(201,168,76,0.35)' }}>
                  <Icon name="SparklesIcon" size={8} className="text-gold-600" />
                  <span className="text-gold-700 font-display font-700" style={{ fontSize: '8px' }}>{(msg as any).badge}</span>
                </div>
              )}
              <div
                className={`rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${msg.role === 'user' ? 'text-white rounded-br-sm' : 'text-navy-800 rounded-bl-sm'}`}
                style={msg.role === 'user' ? { background: 'linear-gradient(135deg, #1a3560, #234a85)' } : { background: '#f5f6f8', border: '1px solid rgba(26,53,96,0.10)' }}
              >
                {msg.text}
              </div>
            </div>
          </div>
        ))}

        {isTyping && (
          <div className="flex justify-start" style={{ animation: 'fadeSlideUp 0.3s ease both' }}>
            <div className="w-6 h-6 rounded-full bg-gold-100 flex items-center justify-center mr-2 mt-0.5 flex-shrink-0">
              <Icon name="SparklesIcon" size={12} className="text-gold-600" />
            </div>
            <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-sm" style={{ background: '#f5f6f8', border: '1px solid rgba(26,53,96,0.10)' }}>
              <div className="flex gap-1 items-center h-4">
                {[0, 1, 2].map(i => (
                  <div key={i} className="w-1.5 h-1.5 rounded-full bg-navy-400" style={{ animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite` }} />
                ))}
              </div>
            </div>
          </div>
        )}

        {showCapabilities && (
          <div className="mt-2" style={{ animation: 'fadeSlideUp 0.4s ease both' }}>
            <p className="text-navy-600/50 mb-2" style={{ fontSize: '9px' }}>What else can I help with?</p>
            <div className="grid grid-cols-2 gap-1.5">
              {capabilities.map((cap, i) => (
                <button
                  key={i}
                  onClick={() => router.push(cap.href)}
                  className="flex items-center gap-2 px-2.5 py-2 rounded-xl cursor-pointer hover:scale-105 transition-transform text-left"
                  style={{ background: '#f5f6f8', border: '1px solid rgba(26,53,96,0.10)', animationDelay: `${i * 0.08}s`, animation: 'fadeSlideUp 0.35s ease both' }}
                >
                  <Icon name={cap.icon as any} size={12} className={cap.color} />
                  <span className="text-navy-700 font-display font-600" style={{ fontSize: '9px' }}>{cap.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Input bar */}
      <div className="px-4 py-3 border-t border-gray-100">
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: '#f5f6f8', border: '1px solid rgba(26,53,96,0.12)' }}>
          <span className="text-xs text-navy-600/40 flex-1">Ask anything about your case…</span>
          <div className="flex items-center gap-1.5">
            <div className="w-5 h-5 rounded-lg flex items-center justify-center" style={{ background: 'rgba(26,53,96,0.08)' }}>
              <Icon name="MicrophoneIcon" size={10} className="text-navy-400" />
            </div>
            <div className="w-6 h-6 rounded-lg bg-gold-500 flex items-center justify-center">
              <Icon name="PaperAirplaneIcon" size={12} className="text-white" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ─────────────────────────────────────────────
   STEP 2 — DASHBOARD TOOLS (expanded 9 tools)
───────────────────────────────────────────── */
const DashboardToolsPreview: React.FC = () => {
  const [activeCard, setActiveCard] = useState(0);
  const [notification, setNotification] = useState<string | null>(null);

  const cards = [
    { icon: 'DocumentTextIcon', label: 'Document Builder', value: '12 docs', color: 'text-blue-500', bg: 'rgba(59,130,246,0.08)', border: 'rgba(59,130,246,0.25)', stat: '+3 this week', alert: null },
    { icon: 'CalendarDaysIcon', label: 'Court Filings', value: '4 upcoming', color: 'text-orange-400', bg: 'rgba(251,146,60,0.08)', border: 'rgba(251,146,60,0.25)', stat: 'Next: 18 Apr', alert: '⚠ Deadline in 5 days' },
    { icon: 'UserGroupIcon', label: 'Contact Log', value: '47 entries', color: 'text-green-500', bg: 'rgba(34,197,94,0.08)', border: 'rgba(34,197,94,0.25)', stat: 'Last: Today', alert: null },
    { icon: 'ChatBubbleLeftRightIcon', label: 'Comms Logger', value: '23 flagged', color: 'text-purple-500', bg: 'rgba(167,139,250,0.08)', border: 'rgba(167,139,250,0.25)', stat: '5 high priority', alert: '🚨 5 urgent' },
    { icon: 'BanknotesIcon', label: 'Finance Tracker', value: '£2,340', color: 'text-emerald-500', bg: 'rgba(52,211,153,0.08)', border: 'rgba(52,211,153,0.25)', stat: 'Owed this month', alert: null },
    { icon: 'FolderOpenIcon', label: 'Secure Storage', value: '38 files', color: 'text-cyan-500', bg: 'rgba(34,211,238,0.08)', border: 'rgba(34,211,238,0.25)', stat: '2.1 GB used', alert: null },
    { icon: 'ClipboardDocumentListIcon', label: 'Case Timeline', value: '18 events', color: 'text-rose-500', bg: 'rgba(244,63,94,0.08)', border: 'rgba(244,63,94,0.25)', stat: 'Last updated today', alert: null },
    { icon: 'AcademicCapIcon', label: 'Legal Research', value: '9 saved', color: 'text-indigo-500', bg: 'rgba(99,102,241,0.08)', border: 'rgba(99,102,241,0.25)', stat: '3 new precedents', alert: '✨ New match' },
    { icon: 'BellAlertIcon', label: 'Reminders', value: '6 active', color: 'text-amber-500', bg: 'rgba(245,158,11,0.08)', border: 'rgba(245,158,11,0.25)', stat: 'Next: Tomorrow', alert: null },
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveCard(prev => {
        const next = (prev + 1) % cards.length;
        if (cards[next].alert) setNotification(cards[next].alert);
        else setNotification(null);
        return next;
      });
    }, 1300);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex flex-col h-full p-4 gap-2.5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-display font-700 text-navy-900">Your Dashboard</p>
          <p className="text-xs text-navy-600/50">Case: Smith v Jones · Active</p>
        </div>
        <div className="flex items-center gap-2">
          {notification && (
            <div className="px-2 py-1 rounded-lg text-xs font-display font-600 text-orange-700" style={{ background: 'rgba(251,146,60,0.12)', border: '1px solid rgba(251,146,60,0.3)', animation: 'fadeSlideUp 0.3s ease both', fontSize: '9px' }}>
              {notification}
            </div>
          )}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full" style={{ background: 'rgba(34,197,94,0.10)', border: '1px solid rgba(34,197,94,0.3)' }}>
            <div className="w-1.5 h-1.5 rounded-full bg-green-400" style={{ animation: 'pulse 2s ease infinite' }} />
            <span className="text-green-700 font-display font-600" style={{ fontSize: '9px' }}>ACTIVE</span>
          </div>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-4 gap-1.5">
        {[
          { label: 'Days Active', value: '127', icon: 'CalendarIcon', color: 'text-blue-500' },
          { label: 'Documents', value: '12', icon: 'DocumentTextIcon', color: 'text-purple-500' },
          { label: 'AI Queries', value: '84', icon: 'SparklesIcon', color: 'text-gold-600' },
          { label: 'Alerts', value: '7', icon: 'BellAlertIcon', color: 'text-orange-500' },
        ].map(stat => (
          <div key={stat.label} className="rounded-xl p-2 text-center" style={{ background: '#f5f6f8', border: '1px solid rgba(26,53,96,0.10)' }}>
            <Icon name={stat.icon as any} size={12} className={`${stat.color} mx-auto mb-0.5`} />
            <p className="font-display font-800 text-navy-900 text-sm leading-none">{stat.value}</p>
            <p className="text-navy-600/50 mt-0.5" style={{ fontSize: '8px' }}>{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Tool cards grid — 3×3 */}
      <div className="grid grid-cols-3 gap-1.5 flex-1">
        {cards.map((card, i) => (
          <div
            key={card.label}
            className="rounded-xl p-2.5 flex flex-col gap-1 cursor-pointer transition-all duration-300 relative overflow-hidden"
            style={{
              background: i === activeCard ? card.bg : '#fafbfc',
              border: `1px solid ${i === activeCard ? card.border : 'rgba(26,53,96,0.10)'}`,
              boxShadow: i === activeCard ? `0 4px 16px ${card.bg}` : 'none',
              transform: i === activeCard ? 'scale(1.04)' : 'scale(1)',
            }}
          >
            {card.alert && i === activeCard && (
              <div className="absolute top-1 right-1 w-2 h-2 rounded-full bg-orange-400" style={{ animation: 'pulse 1.5s ease infinite' }} />
            )}
            <div className="flex items-center justify-between">
              <Icon name={card.icon as any} size={13} className={card.color} />
              <span className="font-display font-700 text-navy-900" style={{ fontSize: '9px' }}>{card.value}</span>
            </div>
            <p className="text-navy-700 font-display font-600 leading-tight" style={{ fontSize: '9px' }}>{card.label}</p>
            <p className="text-navy-600/50" style={{ fontSize: '8px' }}>{card.stat}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ─────────────────────────────────────────────
   STEP 3 — DOCUMENT BUILDER
───────────────────────────────────────────── */
const DocumentBuilderPreview: React.FC = () => {
  const [phase, setPhase] = useState(0);
  const [typedText, setTypedText] = useState('');
  const [showDoc, setShowDoc] = useState(false);

  const fullText = 'IN THE FAMILY COURT\nCase No: BS22F01234\n\nAPPLICATION FOR ENFORCEMENT\nunder Section 11J Children Act 1989\n\nApplicant: James Smith\nRespondent: Sarah Jones\n\nThe Applicant states that the Respondent has failed to comply with the Child Arrangements Order dated 14 March 2023 on the following occasions:\n\n1. 22 October 2024 — Contact refused without notice\n2. 5 November 2024 — Contact refused without notice\n3. 19 November 2024 — Contact refused without notice\n4. 3 December 2024 — Contact refused without notice';

  useEffect(() => {
    setPhase(0);
    setTypedText('');
    setShowDoc(false);
    let cancelled = false;

    const run = async () => {
      await new Promise(r => setTimeout(r, 400));
      if (cancelled) return;
      setPhase(1); // selecting template
      await new Promise(r => setTimeout(r, 1200));
      if (cancelled) return;
      setPhase(2); // AI filling
      await new Promise(r => setTimeout(r, 800));
      if (cancelled) return;
      setShowDoc(true);
      // type out the document
      for (let i = 0; i <= fullText.length; i += 3) {
        if (cancelled) return;
        setTypedText(fullText.slice(0, i));
        await new Promise(r => setTimeout(r, 18));
      }
      setTypedText(fullText);
      if (cancelled) return;
      setPhase(3); // complete
    };
    run();
    return () => { cancelled = true; };
  }, []);

  const templates = [
    { label: 'C79 Enforcement', icon: 'DocumentTextIcon', active: phase >= 1 },
    { label: 'C100 Application', icon: 'ClipboardDocumentListIcon', active: false },
    { label: 'Position Statement', icon: 'DocumentDuplicateIcon', active: false },
    { label: 'Witness Statement', icon: 'PencilSquareIcon', active: false },
    { label: 'Schedule of Welfare', icon: 'ListBulletIcon', active: false },
    { label: 'Skeleton Argument', icon: 'AcademicCapIcon', active: false },
  ];

  return (
    <div className="flex h-full">
      {/* Left sidebar — templates */}
      <div className="w-36 border-r border-gray-100 p-3 flex flex-col gap-1.5 flex-shrink-0" style={{ background: '#f8f9fc' }}>
        <p className="text-navy-600/50 font-display font-600 mb-1" style={{ fontSize: '9px' }}>50+ TEMPLATES</p>
        {templates.map((t, i) => (
          <div
            key={i}
            className="flex items-center gap-2 px-2.5 py-2 rounded-lg transition-all duration-300"
            style={{
              background: t.active ? 'rgba(59,130,246,0.10)' : 'transparent',
              border: `1px solid ${t.active ? 'rgba(59,130,246,0.3)' : 'transparent'}`,
            }}
          >
            <Icon name={t.icon as any} size={11} className={t.active ? 'text-blue-500' : 'text-navy-400'} />
            <span className={`font-display font-600 leading-tight ${t.active ? 'text-blue-700' : 'text-navy-600/60'}`} style={{ fontSize: '9px' }}>{t.label}</span>
          </div>
        ))}
      </div>

      {/* Right — document preview */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Toolbar */}
        <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-100" style={{ background: '#f8f9fc' }}>
          {phase === 1 && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg" style={{ background: 'rgba(59,130,246,0.10)', border: '1px solid rgba(59,130,246,0.3)', animation: 'fadeSlideUp 0.3s ease both' }}>
              <Icon name="SparklesIcon" size={10} className="text-blue-500" />
              <span className="text-blue-700 font-display font-600" style={{ fontSize: '9px' }}>Selecting template…</span>
            </div>
          )}
          {phase >= 2 && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg" style={{ background: 'rgba(201,168,76,0.10)', border: '1px solid rgba(201,168,76,0.3)', animation: 'fadeSlideUp 0.3s ease both' }}>
              <Icon name="SparklesIcon" size={10} className="text-gold-600" />
              <span className="text-gold-700 font-display font-600" style={{ fontSize: '9px' }}>{phase === 3 ? 'AI auto-filled · Court-ready' : 'AI filling from case data…'}</span>
            </div>
          )}
          {phase === 3 && (
            <div className="ml-auto flex items-center gap-1.5 px-2.5 py-1 rounded-lg" style={{ background: 'rgba(34,197,94,0.10)', border: '1px solid rgba(34,197,94,0.3)', animation: 'fadeSlideUp 0.3s ease both' }}>
              <Icon name="CheckCircleIcon" size={10} className="text-green-500" />
              <span className="text-green-700 font-display font-600" style={{ fontSize: '9px' }}>Ready to file</span>
            </div>
          )}
        </div>

        {/* Document content */}
        <div className="flex-1 overflow-y-auto p-4 scrollbar-hide">
          {showDoc ? (
            <div className="font-mono text-navy-800 leading-relaxed whitespace-pre-wrap" style={{ fontSize: '9px' }}>
              {typedText}
              {phase < 3 && <span className="inline-block w-0.5 h-3 bg-navy-600 ml-0.5" style={{ animation: 'pulse 0.8s ease infinite' }} />}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full gap-3">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.2)' }}>
                <Icon name="DocumentTextIcon" size={24} className="text-blue-400" />
              </div>
              <p className="text-navy-600/50 text-xs text-center">Select a template to begin</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ─────────────────────────────────────────────
   STEP 4 — CASE ACTIVATION (expanded)
───────────────────────────────────────────── */
const CaseActivationPreview: React.FC = () => {
  const [step, setStep] = useState(0);
  const [showInsights, setShowInsights] = useState(false);

  const steps = [
    { label: 'Case Type', value: 'Child Arrangements Order', icon: 'UserGroupIcon' },
    { label: 'Parties', value: 'Smith v Jones', icon: 'UsersIcon' },
    { label: 'Court', value: 'Family Court, Bristol', icon: 'BuildingLibraryIcon' },
    { label: 'Case Number', value: 'BS22F01234', icon: 'HashtagIcon' },
    { label: 'Key Dates', value: 'Next hearing: 18 Apr 2025', icon: 'CalendarDaysIcon' },
    { label: 'AI Profile', value: 'Building your case profile…', icon: 'SparklesIcon' },
  ];

  const insights = [
    { icon: 'ExclamationTriangleIcon', text: '3 urgent deadlines identified', color: 'text-orange-500', bg: 'rgba(251,146,60,0.08)', border: 'rgba(251,146,60,0.25)' },
    { icon: 'BookOpenIcon', text: '5 relevant precedent cases found', color: 'text-purple-500', bg: 'rgba(167,139,250,0.08)', border: 'rgba(167,139,250,0.25)' },
    { icon: 'DocumentTextIcon', text: '4 recommended documents to file', color: 'text-blue-500', bg: 'rgba(59,130,246,0.08)', border: 'rgba(59,130,246,0.25)' },
    { icon: 'SparklesIcon', text: 'AI strategy brief ready', color: 'text-gold-600', bg: 'rgba(201,168,76,0.08)', border: 'rgba(201,168,76,0.3)' },
  ];

  useEffect(() => {
    setStep(0);
    setShowInsights(false);
    const timers: ReturnType<typeof setTimeout>[] = [];
    steps.forEach((_, i) => {
      timers.push(setTimeout(() => setStep(i + 1), 500 + i * 650));
    });
    timers.push(setTimeout(() => setShowInsights(true), 500 + steps.length * 650 + 400));
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <div className="flex flex-col h-full p-4 gap-3">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'rgba(201,168,76,0.12)', border: '1px solid rgba(201,168,76,0.4)' }}>
          <Icon name="BoltIcon" size={18} className="text-gold-600" />
        </div>
        <div>
          <p className="text-xs font-display font-700 text-navy-900">Activate Your Case</p>
          <p className="text-xs text-navy-600/50">AI builds your complete legal profile</p>
        </div>
        <div className="ml-auto text-xs font-display font-700 text-navy-600/50">{Math.min(step, steps.length)}/{steps.length}</div>
      </div>

      {/* Progress bar */}
      <div className="w-full h-1.5 rounded-full bg-gray-100 overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.min((step / steps.length) * 100, 100)}%`, background: 'linear-gradient(90deg, #C9A84C, #D4B866)' }} />
      </div>

      {/* Steps */}
      <div className="flex flex-col gap-1.5 flex-1">
        {steps.map((s, i) => (
          <div
            key={s.label}
            className="flex items-center gap-3 rounded-xl px-3 py-2 transition-all duration-500"
            style={{
              background: i < step ? (i === steps.length - 1 ? 'rgba(201,168,76,0.08)' : 'rgba(34,197,94,0.06)') : '#f5f6f8',
              border: `1px solid ${i < step ? (i === steps.length - 1 ? 'rgba(201,168,76,0.3)' : 'rgba(34,197,94,0.25)') : 'rgba(26,53,96,0.10)'}`,
              opacity: i > step ? 0.4 : 1,
            }}
          >
            <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 transition-all duration-500" style={{ background: i < step ? (i === steps.length - 1 ? 'rgba(201,168,76,0.15)' : 'rgba(34,197,94,0.15)') : 'rgba(26,53,96,0.06)' }}>
              {i < step ? (
                i === steps.length - 1 ? <Icon name="SparklesIcon" size={12} className="text-gold-600" /> : <Icon name="CheckIcon" size={12} className="text-green-500" />
              ) : (
                <Icon name={s.icon as any} size={12} className="text-navy-400" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-navy-600/60" style={{ fontSize: '9px' }}>{s.label}</p>
              <p className="font-display font-600 text-navy-900 text-xs truncate">{i < step ? s.value : '—'}</p>
            </div>
            {i === step - 1 && i === steps.length - 1 && (
              <div className="flex gap-0.5">{[0, 1, 2].map(j => <div key={j} className="w-1 h-1 rounded-full bg-gold-400" style={{ animation: `bounce 1s ease-in-out ${j * 0.15}s infinite` }} />)}</div>
            )}
          </div>
        ))}
      </div>

      {/* AI insights */}
      {showInsights && (
        <div className="grid grid-cols-2 gap-1.5" style={{ animation: 'fadeSlideUp 0.4s ease both' }}>
          {insights.map((ins, i) => (
            <div key={i} className="flex items-center gap-2 rounded-xl px-2.5 py-2" style={{ background: ins.bg, border: `1px solid ${ins.border}`, animationDelay: `${i * 0.1}s`, animation: 'fadeSlideUp 0.35s ease both' }}>
              <Icon name={ins.icon as any} size={11} className={ins.color} />
              <span className="text-navy-700 font-display font-600 leading-tight" style={{ fontSize: '8.5px' }}>{ins.text}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* ─────────────────────────────────────────────
   STEP 5 — COURT FILING TRACKER
───────────────────────────────────────────── */
const CourtFilingTrackerPreview: React.FC = () => {
  const [activeRow, setActiveRow] = useState(0);
  const [showDetail, setShowDetail] = useState(false);

  const filings = [
    { ref: 'C79-001', title: 'Enforcement Application', status: 'Filed', date: '3 Dec 2024', court: 'Bristol FC', urgency: 'high', color: 'text-green-500', bg: 'rgba(34,197,94,0.08)', border: 'rgba(34,197,94,0.25)' },
    { ref: 'C100-002', title: 'Child Arrangements', status: 'Pending', date: '18 Apr 2025', court: 'Bristol FC', urgency: 'urgent', color: 'text-orange-500', bg: 'rgba(251,146,60,0.08)', border: 'rgba(251,146,60,0.25)' },
    { ref: 'FL401-003', title: 'Non-Molestation Order', status: 'Drafting', date: '25 Apr 2025', court: 'Bristol FC', urgency: 'medium', color: 'text-blue-500', bg: 'rgba(59,130,246,0.08)', border: 'rgba(59,130,246,0.25)' },
    { ref: 'D11-004', title: 'Variation Application', status: 'Scheduled', date: '12 May 2025', court: 'Bristol FC', urgency: 'low', color: 'text-purple-500', bg: 'rgba(167,139,250,0.08)', border: 'rgba(167,139,250,0.25)' },
  ];

  const urgencyLabels: Record<string, { label: string; color: string; bg: string }> = {
    urgent: { label: '5 days', color: 'text-orange-700', bg: 'rgba(251,146,60,0.15)' },
    high: { label: 'Filed', color: 'text-green-700', bg: 'rgba(34,197,94,0.12)' },
    medium: { label: '12 days', color: 'text-blue-700', bg: 'rgba(59,130,246,0.12)' },
    low: { label: '29 days', color: 'text-purple-700', bg: 'rgba(167,139,250,0.12)' },
  };

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveRow(prev => (prev + 1) % filings.length);
      setShowDetail(false);
      setTimeout(() => setShowDetail(true), 300);
    }, 1800);
    setShowDetail(true);
    return () => clearInterval(interval);
  }, []);

  const active = filings[activeRow];
  const urg = urgencyLabels[active.urgency];

  return (
    <div className="flex flex-col h-full p-4 gap-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-display font-700 text-navy-900">Court Filing Tracker</p>
          <p className="text-xs text-navy-600/50">4 active filings · Case BS22F01234</p>
        </div>
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full" style={{ background: 'rgba(251,146,60,0.10)', border: '1px solid rgba(251,146,60,0.3)' }}>
          <Icon name="ExclamationTriangleIcon" size={10} className="text-orange-500" />
          <span className="text-orange-700 font-display font-600" style={{ fontSize: '9px' }}>1 URGENT</span>
        </div>
      </div>

      {/* Filing rows */}
      <div className="flex flex-col gap-1.5">
        {filings.map((f, i) => (
          <div
            key={f.ref}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition-all duration-400 cursor-pointer"
            style={{
              background: i === activeRow ? f.bg : '#fafbfc',
              border: `1px solid ${i === activeRow ? f.border : 'rgba(26,53,96,0.10)'}`,
              transform: i === activeRow ? 'translateX(3px)' : 'translateX(0)',
            }}
          >
            <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: i === activeRow ? f.bg : 'rgba(26,53,96,0.05)', border: `1px solid ${i === activeRow ? f.border : 'rgba(26,53,96,0.10)'}` }}>
              <Icon name="DocumentTextIcon" size={13} className={i === activeRow ? f.color : 'text-navy-400'} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="font-display font-700 text-navy-900 text-xs truncate">{f.title}</p>
                <span className="font-display font-600 text-navy-600/40 flex-shrink-0" style={{ fontSize: '8px' }}>{f.ref}</span>
              </div>
              <p className="text-navy-600/50" style={{ fontSize: '9px' }}>{f.court} · {f.date}</p>
            </div>
            <div className="flex flex-col items-end gap-1">
              <span className="px-2 py-0.5 rounded-full font-display font-600" style={{ background: urg.bg, color: urg.color, fontSize: '8px' }}>{urg.label}</span>
              <span className={`font-display font-600 ${f.color}`} style={{ fontSize: '8px' }}>{f.status}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Detail panel */}
      {showDetail && (
        <div className="rounded-xl p-3 flex flex-col gap-2" style={{ background: active.bg, border: `1px solid ${active.border}`, animation: 'fadeSlideUp 0.35s ease both', flex: 1 }}>
          <div className="flex items-center gap-2">
            <Icon name="SparklesIcon" size={12} className="text-gold-600" />
            <p className="font-display font-700 text-navy-900" style={{ fontSize: '10px' }}>AI Filing Assistant</p>
          </div>
          <p className="text-navy-700 leading-relaxed" style={{ fontSize: '9px' }}>
            {active.urgency === 'urgent' ?'⚠ Deadline in 5 days. I\'ve pre-filled your bundle with supporting evidence. Ready to submit?'
              : active.urgency === 'high' ?'✓ Filed successfully. I\'ll monitor for court acknowledgement and notify you.'
              : active.urgency === 'medium' ?'Draft 80% complete. 2 sections need your input before filing.' :'Scheduled for 12 May. I\'ll send a reminder 7 days before the deadline.'}
          </p>
          <div className="flex gap-1.5 mt-auto">
            <div className="px-2.5 py-1.5 rounded-lg text-xs font-display font-600 text-white" style={{ background: 'linear-gradient(135deg, #1a3560, #234a85)', fontSize: '9px' }}>View Filing</div>
            <div className="px-2.5 py-1.5 rounded-lg text-xs font-display font-600" style={{ background: 'rgba(26,53,96,0.08)', color: '#1a3560', fontSize: '9px' }}>Ask AI</div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ─────────────────────────────────────────────
   STEPS ARRAY
───────────────────────────────────────────── */
export const walkthroughSteps: WalkthroughStep[] = [
  {
    id: 'ai-assistant',
    label: 'AI Assistant',
    title: 'Your 24/7 Legal Expert',
    subtitle: 'Ask anything about UK family law. Get instant, case-specific guidance — like having a solicitor on call, without the £300/hr bill.',
    icon: 'SparklesIcon',
    accentColor: 'text-gold-600',
    accentBg: 'rgba(201,168,76,0.10)',
    accentBorder: 'rgba(201,168,76,0.45)',
    preview: <AIConversationPreview />,
  },
  {
    id: 'dashboard',
    label: 'Dashboard Tools',
    title: '9 Powerful Tools. One Dashboard.',
    subtitle: 'Every tool you need to manage your case — from document building to contact logging — all in one place, always up to date.',
    icon: 'Squares2X2Icon',
    accentColor: 'text-blue-500',
    accentBg: 'rgba(59,130,246,0.08)',
    accentBorder: 'rgba(59,130,246,0.35)',
    preview: <DashboardToolsPreview />,
  },
  {
    id: 'document-builder',
    label: 'Document Builder',
    title: 'Court-Ready Docs in Minutes.',
    subtitle: 'Choose from 50+ legal templates. The AI auto-fills from your case data, producing court-ready documents in under 2 minutes.',
    icon: 'DocumentTextIcon',
    accentColor: 'text-blue-500',
    accentBg: 'rgba(59,130,246,0.08)',
    accentBorder: 'rgba(59,130,246,0.35)',
    preview: <DocumentBuilderPreview />,
  },
  {
    id: 'case-activation',
    label: 'Case Activation',
    title: 'Activate. AI Does the Rest.',
    subtitle: 'Enter your case details once. The AI builds your complete legal profile, flags urgent deadlines, and surfaces relevant precedents automatically.',
    icon: 'BoltIcon',
    accentColor: 'text-emerald-500',
    accentBg: 'rgba(52,211,153,0.08)',
    accentBorder: 'rgba(52,211,153,0.35)',
    preview: <CaseActivationPreview />,
  },
  {
    id: 'filing-tracker',
    label: 'Filing Tracker',
    title: 'Never Miss a Court Deadline.',
    subtitle: 'Track every filing, deadline, and hearing in one place. The AI monitors your case and alerts you before anything slips through the cracks.',
    icon: 'CalendarDaysIcon',
    accentColor: 'text-orange-500',
    accentBg: 'rgba(251,146,60,0.08)',
    accentBorder: 'rgba(251,146,60,0.35)',
    preview: <CourtFilingTrackerPreview />,
  },
];

/* ─────────────────────────────────────────────
   SHARED WALKTHROUGH CONTENT (used by homepage + /demo)
───────────────────────────────────────────── */
interface WalkthroughContentProps {
  showHeader?: boolean;
  showTrustStrip?: boolean;
  showCTA?: boolean;
}

export const WalkthroughContent: React.FC<WalkthroughContentProps> = ({
  showHeader = true,
  showTrustStrip = true,
  showCTA = false,
}) => {
  const [activeStep, setActiveStep] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const sectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!autoPlay) return;
    const interval = setInterval(() => {
      setActiveStep(prev => (prev + 1) % walkthroughSteps.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [autoPlay]);

  const handleStepClick = useCallback((i: number) => {
    setActiveStep(i);
    setAutoPlay(false);
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('revealed'); }),
      { threshold: 0.08 }
    );
    const els = sectionRef.current?.querySelectorAll('.reveal-hidden');
    els?.forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const current = walkthroughSteps[activeStep];

  return (
    <div ref={sectionRef} className="w-full">
      <style>{`
        @keyframes fadeSlideUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes bounce {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-4px); }
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
        @keyframes progressBar {
          from { width: 0%; }
          to { width: 100%; }
        }
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
        .walkthrough-preview-enter {
          animation: fadeSlideUp 0.45s cubic-bezier(0.34,1.2,0.64,1) both;
        }
        .reveal-hidden { opacity: 0; transform: translateY(20px); transition: opacity 0.6s ease, transform 0.6s ease; }
        .reveal-hidden.revealed { opacity: 1; transform: translateY(0); }
      `}</style>

      {showHeader && (
        <div className="reveal-hidden mb-10 sm:mb-14 max-w-2xl">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-px bg-gold-500" />
            <span className="label-tag text-gold-600">See it In Action</span>
          </div>
          <h2 className="section-title text-navy-900 leading-tight mb-4">
            Watch CourtCraft Work<br />
            <span className="text-gold-gradient">For You, Live.</span>
          </h2>
          <p className="text-navy-600/70 text-sm sm:text-base leading-relaxed">
            Explore the five core tools that thousands of self-representing litigants rely on every day. Click any feature to see it live.
          </p>
        </div>
      )}

      {/* Main layout */}
      <div className="reveal-hidden grid grid-cols-1 lg:grid-cols-5 gap-6 lg:gap-8 items-start">

        {/* Left: Step selector */}
        <div className="lg:col-span-2 flex flex-col gap-2.5">
          {walkthroughSteps.map((step, i) => (
            <button
              key={step.id}
              onClick={() => handleStepClick(i)}
              className="group text-left rounded-2xl p-4 sm:p-5 transition-all duration-400 focus:outline-none"
              style={{
                background: i === activeStep ? step.accentBg : '#ffffff',
                border: `1.5px solid ${i === activeStep ? step.accentBorder : 'rgba(26,53,96,0.10)'}`,
                boxShadow: i === activeStep ? `0 8px 32px ${step.accentBg}` : '0 2px 8px rgba(26,53,96,0.04)',
                transform: i === activeStep ? 'translateX(4px)' : 'translateX(0)',
              }}
            >
              <div className="flex items-start gap-3.5">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-all duration-300"
                  style={{
                    background: i === activeStep ? step.accentBg : 'rgba(26,53,96,0.05)',
                    border: `1px solid ${i === activeStep ? step.accentBorder : 'rgba(26,53,96,0.10)'}`,
                  }}
                >
                  <Icon name={step.icon as any} size={18} className={i === activeStep ? step.accentColor : 'text-navy-400'} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="label-tag" style={{ color: i === activeStep ? 'var(--gold-600, #C9A84C)' : 'rgba(26,53,96,0.4)', fontSize: '9px' }}>
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="font-display font-700 text-navy-900 text-sm">{step.label}</span>
                    {i === activeStep && (
                      <div className="ml-auto w-1.5 h-1.5 rounded-full bg-gold-400 flex-shrink-0" style={{ animation: 'pulse 2s ease infinite' }} />
                    )}
                  </div>
                  <p className={`text-xs leading-relaxed transition-all duration-300 ${i === activeStep ? 'text-navy-700' : 'text-navy-600/50'}`}>
                    {step.subtitle}
                  </p>
                </div>
              </div>

              {i === activeStep && autoPlay && (
                <div className="mt-3 w-full h-0.5 rounded-full bg-gray-100 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ background: step.accentBorder, animation: 'progressBar 6s linear forwards' }}
                  />
                </div>
              )}
            </button>
          ))}

          {showCTA && (
            <div className="mt-2 p-4 rounded-2xl" style={{ background: 'linear-gradient(135deg, rgba(26,53,96,0.04), rgba(201,168,76,0.06))', border: '1.5px solid rgba(201,168,76,0.25)' }}>
              <p className="text-xs font-display font-700 text-navy-900 mb-1">Ready to take control?</p>
              <p className="text-xs text-navy-600/60 mb-3">Join thousands of self-representing litigants using CourtCraft.</p>
              <a
                href="https://courtcraftadvocate.com/register"
                className="block w-full text-center py-2.5 rounded-xl text-xs font-display font-700 text-white transition-opacity hover:opacity-90"
                style={{ background: 'linear-gradient(135deg, #C9A84C, #D4B866)' }}
              >
                Get Started
              </a>
            </div>
          )}
        </div>

        {/* Right: Live preview window */}
        <div className="lg:col-span-3">
          <div
            className="rounded-2xl overflow-hidden"
            style={{
              border: '1.5px solid rgba(26,53,96,0.12)',
              boxShadow: '0 24px 64px rgba(26,53,96,0.12), 0 4px 16px rgba(26,53,96,0.06)',
              background: '#ffffff',
            }}
          >
            {/* Window chrome */}
            <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100" style={{ background: '#f8f9fc' }}>
              <div className="flex gap-1.5">
                <div className="w-3 h-3 rounded-full bg-red-400/70" />
                <div className="w-3 h-3 rounded-full bg-yellow-400/70" />
                <div className="w-3 h-3 rounded-full bg-green-400/70" />
              </div>
              <div className="flex-1 flex justify-center">
                <div className="flex items-center gap-2 px-3 py-1 rounded-lg" style={{ background: 'rgba(26,53,96,0.05)', border: '1px solid rgba(26,53,96,0.08)' }}>
                  <Icon name="LockClosedIcon" size={10} className="text-navy-400" />
                  <span className="text-navy-500/60" style={{ fontSize: '10px' }}>courtcraftadvocate.com/dashboard</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg" style={{ background: current.accentBg, border: `1px solid ${current.accentBorder}` }}>
                <Icon name={current.icon as any} size={10} className={current.accentColor} />
                <span className={`font-display font-600 ${current.accentColor}`} style={{ fontSize: '9px' }}>{current.label}</span>
              </div>
            </div>

            {/* Preview content */}
            <div key={activeStep} className="walkthrough-preview-enter" style={{ height: '440px' }}>
              {current.preview}
            </div>
          </div>

          {/* Step dots */}
          <div className="flex justify-center gap-2 mt-4">
            {walkthroughSteps.map((_, i) => (
              <button
                key={i}
                onClick={() => handleStepClick(i)}
                className="transition-all duration-300 rounded-full focus:outline-none"
                style={{
                  width: i === activeStep ? '24px' : '8px',
                  height: '8px',
                  background: i === activeStep ? '#C9A84C' : 'rgba(26,53,96,0.15)',
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {showTrustStrip && (
        <div className="reveal-hidden mt-12 sm:mt-16 pt-8 border-t border-gray-100">
          <div className="flex flex-wrap justify-center gap-x-8 gap-y-3">
            {[
              { icon: 'SparklesIcon', text: 'AI trained on UK family law' },
              { icon: 'ShieldCheckIcon', text: 'AES-256 encrypted storage' },
              { icon: 'DocumentTextIcon', text: '50+ court-ready templates' },
              { icon: 'ClockIcon', text: 'Available 24/7, no waiting' },
              { icon: 'CurrencyPoundIcon', text: 'Less than 1 hour of solicitor fees' },
            ].map(item => (
              <div key={item.text} className="flex items-center gap-2">
                <Icon name={item.icon as any} size={13} className="text-gold-500 flex-shrink-0" />
                <span className="text-navy-600/60 text-xs">{item.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* ─────────────────────────────────────────────
   DEFAULT EXPORT — homepage section wrapper
───────────────────────────────────────────── */
const InteractiveWalkthrough: React.FC = () => (
  <section id="walkthrough" className="py-16 sm:py-24 px-4 sm:px-6 overflow-hidden" style={{ background: 'linear-gradient(180deg, #f8f9fc 0%, #ffffff 100%)' }}>
    <div className="max-w-7xl mx-auto">
      <WalkthroughContent showHeader showTrustStrip showCTA={false} />
    </div>
  </section>
);

export default InteractiveWalkthrough;
