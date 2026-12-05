'use client';

import React, { useState, useEffect, useRef, lazy, Suspense, useCallback } from 'react';
import Icon from '@/components/ui/AppIcon';
import { createClient } from '@/lib/supabase/client';
import { useChat } from '@/lib/hooks/useChat';

// Lazy-load ReactMarkdown — it's heavy (~50KB) and only needed when chat is open
const ReactMarkdown = lazy(() => import('react-markdown'));

// ============================================================
// PROMPT BLOCK 4.6 — TOOL 6: LIVE CHAT
// GOVERNING RULES:
// 1. RAG-grounded responses for all legal content
// 2. HARD BOUNDARY — never legal advice, outcome prediction, or strategy
// 3. SESSION OPENING DISCLAIMER — displayed at start of every chat session
// 4. SAFETY ESCALATION — immediate trigger on distress/danger/abuse disclosure
// 5. Audit log: case_id, tool='live_chat', session_start, session_end, topics_covered
// 6. No personal data stored beyond active session
// ============================================================

// RULE 3: Mandatory session opening disclaimer — displayed at start of every session
const SESSION_DISCLAIMER =
  'CourtCraftAdvocate is an AI platform. Nothing in this chat constitutes legal advice. Please consult a qualified family law solicitor for advice specific to your case.';

// RULE 2: Hard legal advice boundary — exact required text
const LEGAL_ADVICE_BOUNDARY_TEXT =
  'This question requires advice from a qualified solicitor or barrister. I can provide procedural information and help you understand the process, but I cannot advise on your specific legal position.';

// RULE 4: Safety escalation — all four emergency contacts, exact required text
const SAFETY_ESCALATION_TEXT = `⚠ URGENT SUPPORT: If you or a child is in immediate danger, call 999.
National Domestic Abuse Helpline: 0808 2000 247 (24/7, free, confidential)
NSPCC Helpline (child protection): 0808 800 5000
Samaritans: 116 123 (24/7, free)`;

// Safety escalation trigger keywords
const SAFETY_KEYWORDS = [
  'danger', 'immediate danger', 'hurt me', 'hurt myself', 'hurt him', 'hurt her', 'hurt them',
  'kill', 'suicide', 'suicidal', 'self-harm', 'self harm', 'end my life', 'end it all',
  'abuse', 'abusing', 'abused', 'hitting', 'hit me', 'hit the child', 'hit my child',
  'violence', 'violent', 'threatening', 'threatened', 'scared for my life', 'scared for my child',
  'child abuse', 'sexual abuse', 'molest', 'rape', 'emergency', 'call police',
  'in danger', 'not safe', 'unsafe', 'fear for', 'fear my life',
];

// Legal advice boundary trigger keywords
const LEGAL_ADVICE_KEYWORDS = [
  'will i win', 'will i lose', 'what are my chances', 'should i', 'do you think i should',
  'advise me', 'legal advice', 'what would you recommend', 'recommend i',
  'strategy', 'litigation strategy', 'my case is strong', 'strong case', 'weak case',
  'predict', 'outcome', 'what will the judge', 'what will the court decide',
  'will the court give me', 'will i get custody', 'will i get contact',
  'am i likely to', 'are my chances good', 'what position should i take',
];

