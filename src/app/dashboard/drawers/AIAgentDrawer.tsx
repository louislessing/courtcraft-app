'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import { createClient, getSafeUser } from '@/lib/supabase/client';
import { useTrialStatus } from '@/lib/hooks/useTrialStatus';
import { useJurisdiction } from '@/contexts/JurisdictionContext';
import { loadChatHistory, saveChatHistory, clearChatHistory, loadChatSummary, digestMessages, capHistorySummary, stripLoneSurrogates, type PersistedMessage,  } from '@/lib/chatHistory';
import {
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENT_COUNT,
  takeAttachmentsWithinBudget,
  attachmentDeferralNote,
} from '@/lib/ai/sourceIntegrity';
import { useDashboardIntegration } from '@/contexts/DashboardIntegrationContext';
import { downloadAgentPDF, downloadAgentDOCX } from '@/lib/agentExport';
// sourceIntegrity helpers used server-side; drawer only needs vault/file plumbing

// ─── No system prompt here — injected server-side by /api/ai/courtcraft-agent ─

// ─── Language support ─────────────────────────────────────────────────────────
type AgentLanguage = 'en' | 'pl' | 'af';

const LANG_LABELS: Record<AgentLanguage, string> = {
  en: 'EN',
  pl: 'PL',
  af: 'AF',
};

interface UIStringSet {
  agentTitle: string;
  messages: string;
  message: string;
  savesLabel: string;
  clearLabel: string;
  vaultSaveLog: string;
  lastSaves: string;
  saved: string;
  failed: string;
  helpful: string;
  yes: string;
  no: string;
  thanks: string;
  noted: string;
  downloadPdf: string;
  downloadWord: string;
  generating: string;
  saveToVault: string;
  saving: string;
  savedToVault: string;
  saveFailed: string;
  includeVault: string;
  selected: string;
  loadingVault: string;
  noVaultFiles: string;
  uploadHint: string;
  filesLabel: string;
  selectContext: string;
  clearAll: string;
  placeholder: string;
  placeholderFile: string;
  disclaimer: string;
  stop: string;
  readingVault: string;
  quickPrompts: string[];
  langLabel: string;
}

const UI_STRINGS: Record<AgentLanguage, UIStringSet> = {
  en: {
    agentTitle: '⚖️ CourtCraft AI Agent',
    messages: 'messages',
    message: 'message',
    savesLabel: 'Saves',
    clearLabel: 'Clear',
    vaultSaveLog: '🔒 Vault Save Log',
    lastSaves: 'Last',
    saved: 'Saved',
    failed: 'Failed',
    helpful: 'Helpful?',
    yes: 'Yes',
    no: 'No',
    thanks: '✓ Thanks!',
    noted: '✓ Noted',
    downloadPdf: 'Download PDF',
    downloadWord: 'Download Word',
    generating: 'Generating…',
    saveToVault: 'Save to Vault',
    saving: 'Saving…',
    savedToVault: '✅ Saved to Vault',
    saveFailed: 'Save failed — tap to retry',
    includeVault: 'Include Vault Documents',
    selected: 'selected',
    loadingVault: 'Loading vault…',
    noVaultFiles: 'No files in your vault yet.',
    uploadHint: 'Upload documents in the Secure Vault tool.',
    filesLabel: 'files',
    selectContext: 'select to include as context',
    clearAll: 'Clear all',
    placeholder: 'Ask a legal question or attach a file…',
    placeholderFile: 'Ask about the attached file(s)…',
    disclaimer: 'AI responses are for guidance only — not legal advice. Consult a solicitor for complex matters.',
    stop: 'Stop',
    readingVault: 'Reading vault documents…',
    quickPrompts: [
      'What is a Position Statement?',
      'How do I prepare for a directions hearing?',
      'What does CAFCASS do?',
      'Explain the welfare checklist',
    ],
    langLabel: 'Language',
  },
  pl: {
    agentTitle: '⚖️ CourtCraft AI Agent',
    messages: 'wiadomości',
    message: 'wiadomość',
    savesLabel: 'Zapisane',
    clearLabel: 'Wyczyść',
    vaultSaveLog: '🔒 Dziennik zapisów',
    lastSaves: 'Ostatnie',
    saved: 'Zapisano',
    failed: 'Błąd',
    helpful: 'Pomocne?',
    yes: 'Tak',
    no: 'Nie',
    thanks: '✓ Dziękuję!',
    noted: '✓ Zanotowano',
    downloadPdf: 'Pobierz PDF',
    downloadWord: 'Pobierz Word',
    generating: 'Generowanie…',
    saveToVault: 'Zapisz do sejfu',
    saving: 'Zapisywanie…',
    savedToVault: '✅ Zapisano do sejfu',
    saveFailed: 'Błąd zapisu — dotknij, aby ponowić',
    includeVault: 'Dołącz dokumenty z sejfu',
    selected: 'wybrano',
    loadingVault: 'Ładowanie sejfu…',
    noVaultFiles: 'Brak plików w sejfie.',
    uploadHint: 'Prześlij dokumenty w narzędziu Bezpieczny Sejf.',
    filesLabel: 'pliki',
    selectContext: 'zaznacz, aby dołączyć jako kontekst',
    clearAll: 'Wyczyść wszystko',
    placeholder: 'Zadaj pytanie prawne lub dołącz plik…',
    placeholderFile: 'Zapytaj o dołączone pliki…',
    disclaimer: 'Odpowiedzi AI służą wyłącznie jako wskazówki — nie stanowią porady prawnej. W złożonych sprawach skonsultuj się z radcą prawnym.',
    stop: 'Zatrzymaj',
    readingVault: 'Odczytywanie dokumentów z sejfu…',
    quickPrompts: [
      'Czym jest Position Statement?',
      'Jak przygotować się do przesłuchania kierunkowego?',
      'Co robi CAFCASS?',
      'Wyjaśnij listę kontrolną dobrostanu',
    ],
    langLabel: 'Język',
  },
  af: {
    agentTitle: '⚖️ CourtCraft AI Agent',
    messages: 'boodskappe',
    message: 'boodskap',
    savesLabel: 'Gestoorde',
    clearLabel: 'Vee uit',
    vaultSaveLog: '🔒 Kluis-stoorlog',
    lastSaves: 'Laaste',
    saved: 'Gestoor',
    failed: 'Misluk',
    helpful: 'Nuttig?',
    yes: 'Ja',
    no: 'Nee',
    thanks: '✓ Dankie!',
    noted: '✓ Aangeteken',
    downloadPdf: 'Laai PDF af',
    downloadWord: 'Laai Word af',
    generating: 'Genereer…',
    saveToVault: 'Stoor in kluis',
    saving: 'Stoor…',
    savedToVault: '✅ Gestoor in kluis',
    saveFailed: 'Stoor misluk — tik om te herprobeer',
    includeVault: 'Sluit kluisdokumente in',
    selected: 'gekies',
    loadingVault: 'Laai kluis…',
    noVaultFiles: 'Geen lêers in jou kluis nie.',
    uploadHint: 'Laai dokumente op in die Veilige Kluis-instrument.',
    filesLabel: 'lêers',
    selectContext: 'kies om as konteks in te sluit',
    clearAll: 'Vee alles uit',
    placeholder: "Stel 'n regsvraag of heg 'n lêer aan…",
    placeholderFile: 'Vra oor die aangehegte lêer(s)…',
    disclaimer: "KI-antwoorde is slegs vir leiding — nie regsadvies nie. Raadpleeg 'n prokureur vir ingewikkelde sake.",
    stop: 'Stop',
    readingVault: 'Lees kluisdokumente…',
    quickPrompts: [
      "Wat is 'n Position Statement?",
      "Hoe berei ek voor vir 'n rigtingsverhoor?",
      'Wat doen CAFCASS?',
      'Verduidelik die welsynskontrolelys',
    ],
    langLabel: 'Taal',
  },
};

// Language instruction injected into the system prompt for non-English languages
const LANGUAGE_INSTRUCTION: Record<AgentLanguage, string> = {
  en: '',
  pl: `

═══════════════════════════════════════════════════════════════
LANGUAGE INSTRUCTION — MANDATORY
═══════════════════════════════════════════════════════════════
The user has selected POLISH as their preferred language.
You MUST respond entirely in Polish (język polski) for all explanations, analysis, and narrative text.
EXCEPTIONS — keep these in English regardless of language setting:
- All UK statute names (e.g. Children Act 1989, Family Law Act 1996)
- All UK court form references (e.g. Form C100, Form C7, Form E)
- All UK procedural terms (e.g. CAFCASS, FHDRA, MIAM, McKenzie Friend, PD12J)
- All case citations (e.g. [2024] EWCA Civ 123)
- All Latin legal maxims
Where a UK legal term has no Polish equivalent, use the English term followed by a brief Polish explanation in parentheses.
═══════════════════════════════════════════════════════════════`,
  af: `

═══════════════════════════════════════════════════════════════
LANGUAGE INSTRUCTION — MANDATORY
═══════════════════════════════════════════════════════════════
The user has selected AFRIKAANS as their preferred language.
You MUST respond entirely in Afrikaans for all explanations, analysis, and narrative text.
EXCEPTIONS — keep these in English regardless of language setting:
- All UK statute names (e.g. Children Act 1989, Family Law Act 1996)
- All UK court form references (e.g. Form C100, Form C7, Form E)
- All UK procedural terms (e.g. CAFCASS, FHDRA, MIAM, McKenzie Friend, PD12J)
- All case citations (e.g. [2024] EWCA Civ 123)
- All Latin legal maxims
Where a UK legal term has no Afrikaans equivalent, use the English term followed by a brief Afrikaans explanation in parentheses.
═══════════════════════════════════════════════════════════════`,
};

