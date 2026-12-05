'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { downloadAgentPDF, downloadAgentDOCX } from '@/lib/agentExport';

interface AgentMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  toolRoundsUsed?: number;
  model?: string;
  mode?: string;
}

interface AttachedFile {
  name: string;
  type: string;
  size: number;
  content: string; // extracted text or base64 data URL for images
  isImage: boolean;
}

/**
 * Replace unpaired UTF-16 surrogates so JSON.stringify → Deno/req.json()
 * never fails with "no low surrogate in string". Tool dumps and session
 * memory can accumulate these from binary/PDF scraps.
 */
function sanitizeUnicode(input: string): string {
  if (!input) return input;
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const next = input.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        out += input[i] + input[i + 1];
        i++;
      } else {
        out += '\uFFFD';
      }
    } else if (c >= 0xdc00 && c <= 0xdfff) {
      out += '\uFFFD';
    } else {
      out += input[i];
    }
  }
  return out;
}

function safeJsonStringify(value: unknown): string {
  return JSON.stringify(value, (_key, v) => (typeof v === 'string' ? sanitizeUnicode(v) : v));
}

function formatReportData(data: Record<string, unknown>): string {
  return JSON.stringify(data, (_key, v) => (typeof v === 'string' ? sanitizeUnicode(v) : v), 2);
}