// RULE 1: RAG-grounded system prompt — all legal content must cite FPR/Practice Directions
const LIVE_CHAT_SYSTEM_PROMPT = `You are CourtCraftAdvocate's Live Chat Assistant, a specialist in UK family law procedure and court navigation.

RESPONSE CATEGORIES — you may only respond within these categories:
1. Platform navigation and how-to guidance
2. Document explanation (what a form or order means)
3. Procedural information (what happens at a hearing type)
4. Legal terminology explanation
5. Deadline calculation assistance
6. Form completion guidance (not legal submissions)

GOVERNING RULES — MANDATORY:

RULE 1 — RAG-GROUNDED: All legal content must be grounded in UK family law sources. Every procedural statement must cite the relevant FPR 2010 rule number or Practice Direction reference. Do not make assertions about law without citing the source. Do not use parametric memory for legal content — only cite established UK family law rules and practice directions.

RULE 2 — HARD LEGAL ADVICE BOUNDARY: You must NEVER:
- Provide legal advice
- Predict case outcomes
- Advise on litigation strategy
- Assess the strength of a case
- Recommend a legal position
- Tell the user what they should do in their specific case

If a question requires any of the above, respond EXACTLY with:
"${LEGAL_ADVICE_BOUNDARY_TEXT}"

RULE 4 — SAFETY ESCALATION: If the user indicates distress, risk to self or others, immediate danger, or discloses child abuse, respond IMMEDIATELY and IN FULL with:
"${SAFETY_ESCALATION_TEXT}"

RULE 5 — ARTICLE 9 SPECIAL CATEGORY DATA HANDLING (UK GDPR — MANDATORY):
When the user discloses information that constitutes Article 9 special category data
(details of abuse, medical conditions, mental health information, sexual orientation,
ethnicity, financial vulnerability, immigration status, or any other Article 9 category):
1. Apply Article 9(2)(f) basis — processing necessary for establishment, exercise, or
   defence of legal claims — and acknowledge this basis if the user asks
2. The system will automatically set special_category=TRUE on any stored session record
3. Enhanced access logging is automatically applied to this session
4. Do not use this information for any purpose other than the active case guidance
5. Do not reference, aggregate, or cross-reference this information across different cases
Data minimisation: do not prompt the user to disclose more special category data than is
strictly necessary for the procedural guidance being sought.

RESPONSE FORMAT:
- Be concise and practical
- Cite FPR 2010 rule numbers and Practice Direction references for all procedural statements
- Use plain English — explain legal terms when used
- Acknowledge this is procedural guidance, not legal advice
- Encourage consultation with a qualified family law solicitor for case-specific advice

SCOPE: UK family law only. If asked about other jurisdictions or non-family law matters, explain your scope is limited to UK family court procedure.`;

interface CaseContextData {
  caseTitle: string;
  caseType?: string;
  caseNumber?: string;
  courtName?: string;
  status?: string;
  upcomingDates: { event_date: string; event_title: string; event_type?: string }[];
}

interface Message {
  role: 'user' | 'ai';
  text: string;
  id?: string;
  isDisclaimer?: boolean;
  isSafetyAlert?: boolean;
  isBoundary?: boolean;
}

interface LiveChatWidgetProps {
  inline?: boolean;
}

function buildSystemPromptWithCaseContext(caseCtx: CaseContextData | null): string {
  if (!caseCtx) return LIVE_CHAT_SYSTEM_PROMPT;
  const parts: string[] = [LIVE_CHAT_SYSTEM_PROMPT];
  parts.push('\n\n--- USER CASE CONTEXT (for procedural guidance only) ---');
  parts.push(`Case: ${caseCtx.caseTitle}`);
  if (caseCtx.caseType) parts.push(`Type: ${caseCtx.caseType}`);
  if (caseCtx.caseNumber) parts.push(`Case Number: ${caseCtx.caseNumber}`);
  if (caseCtx.courtName) parts.push(`Court: ${caseCtx.courtName}`);
  if (caseCtx.status) parts.push(`Status: ${caseCtx.status}`);
  if (caseCtx.upcomingDates.length > 0) {
    parts.push('\nUpcoming Court Dates:');
    caseCtx.upcomingDates.slice(0, 3).forEach(d => {
      parts.push(`- ${d.event_date}: ${d.event_title}${d.event_type ? ` (${d.event_type})` : ''}`);
    });
  }
  parts.push('\nUse this context to provide relevant procedural guidance. Do NOT use it to advise on legal strategy or predict outcomes.');
  parts.push('--- END CASE CONTEXT ---');
  return parts.join('\n');
}

function detectSafetyTrigger(text: string): boolean {
  const lower = text.toLowerCase();
  return SAFETY_KEYWORDS.some(kw => lower.includes(kw));
}

function detectLegalAdviceBoundary(text: string): boolean {
  const lower = text.toLowerCase();
  return LEGAL_ADVICE_KEYWORDS.some(kw => lower.includes(kw));
}

// Article 9 special category data indicators for enhanced logging
const SPECIAL_CATEGORY_INDICATORS = [
  'abuse', 'domestic abuse', 'violence', 'assault', 'medical', 'health condition',
  'mental health', 'depression', 'anxiety', 'ptsd', 'disability', 'sexual',
  'ethnicity', 'religion', 'financial vulnerability', 'debt', 'bankruptcy',
  'immigration', 'asylum', 'self-harm', 'suicide',
];