// Detect language from user input text (returns null if English or undetectable)
function detectLanguage(text: string): AgentLanguage | null {
  if (!text || text.trim().length < 4) return null;
  // Polish: diacritics + common Polish words
  const polishPattern = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]|\b(jest|nie|tak|jak|co|czy|dla|się|że|przez|przy|jego|jej|ich|tego|tej|ale|lub|oraz|który|która|które|gdzie|kiedy|proszę|dziękuję|witam|sprawa|sąd|dziecko|dzieci|prawo|pomoc)\b/i;
  // Afrikaans: common Afrikaans words
  const afrikaansPattern = /\b(is|nie|ja|hoe|wat|vir|die|van|en|dat|met|aan|het|kan|moet|sal|word|ook|maar|om|dit|hy|sy|hulle|ons|jy|jou|my|ek|baie|goed|dankie|hallo|saak|hof|kind|kinders|reg|hulp|dokument|vraag)\b/i;

  const polishScore = (text.match(polishPattern) || []).length;
  const afrikaansScore = (text.match(afrikaansPattern) || []).length;

  if (polishScore === 0 && afrikaansScore === 0) return null;
  if (polishScore > afrikaansScore) return 'pl';
  if (afrikaansScore > polishScore) return 'af';
  return null;
}

/** Convert vault base64 payload into a real File so the agent receives bytes. */
function base64ToFile(base64: string, fileName: string, mimeType: string): File {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], fileName, { type: mimeType || 'application/octet-stream' });
}

// Shared across all selected vault documents (~57k tokens). Must stay in step
// with MAX_VAULT_CONTEXT_CHARS in the agent route / edge function.
const VAULT_TEXT_BUDGET_CHARS = 200_000;
const VAULT_TEXT_MIN_PER_DOC = 20_000;

// Memoised markdown renderer. ReactMarkdown re-parses its entire input on every
// render, and the whole drawer re-renders on each keystroke in the composer.
// Without memoisation, typing one character re-parsed every message in the
// conversation, which made input feel frozen on long chats. Memoising on the
// raw string means past messages are only re-parsed when their content changes.
const MarkdownBlock = React.memo(function MarkdownBlock({ content }: { content: string }) {
  return <ReactMarkdown>{content}</ReactMarkdown>;
});

const BOT_ID = 'ai_agent' as const;

const DEFAULT_WELCOME = "Hello! I'm CourtCraft AI, your legal assistant specialising in UK family law. I can help with case strategy, court procedures, document advice, and legal research.\n\nWhat would you like to know today?";

interface Message {
  role: 'user' | 'assistant';
  content: string;
  attachments?: Array<{ name: string; type: string; size: number }>;
}

interface VaultFile {
  id: string;
  file_name: string;
  mime_type: string | null;
  file_size: number | null;
  category: string | null;
  description: string | null;
  storage_path: string | null;
}

// ─── Accepted file types for the file picker ─────────────────────────────────
const ACCEPTED_FILE_TYPES = [
  // Images
  'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp',
  // PDF
  'application/pdf',
  // Text / markup
  'text/plain', 'text/csv', 'text/markdown', 'text/html', 'text/xml',
  'application/xml', 'application/json',
  // Word
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  // Excel
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  // Email / other
  'message/rfc822',
].join(',');

const ACCEPTED_EXTENSIONS = '.jpg,.jpeg,.png,.gif,.webp,.pdf,.txt,.csv,.md,.xml,.json,.html,.doc,.docx,.xls,.xlsx,.rtf,.odt,.ods,.eml,.msg,.vcf,.ics,.log,.tsv';

const MAX_FILE_SIZE_MB = MAX_ATTACHMENT_BYTES / (1024 * 1024);
const MAX_FILES = MAX_ATTACHMENT_COUNT;

function attachmentIcon(file: File): string {
  const t = file.type.toLowerCase();
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (t.startsWith('image/')) return '🖼️';
  if (t === 'application/pdf' || ext === 'pdf') return '📄';
  if (t.includes('word') || ['doc', 'docx', 'rtf', 'odt'].includes(ext)) return '📝';
  if (t.includes('excel') || t.includes('spreadsheet') || ['xls', 'xlsx', 'ods', 'csv', 'tsv'].includes(ext)) return '📊';
  if (['eml', 'msg'].includes(ext)) return '📧';
  if (['xml', 'json', 'html'].includes(ext)) return '🗂️';
  return '📎';
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}

function formatSize(bytes: number | null) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}

function fileIcon(type: string | null) {
  const t = (type || '').toLowerCase();
  if (t.includes('pdf')) return '📄';
  if (t.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'webp'].some(e => t.includes(e))) return '🖼️';
  if (t.includes('word') || t.includes('doc')) return '📝';
  if (t.includes('excel') || t.includes('spreadsheet') || t.includes('xls')) return '📊';
  return '📎';
}

// ─── Download buttons component ───────────────────────────────────────────────
function DownloadButtons({
  content,
  messageIndex,
  caseRef,
  applicant,
  respondent,
  userName,
  lang = 'en',
}: {
  content: string;
  messageIndex: number;
  caseRef?: string;
  applicant?: string;
  respondent?: string;
  userName?: string;
  lang?: AgentLanguage;
}) {
  const [pdfLoading, setPdfLoading] = React.useState(false);
  const [docxLoading, setDocxLoading] = React.useState(false);
  const t = UI_STRINGS[lang];

  const exportOpts = {
    caseRef,
    applicant,
    respondent,
    userName: userName || applicant,
  };

  const handlePDF = async () => {
    if (pdfLoading) return;
    setPdfLoading(true);
    try {
      downloadAgentPDF(content, `courtcraft-document-${messageIndex}`, exportOpts);
    } finally {
      setPdfLoading(false);
    }
  };

  const handleDOCX = async () => {
    if (docxLoading) return;
    setDocxLoading(true);
    try {
      await downloadAgentDOCX(content, `courtcraft-document-${messageIndex}`, exportOpts);
    } finally {
      setDocxLoading(false);
    }
  };

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: '6px',
      flexWrap: 'wrap',
    }}>
      <button
        onClick={handlePDF}
        disabled={pdfLoading}
        aria-label="Download as PDF"
        title="Download as PDF — court-formatted document"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '5px',
          padding: '5px 11px',
          borderRadius: '8px',
          border: '1px solid rgba(212,175,55,0.45)',
          background: pdfLoading ? 'rgba(212,175,55,0.06)' : 'rgba(212,175,55,0.13)',
          color: '#d4af37',
          fontSize: '11px',
          fontWeight: 600,
          cursor: pdfLoading ? 'default' : 'pointer',
          opacity: pdfLoading ? 0.7 : 1,
          transition: 'all 0.15s',
          letterSpacing: '0.01em',
        }}
      >
        {pdfLoading ? (
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ animation: 'toolSpin 0.7s linear infinite' }}><path d="M21 12a9 9 0 1 1-6.219-8.56" /></svg>
        ) : (
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="12" y1="18" x2="12" y2="12" />
            <line x1="9" y1="15" x2="15" y2="15" />
          </svg>
        )}
        {pdfLoading ? t.generating : t.downloadPdf}
      </button>

      <button
        onClick={handleDOCX}
        disabled={docxLoading}
        aria-label="Download as Word document"
        title="Download as Word (.docx) — editable document"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '5px',
          padding: '5px 11px',
          borderRadius: '8px',
          border: '1px solid rgba(26,53,96,0.25)',
          background: docxLoading ? 'rgba(26,53,96,0.04)' : 'rgba(26,53,96,0.08)',
          color: 'rgba(180,210,255,0.85)',
          fontSize: '11px',
          fontWeight: 600,
          cursor: docxLoading ? 'default' : 'pointer',
          opacity: docxLoading ? 0.7 : 1,
          transition: 'all 0.15s',
          letterSpacing: '0.01em',
        }}
      >
        {docxLoading ? (
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ animation: 'toolSpin 0.7s linear infinite' }}><path d="M21 12a9 9 0 1 1-6.219-8.56" /></svg>
        ) : (
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
            <polyline points="10 9 9 9 8 9" />
          </svg>
        )}
        {docxLoading ? t.generating : t.downloadWord}
      </button>
    </div>
  );
}