function AIAgentTab() {
  const [messages, setMessages] = useState<AgentMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [toolActivity, setToolActivity] = useState('');
  const [deepMode, setDeepMode] = useState(false);
  const [sessionMemory, setSessionMemory] = useState('');
  const [showMemory, setShowMemory] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [pdfLoadingIdx, setPdfLoadingIdx] = useState<number | null>(null);
  const [docxLoadingIdx, setDocxLoadingIdx] = useState<number | null>(null);
  const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>([]);
  const [fileProcessing, setFileProcessing] = useState(false);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const pendingReportDataRef = useRef<string[]>([]);
  const reportChunkBufferRef = useRef<{ chunks: string[]; totalChunks: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Check voice support on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognitionAPI = (window as typeof window & { SpeechRecognition?: new () => SpeechRecognition; webkitSpeechRecognition?: new () => SpeechRecognition }).SpeechRecognition || (window as typeof window & { webkitSpeechRecognition?: new () => SpeechRecognition }).webkitSpeechRecognition;
      setVoiceSupported(!!SpeechRecognitionAPI);
    }
  }, []);

  // Load session memory and the transcript from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('superagent_session_memory');
      if (saved) setSessionMemory(sanitizeUnicode(saved));
      const savedMessages = localStorage.getItem('superagent_transcript');
      if (savedMessages) {
        const parsed = JSON.parse(savedMessages);
        if (Array.isArray(parsed) && parsed.length) setMessages(parsed);
      }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    try {
      const capped = messages.slice(-200);
      localStorage.setItem('superagent_transcript', JSON.stringify(capped));
    } catch { /* quota */ }
  }, [messages]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  // Save session memory to localStorage when it changes
  const saveMemory = (mem: string) => {
    const clean = sanitizeUnicode(mem);
    setSessionMemory(clean);
    try { localStorage.setItem('superagent_session_memory', clean); } catch { /* ignore */ }
  };

  // Auto-update session memory after each assistant response
  const updateSessionMemory = (userMsg: string, assistantMsg: string) => {
    const timestamp = new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
    const entry = `[${timestamp}] User: ${sanitizeUnicode(userMsg).slice(0, 800)}${userMsg.length > 800 ? '…' : ''}\nAgent: ${sanitizeUnicode(assistantMsg).slice(0, 1200)}${assistantMsg.length > 1200 ? '…' : ''}`;
    setSessionMemory((prev) => {
      const lines = prev ? prev.split('\n\n') : [];
      lines.push(entry);
      let trimmed = sanitizeUnicode(lines.slice(-60).join('\n\n'));
      if (trimmed.length > 20_000) trimmed = `…[oldest exchanges condensed]\n${trimmed.slice(-20_000)}`;
      try { localStorage.setItem('superagent_session_memory', trimmed); } catch { /* ignore */ }
      return trimmed;
    });
  };

  const stopAgent = () => { if (abortControllerRef.current) abortControllerRef.current.abort(); };

  // Voice input handler
  const toggleVoice = () => {
    if (!voiceSupported) return;
    const SpeechRecognitionAPI = (window as typeof window & { SpeechRecognition?: new () => SpeechRecognition; webkitSpeechRecognition?: new () => SpeechRecognition }).SpeechRecognition || (window as typeof window & { webkitSpeechRecognition?: new () => SpeechRecognition }).webkitSpeechRecognition;
    if (!SpeechRecognitionAPI) return;

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognitionAPI();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-GB';
    recognitionRef.current = recognition;

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);
    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      if (event.results[event.results.length - 1].isFinal) {
        setInput((prev) => (prev ? prev + ' ' + transcript : transcript));
        textareaRef.current?.focus();
      }
    };
    recognition.start();
  };

  // ─── File reading helpers ────────────────────────────────────────────────────

  const readFileAsText = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve((e.target?.result as string) || '');
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsText(file);
    });

  const readFileAsDataURL = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve((e.target?.result as string) || '');
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });

  const readFileAsArrayBuffer = (file: File): Promise<ArrayBuffer> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target?.result as ArrayBuffer);
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsArrayBuffer(file);
    });

  /**
   * Extract plain text from a PDF ArrayBuffer using a simple byte-level scan.
   * This avoids any external PDF library dependency. It finds text stream
   * content between BT/ET markers and strips PDF operators, giving a
   * reasonable plain-text approximation of the document.
   */
  const extractPdfText = (buffer: ArrayBuffer): string => {
    const bytes = new Uint8Array(buffer);
    let text = '';
    // Decode as latin-1 for byte-level scanning
    const raw = Array.from(bytes).map((b) => String.fromCharCode(b)).join('');
    // Extract text between BT (begin text) and ET (end text) markers
    const btEtRegex = /BT([\s\S]*?)ET/g;
    let match;
    while ((match = btEtRegex.exec(raw)) !== null) {
      const block = match[1];
      // Extract strings in parentheses: (Hello World)
      const parenRegex = /\(([^)\\]*(?:\\.[^)\\]*)*)\)/g;
      let pMatch;
      while ((pMatch = parenRegex.exec(block)) !== null) {
        // Unescape PDF escape sequences
        const str = pMatch[1]
          .replace(/\\n/g, '\n')
          .replace(/\\r/g, '\r')
          .replace(/\\t/g, '\t')
          .replace(/\\\\/g, '\\')
          .replace(/\\\(/g, '(')
          .replace(/\\\)/g, ')')
          .replace(/\\(\d{3})/g, (_m, oct) => String.fromCharCode(parseInt(oct, 8)));
        if (str.trim()) text += str + ' ';
      }
      // Extract hex strings: <48656c6c6f>
      const hexRegex = /<([0-9a-fA-F\s]+)>/g;
      let hMatch;
      while ((hMatch = hexRegex.exec(block)) !== null) {
        const hex = hMatch[1].replace(/\s/g, '');
        let hexStr = '';
        for (let i = 0; i < hex.length; i += 2) {
          const code = parseInt(hex.slice(i, i + 2), 16);
          if (code > 31 && code < 127) hexStr += String.fromCharCode(code);
        }
        if (hexStr.trim()) text += hexStr + ' ';
      }
      text += '\n';
    }
    // Also try to extract from stream objects (for newer PDFs)
    const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
    while ((match = streamRegex.exec(raw)) !== null) {
      const streamContent = match[1];
      // Only process uncompressed streams (FlateDecode streams won't be readable)
      if (!streamContent.includes('FlateDecode')) {
        const parenRegex2 = /\(([^)\\]{2,}(?:\\.[^)\\]*)*)\)/g;
        let pMatch2;
        while ((pMatch2 = parenRegex2.exec(streamContent)) !== null) {
          const str = pMatch2[1].replace(/\\n/g, '\n').replace(/\\\\/g, '\\').replace(/\\\(/g, '(').replace(/\\\)/g, ')');
          if (str.trim().length > 2) text += str + ' ';
        }
      }
    }
    const cleaned = text
      .replace(/[^\x20-\x7E\n\r\t]/g, ' ')
      .replace(/\s{3,}/g, '\n')
      .trim();
    return cleaned || '[PDF content could not be extracted — the file may be scanned or encrypted. Please describe the key content in your message.]';
  };

  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setFileProcessing(true);
    const newAttachments: AttachedFile[] = [];
    for (const file of files) {
      try {
        const isImage = file.type.startsWith('image/');
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        const isWord = file.type.includes('word') || file.name.toLowerCase().endsWith('.docx') || file.name.toLowerCase().endsWith('.doc');
        const isText = file.type.startsWith('text/') || file.name.toLowerCase().endsWith('.txt') || file.name.toLowerCase().endsWith('.csv') || file.name.toLowerCase().endsWith('.md');
        let content = '';
        if (isImage) {
          content = await readFileAsDataURL(file);
        } else if (isPdf) {
          let buffer = await readFileAsArrayBuffer(file);
          content = extractPdfText(buffer);
        } else if (isWord) {
          // Word documents: try reading as text (works for .docx XML content)
          try {
            let buffer = await readFileAsArrayBuffer(file);
            const bytes = new Uint8Array(buffer);
            const raw = Array.from(bytes).map((b) => String.fromCharCode(b)).join('');
            // Extract text from XML content in docx
            const xmlTextRegex = /<w:t[^>]*>([^<]+)<\/w:t>/g;
            let xmlMatch;
            let extracted = '';
            while ((xmlMatch = xmlTextRegex.exec(raw)) !== null) {
              extracted += xmlMatch[1] + ' ';
            }
            content = extracted.trim() || (await readFileAsText(file));
          } catch {
            content = await readFileAsText(file);
          }
        } else if (isText) {
          content = await readFileAsText(file);
        } else {
          // Fallback: try reading as text
          try {
            content = await readFileAsText(file);
          } catch {
            content = `[Binary file: ${file.name} — ${(file.size / 1024).toFixed(1)} KB. Cannot extract text from this file type.]`;
          }
        }
        newAttachments.push({ name: file.name, type: file.type || 'unknown', size: file.size, content, isImage });
      } catch (err) {
        newAttachments.push({ name: file.name, type: file.type || 'unknown', size: file.size, content: `[Error reading file: ${(err as Error).message}]`, isImage: false });
      }
    }
    setAttachedFiles((prev) => {
      const combined = [...prev, ...newAttachments].slice(0, 50);
      const perFile = Math.max(2_500, Math.floor(180_000 / Math.max(combined.length, 1)));
      return combined.map((f) => {
        if (f.isImage || f.content.length <= perFile) return f;
        return {
          ...f,
          content: `${f.content.slice(0, perFile)}\n\n[... truncated to ${perFile.toLocaleString()} characters so all ${combined.length} attachments fit. Ask about this file alone to read the rest.]`,
        };
      });
    });
    setFileProcessing(false);
    // Reset input so same file can be re-attached
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, []);

  const removeAttachment = (index: number) => {
    setAttachedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  // ─── Modified sendMessage to include file content ────────────────────────────

  const sendMessage = useCallback(async () => {
    const trimmed = input.trim();
    if ((!trimmed && attachedFiles.length === 0) || loading) return;

    // Build user message content — include file summaries in the displayed message
    let displayContent = trimmed;
    if (attachedFiles.length > 0) {
      const fileNames = attachedFiles.map((f) => f.name).join(', ');
      displayContent = trimmed
        ? `${trimmed}\n\n📎 Attached: ${fileNames}`
        : `📎 Attached: ${fileNames}`;
    }

    const userMsg: AgentMessage = { role: 'user', content: displayContent, timestamp: new Date().toISOString() };
    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    setInput('');

    // Capture and clear attachments before async work
    const currentAttachments = [...attachedFiles];
    setAttachedFiles([]);

    setLoading(true);
    setError('');
    setToolActivity('Connecting to Super Agent…');
    pendingReportDataRef.current = [];
    reportChunkBufferRef.current = null;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    try {
      const NETLIFY_ROUTE = '/api/admin/ai-agent';
      const supabaseBase = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
      const AGENT_URL =
        process.env.NEXT_PUBLIC_SUPER_AGENT_URL ||
        (supabaseBase ? `${supabaseBase}/functions/v1/super-agent` : NETLIFY_ROUTE);
      const usingEdgeFn = AGENT_URL.includes('/functions/v1/');

      // Build attached files payload for the API (images as base64, others as text)
      const attachedFilesPayload = currentAttachments.map((f) => ({
        name: f.name,
        type: f.type,
        size: f.size,
        content: f.content,
        isImage: f.isImage,
      }));

      const requestBody = safeJsonStringify({
        messages: updatedMessages.map((m) => ({
          role: m.role,
          content: sanitizeUnicode(m.content),
        })),
        mode: deepMode ? 'deep' : 'standard',
        sessionMemory: sessionMemory ? sanitizeUnicode(sessionMemory) : undefined,
        attachedFiles: attachedFilesPayload.length > 0 ? attachedFilesPayload : undefined,
      });

      let fetchInit: RequestInit;
      if (usingEdgeFn) {
        const token = document.cookie
          .split('; ')
          .find((c) => c.startsWith('sa_token='))
          ?.slice('sa_token='.length);
        if (!token) {
          setError('Your Super Agent session has expired. Please sign out and sign in again.');
          setLoading(false);
          return;
        }
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${decodeURIComponent(token)}`,
        };
        const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
        if (anon) headers.apikey = anon;
        fetchInit = { method: 'POST', headers, body: requestBody, signal: controller.signal };
      } else {
        fetchInit = {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: requestBody,
          signal: controller.signal,
        };
      }

      const res = await fetch(AGENT_URL, fetchInit);
      if (!res.ok || !res.body) {
        const rawText = await res.text().catch(() => '');
        let errMsg = 'AI agent request failed';
        try { const d = JSON.parse(rawText); errMsg = d.error || errMsg; } catch { errMsg = `Server error (HTTP ${res.status})`; }
        setError(errMsg); setLoading(false); return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      const processEvent = (eventBlock: string) => {
        const lines = eventBlock.split('\n');
        for (const line of lines) {
          const trimmedLine = line.trim();
          if (!trimmedLine || trimmedLine.startsWith(':')) continue;
          if (!trimmedLine.startsWith('data: ')) continue;
          const jsonStr = trimmedLine.slice(6).trim();
          if (!jsonStr) continue;
          try {
            const payload = JSON.parse(jsonStr);
            const { type, ...rest } = payload;
            if (type === 'status') {
              setToolActivity(rest.message || '');
            } else if (type === 'tool_start') {
              const toolLabels: Record<string, string> = {
                run_diagnostics: '🔍 Running full system diagnostics…', check_health: '🏥 Checking live service health…',
                get_platform_stats: '📊 Fetching platform statistics…', query_database: '🗄️ Querying database…',
                run_custom_sql: '🔬 Executing custom SQL query…', check_env_config: '🔐 Checking environment configuration…',
                get_recent_errors: '⚠️ Fetching recent error patterns…', analyze_subscriptions: '💳 Analysing subscription health…',
                check_email_pipeline: '📧 Verifying email pipeline…', analyze_ai_usage: '🤖 Analysing AI usage patterns…',
                check_stripe_health: '💰 Checking Stripe payment health…', get_user_details: '👤 Fetching user details…',
                search_users: '🔎 Searching users…', generate_report: '📋 Generating report…',
                get_platform_analytics: '📈 Fetching platform analytics…', get_user_cohort_analysis: '👥 Running cohort analysis…',
                get_admin_settings: '⚙️ Fetching admin settings…', get_ga_stats: '📊 Checking Google Analytics…',
                stripe_list_customers: '💳 Listing Stripe customers…', stripe_get_subscription: '🔍 Fetching Stripe subscription…',
                stripe_list_payments: '💰 Listing Stripe payments…', stripe_get_balance: '💵 Fetching Stripe balance…',
                stripe_get_revenue_analytics: '📊 Analysing Stripe revenue…',
                openai_moderate_content: '🛡️ Running content moderation…', openai_list_models: '🤖 Listing OpenAI models…',
                openai_generate_image: '🎨 Generating image with DALL-E 3…', resend_list_domains: '📬 Checking Resend domains…',
                resend_get_email_activity: '📨 Fetching email activity…', update_database_record: '✏️ Updating database record…',
                insert_database_record: '➕ Inserting new record…', send_email: '📨 Sending email…',
                bulk_email_users: '📬 Sending bulk email campaign…', update_case_status: '📁 Updating case status…',
                update_subscription_status: '🔄 Updating subscription status…', bulk_update_case_status: '📁 Bulk updating case statuses…',
                create_court_filing: '📄 Creating court filing…', create_court_date_reminder: '📅 Creating court date reminder…',
                deactivate_user: '🚫 Deactivating user account…', reactivate_user: '✅ Reactivating user account…',
                stripe_cancel_subscription: '❌ Cancelling Stripe subscription…', stripe_issue_refund: '💸 Issuing Stripe refund…',
                upsert_admin_setting: '⚙️ Updating admin setting…', plan_task: '🗺️ Planning task execution…',
                gpt4o_complete: '🧠 Routing to GPT-4o for structured analysis…',
                perplexity_research: '🔬 Researching with Perplexity AI (live web)…',
                deep_research_legislation: '⚖️ Deep research: monitoring UK legislation & case law…',
                list_blog_articles: '📝 Fetching blog articles…',
                publish_blog_article: '🚀 Publishing blog article…',
                save_blog_draft: '💾 Saving blog draft…',
                calendly_get_current_user: '📅 Connecting to Calendly…',
                get_calendly_scheduled_events: '📅 Fetching Calendly events…',
                get_business_intelligence: '📊 Running business intelligence analysis…',
                content_intelligence: '📰 Running content intelligence scan…',
                user_journey_coaching: '🎯 Analysing user journeys…',
                competitor_intelligence: '🕵️ Scanning competitor landscape with Perplexity…',
                generate_platform_health_report: '🏥 Generating platform health report…',
                template_gap_analysis: '📋 Analysing template gaps from AI conversations…',
                list_source_files: '📂 Listing source files…',
                read_source_file: '📄 Reading source file…',
                write_source_file: '✏️ Writing source file…',
                delete_source_file: '🗑️ Deleting source file…',
                read_edge_function: '⚡ Reading edge function…',
                write_edge_function: '⚡ Writing edge function…',
                list_edge_functions: '⚡ Listing edge functions…',
                run_sql: '🔬 Executing SQL…',
                create_migration: '🗄️ Creating migration…',
                list_migrations: '📋 Listing migrations…',
                read_migration: '📄 Reading migration…',
                execute_rpc: '⚙️ Executing RPC function…',
                inspect_table_schema: '🔍 Inspecting table schema…',
                check_build_errors: '🔨 Checking build errors…',
                get_compliance_log: '📋 Fetching compliance log…',
                decompose_task: '🧩 Decomposing task into steps…',
                update_task_progress: '📊 Updating task progress…',
                get_task_status: '📋 Checking task status…',
                complete_task: '✅ Completing task…',
                compress_context: '🗜️ Compressing conversation context…',
                estimate_context_tokens: '📏 Estimating context token usage…',
                orchestrate: '🎭 Orchestrating multi-agent execution…',
                save_task_memory: '💾 Saving task memory to Supabase…',
                load_task_memory: '🧠 Loading persistent task memory…',
                resume_task: '▶️ Resuming interrupted task…',
                save_section_checkpoint: '📌 Saving section checkpoint…',
                get_section_checkpoints: '📌 Loading section checkpoints…',
                generate_sectioned_output: '📝 Generating sectioned output with checkpoints…',
              };
              setToolActivity(toolLabels[rest.name] || `⚙️ Running ${rest.name}…`);
            } else if (type === 'tool_result') {
              setToolActivity('Processing results…');
            } else if (type === 'report') {
              if (rest.data) {
                try { pendingReportDataRef.current.push(formatReportData(rest.data as Record<string, unknown>)); } catch { pendingReportDataRef.current.push(JSON.stringify(rest.data, null, 2)); }
              } else if (rest.raw && typeof rest.raw === 'string') { pendingReportDataRef.current.push(rest.raw); }
            } else if (type === 'report_chunk') {
              const chunkIndex = rest.chunkIndex as number;
              const totalChunks = rest.totalChunks as number;
              const chunk = rest.chunk as string;
              if (!reportChunkBufferRef.current || chunkIndex === 0) {
                reportChunkBufferRef.current = { chunks: new Array(totalChunks), totalChunks };
              }
              reportChunkBufferRef.current.chunks[chunkIndex] = chunk;
              const allArrived = reportChunkBufferRef.current.chunks.every((c) => c !== undefined);
              if (allArrived) {
                const fullJson = reportChunkBufferRef.current.chunks.join('');
                reportChunkBufferRef.current = null;
                try { const parsed = JSON.parse(fullJson); pendingReportDataRef.current.push(formatReportData(parsed)); } catch { pendingReportDataRef.current.push(fullJson); }
              }
            } else if (type === 'report_fallback') {
              const items = (rest.items as string[]) || [];
              for (const item of items) {
                try { pendingReportDataRef.current.push(formatReportData(JSON.parse(item))); } catch { pendingReportDataRef.current.push(item); }
              }
            } else if (type === 'done') {
              let finalContent = (rest.message as string) || '';
              if (pendingReportDataRef.current.length > 0) {
                const reportSection = '\n\n---\n\n**📋 Full Report:**\n\n' + pendingReportDataRef.current.join('\n\n---\n\n');
                finalContent = finalContent.trim() ? finalContent.trim() + reportSection : '**Report generated successfully. Here is the full report:**\n\n' + pendingReportDataRef.current.join('\n\n---\n\n');
              }
              if (!finalContent.trim()) finalContent = 'Task completed. The agent finished executing all tool rounds.';
              finalContent = sanitizeUnicode(finalContent);
              const assistantMsg: AgentMessage = { role: 'assistant', content: finalContent, timestamp: new Date().toISOString(), toolRoundsUsed: rest.toolRoundsUsed as number | undefined, model: rest.model as string | undefined, mode: rest.mode as string | undefined };
              setMessages((prev) => [...prev, assistantMsg]);
              updateSessionMemory(trimmed || displayContent, finalContent);
              setLoading(false); setToolActivity('');
              pendingReportDataRef.current = []; reportChunkBufferRef.current = null; abortControllerRef.current = null;
            } else if (type === 'error') {
              setError((rest.message as string) || 'AI agent error');
              setLoading(false); setToolActivity('');
              pendingReportDataRef.current = []; reportChunkBufferRef.current = null; abortControllerRef.current = null;
            }
          } catch { /* malformed JSON — skip */ }
        }
      };
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const eventBlocks = buffer.split('\n\n');
        buffer = eventBlocks.pop() ?? '';
        for (const block of eventBlocks) { if (block.trim()) processEvent(block); }
      }
      if (buffer.trim()) processEvent(buffer);
      if (loading) {
        if (pendingReportDataRef.current.length > 0) {
          setMessages((prev) => [...prev, { role: 'assistant', content: '**Report generated (stream ended early):**\n\n' + pendingReportDataRef.current.join('\n\n---\n\n'), timestamp: new Date().toISOString() }]);
        }
        setLoading(false); setToolActivity('');
        pendingReportDataRef.current = []; reportChunkBufferRef.current = null; abortControllerRef.current = null;
      }
    } catch (err: unknown) {
      const e = err as Error & { name?: string };
      if (e.name === 'AbortError') { setLoading(false); setToolActivity(''); pendingReportDataRef.current = []; reportChunkBufferRef.current = null; abortControllerRef.current = null; return; }
      setError(e.message || 'Network error'); setLoading(false); setToolActivity('');
      pendingReportDataRef.current = []; reportChunkBufferRef.current = null; abortControllerRef.current = null;
    }
  }, [input, loading, messages, deepMode, sessionMemory, attachedFiles]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } };

  const quickPrompts = [
    { label: '🔍 Full System Scan', prompt: 'Run a complete system diagnostic and health check across all services (Supabase, OpenAI, Anthropic, Stripe, Resend, Calendly), environment variables, and database tables. Tell me everything that needs attention, ranked by severity with specific fix instructions.' },
    { label: '📊 Business Intelligence', prompt: 'Run a full business intelligence analysis: compare this month vs last month for users, subscriptions, cases, and AI usage. Also pull Stripe revenue analytics for MRR and recent revenue. Give me a complete picture of platform health and growth trends.' },
    { label: '🏥 Daily Health Report', prompt: 'Generate a daily platform health report covering the last 24 hours: new users, new subscriptions, cancellations, AI interactions, court filings, service health, and any anomalies. Present it as a structured briefing.' },
    { label: '📰 Content Intelligence Scan', prompt: 'Run a content intelligence scan on all published blog articles. Identify which articles are likely outdated based on age and legal content. For the most outdated article, draft an updated version using current research.' },
    { label: '🎯 User Journey Analysis', prompt: 'Run all three user journey coaching analyses: identify at-risk users (signed up but not using tools), unconverted users (used free AI question but not subscribed), and users approaching court dates. Give me a full picture and recommend outreach actions.' },
    { label: '🕵️ Competitor Intelligence', prompt: 'Run a competitor intelligence scan of the UK legal tech landscape. Research new entrants, pricing changes, feature announcements, and market positioning for platforms targeting litigants in person and McKenzie Friend services.' },
    { label: '📋 Template Gap Analysis', prompt: 'Run a template gap analysis on AI Agent conversation history. Identify which document templates users are requesting that don\'t exist on the platform. Give me the top gaps and recommend which templates to build next.' },
    { label: '⚖️ Deep Research: Legislation', prompt: 'Run deep research mode to monitor recent UK family law changes. Check for: Children Act amendments, family court procedure updates, domestic abuse legislation changes, child arrangements order updates, and McKenzie Friend rule changes. Flag anything that requires updating our templates or guidance.' },
    { label: '💳 Stripe Revenue Deep Dive', prompt: 'Get comprehensive Stripe revenue analytics: current balance, MRR from active subscriptions, revenue from recent charges, 30-day revenue trends. Also list recent customers and identify any past_due subscriptions.' },
    { label: '📝 Publish Blog Article', prompt: 'Research and write a blog article about the most recent UK family court procedure changes using Perplexity, then publish it to the blog. Make it practical and helpful for litigants in person.' },
    { label: '📧 Email All Trial Users', prompt: 'Send a friendly check-in email to all users currently on a trial subscription. Use their name in the greeting. Subject: "How is CourtCraft working for you?" — write a warm, helpful HTML email body.' },
    { label: '🚨 Fix All Issues', prompt: 'Run a full diagnostic across all systems, identify every issue, then autonomously fix what you can — update stale records, correct data anomalies, fix subscription statuses. Tell me what requires manual intervention.' },
    { label: '🧩 Large Task: Full Platform Audit', prompt: 'Use the task decomposition engine to plan and execute a comprehensive platform audit. Decompose the task first, then execute each step: (1) system health check, (2) subscription analysis, (3) user journey analysis, (4) content intelligence scan, (5) template gap analysis, (6) competitor intelligence. Save progress after each step and generate a sectioned final report with checkpoints.' },
    { label: '🎭 Multi-Agent Legal Research', prompt: 'Use multi-agent orchestration to research the current state of UK family court procedure changes. Run the research agent (Perplexity for live data), legal agent (Claude for deep analysis), and document agent (GPT-4o for structured output) simultaneously. Merge results into a comprehensive briefing.' },
  ];

  const formatMessage = (content: string) => {
    const tableRegex = /(\|.+\|[\r\n]+\|[-| :]+\|[\r\n]+((\|.+\|[\r\n]*)+))/g;
    const parts: React.ReactNode[] = [];
    let match;
    const processText = (text: string, keyPrefix: string): React.ReactNode[] => {
      const segments = text.split(/(```[\s\S]*?```|`[^`]+`)/g);
      return segments.map((part, i) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const inner = part.slice(3, -3);
          const langMatch = inner.match(/^(\w+)\n/);
          const code = langMatch ? inner.slice(langMatch[0].length) : inner;
          return <pre key={`${keyPrefix}-code-${i}`} className="bg-gray-900 border border-gray-700 rounded-lg p-3 my-2 overflow-x-auto text-xs font-mono text-green-400 whitespace-pre-wrap">{code}</pre>;
        }
        if (part.startsWith('`') && part.endsWith('`')) return <code key={`${keyPrefix}-inline-${i}`} className="bg-gray-100 text-yellow-700 px-1.5 py-0.5 rounded text-xs font-mono">{part.slice(1, -1)}</code>;
        const boldParts = part.split(/(\*\*[^*]+\*\*)/g);
        return (
          <span key={`${keyPrefix}-text-${i}`}>
            {boldParts.map((bp, j) => {
              if (bp.startsWith('**') && bp.endsWith('**')) return <strong key={j} className="text-black font-bold">{bp.slice(2, -2)}</strong>;
              const headingMatch = bp.match(/^#{1,3} (.+)$/m);
              if (headingMatch) {
                return bp.split('\n').map((line, k, arr) => {
                  const h = line.match(/^#{1,3} (.+)$/);
                  if (h) return <p key={k} className="font-bold text-black text-sm mt-3 mb-1">{h[1]}</p>;
                  return <span key={k}>{line}{k < arr.length - 1 && <br />}</span>;
                });
              }
              return bp.split('\n').map((line, k, arr) => <span key={k}>{line}{k < arr.length - 1 && <br />}</span>);
            })}
          </span>
        );
      });
    };
    const tableMatches: { index: number; end: number; node: React.ReactNode }[] = [];
    while ((match = tableRegex.exec(content)) !== null) {
      const rows = match[0].trim().split('\n').filter((r) => !r.match(/^[\|\s\-:]+$/));
      const headers = rows[0].split('|').filter((c) => c.trim()).map((c) => c.trim());
      const dataRows = rows.slice(1).map((r) => r.split('|').filter((c) => c.trim()).map((c) => c.trim()));
      tableMatches.push({ index: match.index, end: match.index + match[0].length, node: (
        <div key={`table-${match.index}`} className="overflow-x-auto my-3">
          <table className="w-full text-xs border-collapse">
            <thead><tr className="bg-gray-100">{headers.map((h, i) => <th key={i} className="border border-gray-200 px-3 py-2 text-left font-bold text-black">{h}</th>)}</tr></thead>
            <tbody>{dataRows.map((row, ri) => <tr key={ri} className={ri % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>{row.map((cell, ci) => <td key={ci} className="border border-gray-200 px-3 py-2 text-gray-700">{cell}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )});
    }
    if (tableMatches.length === 0) return processText(content, 'msg');
    let cursor = 0;
    const result: React.ReactNode[] = [];
    tableMatches.forEach((tm, idx) => {
      if (cursor < tm.index) result.push(...processText(content.slice(cursor, tm.index), `pre-${idx}`));
      result.push(tm.node);
      cursor = tm.end;
    });
    if (cursor < content.length) result.push(...processText(content.slice(cursor), 'post'));
    return result;
  };

  const handleDownloadPDF = useCallback(async (content: string, index: number) => {
    if (pdfLoadingIdx !== null) return;
    setPdfLoadingIdx(index);
    try {
      downloadAgentPDF(content, `super-agent-report-${index + 1}`, {
        title: 'Super Agent Report',
        caseRef: '',
        applicant: 'ADMIN',
        respondent: '',
        userName: 'Administrator',
      });
    } finally {
      setPdfLoadingIdx(null);
    }
  }, [pdfLoadingIdx]);

  const handleDownloadDOCX = useCallback(async (content: string, index: number) => {
    if (docxLoadingIdx !== null) return;
    setDocxLoadingIdx(index);
    try {
      await downloadAgentDOCX(content, `super-agent-report-${index + 1}`, {
        title: 'Super Agent Report',
        caseRef: '',
        applicant: 'ADMIN',
        respondent: '',
        userName: 'Administrator',
      });
    } finally {
      setDocxLoadingIdx(null);
    }
  }, [docxLoadingIdx]);

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-5">
        <div className="flex items-start gap-3 sm:gap-4 flex-wrap">
          <div className="w-10 h-10 rounded-xl bg-yellow-50 border border-yellow-200 flex items-center justify-center flex-shrink-0">
            <svg className="w-5 h-5 text-yellow-600" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display text-lg font-700 text-black">CourtCraft Super Agent</h2>
              <span className="inline-flex items-center gap-1 bg-purple-50 border border-purple-200 text-purple-700 text-xs font-bold px-2 py-0.5 rounded-full"><span className="w-1.5 h-1.5 bg-purple-500 rounded-full animate-pulse" />Claude · GPT-4o · Perplexity · 87 Tools</span>
              <span className="inline-flex items-center gap-1 bg-green-50 border border-green-200 text-green-700 text-xs font-bold px-2 py-0.5 rounded-full"><svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>Full Platform Access</span>
              <span className="inline-flex items-center gap-1 bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold px-2 py-0.5 rounded-full">Session Memory Active</span>
              {voiceSupported && <span className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold px-2 py-0.5 rounded-full">🎙️ Voice Input</span>}
              <span className="inline-flex items-center gap-1 bg-teal-50 border border-teal-200 text-teal-700 text-xs font-bold px-2 py-0.5 rounded-full">📎 File Attachments</span>
              {sessionMemory && <span className="inline-flex items-center gap-1 bg-amber-50 border border-amber-200 text-amber-700 text-xs font-bold px-2 py-0.5 rounded-full"><span className="w-1.5 h-1.5 bg-amber-500 rounded-full" />{sessionMemory.split('\n\n').length} exchanges remembered</span>}
            </div>
            <p className="text-gray-500 text-sm">Multi-model intelligence: Claude for legal reasoning · GPT-4o for structured tasks · Perplexity for live research. Full platform access, action execution, deep research, session memory, file attachments, and 6 new autonomous capabilities.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto">
            <button onClick={() => setShowMemory((v) => !v)} className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold border transition-all ${showMemory ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-gray-50 border-gray-200 text-gray-500 hover:text-gray-700'}`} title="View or edit session memory">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
              Memory
            </button>
            <button onClick={() => setDeepMode((v) => !v)} className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition-all ${deepMode ? 'bg-purple-50 border-purple-200 text-purple-700' : 'bg-gray-50 border-gray-200 text-gray-500 hover:text-gray-700'}`} title="Deep Analysis uses extended token budget">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
              {deepMode ? 'Deep Mode ON' : 'Deep Mode'}
            </button>
            {loading && (
              <button onClick={stopAgent} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border bg-red-50 border-red-200 text-red-600 hover:bg-red-100 transition-all">
                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 110-16 8 8 0 010 16zM8 10h10a2 2 0 002-2v-8a2 2 0 00-2-2H8a2 2 0 00-2 2v8a2 2 0 002 2z" clipRule="evenodd" /></svg>
                Stop
              </button>
            )}
            {messages.length > 0 && <button onClick={() => { setMessages([]); try { localStorage.removeItem('superagent_transcript'); } catch { /* ignore */ } }} className="text-gray-400 hover:text-gray-600 text-xs transition-colors">Clear</button>}
          </div>
        </div>

        {/* Session Memory Panel */}
        {showMemory && (
          <div className="mt-4 border-t border-gray-100 pt-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Session Memory</p>
              <button onClick={() => { saveMemory(''); }} className="text-xs text-red-400 hover:text-red-600 transition-colors">Clear Memory</button>
            </div>
            <textarea
              value={sessionMemory}
              onChange={(e) => saveMemory(e.target.value)}
              placeholder="Session memory is automatically updated after each exchange. You can also add notes here manually — the agent will use this context in every request."
              rows={4}
              className="w-full bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5 text-xs text-gray-700 placeholder-gray-400 resize-none focus:outline-none focus:border-amber-400 transition-colors font-mono"
            />
            <p className="text-xs text-gray-400 mt-1">This memory is sent with every request so the agent remembers previous conversations. Stored in your browser.</p>
          </div>
        )}

        {/* Capability Pills */}
        <div className="mt-4 space-y-2">
          <div className="flex flex-wrap gap-2">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider self-center">Intelligence:</span>
            {['Claude (Legal)', 'GPT-4o (Structured)', 'Perplexity (Live Research)', 'Deep Research Mode', 'Session Memory'].map((cap) => (
              <span key={cap} className="inline-flex items-center gap-1 bg-purple-50 border border-purple-200 text-purple-600 text-xs px-2.5 py-1 rounded-full"><svg className="w-3 h-3 text-purple-400" fill="currentColor" viewBox="0 0 20 20"><path d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>{cap}</span>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider self-center">Files:</span>
            {['PDF Documents', 'Word (.docx)', 'Images & Screenshots', 'Text & CSV', 'Full Content Analysis'].map((cap) => (
              <span key={cap} className="inline-flex items-center gap-1 bg-teal-50 border border-teal-200 text-teal-600 text-xs px-2.5 py-1 rounded-full">📎 {cap}</span>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider self-center">Autonomous:</span>
            {[
              { label: '📰 Content Intelligence', title: 'Auto-detect outdated blog articles and draft updates' },
              { label: '🎯 User Journey Coaching', title: 'Monitor behaviour and trigger personalised outreach' },
              { label: '🕵️ Competitor Monitor', title: 'Weekly Perplexity scans of UK legal tech landscape' },
              { label: '🏥 Health Reports', title: 'Automated daily/weekly platform health briefings' },
              { label: '📋 Template Gap Analysis', title: 'Identify missing templates from AI Agent questions' },
              { label: '🎙️ Voice Input', title: 'Hands-free dictation via microphone' },
            ].map((cap) => (
              <span key={cap.label} title={cap.title} className="inline-flex items-center gap-1 bg-orange-50 border border-orange-200 text-orange-600 text-xs px-2.5 py-1 rounded-full cursor-help">{cap.label}</span>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider self-center">Large Tasks:</span>
            {[
              { label: '🧩 Task Decomposition', title: 'Breaks large tasks into sequential steps with persistent job tracking' },
              { label: '📊 Progress Tracking', title: 'Live step-by-step progress for background task jobs' },
              { label: '🗜️ Context Compression', title: 'Intelligently compresses long conversations to prevent token limit failures' },
              { label: '🎭 Multi-Agent Orchestration', title: 'Runs Research + Legal + Document agents in parallel' },
              { label: '💾 Persistent Memory', title: 'Task state saved to Supabase — resumes after interruption' },
              { label: '📌 Section Checkpoints', title: 'Long documents saved section-by-section — completed sections preserved if interrupted' },
            ].map((cap) => (
              <span key={cap.label} title={cap.title} className="inline-flex items-center gap-1 bg-indigo-50 border border-indigo-200 text-indigo-600 text-xs px-2.5 py-1 rounded-full cursor-help">{cap.label}</span>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider self-center">Read:</span>
            {['Full DB Access', 'Custom SQL', 'Platform Stats', 'User Lookup', 'Cohort Analysis', 'Reports', 'Stripe Revenue BI', 'GA4 Stats', 'Calendly Events', 'Blog Articles'].map((cap) => (
              <span key={cap} className="inline-flex items-center gap-1 bg-gray-50 border border-gray-200 text-gray-500 text-xs px-2.5 py-1 rounded-full"><svg className="w-3 h-3 text-blue-400" fill="currentColor" viewBox="0 0 20 20"><path d="M10 12a2 2 0 100-4 2 2 0 000 4z" /><path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" /></svg>{cap}</span>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider self-center">Act:</span>
            {['Send Emails', 'Bulk Email', 'Manage Subscriptions', 'Flag Accounts', 'Publish Blog', 'Calendly Events', 'Create Filings', 'Issue Refunds', 'Generate Images', 'Update DB'].map((cap) => (
              <span key={cap} className="inline-flex items-center gap-1 bg-green-50 border border-green-200 text-green-600 text-xs px-2.5 py-1 rounded-full"><svg className="w-3 h-3 text-green-500" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>{cap}</span>
            ))}
          </div>
        </div>
      </div>

      {/* Large Task Engine Panel */}
      <div className="bg-gradient-to-br from-indigo-50 via-white to-purple-50 border border-indigo-200 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 border border-indigo-200 flex items-center justify-center">
              <span className="text-lg" role="img" aria-label="Large task engine">🧩</span>
            </div>
            <div>
              <h3 className="font-display text-base font-700 text-indigo-900">Large Task Engine</h3>
              <p className="text-xs text-indigo-600">Six capabilities that make the Super Agent survive interruptions and finish long tasks</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 bg-indigo-100 border border-indigo-200 text-indigo-700 text-xs font-bold px-2.5 py-1 rounded-full">
            <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-pulse" />
            13 tools · all active
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            { icon: '🧩', name: 'Task Decomposition', desc: 'Breaks large tasks into sequential sub-steps with a persistent job in Supabase.', tools: 'decompose_task' },
            { icon: '📊', name: 'Progress Tracking', desc: 'Live step-by-step progress updates so you can see where the agent is in a long run.', tools: 'update_task_progress · get_task_status · complete_task' },
            { icon: '🗜️', name: 'Context Compression', desc: 'Summarises older messages when approaching token limits — no more truncated context.', tools: 'compress_context · estimate_context_tokens' },
            { icon: '🎭', name: 'Multi-Agent Orchestration', desc: 'Splits work across Research, Legal, Document and Data sub-agents in parallel.', tools: 'orchestrate' },
            { icon: '💾', name: 'Persistent Memory', desc: 'Saves facts, summaries and checkpoints to Supabase so interrupted tasks resume cleanly.', tools: 'save_task_memory · load_task_memory · resume_task' },
            { icon: '📌', name: 'Section Checkpoints', desc: 'Long documents are written and saved section-by-section — completed sections survive any failure.', tools: 'save_section_checkpoint · get_section_checkpoints · generate_sectioned_output' },
          ].map((cap) => (
            <div key={cap.name} className="bg-white border border-indigo-100 rounded-xl p-3 hover:border-indigo-300 hover:shadow-sm transition-all">
              <div className="flex items-start gap-2 mb-1.5">
                <span className="text-lg leading-none mt-0.5" role="img" aria-hidden>{cap.icon}</span>
                <p className="text-sm font-bold text-indigo-900 leading-tight">{cap.name}</p>
              </div>
              <p className="text-xs text-gray-600 leading-relaxed mb-2">{cap.desc}</p>
              <p className="text-[10px] font-mono text-indigo-500 leading-tight break-all">{cap.tools}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Messages Area */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden flex flex-col">
        <div className="overflow-y-auto p-6 space-y-4" style={{ minHeight: '300px', maxHeight: '500px' }}>
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center text-center py-6">
              <div className="w-16 h-16 rounded-2xl bg-yellow-50 border border-yellow-200 flex items-center justify-center mb-4">
                <svg className="w-8 h-8 text-yellow-500" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
              </div>
              <p className="text-black font-bold text-base mb-1">Super Agent Ready</p>
              <p className="text-gray-500 text-sm mb-2 max-w-md">Multi-model intelligence across Claude, GPT-4o, and Perplexity. Full platform access, action execution, deep research, session memory, file attachments, and 6 new autonomous capabilities.</p>
              <div className="flex items-center gap-4 mb-6 flex-wrap justify-center">
                <div className="flex items-center gap-1.5 text-xs text-purple-600"><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>3 AI models</div>
                <div className="flex items-center gap-1.5 text-xs text-blue-600"><svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20"><path d="M10 12a2 2 0 100-4 2 2 0 000 4z" /><path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" /></svg>38 read tools</div>
                <div className="flex items-center gap-1.5 text-xs text-green-600"><svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>20 action tools</div>
                <div className="flex items-center gap-1.5 text-xs text-orange-600">🤖 6 autonomous tools</div>
                <div className="flex items-center gap-1.5 text-xs text-indigo-600">🧩 13 large-task tools</div>
                <div className="flex items-center gap-1.5 text-xs text-teal-600">📎 File attachments</div>
                <div className="flex items-center gap-1.5 text-xs text-amber-600"><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>Session memory</div>
                {voiceSupported && <div className="flex items-center gap-1.5 text-xs text-rose-600">🎙️ Voice input</div>}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-2xl">
                {quickPrompts.map((qp, i) => (
                  <button key={i} onClick={() => { setInput(qp.prompt); textareaRef.current?.focus(); }} className="text-left bg-gray-50 hover:bg-yellow-50 border border-gray-200 hover:border-yellow-200 rounded-xl px-4 py-3 text-xs text-gray-600 hover:text-gray-800 transition-all">{qp.label}</button>
                ))}
              </div>
            </div>
          )}
          {messages.map((msg, i) => (
            <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {msg.role === 'assistant' && (
                <div className="w-7 h-7 rounded-lg bg-yellow-50 border border-yellow-200 flex items-center justify-center flex-shrink-0 mt-1">
                  <svg className="w-3.5 h-3.5 text-yellow-600" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                </div>
              )}
              <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${msg.role === 'user' ? 'bg-yellow-50 border border-yellow-200 text-black rounded-tr-sm' : 'bg-gray-50 border border-gray-200 text-black rounded-tl-sm'}`}>
                <div className="space-y-1">{formatMessage(msg.content)}</div>
                <div className="flex items-center gap-3 mt-2 flex-wrap">
                  <p className="text-gray-400 text-xs">{new Date(msg.timestamp).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</p>
                  {msg.role === 'assistant' && msg.toolRoundsUsed !== undefined && msg.toolRoundsUsed > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs text-green-600 bg-green-50 border border-green-100 px-2 py-0.5 rounded-full"><svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>{msg.toolRoundsUsed} tool {msg.toolRoundsUsed === 1 ? 'round' : 'rounds'}</span>
                  )}
                  {msg.role === 'assistant' && msg.mode === 'deep' && <span className="inline-flex items-center gap-1 text-xs text-purple-600 bg-purple-50 border border-purple-100 px-2 py-0.5 rounded-full font-bold">Deep Analysis</span>}
                  {msg.role === 'assistant' && (
                    <>
                      <button
                        onClick={() => handleDownloadPDF(msg.content, i)}
                        disabled={pdfLoadingIdx === i}
                        title="Download as PDF (UK Family Court format)"
                        className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-red-700 bg-white hover:bg-red-50 border border-gray-200 hover:border-red-200 px-2 py-0.5 rounded-full transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {pdfLoadingIdx === i ? (
                          <svg className="w-3 h-3 animate-spin" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.001 8.001 0 01-15.356-2m15.356 2H15" /></svg>
                        ) : (
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                        )}
                        PDF
                      </button>
                      <button
                        onClick={() => handleDownloadDOCX(msg.content, i)}
                        disabled={docxLoadingIdx === i}
                        title="Download as Word document (UK Family Court format)"
                        className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-blue-700 bg-white hover:bg-blue-50 border border-gray-200 hover:border-blue-200 px-2 py-0.5 rounded-full transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {docxLoadingIdx === i ? (
                          <svg className="w-3 h-3 animate-spin" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.001 8.001 0 01-15.356-2m15.356 2H15" /></svg>
                        ) : (
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                        )}
                        DOCX
                      </button>
                    </>
                  )}
                </div>
              </div>
              {msg.role === 'user' && (
                <div className="w-7 h-7 rounded-lg bg-yellow-100 border border-yellow-200 flex items-center justify-center flex-shrink-0 mt-1">
                  <svg className="w-3.5 h-3.5 text-yellow-700" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" /></svg>
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="flex gap-3 justify-start">
              <div className="w-7 h-7 rounded-lg bg-yellow-50 border border-yellow-200 flex items-center justify-center flex-shrink-0 mt-1">
                <svg className="w-3.5 h-3.5 text-yellow-600 animate-spin" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.001 8.001 0 01-15.356-2m15.356 2H15" /></svg>
              </div>
              <div className="bg-gray-50 border border-gray-200 rounded-2xl rounded-tl-sm px-4 py-3 text-sm text-gray-500">
                {toolActivity || 'Thinking…'}
              </div>
            </div>
          )}
          {error && (
            <div className="flex gap-2 items-start bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">
              <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
              {error}
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Attached Files Preview */}
        {attachedFiles.length > 0 && (
          <div className="border-t border-gray-100 px-4 pt-3 pb-1">
            <div className="flex flex-wrap gap-2">
              {attachedFiles.map((file, idx) => (
                <div key={idx} className="flex items-center gap-1.5 bg-teal-50 border border-teal-200 rounded-lg px-2.5 py-1.5 text-xs text-teal-700 max-w-[200px]">
                  {file.isImage ? (
                    <svg className="w-3.5 h-3.5 flex-shrink-0 text-teal-500" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                  ) : (
                    <svg className="w-3.5 h-3.5 flex-shrink-0 text-teal-500" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                  )}
                  <span className="truncate font-medium">{file.name}</span>
                  <span className="text-teal-400 flex-shrink-0">({(file.size / 1024).toFixed(0)}KB)</span>
                  <button
                    onClick={() => removeAttachment(idx)}
                    className="flex-shrink-0 w-4 h-4 rounded-full bg-teal-200 hover:bg-red-200 text-teal-600 hover:text-red-600 flex items-center justify-center transition-colors ml-0.5"
                    title="Remove attachment"
                  >
                    <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                </div>
              ))}
            </div>
            <p className="text-xs text-teal-600 mt-1.5 mb-1">
              {attachedFiles.length} file{attachedFiles.length !== 1 ? 's' : ''} attached — the agent will read and understand {attachedFiles.length !== 1 ? 'their' : 'its'} full content
            </p>
          </div>
        )}

        {/* Input Area */}
        <div className="border-t border-gray-100 p-4">
          {/* Hidden file input */}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.doc,.docx,.txt,.csv,.md,.png,.jpg,.jpeg,.gif,.webp,.bmp,.tiff,.xlsx,.xls"
            onChange={handleFileSelect}
            className="hidden"
            aria-label="Attach files"
          />
          <div className="flex gap-2 items-end">
            {/* Attach button */}
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={loading || fileProcessing}
              title="Attach files (PDF, Word, images, text)"
              className={`flex items-center justify-center w-10 h-10 rounded-xl border transition-all flex-shrink-0 ${fileProcessing ? 'bg-teal-50 border-teal-300 text-teal-500 animate-pulse' : attachedFiles.length > 0 ? 'bg-teal-50 border-teal-300 text-teal-600 hover:bg-teal-100' : 'bg-gray-50 border-gray-200 text-gray-400 hover:text-teal-600 hover:border-teal-300 hover:bg-teal-50'} disabled:opacity-40 disabled:cursor-not-allowed`}
            >
              {fileProcessing ? (
                <svg className="w-4 h-4 animate-spin" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.001 8.001 0 01-15.356-2m15.356 2H15" /></svg>
              ) : (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" /></svg>
              )}
            </button>
            <div className="flex-1 relative">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={attachedFiles.length > 0 ? 'Ask about the attached file(s)… (Shift+Enter for new line)' : 'Ask the Super Agent anything… (Shift+Enter for new line)'}
                rows={2}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm text-black placeholder-gray-400 resize-none focus:outline-none focus:border-yellow-400 focus:bg-white transition-colors pr-10"
                disabled={loading}
              />
              {voiceSupported && (
                <button
                  onClick={toggleVoice}
                  className={`absolute right-3 bottom-3 w-6 h-6 rounded-full flex items-center justify-center transition-all ${isListening ? 'bg-red-100 text-red-600 animate-pulse' : 'bg-gray-100 text-gray-400 hover:text-gray-600'}`}
                  title={isListening ? 'Stop listening' : 'Start voice input'}
                >
                  <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4zm4 10.93A7.001 7.001 0 0017 8a1 1 0 10-2 0A5 5 0 015 8a1 1 0 00-2 0 7.001 7.001 0 006 6.93V17H6a1 1 0 100 2h8a1 1 0 100-2h-3v-2.07z" clipRule="evenodd" /></svg>
                </button>
              )}
            </div>
            <button
              onClick={sendMessage}
              disabled={loading || (!input.trim() && attachedFiles.length === 0)}
              className="flex items-center gap-2 px-4 py-3 rounded-xl bg-yellow-400 hover:bg-yellow-500 text-black font-bold text-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
            >
              {loading ? (
                <svg className="w-4 h-4 animate-spin" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.001 8.001 0 01-15.356-2m15.356 2H15" /></svg>
              ) : (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
              )}
              Send
            </button>
          </div>
          <p className="text-xs text-gray-400 mt-2">📎 Attach PDFs, Word docs, images, or text files — the agent reads and understands the full content</p>
        </div>
      </div>
    </div>
  );
}

export default AIAgentTab;