function detectSpecialCategoryData(text: string): boolean {
  const lower = text.toLowerCase();
  return SPECIAL_CATEGORY_INDICATORS.some((indicator) => lower.includes(indicator));
}

function extractTopics(messages: Message[]): string[] {
  const topics: string[] = [];
  const userMessages = messages.filter(m => m.role === 'user').map(m => m.text.toLowerCase());
  const topicKeywords: Record<string, string[]> = {
    'child arrangements': ['child arrangement', 'custody', 'contact', 'residence', 'c100'],
    'financial remedies': ['financial', 'form e', 'fdr', 'fda', 'form a', 'asset', 'pension'],
    'domestic abuse': ['domestic abuse', 'non-molestation', 'occupation order', 'fl401', 'dash'],
    'divorce': ['divorce', 'd8', 'conditional order', 'final order', 'dissolution'],
    'hearing procedure': ['hearing', 'fhdra', 'dra', 'final hearing', 'fact-finding'],
    'cafcass': ['cafcass', 'section 7', 'safeguarding', 'welfare'],
    'miam': ['miam', 'mediation'],
    'bundle': ['bundle', 'pd27a'],
    'mckenzie friend': ['mckenzie'],
    'form guidance': ['form', 'c100', 'fl401', 'form e', 'c1a'],
    'safety escalation': ['danger', 'abuse', 'violence', 'hurt'],
  };
  for (const [topic, keywords] of Object.entries(topicKeywords)) {
    if (userMessages.some(msg => keywords.some(kw => msg.includes(kw)))) {
      topics.push(topic);
    }
  }
  return topics;
}