export default function AIAgentDrawer() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: DEFAULT_WELCOME,
    },
  ]);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<{ role: 'user' | 'assistant'; content: string }[]>([]);
  const [caseContext, setCaseContext] = useState<string>('');
  const [userId, setUserId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [streamingResponse, setStreamingResponse] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const sessionIdRef = useRef<string>(`session_${Date.now()}`);
  const historyLoadedRef = useRef(false);

  // ─── Language state ──────────────────────────────────────────────────────────
  const [agentLang, setAgentLang] = useState<AgentLanguage>('en');
  const manualLangRef = useRef(false);
  const t = UI_STRINGS[agentLang];

  const handleLangToggle = useCallback((lang: AgentLanguage) => {
    manualLangRef.current = true;
    setAgentLang(lang);
  }, []);

  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Keep last attached source files for follow-up turns (cleared on new chat only)
  const stickySourceFilesRef = useRef<File[]>([]);

  // Rating state — tracks which message indices have been rated
  const [ratings, setRatings] = useState<Record<number, 'helpful' | 'unhelpful'>>({});

  // Save to Vault state — tracks which message indices are being saved / have been saved
  const [vaultSaveState, setVaultSaveState] = useState<Record<number, 'idle' | 'saving' | 'saved' | 'error'>>({});

  // Vault document selector state
  const [vaultFiles, setVaultFiles] = useState<VaultFile[]>([]);
  const [selectedVaultIds, setSelectedVaultIds] = useState<Set<string>>(new Set());
  const [showVaultSelector, setShowVaultSelector] = useState(false);
  const [vaultLoading, setVaultLoading] = useState(false);
  const [fetchingDocs, setFetchingDocs] = useState(false);

  // Persistent case library (the agent's document memory across sessions)
  const [libraryStats, setLibraryStats] = useState<{ docCount: number; docsWithText: number } | null>(null);
  const [libraryWarming, setLibraryWarming] = useState<{ done: number; total: number } | null>(null);
  const libraryWarmStartedRef = useRef(false);

  const { hasActiveSubscription, isLoading: isTrialLoading } = useTrialStatus();
  const { systemPrompt: jurisdictionSystemPrompt, countryName, regionName, countryCode } = useJurisdiction();
  const { data: integrationData } = useDashboardIntegration();

  // Load user id and chat history from localStorage
  useEffect(() => {
    const init = async () => {
      try {
        const user = await getSafeUser();
        if (!user) return;
        setUserId(user.id);

        // Load persisted chat history for this bot
        if (!historyLoadedRef.current) {
          historyLoadedRef.current = true;
          const persisted = loadChatHistory(BOT_ID);
          if (persisted.length > 0) {
            const restoredMessages: Message[] = persisted.map(m => ({
              role: m.role,
              content: m.content,
            }));
            setMessages(restoredMessages);
            // Rebuild conversation history (exclude the welcome message if it's the first)
            const apiHistory = persisted
              .filter(m => !(m.role === 'assistant' && m.content === DEFAULT_WELCOME))
              .map(m => ({ role: m.role, content: m.content }));
            setHistory(apiHistory);
          }
        }
      } catch {
        // non-critical
      }
    };
    init();

    // Pick up any pre-filled question from the dashboard hero quick-ask
    try {
      const prefill = sessionStorage.getItem('cc_agent_prefill');
      if (prefill) {
        setInput(prefill);
        sessionStorage.removeItem('cc_agent_prefill');
        // Focus the input after a short delay to allow the drawer to render
        setTimeout(() => {
          inputRef.current?.focus();
        }, 300);
      }
    } catch {
      // ignore
    }
  }, []);

  // Load active case context — enhanced with integration data
  useEffect(() => {
    const loadContext = async () => {
      try {
        const supabase = createClient();
        const user = await getSafeUser();
        if (!user) return;

        const lines: string[] = [];

        // Use integration data if available (richer, already loaded)
        if (integrationData.isLoaded && integrationData.activeCase) {
          const c = integrationData.activeCase;
          lines.push('\n\n--- ACTIVE CASE CONTEXT ---');
          if (c.title) lines.push(`Case: ${c.title}`);
          if (c.case_type) lines.push(`Type: ${c.case_type}`);
          if (c.court_name) lines.push(`Court: ${c.court_name}`);
          if (c.case_number) lines.push(`Case Number: ${c.case_number}`);
          if (c.applicant_name) lines.push(`Applicant: ${c.applicant_name}`);
          if (c.respondent_name) lines.push(`Respondent: ${c.respondent_name}`);

          // Court Dates (Scheduler)
          const today = new Date().toISOString().split('T')[0];
          const upcoming = integrationData.courtDates.filter(d => d.event_date >= today);
          if (upcoming.length > 0) {
            lines.push('\nUpcoming Court Dates:');
            upcoming.forEach(d => {
              lines.push(`- ${d.event_date}: ${d.event_title}${d.event_type ? ` (${d.event_type})` : ''}${d.is_urgent ? ' [URGENT]' : ''}${d.location ? ` @ ${d.location}` : ''}`);
            });
          }
          const pastDates = integrationData.courtDates.filter(d => d.event_date < today);
          if (pastDates.length > 0) {
            lines.push('\nPast Court Dates:');
            pastDates.slice(0, 5).forEach(d => {
              lines.push(`- ${d.event_date}: ${d.event_title}${d.event_type ? ` (${d.event_type})` : ''}`);
            });
          }

          // Timeline Events
          if (integrationData.timelineEvents.length > 0) {
            lines.push('\nTimeline Events:');
            integrationData.timelineEvents.slice(0, 15).forEach(e => {
              lines.push(`- [${e.event_date}] ${e.title}${e.importance ? ` [${e.importance}]` : ''}${e.has_evidence ? ' [HAS EVIDENCE]' : ''}${e.description ? ` — ${e.description}` : ''}`);
            });
          }

          // Finance (full detail)
          if (integrationData.totalExpenses > 0 || integrationData.totalIncome > 0) {
            lines.push(`\nFinance Summary: Income £${integrationData.totalIncome.toFixed(2)}, Expenses £${integrationData.totalExpenses.toFixed(2)}, Net £${integrationData.netBalance.toFixed(2)}`);
            if (integrationData.financeEntries.length > 0) {
              lines.push('Recent Finance Entries:');
              integrationData.financeEntries.slice(0, 10).forEach(e => {
                lines.push(`- [${e.entry_date}] ${e.entry_type.toUpperCase()}: ${e.description} — £${Number(e.amount).toFixed(2)}${e.category ? ` (${e.category})` : ''}`);
              });
            }
          }

          // Communications
          if (integrationData.communications.length > 0) {
            lines.push(`\nCommunications (${integrationData.communications.length} total, ${integrationData.flaggedCommsCount} flagged):`);
            integrationData.communications.slice(0, 10).forEach(c => {
              lines.push(`- [${c.comm_date}] ${c.channel}${c.is_flagged ? ' ⚠️ FLAGGED' : ''}: ${c.message?.slice(0, 150) || '(no message)'}${c.sentiment ? ` [${c.sentiment}]` : ''}`);
            });
          }

          // Court Filings
          if (integrationData.filings.length > 0) {
            lines.push(`\nCourt Filings (${integrationData.pendingFilingsCount} pending):`);
            integrationData.filings.slice(0, 10).forEach(f => {
              lines.push(`- [${f.submission_date}] ${f.document_title} (${f.document_type}) — Status: ${f.response_status}${f.court_name ? ` | Court: ${f.court_name}` : ''}${f.hearing_date ? ` | Hearing: ${f.hearing_date}` : ''}`);
            });
          }

          // Vault Files
          if (integrationData.vaultFiles.length > 0) {
            lines.push(`\nSecure Vault Files (${integrationData.vaultFiles.length}):`);
            integrationData.vaultFiles.slice(0, 10).forEach(f => {
              lines.push(`- ${f.file_name}${f.category ? ` [${f.category}]` : ''}${f.mime_type ? ` (${f.mime_type})` : ''}`);
            });
          }

          // Built Documents
          if (integrationData.documents.length > 0) {
            lines.push(`\nBuilt Documents (${integrationData.documents.length}):`);
            integrationData.documents.slice(0, 10).forEach(d => {
              lines.push(`- ${d.title}${d.template_name ? ` [${d.template_name}]` : ''} — ${d.status}`);
            });
          }

          // Contact Logs
          if (integrationData.contactLogs.length > 0) {
            lines.push('\nChild Contact Logs:');
            integrationData.contactLogs.slice(0, 8).forEach(c => {
              lines.push(`- [${c.contact_date}] ${c.contact_type}${c.child_name ? ` with ${c.child_name}` : ''}${c.mood ? ` (mood: ${c.mood})` : ''}${c.notes ? ` — ${c.notes}` : ''}`);
            });
          }

          // Outcomes
          if (integrationData.outcomes.length > 0) {
            lines.push('\nCase Outcomes:');
            integrationData.outcomes.forEach(o => {
              lines.push(`- ${o.outcome_type.toUpperCase()}${o.outcome_date ? ` on ${o.outcome_date}` : ''}${o.notes ? ` — ${o.notes}` : ''}`);
            });
          }

          lines.push('--- END CASE CONTEXT ---');
        } else {
          // Fallback: load from Supabase directly
          const { data: caseData } = await supabase
            .from('cases')
            .select('title, case_type, court_name, case_number, applicant_name, respondent_name')
            .eq('user_id', user.id)
            .eq('status', 'active')
            .limit(1)
            .maybeSingle();

          if (caseData) {
            lines.push('\n\n--- ACTIVE CASE CONTEXT ---');
            if (caseData.title) lines.push(`Case: ${caseData.title}`);
            if (caseData.case_type) lines.push(`Type: ${caseData.case_type}`);
            if (caseData.court_name) lines.push(`Court: ${caseData.court_name}`);
            if (caseData.case_number) lines.push(`Case Number: ${caseData.case_number}`);
            if (caseData.applicant_name) lines.push(`Applicant: ${caseData.applicant_name}`);
            if (caseData.respondent_name) lines.push(`Respondent: ${caseData.respondent_name}`);
            lines.push('--- END CASE CONTEXT ---');
          }
        }

        // Uploaded documents are supplied per prompt by the persistent case library
        // (see fetchCaseLibrary) — not as a filenames-only list here.

        if (lines.length > 0) setCaseContext(lines.join('\n'));
      } catch {
        // context load failure is non-critical
      }
    };
    loadContext();
  }, [integrationData]);

  // Update welcome message when jurisdiction changes
  useEffect(() => {
    if (countryCode !== 'EW') {
      const welcomeMsg = {
        role: 'assistant' as const,
        content: `Hello! I'm CourtCraft AI, your legal assistant specialising in **${countryName}** family law${regionName ? ` (${regionName})` : ''}. I can help with case strategy, court procedures, document advice, and legal research tailored to your jurisdiction.\n\nWhat would you like to know today?`,
      };
      setMessages([welcomeMsg]);
    }
  }, [countryCode]);

  // Load vault files when selector is opened
  const loadVaultFiles = useCallback(async () => {
    if (!userId) return;
    setVaultLoading(true);
    try {
      const supabase = createClient();
      const { data } = await supabase
        .from('file_uploads')
        .select('id, file_name, mime_type, file_size, category, description, storage_path')
        .eq('user_id', userId)
        .in('context', ['vault', 'document-uploader'])
        .not('storage_path', 'is', null)
        .order('created_at', { ascending: false });
      setVaultFiles(data || []);
    } catch {
      // silent
    } finally {
      setVaultLoading(false);
    }
  }, [userId]);

  // ─── Persistent case library ──────────────────────────────────────────────
  const fetchCaseLibrary = useCallback(
    async (query: string): Promise<{ context: string; missingTextIds: string[] } | null> => {
      try {
        const res = await fetch('/api/ai/case-library', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query, caseId: integrationData?.activeCaseId || null }),
        });
        if (!res.ok) return null;
        const data = await res.json();
        if (!data?.success) return null;
        setLibraryStats({ docCount: data.docCount || 0, docsWithText: data.docsWithText || 0 });
        return { context: data.context || '', missingTextIds: data.missingTextIds || [] };
      } catch {
        return null;
      }
    },
    [integrationData?.activeCaseId]
  );

  // Read every not-yet-read document once, in the background. Extracted text is
  // cached server-side, so this only costs anything the first time per document.
  useEffect(() => {
    if (!userId || libraryWarmStartedRef.current) return;
    libraryWarmStartedRef.current = true;
    (async () => {
      const lib = await fetchCaseLibrary('');
      const pending = lib?.missingTextIds || [];
      if (pending.length === 0) return;
      setLibraryWarming({ done: 0, total: pending.length });
      let done = 0;
      const queue = [...pending];
      const worker = async () => {
        while (queue.length > 0) {
          const fileId = queue.shift()!;
          try {
            await fetch('/api/vault/extract-text', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ fileId, userId }),
            });
          } catch {
            // unreadable file — skip
          }
          done++;
          setLibraryWarming({ done, total: pending.length });
        }
      };
      await Promise.all([worker(), worker()]);
      setLibraryWarming(null);
      fetchCaseLibrary('');
    })();
  }, [userId, fetchCaseLibrary]);

  // Keep vault selections across sessions so the user never has to re-pick documents.
  const vaultSelectionKey = userId ? `cc_agent_vault_selection_${userId}` : null;
  useEffect(() => {
    if (!vaultSelectionKey) return;
    try {
      const saved = JSON.parse(localStorage.getItem(vaultSelectionKey) || '[]');
      if (Array.isArray(saved) && saved.length > 0) {
        setSelectedVaultIds(new Set(saved.map(String)));
        loadVaultFiles();
      }
    } catch {
      // ignore corrupt storage
    }
  }, [vaultSelectionKey, loadVaultFiles]);

  useEffect(() => {
    if (!vaultSelectionKey) return;
    try {
      localStorage.setItem(vaultSelectionKey, JSON.stringify(Array.from(selectedVaultIds)));
    } catch {
      // storage full / disabled
    }
  }, [vaultSelectionKey, selectedVaultIds]);

  // Drop saved selections for files that no longer exist
  useEffect(() => {
    if (vaultFiles.length === 0) return;
    setSelectedVaultIds((prev) => {
      const valid = new Set(vaultFiles.map((f) => f.id));
      const next = new Set(Array.from(prev).filter((id) => valid.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [vaultFiles]);

  const toggleVaultSelector = useCallback(() => {
    const next = !showVaultSelector;
    setShowVaultSelector(next);
    if (next && vaultFiles.length === 0) {
      loadVaultFiles();
    }
  }, [showVaultSelector, vaultFiles.length, loadVaultFiles]);

  const toggleVaultFile = useCallback((id: string) => {
    setSelectedVaultIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingResponse]);

  const stopGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsLoading(false);
    setStreamingResponse('');
  }, []);

  // ─── File attachment handlers ─────────────────────────────────────────────
  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const selected = Array.from(e.target.files || []);
    if (!selected.length) return;

    const errors: string[] = [];
    const valid: File[] = [];

    for (const file of selected) {
      if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
        errors.push(
          `${file.name} exceeds the ${MAX_FILE_SIZE_MB}MB attachment limit — upload it in the Document Uploader and select it under Include Vault Documents instead`
        );
        continue;
      }
      valid.push(file);
    }

    setAttachedFiles(prev => {
      const combined = [...prev, ...valid];
      const { kept, omitted, tooBig } = takeAttachmentsWithinBudget(combined);
      if (tooBig.length) {
        errors.push(tooBig.map((f) => `${f.name} exceeds the ${MAX_FILE_SIZE_MB}MB attachment limit`).join(' · '));
      }
      if (omitted.length) {
        errors.push(
          `${omitted.length} file${omitted.length === 1 ? '' : 's'} held back (max ${MAX_FILES} files, or 20MB together). Send the rest in the next message.`
        );
      }
      return kept;
    });

    if (errors.length) setFileError(errors.join(' · '));

    // Reset input so the same file can be re-selected
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, []);

  const removeAttachment = useCallback((index: number) => {
    setAttachedFiles(prev => prev.filter((_, i) => i !== index));
    setFileError(null);
  }, []);

  const handleSend = useCallback(async () => {
    const msg = input.trim();
    if ((!msg && attachedFiles.length === 0) || isLoading) return;

    // Auto-detect language from user input (only if not manually overridden)
    if (!manualLangRef.current && msg) {
      const detected = detectLanguage(msg);
      if (detected) {
        setAgentLang(detected);
      }
    }

    const newFiles = [...attachedFiles];
    setInput('');
    setAttachedFiles([]);
    setFileError(null);
    setError(null);
    setStreamingResponse('');

    // Sticky sources: keep prior uploads for follow-ups so the model still has the PDF
    if (newFiles.length > 0) {
      const merged = [...stickySourceFilesRef.current];
      for (const f of newFiles) {
        if (!merged.some(m => m.name === f.name && m.size === f.size && m.type === f.type)) {
          merged.push(f);
        }
      }
      stickySourceFilesRef.current = merged.slice(-MAX_FILES);
    }
    // Prefer newly attached files this turn; otherwise reuse sticky sources
    let filesToSend =
      newFiles.length > 0
        ? [...stickySourceFilesRef.current]
        : stickySourceFilesRef.current.length > 0
          ? [...stickySourceFilesRef.current]
          : [];
    // If vault is selected, drop sticky files with the same name — avoids attaching
    // the same 2.4MB PDF twice (sticky + vault) which blows the context window.
    if (selectedVaultIds.size > 0 && filesToSend.length > 0) {
      const vaultNames = new Set(
        vaultFiles
          .filter(v => selectedVaultIds.has(v.id))
          .map(v => (v.file_name || '').toLowerCase())
      );
      filesToSend = filesToSend.filter(f => !vaultNames.has((f.name || '').toLowerCase()));
    }

    const displayMsg = msg || (filesToSend.length > 0 ? `[${filesToSend.length} file${filesToSend.length > 1 ? 's' : ''} attached]` : '');
    const userMessage: Message = {
      role: 'user',
      content: displayMsg,
      attachments: (newFiles.length > 0 ? newFiles : filesToSend).map(f => ({ name: f.name, type: f.type, size: f.size })),
    };
    setMessages((prev) => [...prev, userMessage]);

    // For history sent to API, use the actual text (files are sent separately)
    const apiUserMessage = { role: 'user' as const, content: msg || '(see attached files)' };
    const updatedHistory = [...history, apiUserMessage];

    // Sanitise lone Unicode surrogates before any JSON serialisation
    function sanitiseForJson(str: string): string {
      return stripLoneSurrogates(str);
    }
    const safeHistory = updatedHistory.map(m => ({ ...m, content: sanitiseForJson(m.content) }));

    setHistory(updatedHistory);

    // Persist user message
    const currentHistory = loadChatHistory(BOT_ID);
    currentHistory.push({ role: 'user', content: displayMsg, timestamp: new Date().toISOString() });
    saveChatHistory(BOT_ID, currentHistory);

    setIsLoading(true);

    // Fetch selected vault documents. Text is inlined; PDFs/images become real
    // File attachments (previously only a fake "attached as base64" label was
    // sent — the model never saw the PDF and invented content to fill the gap).
    // Persistent case library — sent with every prompt so the agent remembers all
    // uploaded documents across sessions. The previous user turn is included in
    // the relevance query so short follow-ups ("and the date of that?") still match.
    const priorUserTurn = [...history].reverse().find((m) => m.role === 'user')?.content || '';
    const library = await fetchCaseLibrary(`${msg}\n${priorUserTurn}`.slice(0, 4000));
    let enrichedContext = caseContext + (library?.context || '');
    const vaultBinaryFiles: File[] = [];
    if (selectedVaultIds.size > 0 && userId) {
      setFetchingDocs(true);
      const vaultLines: string[] = ['\n\n--- VAULT DOCUMENTS (USER-SELECTED — SOURCE OF TRUTH) ---'];
      const perDocTextLimit = Math.max(
        VAULT_TEXT_MIN_PER_DOC,
        Math.floor(VAULT_TEXT_BUDGET_CHARS / selectedVaultIds.size)
      );
      for (const fileId of Array.from(selectedVaultIds)) {
        try {
          const res = await fetch('/api/vault/read-file', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fileId, userId }),
          });
          if (res.ok) {
            const data = await res.json();
            const fileName = data.fileName || fileId;
            if (data.contentType === 'text' && data.content) {
              vaultLines.push(`\nDocument: ${fileName}`);
              if (data.folder) vaultLines.push(`Category: ${data.folder}`);
              const text = String(data.content);
              const truncated =
                text.length > perDocTextLimit
                  ? `${text.slice(0, perDocTextLimit)}\n...[truncated at ${perDocTextLimit.toLocaleString()} of ${text.length.toLocaleString()} characters — ask about a specific section, or select fewer documents, to read the rest]`
                  : text;
              vaultLines.push(`Content:\n${truncated}`);
            } else if (data.contentType === 'binary' && data.base64) {
              try {
                const mime = data.mimeType || 'application/pdf';
                const file = base64ToFile(data.base64, fileName, mime);
                vaultBinaryFiles.push(file);
                vaultLines.push(
                  `\nDocument: ${fileName} — SOURCE FILE ATTACHED as binary (${mime}). Quote only from this file.`
                );
              } catch {
                vaultLines.push(
                  `\nDocument: ${fileName} — FAILED to attach binary. Do NOT invent its contents.`
                );
              }
            }
          } else {
            const err = await res.json().catch(() => ({}));
            vaultLines.push(
              `\nDocument: ${(err as any).fileName || fileId} — could not be read (${(err as any).error || `HTTP ${res.status}`}). Tell the user and do NOT invent its contents.`
            );
          }
        } catch {
          // skip failed doc
        }
      }
      if (vaultBinaryFiles.length > 0) {
        vaultLines.push(`SOURCE FILES ATTACHED: ${vaultBinaryFiles.length}`);
      }
      vaultLines.push('--- END VAULT DOCUMENTS ---');
      enrichedContext += vaultLines.join('\n');
      setFetchingDocs(false);
    }

    // Prefer vault source binaries, then sticky/local uploads (up to 50 files,
    // and within the 20MB request budget). Dedupe by filename.
    const dedupedFiles: File[] = [];
    const seenNames = new Set<string>();
    for (const f of [...vaultBinaryFiles, ...filesToSend]) {
      const key = (f.name || '').toLowerCase();
      if (key && seenNames.has(key)) continue;
      if (key) seenNames.add(key);
      dedupedFiles.push(f);
    }
    const partitioned = takeAttachmentsWithinBudget(dedupedFiles);
    const combinedFiles = partitioned.kept;
    const deferralNote = attachmentDeferralNote(partitioned.omitted, partitioned.tooBig);
    if (deferralNote) enrichedContext += deferralNote;

    // Recent turns stay verbatim. Everything older is sent as a summary so a
    // long chat (50+ exchanges) is still recallable without replaying every draft.
    const RECENT_TURN_LIMIT = combinedFiles.length > 0 ? 16 : 24;
    function slimHistoryForApi(
      full: Array<{ role: 'user' | 'assistant'; content: string }>
    ): Array<{ role: 'user' | 'assistant'; content: string }> {
      if (full.length <= RECENT_TURN_LIMIT) return full;
      const recent = full.slice(-RECENT_TURN_LIMIT);
      const older = full.slice(0, -RECENT_TURN_LIMIT);
      // Find the latest substantial court-document draft in the older portion
      let draft: { role: 'user' | 'assistant'; content: string } | null = null;
      for (let i = older.length - 1; i >= 0; i--) {
        const m = older[i];
        if (m.role !== 'assistant') continue;
        if (m.content.length < 2500) continue;
        if (
          /\b(IN THE FAMILY COURT|STATEMENT OF TRUTH|WITNESS STATEMENT|POSITION STATEMENT|CHRONOLOGY)\b/i.test(
            m.content
          ) ||
          /(^|\n)\s*\d+\.\s+\S/.test(m.content)
        ) {
          // Cap draft size so one mega-document cannot dominate the window
          const capped =
            m.content.length > 80_000
              ? m.content.slice(0, 80_000) +
                '\n\n[Working draft truncated for context — ask to continue from a named section if needed.]'
              : m.content;
          draft = {
            role: 'user',
            content:
              '[WORKING DRAFT ALREADY IN THIS CONVERSATION — use this as the source for corrections / finalise / produce requests. Do not ask the user to re-upload it.]\n\n' +
              capped,
          };
          break;
        }
      }
      return draft ? [draft, ...recent] : recent;
    }

    const recentHistory = slimHistoryForApi(safeHistory);
    const olderForSummary =
      safeHistory.length > RECENT_TURN_LIMIT ? safeHistory.slice(0, -RECENT_TURN_LIMIT) : [];
    const historySummary = capHistorySummary(
      [loadChatSummary(BOT_ID), digestMessages(olderForSummary, 700)].filter(Boolean).join('\n')
    );
    const memoryPrefix = historySummary
      ? `CONVERSATION MEMORY — earlier exchanges in this chat. Treat these as things already said. Do not claim the history was wiped:\n${historySummary}\n\n`
      : '';
    const historyForApi = !memoryPrefix
      ? recentHistory
      : recentHistory[0]?.role === 'user' && typeof recentHistory[0].content === 'string'
        ? [{ ...recentHistory[0], content: memoryPrefix + recentHistory[0].content }, ...recentHistory.slice(1)]
        : [{ role: 'user' as const, content: memoryPrefix.trim() }, ...recentHistory];

    const controller = new AbortController();
    abortControllerRef.current = controller;

    // Build language instruction and append to jurisdictionContext
    const langInstruction = LANGUAGE_INSTRUCTION[agentLang];
    const enrichedJurisdictionContext = (jurisdictionSystemPrompt || '') + langInstruction;

    // AI agent endpoint.
    const NETLIFY_ROUTE = '/api/ai/courtcraft-agent';
    const supabaseBase = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
    const AGENT_URL =
      process.env.NEXT_PUBLIC_AI_AGENT_URL ||
      (supabaseBase ? `${supabaseBase}/functions/v1/courtcraft-agent` : NETLIFY_ROUTE);
    const usingEdgeFn = AGENT_URL.includes('/functions/v1/');

    // When calling the cross-origin edge function, attach the signed-in user's
    // Supabase access token (the function rejects anon/unauthenticated calls).
    const authHeaders: Record<string, string> = {};
    if (usingEdgeFn) {
      try {
        const { data } = await createClient().auth.getSession();
        const token = data?.session?.access_token;
        if (token) {
          authHeaders.Authorization = `Bearer ${token}`;
          const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
          if (anon) authHeaders.apikey = anon;
        }
      } catch {
        // Fall through — the edge function will return 401 and the UI shows the error.
      }
    }

    let accumulated = '';
    let attempt = 0;
    const maxRetries = 3;

    const attemptStream = async (): Promise<void> => {
      attempt++;
      // Issue 4 fix: create a fresh AbortController for each retry attempt
      const attemptController = new AbortController();
      abortControllerRef.current = attemptController;
      const timeoutId = setTimeout(() => attemptController.abort(), 12 * 60 * 1000);

      try {
        let fetchResponse: Response;

        if (combinedFiles.length > 0) {
          // Use FormData when files are attached (local uploads + vault PDFs/images)
          const formData = new FormData();
          formData.append('messages', JSON.stringify(historyForApi));
          if (historySummary) formData.append('historySummary', historySummary);
          formData.append('caseContext', enrichedContext);
          formData.append('jurisdictionContext', enrichedJurisdictionContext);
          formData.append(
            'parameters',
            JSON.stringify({ temperature: 0.1 })
          );
          combinedFiles.forEach((file, idx) => {
            formData.append(`file_${idx}`, file, file.name);
          });

          fetchResponse = await fetch(AGENT_URL, {
            method: 'POST',
            headers: authHeaders,
            body: formData,
            signal: attemptController.signal,
          });
        } else {
          // JSON path — no files
          fetchResponse = await fetch(AGENT_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeaders },
            body: JSON.stringify({
              messages: historyForApi,
              historySummary: historySummary || undefined,
              caseContext: enrichedContext,
              jurisdictionContext: enrichedJurisdictionContext,
              parameters: { temperature: 0.1 },
            }),
            signal: attemptController.signal,
          });
        }

        clearTimeout(timeoutId);

        if (!fetchResponse.ok) {
          const data = await fetchResponse.json().catch(() => ({}));
          throw new Error((data as any).error || `HTTP error: ${fetchResponse.status}`);
        }

        const reader = fetchResponse.body?.getReader();
        if (!reader) throw new Error('Response body is not readable');

        const decoder = new TextDecoder();
        let buffer = '';
        let lastChunkTime = Date.now();

        // Issue 3 fix: increased stall threshold from 30s to 90s
        const stallCheck = setInterval(() => {
          if (Date.now() - lastChunkTime > 90000) {
            clearInterval(stallCheck);
            reader.cancel();
            attemptController.abort();
          }
        }, 5000);

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            lastChunkTime = Date.now();
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
              if (line.startsWith('data: ')) {
                try {
                  const data = JSON.parse(line.slice(6));
                  if (data.type === 'chunk' && data.chunk) {
                    // Issue 1 fix: handle both Anthropic (delta.text) and OpenAI (choices[0].delta.content) formats
                    const content =
                      data.chunk?.delta?.text ??
                      data.chunk?.choices?.[0]?.delta?.content;
                    if (content) {
                      accumulated += content;
                      setStreamingResponse(accumulated);
                    }
                  } else if (data.type === 'done') {
                    clearInterval(stallCheck);
                    // Commit the completed response
                    const finalText = accumulated;
                    setStreamingResponse('');
                    setMessages((prev) => [
                      ...prev,
                      { role: 'assistant', content: finalText },
                    ]);
                    setHistory((prev) => [
                      ...prev,
                      { role: 'assistant', content: finalText },
                    ]);
                    // Persist assistant response
                    const h = loadChatHistory(BOT_ID);
                    h.push({ role: 'assistant', content: finalText, timestamp: new Date().toISOString() });
                    saveChatHistory(BOT_ID, h);

                    setIsLoading(false);
                    abortControllerRef.current = null;
                    return;
                  } else if (data.type === 'error') {
                    clearInterval(stallCheck);
                    throw new Error(data.error);
                  }
                } catch {
                  // skip invalid JSON lines
                }
              }
            }
          }
          clearInterval(stallCheck);
          if (accumulated.length > 0) {
            const finalText = accumulated;
            setStreamingResponse('');
            setMessages((prev) => [...prev, { role: 'assistant', content: finalText }]);
            setHistory((prev) => [...prev, { role: 'assistant', content: finalText }]);
            // Persist assistant response
            const h = loadChatHistory(BOT_ID);
            h.push({ role: 'assistant', content: finalText, timestamp: new Date().toISOString() });
            saveChatHistory(BOT_ID, h);

            setIsLoading(false);
            abortControllerRef.current = null;
          } else {
            throw new Error('Stream ended without content');
          }
        } finally {
          clearInterval(stallCheck);
          reader.releaseLock();
        }
      } catch (err) {
        clearTimeout(timeoutId);
        const error = err instanceof Error ? err : new Error('Streaming error');
        const isAbort =
          error.name === 'AbortError' || error.message.includes('aborted') ||
          error.message.includes('abort');

        if (isAbort) {
          // Save whatever was accumulated before the abort
          if (accumulated.length > 0) {
            const partialText = accumulated + '\n\n*(Response interrupted — partial content saved)*';
            setStreamingResponse('');
            setMessages((prev) => [...prev, { role: 'assistant', content: partialText }]);
            setHistory((prev) => [...prev, { role: 'assistant', content: partialText }]);
            const h = loadChatHistory(BOT_ID);
            h.push({ role: 'assistant', content: partialText, timestamp: new Date().toISOString() });
            saveChatHistory(BOT_ID, h);
          } else {
            setStreamingResponse('');
          }
          setIsLoading(false);
          abortControllerRef.current = null;
          return;
        }

        const is429 =
          error.message?.includes('429') ||
          error.message?.toLowerCase().includes('rate limit');
        const isRetryable =
          is429 ||
          error.message.includes('network') ||
          error.message.includes('fetch') ||
          error.message.includes('Stream ended without content');

        if (isRetryable && attempt < maxRetries) {
          const delay = Math.min(2000 * Math.pow(2, attempt - 1), 10000);
          await new Promise((resolve) => setTimeout(resolve, delay));
          return attemptStream();
        }

        // Save partial content if any was accumulated before the error
        if (accumulated.length > 0) {
          const partialText = accumulated + '\n\n*(Response interrupted due to a network error — partial content saved)*';
          setStreamingResponse('');
          setMessages((prev) => [...prev, { role: 'assistant', content: partialText }]);
          setHistory((prev) => [...prev, { role: 'assistant', content: partialText }]);
          const h = loadChatHistory(BOT_ID);
          h.push({ role: 'assistant', content: partialText, timestamp: new Date().toISOString() });
          saveChatHistory(BOT_ID, h);
          setIsLoading(false);
          abortControllerRef.current = null;
          return;
        }

        const friendlyError = is429
          ? new Error(
              'The AI service is temporarily unavailable due to rate limits. Please wait a moment and try again.'
            )
          : error;
        setError(friendlyError);
        setIsLoading(false);
        setStreamingResponse('');
        abortControllerRef.current = null;
      }
    };

    await attemptStream();
  }, [input, attachedFiles, isLoading, history, caseContext, hasActiveSubscription, userId, selectedVaultIds, vaultFiles, jurisdictionSystemPrompt, agentLang, fetchCaseLibrary]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Submit AI response rating
  const submitRating = useCallback(
    async (messageIndex: number, rating: 'helpful' | 'unhelpful') => {
      if (!userId || ratings[messageIndex]) return;
      setRatings((prev) => ({ ...prev, [messageIndex]: rating }));
      try {
        const supabase = createClient();
        await supabase.from('ai_response_ratings').insert({
          user_id: userId,
          session_id: sessionIdRef.current,
          message_index: messageIndex,
          rating,
        });
      } catch {
        // non-critical — rating stored locally even if DB fails
      }
    },
    [userId, ratings]
  );

  // ─── Save to Vault ────────────────────────────────────────────────────────────
  const VAULT_READY_SIGNAL = '✅ This document is ready to save to your vault';

  // Save log — persisted to localStorage
  const [saveLog, setSaveLog] = useState<Array<{ fileName: string; savedAt: string; status: 'success' | 'failed' }>>([]);
  const [showSaveLog, setShowSaveLog] = useState(false);
  const [savedFileName, setSavedFileName] = useState<Record<number, string>>({});

  useEffect(() => {
    if (!userId) return;
    try {
      const raw = localStorage.getItem(`cc_vault_save_log_${userId}`);
      if (raw) setSaveLog(JSON.parse(raw));
    } catch {
      // non-critical
    }
  }, [userId]);

  const appendSaveLog = useCallback((entry: { fileName: string; savedAt: string; status: 'success' | 'failed' }, uid: string) => {
    setSaveLog(prev => {
      const next = [entry, ...prev].slice(0, 50); // keep last 50
      try { localStorage.setItem(`cc_vault_save_log_${uid}`, JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);

  const isVaultReady = useCallback((content: string) => {
    return content.includes(VAULT_READY_SIGNAL);
  }, []);

  const saveToVault = useCallback(async (messageIndex: number, content: string) => {
    if (!userId) return;
    setVaultSaveState((prev) => ({ ...prev, [messageIndex]: 'saving' }));

    // Build filename upfront so we can show it in confirmed state
    const headingMatch = content.match(/^#{1,3}\s+(.+)$/m);
    const rawName = headingMatch ? headingMatch[1].trim() : `AI Document ${new Date().toISOString().slice(0, 10)}`;
    const safeName = rawName.replace(/[^a-zA-Z0-9\s\-_]/g, '').replace(/\s+/g, '_').slice(0, 80);
    const fileName = `${safeName}.txt`;

    const attemptSave = async (): Promise<void> => {
      const supabase = createClient();

      // Strip the vault-ready signal line from the saved content
      const cleanContent = content
        .split('\n')
        .filter((line) => !line.includes(VAULT_READY_SIGNAL))
        .join('\n')
        .trim();

      const blob = new Blob([cleanContent], { type: 'text/plain' });
      const file = new File([blob], fileName, { type: 'text/plain' });

      // Sanitise storage path
      const sanitisedName = fileName.replace(/[^a-zA-Z0-9._\-]/g, '_').replace(/_+/g, '_');
      const path = `${userId}/vault/${Date.now()}_${sanitisedName}`;

      const { error: storageError } = await supabase.storage
        .from('case-files')
        .upload(path, file, { upsert: false });

      if (storageError) throw storageError;

      const { error: insertError } = await supabase.from('file_uploads').insert({
        user_id: userId,
        file_name: fileName,
        mime_type: 'text/plain',
        file_size: blob.size,
        category: 'AI Generated',
        description: 'Saved from CourtCraft AI Agent',
        storage_path: path,
        context: 'vault',
      });

      if (insertError) throw insertError;
    };

    let lastError: unknown = null;
    // Attempt save with one automatic retry
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        await attemptSave();
        setSavedFileName(prev => ({ ...prev, [messageIndex]: fileName }));
        setVaultSaveState((prev) => ({ ...prev, [messageIndex]: 'saved' }));
        appendSaveLog({ fileName, savedAt: new Date().toISOString(), status: 'success' }, userId);
        return;
      } catch (err) {
        lastError = err;
        if (attempt < 2) {
          // Wait 1.5s before retry
          await new Promise(r => setTimeout(r, 1500));
        }
      }
    }

    // Both attempts failed
    console.error('Vault save failed after 2 attempts:', lastError);
    setVaultSaveState((prev) => ({ ...prev, [messageIndex]: 'error' }));
    appendSaveLog({ fileName, savedAt: new Date().toISOString(), status: 'failed' }, userId);
  }, [userId, appendSaveLog]);
  // ─────────────────────────────────────────────────────────────────────────────

  // Clear chat history handler
  const handleClearHistory = useCallback(() => {
    clearChatHistory(BOT_ID);
    stickySourceFilesRef.current = [];
    setAttachedFiles([]);
    setSelectedVaultIds(new Set());
    const welcome: Message = { role: 'assistant', content: DEFAULT_WELCOME };
    setMessages([welcome]);
    setHistory([]);
    // Persist the fresh welcome message
    saveChatHistory(BOT_ID, [{ role: 'assistant', content: DEFAULT_WELCOME, timestamp: new Date().toISOString() }]);
  }, []);

  return (
    <div className="ai-drawer-root">
      {/* Bot identity header with language toggle and clear history */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '8px 14px 8px',
        borderBottom: '1px solid rgba(26,53,96,0.08)',
        marginBottom: '4px',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            background: 'rgba(212,175,55,0.12)',
            border: '1px solid rgba(212,175,55,0.3)',
            borderRadius: '20px',
            padding: '3px 10px',
            fontSize: '11px',
            fontWeight: 700,
            color: '#d4af37',
            letterSpacing: '0.02em',
          }}>
            {t.agentTitle}
          </span>
          {messages.length > 1 && (
            <span style={{ fontSize: '10px', color: messages.length > 40 ? '#b45309' : 'rgba(26,53,96,0.4)', fontWeight: messages.length > 40 ? 700 : 400 }}>
              {messages.length - 1} {messages.length - 1 !== 1 ? t.messages : t.message}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {/* Language toggle EN / PL / AF */}
          <div
            role="group"
            aria-label={t.langLabel}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '2px',
              background: 'rgba(26,53,96,0.05)',
              border: '1px solid rgba(26,53,96,0.12)',
              borderRadius: '10px',
              padding: '2px',
            }}
          >
            {(['en', 'pl', 'af'] as AgentLanguage[]).map((lang) => (
              <button
                key={lang}
                onClick={() => handleLangToggle(lang)}
                aria-pressed={agentLang === lang}
                title={`Switch to ${LANG_LABELS[lang]}`}
                style={{
                  padding: '2px 7px',
                  borderRadius: '7px',
                  border: 'none',
                  background: agentLang === lang ? 'rgba(212,175,55,0.85)' : 'transparent',
                  color: agentLang === lang ? '#000' : 'rgba(26,53,96,0.5)',
                  fontSize: '10px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                  letterSpacing: '0.03em',
                }}
              >
                {LANG_LABELS[lang]}
              </button>
            ))}
          </div>

          {/* Save Log button */}
          {saveLog.length > 0 && (
            <button
              onClick={() => setShowSaveLog(v => !v)}
              title="View save log"
              style={{
                background: showSaveLog ? 'rgba(212,175,55,0.12)' : 'none',
                border: '1px solid rgba(26,53,96,0.12)',
                borderRadius: '8px',
                padding: '3px 8px',
                cursor: 'pointer',
                fontSize: '10px',
                color: 'rgba(212,175,55,0.9)',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                transition: 'all 0.15s',
              }}
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
              {t.savesLabel} ({saveLog.filter(l => l.status === 'success').length})
            </button>
          )}
          {messages.length > 1 && (
            <button
              onClick={handleClearHistory}
              title="Clear chat history"
              style={{
                background: 'none',
                border: '1px solid rgba(26,53,96,0.12)',
                borderRadius: '8px',
                padding: '3px 8px',
                cursor: 'pointer',
                fontSize: '10px',
                color: 'rgba(26,53,96,0.5)',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                transition: 'all 0.15s',
              }}
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M9 6V4h6v2" />
              </svg>
              {t.clearLabel}
            </button>
          )}
        </div>
      </div>

      {messages.length > 80 && (
        <div
          role="status"
          style={{
            margin: '0 12px 8px',
            padding: '8px 12px',
            background: 'rgba(245, 158, 11, 0.10)',
            border: '1px solid rgba(245, 158, 11, 0.35)',
            borderRadius: '10px',
            fontSize: '11px',
            color: '#92400e',
            lineHeight: 1.45,
          }}
        >
          This chat is long ({messages.length - 1} messages). Earlier turns are kept as a summary,
          so the agent can still recall them. Click <strong>Clear</strong> only when you want a new thread.
        </div>
      )}

      {/* Save Log panel */}
      {showSaveLog && saveLog.length > 0 && (
        <div style={{
          margin: '0 12px 8px',
          background: '#ffffff',
          border: '1px solid rgba(212,175,55,0.3)',
          borderRadius: '10px',
          overflow: 'hidden',
          boxShadow: '0 1px 3px rgba(26,53,96,0.06)',
        }}>
          <div style={{ padding: '8px 12px', borderBottom: '1px solid rgba(26,53,96,0.07)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '11px', color: 'var(--gold-700, #a17d10)', fontWeight: 700 }}>{t.vaultSaveLog}</span>
            <span style={{ fontSize: '10px', color: 'rgba(26,53,96,0.4)' }}>{t.lastSaves} {Math.min(saveLog.length, 10)}</span>
          </div>
          <div style={{ maxHeight: '160px', overflowY: 'auto' }}>
            {saveLog.slice(0, 10).map((entry, idx) => (
              <div key={idx} style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                padding: '6px 12px',
                borderBottom: idx < Math.min(saveLog.length, 10) - 1 ? '1px solid rgba(26,53,96,0.05)' : 'none',
              }}>
                <span style={{ fontSize: '12px', flexShrink: 0 }}>{entry.status === 'success' ? '✅' : '❌'}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ margin: 0, fontSize: '11px', color: entry.status === 'success' ? 'var(--navy-800, #1a3560)' : '#ef4444', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {entry.fileName}
                  </p>
                  <p style={{ margin: 0, fontSize: '10px', color: 'rgba(26,53,96,0.4)', marginTop: '1px' }}>
                    {new Date(entry.savedAt).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
                <span style={{ fontSize: '10px', color: entry.status === 'success' ? '#22c55e' : '#ef4444', fontWeight: 600, flexShrink: 0 }}>
                  {entry.status === 'success' ? t.saved : t.failed}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Chat messages */}
      <div className="ai-drawer-messages">
        {messages.map((msg, i) => (
          <div key={i} className={`ai-drawer-msg ai-drawer-msg--${msg.role}`}>
            {msg.role === 'assistant' && (
              <div className="ai-drawer-avatar">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 8v4l3 3" />
                </svg>
              </div>
            )}
            <div className="ai-drawer-bubble">
              {msg.role === 'assistant' ? (
                <>
                  {/* Download buttons — top of response, only on completed non-welcome messages */}
                  {i > 0 && (
                    <div style={{ marginBottom: '10px', paddingBottom: '10px', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
                      <DownloadButtons
                        content={msg.content}
                        messageIndex={i}
                        caseRef={integrationData?.activeCase?.case_number || undefined}
                        applicant={integrationData?.activeCase?.applicant_name || undefined}
                        respondent={integrationData?.activeCase?.respondent_name || undefined}
                        userName={integrationData?.activeCase?.applicant_name || undefined}
                        lang={agentLang}
                      />
                    </div>
                  )}
                  <div className="ai-drawer-markdown">
                    <MarkdownBlock content={msg.content} />
                  </div>
                  {/* Rating buttons — only on non-welcome assistant messages */}
                  {i > 0 && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '8px', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.07)' }}>
                      <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.3)', marginRight: '2px' }}>{t.helpful}</span>
                      <button
                        onClick={() => submitRating(i, 'helpful')}
                        disabled={!!ratings[i]}
                        aria-label="Mark as helpful"
                        style={{
                          display: 'flex', alignItems: 'center', gap: '4px',
                          padding: '3px 8px', borderRadius: '12px', border: 'none', cursor: ratings[i] ? 'default' : 'pointer',
                          background: ratings[i] === 'helpful' ? 'rgba(34,197,94,0.2)' : 'rgba(255,255,255,0.06)',
                          color: ratings[i] === 'helpful' ? '#22c55e' : 'rgba(255,255,255,0.4)',
                          fontSize: '11px', fontWeight: 600, transition: 'all 0.15s',
                        }}
                      >
                        <svg width="11" height="11" viewBox="0 0 24 24" fill={ratings[i] === 'helpful' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14z" />
                          <path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
                        </svg>
                        {t.yes}
                      </button>
                      <button
                        onClick={() => submitRating(i, 'unhelpful')}
                        disabled={!!ratings[i]}
                        aria-label="Mark as unhelpful"
                        style={{
                          display: 'flex', alignItems: 'center', gap: '4px',
                          padding: '3px 8px', borderRadius: '12px', border: 'none', cursor: ratings[i] ? 'default' : 'pointer',
                          background: ratings[i] === 'unhelpful' ? 'rgba(239,68,68,0.2)' : 'rgba(255,255,255,0.06)',
                          color: ratings[i] === 'unhelpful' ? '#ef4444' : 'rgba(255,255,255,0.4)',
                          fontSize: '11px', fontWeight: 600, transition: 'all 0.15s',
                        }}
                      >
                        <svg width="11" height="11" viewBox="0 0 24 24" fill={ratings[i] === 'unhelpful' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3H10z" />
                          <path d="M17 2h2.67A2.31 2.31 0 0 1 22 4v7a2.31 2.31 0 0 1-2.33 2H17" />
                        </svg>
                        {t.no}
                      </button>
                      {ratings[i] && (
                        <span style={{ fontSize: '10px', color: ratings[i] === 'helpful' ? '#22c55e' : '#ef4444', marginLeft: '2px' }}>
                          {ratings[i] === 'helpful' ? t.thanks : t.noted}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Download buttons — bottom of response */}
                  {i > 0 && (
                    <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.07)' }}>
                      <DownloadButtons
                        content={msg.content}
                        messageIndex={i}
                        caseRef={integrationData?.activeCase?.case_number || undefined}
                        applicant={integrationData?.activeCase?.applicant_name || undefined}
                        respondent={integrationData?.activeCase?.respondent_name || undefined}
                        userName={integrationData?.activeCase?.applicant_name || undefined}
                        lang={agentLang}
                      />
                    </div>
                  )}

                  {/* Save to Vault button — only when AI signals document is ready */}
                  {i > 0 && isVaultReady(msg.content) && (
                    <div style={{ marginTop: '10px' }}>
                      {vaultSaveState[i] === 'saved' ? (
                        <div style={{
                          display: 'flex', alignItems: 'center', gap: '6px',
                          padding: '7px 12px', borderRadius: '10px',
                          background: 'rgba(34,197,94,0.12)', border: '1px solid rgba(34,197,94,0.3)',
                          fontSize: '12px', color: '#22c55e', fontWeight: 600,
                        }}>
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg>
                          {t.savedToVault}{savedFileName[i] ? ` — ${savedFileName[i]}` : ''}
                        </div>
                      ) : vaultSaveState[i] === 'error' ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <button
                            onClick={() => saveToVault(i, msg.content)}
                            style={{
                              display: 'flex', alignItems: 'center', gap: '6px',
                              padding: '7px 12px', borderRadius: '10px',
                              background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)',
                              fontSize: '12px', color: '#ef4444', fontWeight: 600, cursor: 'pointer',
                            }}
                          >
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
                            {t.saveFailed}
                          </button>
                          <p style={{ fontSize: '10px', color: 'rgba(255,255,255,0.3)', margin: 0 }}>
                            Save attempt logged. Check your connection and try again.
                          </p>
                        </div>
                      ) : (
                        <button
                          onClick={() => saveToVault(i, msg.content)}
                          disabled={vaultSaveState[i] === 'saving'}
                          style={{
                            display: 'flex', alignItems: 'center', gap: '6px',
                            padding: '7px 14px', borderRadius: '10px',
                            background: vaultSaveState[i] === 'saving' ? 'rgba(212,175,55,0.08)' : 'rgba(212,175,55,0.15)',
                            border: '1px solid rgba(212,175,55,0.4)',
                            fontSize: '12px', color: '#d4af37', fontWeight: 600,
                            cursor: vaultSaveState[i] === 'saving' ? 'default' : 'pointer',
                            transition: 'all 0.2s',
                            opacity: vaultSaveState[i] === 'saving' ? 0.7 : 1,
                          }}
                          aria-label="Save document to vault"
                        >
                          {vaultSaveState[i] === 'saving' ? (
                            <>
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ animation: 'toolSpin 0.7s linear infinite' }}><path d="M21 12a9 9 0 1 1-6.219-8.56" /></svg>
                              {t.saving}
                            </>
                          ) : (
                            <>
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <rect x="3" y="11" width="18" height="11" rx="2" />
                                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                              </svg>
                              {t.saveToVault}
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <p className="ai-drawer-user-text">{msg.content}</p>
                  {/* Show attachment chips on user messages */}
                  {msg.attachments && msg.attachments.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '6px' }}>
                      {msg.attachments.map((att, ai) => (
                        <div key={ai} style={{
                          display: 'flex', alignItems: 'center', gap: '4px',
                          background: 'rgba(255,255,255,0.08)',
                          border: '1px solid rgba(255,255,255,0.15)',
                          borderRadius: '8px',
                          padding: '3px 8px',
                          fontSize: '11px',
                          color: 'rgba(255,255,255,0.7)',
                          maxWidth: '180px',
                        }}>
                          <span style={{ flexShrink: 0 }}>
                            {att.type.startsWith('image/') ? '🖼️' : att.type === 'application/pdf' ? '📄' : att.type.includes('word') ? '📝' : att.type.includes('excel') || att.type.includes('spreadsheet') ? '📊' : att.name.endsWith('.eml') || att.name.endsWith('.msg') ? '📧' : '📎'}
                          </span>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{att.name}</span>
                          <span style={{ opacity: 0.4, flexShrink: 0 }}>{formatFileSize(att.size)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        ))}

        {/* Streaming in-progress */}
        {isLoading && (
          <div className="ai-drawer-msg ai-drawer-msg--assistant">
            <div className="ai-drawer-avatar">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <path d="M12 8v4l3 3" />
              </svg>
            </div>
            <div className="ai-drawer-bubble">
              {streamingResponse ? (
                <div className="ai-drawer-markdown">
                  <MarkdownBlock content={streamingResponse} />
                </div>
              ) : fetchingDocs ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '4px 0', whiteSpace: 'nowrap' }}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ opacity: 0.6, flexShrink: 0 }}><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>
                  <span style={{ fontSize: '11px', opacity: 0.7 }}>{t.readingVault}</span>
                </div>
              ) : (
                <div className="ai-drawer-typing">
                  <span />
                  <span />
                  <span />
                </div>
              )}
            </div>
          </div>
        )}

        {error && (
          <div className="ai-drawer-error">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span>{error.message}</span>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* Quick prompts — only show when no conversation yet */}
      {messages.length === 1 && !isLoading && (
        <div className="ai-drawer-quick-prompts">
          {t.quickPrompts.map((p) => (
            <button
              key={p}
              className="ai-drawer-quick-btn"
              onClick={() => {
                setInput(p);
                setTimeout(() => inputRef.current?.focus(), 50);
              }}
            >
              {p}
            </button>
          ))}
        </div>
      )}

      {/* Case library status — shows the agent is working from the user's saved documents */}
      {(libraryStats || libraryWarming) && (
        <div
          style={{
            padding: '0 12px 6px',
            fontSize: '11px',
            color: 'rgba(26,53,96,0.6)',
            flexShrink: 0,
          }}
        >
          {libraryWarming
            ? `Reading your documents into the case library… ${libraryWarming.done}/${libraryWarming.total}`
            : `Case library: ${libraryStats!.docCount} document${libraryStats!.docCount === 1 ? '' : 's'} remembered automatically — no need to re-select them.`}
        </div>
      )}

      {/* Vault Document Selector */}
      <div className="ai-drawer-vault-selector" style={{ padding: '0 12px 8px', flexShrink: 0 }}>
        <button
          onClick={toggleVaultSelector}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            width: '100%',
            background: showVaultSelector ? 'rgba(212,175,55,0.12)' : 'rgba(26,53,96,0.03)',
            border: `1px solid ${showVaultSelector ? 'rgba(212,175,55,0.35)' : 'rgba(26,53,96,0.1)'}`,
            borderRadius: '10px',
            padding: '8px 12px',
            cursor: 'pointer',
            transition: 'all 0.2s',
          }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={showVaultSelector ? '#d4af37' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, opacity: showVaultSelector ? 1 : 0.6 }}>
            <rect x="3" y="11" width="18" height="11" rx="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          <span style={{ fontSize: '12px', color: showVaultSelector ? '#a17d10' : 'rgba(26,53,96,0.65)', fontWeight: 500, flex: 1, textAlign: 'left' }}>
            {t.includeVault}
          </span>
          {selectedVaultIds.size > 0 && (
            <span style={{
              background: '#d4af37',
              color: '#000',
              fontSize: '10px',
              fontWeight: 700,
              borderRadius: '999px',
              padding: '1px 7px',
              lineHeight: '16px',
            }}>
              {selectedVaultIds.size} {t.selected}
            </span>
          )}
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            style={{
              opacity: 0.4,
              transform: showVaultSelector ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.2s',
              flexShrink: 0,
            }}
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>

        {showVaultSelector && (
          <div style={{
            marginTop: '6px',
            background: '#ffffff',
            border: '1px solid rgba(26,53,96,0.1)',
            borderRadius: '10px',
            overflow: 'hidden',
            boxShadow: '0 2px 6px rgba(26,53,96,0.06)',
            color: 'var(--navy-800, #1a3560)',
          }}>
            {vaultLoading ? (
              <div style={{ padding: '16px', textAlign: 'center', fontSize: '12px', opacity: 0.5 }}>
                {t.loadingVault}
              </div>
            ) : vaultFiles.length === 0 ? (
              <div style={{ padding: '16px', textAlign: 'center' }}>
                <p style={{ fontSize: '12px', opacity: 0.5, margin: 0 }}>{t.noVaultFiles}</p>
                <p style={{ fontSize: '11px', opacity: 0.35, margin: '4px 0 0' }}>{t.uploadHint}</p>
              </div>
            ) : (
              <>
                <div style={{ padding: '8px 10px 6px', borderBottom: '1px solid rgba(26,53,96,0.07)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '11px', opacity: 0.45 }}>{vaultFiles.length} {t.filesLabel} — {t.selectContext}</span>
                  {selectedVaultIds.size > 0 && (
                    <button
                      onClick={() => setSelectedVaultIds(new Set())}
                      style={{ fontSize: '11px', color: 'rgba(212,175,55,0.7)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                    >
                      {t.clearAll}
                    </button>
                  )}
                </div>
                <div style={{ maxHeight: '140px', overflowY: 'auto' }}>
                  {vaultFiles.map((file) => {
                    const isSelected = selectedVaultIds.has(file.id);
                    return (
                      <button
                        key={file.id}
                        onClick={() => toggleVaultFile(file.id)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          width: '100%',
                          padding: '8px 10px',
                          background: isSelected ? 'rgba(212,175,55,0.1)' : 'transparent',
                          border: 'none',
                          borderBottom: '1px solid rgba(26,53,96,0.05)',
                          cursor: 'pointer',
                          textAlign: 'left',
                          transition: 'background 0.15s',
                        }}
                      >
                        {/* Checkbox */}
                        <div style={{
                          width: '15px',
                          height: '15px',
                          borderRadius: '4px',
                          border: `1.5px solid ${isSelected ? '#d4af37' : 'rgba(26,53,96,0.25)'}`,
                          background: isSelected ? '#d4af37' : 'transparent',
                          flexShrink: 0,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          transition: 'all 0.15s',
                        }}>
                          {isSelected && (
                            <svg width="9" height="9" viewBox="0 0 12 12" fill="none" stroke="#000" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <polyline points="2 6 5 9 10 3" />
                            </svg>
                          )}
                        </div>
                        <span style={{ fontSize: '13px', flexShrink: 0 }}>{fileIcon(file.mime_type)}</span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ margin: 0, fontSize: '12px', color: isSelected ? '#a17d10' : 'rgba(26,53,96,0.8)', fontWeight: isSelected ? 500 : 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {file.file_name}
                          </p>
                          <p style={{ margin: 0, fontSize: '10px', opacity: 0.4, marginTop: '1px' }}>
                            {[file.category, formatSize(file.file_size)].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Input area */}
      <div className="ai-drawer-input-area">
        {/* File attachment chips */}
        {attachedFiles.length > 0 && (
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '5px',
            padding: '6px 0 4px',
          }}>
            {attachedFiles.map((file, idx) => (
              <div key={idx} style={{
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                background: 'rgba(212,175,55,0.1)',
                border: '1px solid rgba(212,175,55,0.3)',
                borderRadius: '8px',
                padding: '3px 6px 3px 8px',
                fontSize: '11px',
                color: '#d4af37',
                maxWidth: '200px',
              }}>
                <span style={{ flexShrink: 0 }}>{attachmentIcon(file)}</span>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                  {file.name}
                </span>
                <span style={{ opacity: 0.5, flexShrink: 0, fontSize: '10px' }}>
                  {formatFileSize(file.size)}
                </span>
                <button
                  onClick={() => removeAttachment(idx)}
                  aria-label={`Remove ${file.name}`}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    padding: '0 2px',
                    color: 'rgba(212,175,55,0.6)',
                    display: 'flex',
                    alignItems: 'center',
                    flexShrink: 0,
                    lineHeight: 1,
                  }}
                >
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        )}

        {/* File error */}
        {fileError && (
          <p style={{ fontSize: '11px', color: '#ef4444', margin: '0 0 4px', lineHeight: 1.4 }}>
            ⚠️ {fileError}
          </p>
        )}

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={`${ACCEPTED_FILE_TYPES},${ACCEPTED_EXTENSIONS}`}
          onChange={handleFileSelect}
          style={{ display: 'none' }}
          aria-hidden="true"
        />

        <div className="ai-drawer-input-wrap">
          <textarea
            ref={inputRef}
            className="ai-drawer-textarea"
            placeholder={attachedFiles.length > 0 ? t.placeholderFile : t.placeholder}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={2}
            disabled={isLoading}
          />
          <div className="ai-drawer-input-actions">
            {/* Attach file button */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isLoading || attachedFiles.length >= MAX_FILES}
              aria-label="Attach file"
              title={`Attach file (photos, PDF, Word, Excel, txt, XML, email, WhatsApp exports and more — max ${MAX_FILES} files, ${MAX_FILE_SIZE_MB}MB each)`}
              className={`ai-drawer-attach-btn${attachedFiles.length > 0 ? ' is-active' : ''}`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
              </svg>
              {attachedFiles.length > 0 && <span className="ai-drawer-attach-count">{attachedFiles.length}</span>}
            </button>
            <div className="ai-drawer-input-actions-right">
            {isLoading ? (
              <button
                className="ai-drawer-stop-btn"
                onClick={stopGeneration}
                aria-label="Stop generation"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <rect x="6" y="6" width="12" height="12" rx="2" />
                </svg>
                {t.stop}
              </button>
            ) : (
              <button
                className="ai-drawer-send-btn"
                onClick={handleSend}
                disabled={!input.trim() && attachedFiles.length === 0}
                aria-label="Send message"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
              </button>
            )}
            </div>
          </div>
        </div>
        <p className="ai-drawer-disclaimer">
          {t.disclaimer}
        </p>
      </div>
    </div>
  );
}