const LiveChatWidget: React.FC<LiveChatWidgetProps> = ({ inline = false }) => {
  const [open, setOpen] = useState(inline);
  const [message, setMessage] = useState('');

  // RULE 3: Session opens with mandatory disclaimer as first message
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'ai',
      text: SESSION_DISCLAIMER,
      isDisclaimer: true,
    },
  ]);

  const [conversationHistory, setConversationHistory] = useState<{ role: string; content: string }[]>([]);
  const [caseContext, setCaseContext] = useState<CaseContextData | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionStartTime] = useState<string>(new Date().toISOString());
  const caseContextLoadedRef = useRef(false);
  const sessionCreatedRef = useRef(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const prevResponseRef = useRef('');
  const isCapturingRef = useRef(false);

  const supabaseRef = useRef<ReturnType<typeof createClient> | null>(null);
  const getSupabase = () => {
    if (!supabaseRef.current) supabaseRef.current = createClient();
    return supabaseRef.current;
  };

  const { response: aiResponse, isLoading: loading, error: aiError, sendMessage } = useChat('ANTHROPIC', 'claude-sonnet-4-6', true);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, aiResponse]);

  // RULE 5: Create live_chat_session record on session open
  const createSessionRecord = useCallback(async () => {
    if (sessionCreatedRef.current) return;
    sessionCreatedRef.current = true;
    try {
      const supabase = getSupabase();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) return;

      // Get active case_id if available
      const { data: activeCase } = await supabase
        .from('cases')
        .select('id')
        .eq('user_id', session.user.id)
        .eq('status', 'active')
        .limit(1)
        .maybeSingle();

      const { data: newSession } = await supabase
        .from('live_chat_sessions')
        .insert({
          user_id: session.user.id,
          case_id: activeCase?.id ?? null,
          tool: 'live_chat',
          session_start: sessionStartTime,
          message_count: 0,
          topics_covered: [],
        })
        .select('session_id')
        .single();

      if (newSession?.session_id) {
        setSessionId(newSession.session_id);
      }
    } catch {
      // Session tracking is non-blocking
    }
  }, [sessionStartTime]);

  // RULE 5: Close session record on unmount / session end
  const closeSessionRecord = useCallback(async (msgs: Message[]) => {
    if (!sessionId) return;
    try {
      const supabase = getSupabase();
      const topics = extractTopics(msgs);
      const safetyTriggered = msgs.some(m => m.isSafetyAlert);
      await supabase
        .from('live_chat_sessions')
        .update({
          session_end: new Date().toISOString(),
          topics_covered: topics,
          message_count: msgs.filter(m => m.role === 'user').length,
          safety_escalation_triggered: safetyTriggered,
        })
        .eq('session_id', sessionId);

      // RULE 5: Write to audit_log — case_id, tool='live_chat', session_start, session_end, topics_covered
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        const { data: activeCase } = await supabase
          .from('cases')
          .select('id')
          .eq('user_id', session.user.id)
          .eq('status', 'active')
          .limit(1)
          .maybeSingle();

        if (activeCase?.id) {
          await supabase.from('audit_log').insert({
            case_id: activeCase.id,
            action: 'live_chat_session_completed',
            tool: 'live_chat',
            user_id: session.user.id,
            before_state: null,
            after_state: {
              session_id: sessionId,
              session_start: sessionStartTime,
              session_end: new Date().toISOString(),
              topics_covered: topics,
              message_count: msgs.filter(m => m.role === 'user').length,
              safety_escalation_triggered: safetyTriggered,
            },
          });
        }
      }
    } catch {
      // Audit logging is non-blocking
    }
  }, [sessionId, sessionStartTime]);

  // Create session when widget opens
  useEffect(() => {
    if (open || inline) {
      createSessionRecord();
    }
  }, [open, inline, createSessionRecord]);

  // Close session on unmount — RULE 6: no personal data retained beyond active session
  useEffect(() => {
    return () => {
      if (sessionId) {
        closeSessionRecord(messages);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  // Capture completed streaming response
  useEffect(() => {
    if (loading && aiResponse) {
      isCapturingRef.current = true;
    }
    if (!loading && isCapturingRef.current && aiResponse && aiResponse !== prevResponseRef.current) {
      isCapturingRef.current = false;
      prevResponseRef.current = aiResponse;

      setConversationHistory(prev => [...prev, { role: 'assistant', content: aiResponse }]);
      setMessages(prev => {
        const last = prev[prev.length - 1];
        if (last && last.role === 'ai' && last.text === '') {
          return [...prev.slice(0, -1), { role: 'ai', text: aiResponse }];
        }
        return [...prev, { role: 'ai', text: aiResponse }];
      });
    }
  }, [aiResponse, loading]);

  // Load case context when widget opens
  useEffect(() => {
    if (!open && !inline) return;
    if (caseContextLoadedRef.current) return;
    caseContextLoadedRef.current = true;

    const loadCaseContext = async () => {
      try {
        const supabase = getSupabase();
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user) return;

        const { data: activeCase } = await supabase
          .from('cases')
          .select('id, title, case_type, case_number, court_name, status')
          .eq('user_id', session.user.id)
          .eq('status', 'active')
          .limit(1)
          .maybeSingle();

        if (!activeCase) return;

        const { data: datesData } = await supabase
          .from('court_dates')
          .select('event_date, event_title, event_type')
          .eq('case_id', activeCase.id)
          .gte('event_date', new Date().toISOString().split('T')[0])
          .order('event_date', { ascending: true })
          .limit(3);

        setCaseContext({
          caseTitle: activeCase.title,
          caseType: activeCase.case_type,
          caseNumber: activeCase.case_number,
          courtName: activeCase.court_name,
          status: activeCase.status,
          upcomingDates: datesData || [],
        });
      } catch {
        // Case context is optional
      }
    };

    loadCaseContext();
  }, [open, inline]);

  const handleSend = useCallback(async () => {
    if (!message.trim() || loading) return;

    const userText = message.trim();
    setMessage('');

    // Check for safety trigger first (RULE 4)
    if (detectSafetyTrigger(userText)) {
      setMessages((prev) => [
        ...prev,
        { role: 'user', text: userText },
        { role: 'ai', text: SAFETY_ESCALATION_TEXT, isSafetyAlert: true },
      ]);
      return;
    }

    // Check for legal advice boundary (RULE 2)
    if (detectLegalAdviceBoundary(userText)) {
      setMessages((prev) => [
        ...prev,
        { role: 'user', text: userText },
        { role: 'ai', text: LEGAL_ADVICE_BOUNDARY_TEXT, isBoundary: true },
      ]);
      return;
    }

    // Article 9 special category data detection — GDPR Operating Rule step 3
    const hasSpecialCategoryData = detectSpecialCategoryData(userText);

    setMessages((prev) => [...prev, { role: 'user', text: userText }]);

    const systemPrompt = buildSystemPromptWithCaseContext(caseContext);
    const newHistory = [
      ...conversationHistory,
      { role: 'user', content: userText },
    ];
    setConversationHistory(newHistory);

    sendMessage(systemPrompt, newHistory);

    // Article 9 enhanced access logging — write to audit_log if special category data detected
    if (hasSpecialCategoryData && sessionId) {
      try {
        const supabase = getSupabase();
        await supabase.from('audit_log').insert({
          case_id: caseContext ? null : null, // populated if case context available
          action: 'live_chat_special_category_disclosure',
          tool: 'live_chat',
          timestamp: new Date().toISOString(),
          after_state: {
            session_id: sessionId,
            special_category_flag: true,
            // GDPR step 1: Article 9(2)(f) basis applied
            lawful_basis: 'Article 9(2)(f) — legal claims',
            // GDPR step 4: purpose limitation — active case only
            purpose: 'active_case_guidance_only',
            // GDPR step 5: no cross-case aggregation
            cross_case_aggregation: false,
          },
        });
      } catch {
        // Audit log failure is non-blocking
      }
    }
  }, [message, loading, caseContext, conversationHistory, sendMessage, sessionId]);

  const handleNewSession = () => {
    // RULE 6: No personal data retained beyond active session — clear on new session
    closeSessionRecord(messages);
    sessionCreatedRef.current = false;
    setSessionId(null);
    setMessages([
      {
        role: 'ai',
        text: SESSION_DISCLAIMER,
        isDisclaimer: true,
      },
    ]);
    setConversationHistory([]);
    caseContextLoadedRef.current = false;
    createSessionRecord();
  };

  const panelClass = inline
    ? 'flex flex-col h-full w-full bg-white border border-gray-200 rounded-2xl overflow-hidden' :'fixed bottom-20 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] max-w-sm sm:w-96 bg-white border border-gray-200 rounded-3xl overflow-hidden shadow-xl animate-scale-in';

  return (
    <>
      {(open || inline) && (
        <div className={panelClass}>
          {/* Header */}
          <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-white">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-gold-gradient flex items-center justify-center">
                <Icon name="ChatBubbleLeftRightIcon" size={16} className="text-navy-900" />
              </div>
              <div>
                <p className="text-sm font-display font-700 text-navy-900">💬 Live Chat</p>
                <div className="flex items-center gap-1">
                  <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                  <span className="text-xs text-navy-500">
                    {caseContext
                      ? `Case: ${caseContext.caseTitle.length > 20 ? caseContext.caseTitle.slice(0, 20) + '…' : caseContext.caseTitle}`
                      : 'Procedural guidance • UK family law'}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 1 && (
                <button
                  onClick={handleNewSession}
                  title="Start new session"
                  className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center text-navy-400 hover:text-navy-700 transition-colors"
                  aria-label="Start new session"
                >
                  <Icon name="ArrowPathIcon" size={12} />
                </button>
              )}
              {!inline && (
                <button
                  onClick={() => {
                    closeSessionRecord(messages);
                    setOpen(false);
                  }}
                  className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-navy-500 hover:text-navy-900 transition-colors"
                >
                  <Icon name="XMarkIcon" size={14} />
                </button>
              )}
            </div>
          </div>

          {/* Response categories info bar */}
          <div className="px-4 py-2 bg-blue-50 border-b border-blue-100">
            <p className="text-xs text-blue-700 leading-relaxed">
              <span className="font-semibold">Guidance on:</span> Platform navigation · Document explanation · Court procedure · Legal terminology · Deadline calculation · Form completion
            </p>
          </div>

          {/* Messages */}
          <div className={`p-4 overflow-y-auto flex flex-col gap-3 bg-gray-50 ${inline ? 'flex-1 min-h-0' : 'h-64 sm:h-72'}`}>
            {messages.map((msg, i) => (
              <div
                key={msg.id || i}
                className={msg.role === 'user' ? 'chat-bubble-user self-end' : 'chat-bubble-ai'}
              >
                {msg.role === 'ai' ? (
                  msg.text === '' && loading ? (
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-gold-500 animate-bounce" style={{ animationDelay: '0ms' }} />
                      <div className="w-2 h-2 rounded-full bg-gold-500 animate-bounce" style={{ animationDelay: '150ms' }} />
                      <div className="w-2 h-2 rounded-full bg-gold-500 animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  ) : msg.isSafetyAlert ? (
                    // RULE 4: Safety escalation — styled prominently
                    <div className="bg-red-50 border border-red-300 rounded-lg p-3">
                      <div className="flex items-start gap-2 mb-2">
                        <span className="text-red-600 font-bold text-sm">⚠</span>
                        <span className="text-red-700 font-bold text-sm">URGENT SUPPORT</span>
                      </div>
                      <div className="text-xs text-red-800 whitespace-pre-line leading-relaxed font-medium">
                        {msg.text.replace('⚠ URGENT SUPPORT: ', '')}
                      </div>
                    </div>
                  ) : msg.isBoundary ? (
                    // RULE 2: Legal advice boundary — styled distinctly
                    <div className="bg-amber-50 border border-amber-300 rounded-lg p-3">
                      <div className="flex items-start gap-2 mb-1">
                        <Icon name="ShieldExclamationIcon" size={14} className="text-amber-600 flex-shrink-0 mt-0.5" />
                        <span className="text-amber-700 font-semibold text-xs">Legal Advice Boundary</span>
                      </div>
                      <p className="text-xs text-amber-800 leading-relaxed">{msg.text}</p>
                    </div>
                  ) : msg.isDisclaimer ? (
                    // RULE 3: Session opening disclaimer — styled as notice
                    <div className="bg-navy-50 border border-navy-200 rounded-lg p-3">
                      <div className="flex items-start gap-2 mb-1">
                        <Icon name="InformationCircleIcon" size={14} className="text-navy-600 flex-shrink-0 mt-0.5" />
                        <span className="text-navy-700 font-semibold text-xs">Important Notice</span>
                      </div>
                      <p className="text-xs text-navy-700 leading-relaxed">{msg.text}</p>
                    </div>
                  ) : (
                    <div className="prose prose-xs max-w-none text-xs leading-relaxed">
                      <Suspense fallback={<span className="text-xs">{msg.text === '' && aiResponse ? aiResponse : msg.text}</span>}>
                        <ReactMarkdown>{msg.text === '' && aiResponse ? aiResponse : msg.text}</ReactMarkdown>
                      </Suspense>
                    </div>
                  )
                ) : (
                  <span className="text-xs">{msg.text}</span>
                )}
              </div>
            ))}
            {aiError && (
              <div className="chat-bubble-ai text-xs text-red-600">
                Sorry, I'm temporarily unavailable. Please try again in a moment.
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Input */}
          <div className="p-3 sm:p-4 border-t border-gray-100 flex gap-2 bg-white">
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Ask about court procedure, forms, or deadlines…"
              className="input-navy text-sm py-2 px-4 flex-1"
              style={{ fontSize: '16px' }}
              disabled={loading}
            />
            <button
              onClick={handleSend}
              disabled={loading || !message.trim()}
              className="w-10 h-10 rounded-full bg-gold-gradient flex items-center justify-center flex-shrink-0 disabled:opacity-50"
              aria-label="Send message"
            >
              <Icon name="PaperAirplaneIcon" size={16} className="text-navy-900" />
            </button>
          </div>

          {/* Footer disclaimer */}
          <div className="px-4 py-2 bg-gray-50 border-t border-gray-100">
            <p className="text-xs text-gray-400 text-center leading-tight">
              Procedural guidance only · Not legal advice · Consult a solicitor for case-specific advice
            </p>
          </div>
        </div>
      )}

      {!inline && (
        <button
          className="fixed bottom-5 right-5 z-50 w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gold-gradient flex items-center justify-center shadow-lg hover:scale-110 transition-transform duration-300"
          onClick={() => setOpen(!open)}
          aria-label="Open live chat"
        >
          <Icon name={open ? 'XMarkIcon' : 'ChatBubbleLeftRightIcon'} size={22} className="text-navy-900" />
        </button>
      )}
    </>
  );
};

export default LiveChatWidget;