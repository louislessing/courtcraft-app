'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import { createClient, getSafeUser } from '@/lib/supabase/client';
import { formatDateShort } from '@/lib/dateUtils';
import { copyToClipboard, exportTextToPDF } from '@/lib/docExport';
import { useDashboardIntegration } from '@/contexts/DashboardIntegrationContext';
import { useDrawer } from '@/app/dashboard/contexts/DrawerContext';
import CaseIdBadge from '@/app/dashboard/components/CaseIdBadge';
import SessionContinuityBanner, {
  SessionCheckpoint,
  analyseCheckpoint,
  estimateRemaining,
} from '@/app/dashboard/components/SessionContinuityBanner';

// ─── TOOL 7 — DOCUMENT BUILDER ────────────────────────────────────────────────
// Prompt Block 5.1 — 14 supported document types
// PD12J 2026 Allegations Schedule (Scott Schedule removed 05/01/2026)
// Absolute Format Standard: Times New Roman 12pt/14pt Bold, 1.5 line spacing,
// 1 inch margins, page numbering, header/footer, paragraph numbering
// ─────────────────────────────────────────────────────────────────────────────

interface DocumentType {
  id: string;
  title: string;
  category: string;
  description: string;
  isPd12j?: boolean;
  requiresLegalProfessional?: boolean;
}

interface SavedDocument {
  id: string;
  case_id: string | null;
  title: string;
  template_name: string | null;
  status: string;
  created_at: string;
  content: { text?: string } | string | null;
  version?: number;
}

// ── 14 SUPPORTED DOCUMENT TYPES (Prompt Block 5.1) ───────────────────────────
const DOCUMENT_TYPES: DocumentType[] = [
  {
    id: 'position-statement',
    title: 'Position Statement',
    category: 'Court Documents',
    description: 'Set out your position on the issues before the court. Addresses welfare checklist (children) or s.25 factors (financial).',
  },
  {
    id: 'witness-statement',
    title: 'Witness Statement',
    category: 'Court Documents',
    description: 'Formal statement of evidence with statement of truth. First person, paragraph numbered, exhibits listed.',
  },
  {
    id: 'covering-letter-court',
    title: 'Covering Letter (to Court)',
    category: 'Court Documents',
    description: 'Formal covering letter to accompany documents filed at court. References case number, parties, and documents enclosed.',
  },
  {
    id: 'chronology',
    title: 'Chronology',
    category: 'Court Documents',
    description: 'Chronological account of all relevant events. Format: Date | Event | Source/Reference. Neutral and factual.',
  },
  {
    id: 'allegations-schedule',
    title: 'Allegations Schedule (PD12J 2026)',
    category: 'Domestic Abuse — PD12J 2026',
    description: 'PD12J 2026 Allegations Schedule. Columns: No. | Date | Allegation | Response | Finding Sought. The Scott Schedule was removed 05/01/2026.',
    isPd12j: true,
  },
  {
    id: 'parenting-plan',
    title: 'Parenting Plan',
    category: 'Child Arrangements',
    description: 'Agreed parenting plan covering living arrangements, contact schedule, holidays, education, medical, and review mechanism.',
  },
  {
    id: 'schedule-of-findings',
    title: 'Schedule of Findings Sought',
    category: 'Court Documents',
    description: 'Numbered schedule of specific findings sought from the court at a fact-finding hearing.',
  },
  {
    id: 'consent-order',
    title: 'Consent Order (Draft for Solicitor Review)',
    category: 'Financial Remedies',
    description: 'Draft consent order with recitals, operative provisions, liberty to apply, and clean break clause. For solicitor review before filing.',
  },
  {
    id: 'statement-of-evidence',
    title: 'Statement of Evidence',
    category: 'Court Documents',
    description: 'Formal statement of evidence with paragraph numbering, exhibits, and statement of truth.',
  },
  {
    id: 'c100-covering-letter',
    title: 'C100 Covering Letter',
    category: 'Child Arrangements',
    description: 'Covering letter to accompany C100 application. References C100, C1A if applicable, MIAM certificate or exemption.',
  },
  {
    id: 'fl401-supporting-statement',
    title: 'FL401 Supporting Statement Framework',
    category: 'Domestic Abuse — PD12J 2026',
    description: 'Framework for FL401 supporting statement: personal details, relationship history, incidents, current risk, orders sought, children\'s welfare.',
    isPd12j: true,
  },
  {
    id: 'letter-before-action',
    title: 'Letter Before Action',
    category: 'Correspondence',
    description: 'Pre-litigation letter setting out your position, action required, and deadline for response.',
  },
  {
    id: 'without-prejudice-letter',
    title: 'Without Prejudice Letter',
    category: 'Correspondence',
    description: 'Without prejudice settlement proposals. Not admissible in court proceedings.',
  },
  {
    id: 'mckenzie-friend-notice',
    title: 'McKenzie Friend Notice',
    category: 'Litigant in Person',
    description: 'Notice to court of McKenzie Friend attendance per Practice Note [2010] 2 FLR 962. Confirms McKenzie Friend role and limitations.',
  },
];

const CATEGORIES = [...new Set(DOCUMENT_TYPES.map(d => d.category))];

// ── WORD DOWNLOAD ─────────────────────────────────────────────────────────────
async function downloadAsWord(content: string, title: string) {
  const docx = await import('docx');
  const {
    Document,
    Packer,
    Paragraph,
    TextRun,
    HeadingLevel,
    AlignmentType,
    Table,
    TableRow,
    TableCell,
    WidthType,
    BorderStyle,
  } = docx;
  const { saveAs } = await import('file-saver');

  const lines = content.split('\n');
  const docChildren: any[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      docChildren.push(new Paragraph({ text: '' }));
      continue;
    }
    if (trimmed.startsWith('# ')) {
      docChildren.push(
        new Paragraph({
          text: trimmed.replace(/^# /, ''),
          heading: HeadingLevel.HEADING_1,
          alignment: AlignmentType.CENTER,
        })
      );
    } else if (trimmed.startsWith('## ')) {
      docChildren.push(
        new Paragraph({
          text: trimmed.replace(/^## /, ''),
          heading: HeadingLevel.HEADING_2,
        })
      );
    } else if (trimmed.startsWith('### ')) {
      docChildren.push(
        new Paragraph({
          text: trimmed.replace(/^### /, ''),
          heading: HeadingLevel.HEADING_3,
        })
      );
    } else if (/^\*\*(.+)\*\*$/.test(trimmed)) {
      const text = trimmed.replace(/^\*\*/, '').replace(/\*\*$/, '');
      docChildren.push(
        new Paragraph({ children: [new TextRun({ text, bold: true })] })
      );
    } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      docChildren.push(
        new Paragraph({ text: trimmed.replace(/^[-*] /, ''), bullet: { level: 0 } })
      );
    } else if (/^\d+\.\s/.test(trimmed)) {
      docChildren.push(
        new Paragraph({
          text: trimmed.replace(/^\d+\.\s/, ''),
          numbering: { reference: 'default-numbering', level: 0 },
        })
      );
    } else {
      const parts = trimmed.split(/(\*\*[^*]+\*\*)/g);
      const runs = parts.map(part => {
        if (/^\*\*[^*]+\*\*$/.test(part)) {
          return new TextRun({ text: part.replace(/\*\*/g, ''), bold: true });
        }
        return new TextRun({ text: part });
      });
      docChildren.push(new Paragraph({ children: runs }));
    }
  }

  const doc = new Document({
    numbering: {
      config: [
        {
          reference: 'default-numbering',
          levels: [
            {
              level: 0,
              format: 'decimal',
              text: '%1.',
              alignment: AlignmentType.START,
            },
          ],
        },
      ],
    },
    sections: [{ properties: {}, children: docChildren }],
  });

  const blob = await Packer.toBlob(doc);
  const safeTitle = title.replace(/[^a-z0-9]/gi, '_').toLowerCase();
  saveAs(blob, `${safeTitle}_${new Date().toISOString().split('T')[0]}.docx`);
}

type View = 'list' | 'configure' | 'generating' | 'result' | 'history' | 'viewing';

export default function DocumentBuilderDrawer() {
  const supabase = useMemo(() => createClient(), []);
  const { data: integrationData } = useDashboardIntegration();
  const { activeDrawer } = useDrawer();

  const [view, setView] = useState<View>('list');
  const [selectedDoc, setSelectedDoc] = useState<DocumentType | null>(null);
  const [instructions, setInstructions] = useState('');
  const [isLegalProfessional, setIsLegalProfessional] = useState(false);
  const [lipConfirmed, setLipConfirmed] = useState(false);
  const [generatedContent, setGeneratedContent] = useState('');
  const [currentDocId, setCurrentDocId] = useState<string | null>(null);
  const [savedToVault, setSavedToVault] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [savedDocs, setSavedDocs] = useState<SavedDocument[]>([]);
  const [viewingDoc, setViewingDoc] = useState<SavedDocument | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedDoc, setCopiedDoc] = useState(false);

  const handleCopyDoc = useCallback(async (text: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedDoc(true);
      window.setTimeout(() => setCopiedDoc(false), 2000);
    }
  }, []);

  // ── Case context auto-populated ──────────────────────────────────────────
  const caseId = integrationData?.activeCase?.id || null;

  // ── Session Continuity Protocol (Prompt Block 7.1) ───────────────────────
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [pendingCheckpoint, setPendingCheckpoint] = useState<SessionCheckpoint | null>(null);
  const [checkpointDismissed, setCheckpointDismissed] = useState(false);
  const [isContinuing, setIsContinuing] = useState(false);
  const generationStartTimeRef = useRef<number>(0);
  const contentAccumulatorRef = useRef<string>('');

  useEffect(() => {
    const init = async () => {
      const user = await getSafeUser();
      if (user) {
        setUserId(user.id);
        loadHistory(user.id);
        loadPendingCheckpoints(user.id);
      }
    };
    init();
  }, []);

  // ── Consume a resume checkpoint — from the drawer payload (legacy) or from
  //    sessionStorage when opened as a page via /dashboard/document-builder ──
  useEffect(() => {
    if (!userId) return;
    const payload = (activeDrawer as any)?.payload;
    if (payload?.resumeSession) {
      setPendingCheckpoint(payload.resumeSession as SessionCheckpoint);
      setCheckpointDismissed(false);
      return;
    }
    try {
      const stored = sessionStorage.getItem('cc_resume_session');
      if (stored) {
        sessionStorage.removeItem('cc_resume_session');
        setPendingCheckpoint(JSON.parse(stored) as SessionCheckpoint);
        setCheckpointDismissed(false);
      }
    } catch {
      // ignore malformed checkpoint
    }
  }, [activeDrawer, userId]);

  // ── Load any incomplete sessions for this user ────────────────────────────
  const loadPendingCheckpoints = async (uid: string) => {
    try {
      const res = await fetch(`/api/ai/session-continuity?user_id=${uid}`);
      if (!res.ok) return;
      const data = await res.json();
      const sessions: SessionCheckpoint[] = data.sessions || [];
      if (sessions.length > 0 && !checkpointDismissed) {
        // Show most recent incomplete session
        setPendingCheckpoint(sessions[0] as SessionCheckpoint);
      }
    } catch {
      // Non-blocking
    }
  };

  const loadHistory = async (uid: string) => {
    const { data } = await supabase
      .from('documents')
      .select('id, case_id, title, template_name, status, created_at, content')
      .eq('user_id', uid)
      .eq('source_tool', 'document_builder')
      .order('created_at', { ascending: false })
      .limit(50);
    setSavedDocs(data || []);
  };

  // ── CHECKPOINT PROCEDURE — STEP 2 + 3 ────────────────────────────────────
  // Called when generation must pause (token budget low, interrupted, section break)
  const saveCheckpoint = useCallback(async (
    content: string,
    lastSection: string,
    sessionIdOverride?: string
  ) => {
    if (!userId || !selectedDoc) return null;

    const documentName = selectedDoc.title;
    const caseIdVal = caseId || null;

    // STEP 2: Write to sessions table
    let currentSessionId = sessionIdOverride || activeSessionId;
    try {
      const res = await fetch('/api/ai/session-continuity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_checkpoint',
          session_id: currentSessionId || undefined,
          case_id: caseIdVal,
          user_id: userId,
          tool: 'document_builder',
          document_type: selectedDoc.id,
          document_name: documentName,
          last_section: lastSection,
          content_checkpoint: content,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        currentSessionId = data.session_id;
        setActiveSessionId(currentSessionId);
      }
    } catch {
      // Non-blocking
    }

    // STEP 3: Write partial content to Secure Vault as draft_partial
    if (currentSessionId) {
      try {
        await fetch('/api/ai/session-continuity', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'save_vault_draft',
            case_id: caseIdVal,
            user_id: userId,
            document_name: documentName,
            content_checkpoint: content,
            session_id: currentSessionId,
          }),
        });
      } catch {
        // Non-blocking
      }
    }

    return currentSessionId;
  }, [userId, selectedDoc, caseId, activeSessionId]);

  // ── CONTINUATION PROCEDURE — STEP 1: Retrieve checkpoint ─────────────────
  const continueGeneration = useCallback(async (checkpoint: SessionCheckpoint) => {
    if (!userId) return;
    setIsContinuing(true);
    setPendingCheckpoint(null);

    try {
      // STEP 1: Retrieve content_checkpoint and last_section
      const res = await fetch('/api/ai/session-continuity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'retrieve_checkpoint',
          session_id: checkpoint.session_id,
          user_id: userId,
        }),
      });

      if (!res.ok) {
        setGenerateError('Could not retrieve saved checkpoint. Please try generating again.');
        setIsContinuing(false);
        return;
      }

      const { session } = await res.json();

      // Restore state from checkpoint
      const matchedDoc = DOCUMENT_TYPES.find(d => d.id === session.document_type);
      if (matchedDoc) {
        setSelectedDoc(matchedDoc);
      }

      // STEP 2: Resume from point immediately after last_section
      // STEP 3: Do NOT repeat content already in content_checkpoint
      const priorContent = session.content_checkpoint || '';
      contentAccumulatorRef.current = priorContent;
      setActiveSessionId(session.session_id);

      // Build continuation prompt
      const continuationInstructions = `CONTINUATION GENERATION — DO NOT REPEAT PRIOR CONTENT.

Prior content already generated (DO NOT REPEAT):
${priorContent}

---
RESUME FROM: immediately after "${session.last_section}"
Continue generating the remainder of the ${session.document_name} from exactly where it was paused.
Complete all remaining sections in full. Apply the Absolute Format Standard throughout.
End with the mandatory disclaimer.`;

      setInstructions(continuationInstructions);
      setView('configure');
      setIsContinuing(false);
    } catch {
      setGenerateError('Failed to retrieve checkpoint. Please try again.');
      setIsContinuing(false);
    }
  }, [userId]);

  // ── COMPLETION: Merge all segments, mark session completed ────────────────
  const completeSession = useCallback(async (
    finalContent: string,
    sessionId: string
  ) => {
    if (!userId || !selectedDoc) return;

    const priorContent = contentAccumulatorRef.current;
    // STEP 4: Merge all segments
    const mergedContent = priorContent
      ? `${priorContent}\n\n${finalContent}`
      : finalContent;

    try {
      const res = await fetch('/api/ai/session-continuity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'complete_session',
          session_id: sessionId,
          user_id: userId,
          case_id: caseId || '',
          merged_content: mergedContent,
          document_name: selectedDoc.title,
          document_type: selectedDoc.id,
          tool: 'document_builder',
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setCurrentDocId(data.document_id || null);
        setActiveSessionId(null);
        contentAccumulatorRef.current = '';
        return mergedContent;
      }
    } catch {
      // Non-blocking — return merged content regardless
    }

    return mergedContent;
  }, [userId, selectedDoc, caseId]);

  // Helper to extract text content from jsonb or string
  function extractContent(content: SavedDocument['content']): string {
    if (!content) return '';
    if (typeof content === 'string') return content;
    if (typeof content === 'object' && 'text' in content) return content.text || '';
    return '';
  }

  // ── Case context auto-populated ──────────────────────────────────────────
  const caseContextHint = useMemo(() => {
    const { activeCase, courtDates, uploadedDocs } = integrationData;
    if (!activeCase) return '';
    const parts: string[] = [];
    parts.push(`Case: ${activeCase.title}`);
    if (activeCase.case_number) parts.push(`Case Number: ${activeCase.case_number}`);
    if (activeCase.court_name) parts.push(`Court: ${activeCase.court_name}`);
    if (activeCase.applicant_name) parts.push(`Applicant: ${activeCase.applicant_name}`);
    if (activeCase.respondent_name) parts.push(`Respondent: ${activeCase.respondent_name}`);
    if (activeCase.case_type) parts.push(`Case Type: ${activeCase.case_type}`);
    if (activeCase.pd12j_applies) parts.push(`PD12J 2026: ENGAGED`);
    const upcoming = courtDates.filter(
      d => d.event_date >= new Date().toISOString().split('T')[0]
    );
    if (upcoming.length > 0) {
      parts.push(`Next Hearing: ${upcoming[0].event_title} on ${upcoming[0].event_date}`);
    }
    if (uploadedDocs.length > 0) {
      parts.push(`\nAI-Analysed Documents on File (UNVERIFIED paraphrases — not quoteable evidence):`);
      uploadedDocs.slice(0, 5).forEach(d => {
        parts.push(`- ${d.file_name}${d.ai_document_type ? ` (${d.ai_document_type})` : ''}`);
        if (d.ai_legal_significance) parts.push(`  Significance (paraphrase): ${d.ai_legal_significance}`);
      });
    }
    return parts.join('\n');
  }, [integrationData]);

  // ── Generate document via API route ──────────────────────────────────────
  const generate = useCallback(async () => {
    if (!selectedDoc || !instructions.trim() || generating) return;
    setGenerating(true);
    setGenerateError(null);
    setGeneratedContent('');
    setCurrentDocId(null);
    setSavedToVault(false);
    setView('generating');
    generationStartTimeRef.current = Date.now();

    try {
      const res = await fetch('/api/ai/document-builder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentType: selectedDoc.title,
          documentTypeId: selectedDoc.id,
          instructions,
          caseContext: caseContextHint || undefined,
          userId,
          caseId,
          isLegalProfessional,
          lipConfirmed,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Document generation failed');
      }

      const result = await res.json();
      let finalContent = result.content || '';

      // ── ABSOLUTE RULE: If generation completed with an active session,
      //    merge and finalise — never deliver truncated document ────────────
      if (activeSessionId && finalContent) {
        const merged = await completeSession(finalContent, activeSessionId);
        if (merged) finalContent = merged;
      }

      setGeneratedContent(finalContent);
      setCurrentDocId(result.documentId || null);
      setSavedToVault(result.savedToVault || false);
      setView('result');
      if (userId) loadHistory(userId);
    } catch (err: any) {
      // ── TRIGGER CONDITION c: Generation interrupted ───────────────────
      // If we have accumulated content, save checkpoint before showing error
      if (contentAccumulatorRef.current && selectedDoc) {
        const lastSection = 'Generation interrupted — partial content saved';
        await saveCheckpoint(contentAccumulatorRef.current, lastSection);
      }
      setGenerateError(err.message || 'An error occurred during generation');
      setView('configure');
    } finally {
      setGenerating(false);
    }
  }, [
    selectedDoc,
    instructions,
    generating,
    caseContextHint,
    userId,
    caseId,
    isLegalProfessional,
    lipConfirmed,
    activeSessionId,
    completeSession,
    saveCheckpoint,
  ]);

  // ── Filtered document types ───────────────────────────────────────────────
  const filteredTypes = useMemo(() => {
    if (!searchQuery.trim()) return DOCUMENT_TYPES;
    const q = searchQuery.toLowerCase();
    return DOCUMENT_TYPES.filter(
      d =>
        d.title.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const filteredCategories = useMemo(() => {
    const cats = [...new Set(filteredTypes.map(d => d.category))];
    return cats;
  }, [filteredTypes]);

  // ── Viewing saved document ────────────────────────────────────────────────
  if (view === 'viewing' && viewingDoc) {
    const docText = extractContent(viewingDoc.content);
    return (
      <div className="tool-drawer-root">
        <div className="tool-section-header" style={{ marginBottom: '16px' }}>
          <button
            className="tool-back-btn"
            onClick={() => { setViewingDoc(null); setView('history'); }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
              <path d="M19 12H5M12 5l-7 7 7 7" />
            </svg>
            Back to History
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="tool-badge tool-badge--gold">{viewingDoc.status}</span>
            <button
              className="tool-btn-secondary"
              style={{ fontSize: '12px', padding: '4px 10px', display: 'flex', alignItems: 'center', gap: '5px' }}
              onClick={() => exportTextToPDF(docText, viewingDoc.title, { title: viewingDoc.title.toUpperCase() })}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              Export PDF
            </button>
            <button
              className="tool-btn-secondary"
              style={{ fontSize: '12px', padding: '4px 10px', display: 'flex', alignItems: 'center', gap: '5px' }}
              onClick={() => downloadAsWord(docText, viewingDoc.title)}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              Save .docx
            </button>
            <button
              className="tool-btn-secondary"
              style={{ fontSize: '12px', padding: '4px 10px', display: 'flex', alignItems: 'center', gap: '5px' }}
              onClick={() => handleCopyDoc(docText)}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
              {copiedDoc ? 'Copied ✓' : 'Copy'}
            </button>
          </div>
        </div>
        <h3 className="dash-heading" style={{ fontSize: '15px', marginBottom: '4px' }}>{viewingDoc.title}</h3>
        <p className="dash-label" style={{ marginBottom: '16px' }}>
          Generated {formatDateShort(viewingDoc.created_at)}
        </p>
        <div className="tool-doc-content">
          <ReactMarkdown>{docText}</ReactMarkdown>
        </div>
      </div>
    );
  }

  return (
    <div className="tool-drawer-root">
      {/* ── Navigation tabs ─────────────────────────────────────────────── */}
      <div className="tool-tabs">
        <button
          className={`tool-tab${view === 'list' || view === 'configure' || view === 'generating' || view === 'result' ? ' tool-tab--active' : ''}`}
          onClick={() => { setView('list'); setSelectedDoc(null); setGeneratedContent(''); setGenerateError(null); }}
        >
          Build Document
        </button>
        <button
          className={`tool-tab${view === 'history' || view === 'viewing' ? ' tool-tab--active' : ''}`}
          onClick={() => { setView('history'); if (userId) loadHistory(userId); }}
        >
          History {savedDocs.length > 0 && <span className="tool-count-badge">{savedDocs.length}</span>}
        </button>
      </div>

      {/* ── PROMPT BLOCK 7.1 — Session Continuity Banner ────────────────── */}
      {/* Trigger condition d: user can resume a previously paused generation */}
      {pendingCheckpoint && !checkpointDismissed && (view === 'list' || view === 'configure') && (
        <div className="tool-section" style={{ paddingBottom: 0 }}>
          {(() => {
            const { sectionsComplete, paragraphsComplete } = analyseCheckpoint(
              pendingCheckpoint.content_checkpoint
            );
            const remaining = estimateRemaining(
              pendingCheckpoint.document_name,
              pendingCheckpoint.last_section
            );
            return (
              <SessionContinuityBanner
                checkpoint={pendingCheckpoint}
                sectionsComplete={sectionsComplete}
                paragraphsComplete={paragraphsComplete}
                remainingSections={remaining}
                onContinue={continueGeneration}
                onDismiss={() => {
                  setCheckpointDismissed(true);
                  setPendingCheckpoint(null);
                }}
              />
            );
          })()}
        </div>
      )}

      {/* ── Continuing indicator ─────────────────────────────────────────── */}
      {isContinuing && (
        <div className="tool-section">
          <div className="tool-loading" style={{ padding: '32px 0' }}>
            <div className="tool-spinner" />
            <p className="dash-body" style={{ fontSize: '13px', marginTop: '12px' }}>
              Retrieving saved checkpoint…
            </p>
          </div>
        </div>
      )}

      {/* ── Document type list ───────────────────────────────────────────── */}
      {view === 'list' && !isContinuing && (
        <div className="tool-section">
          {/* PD12J 2026 notice */}
          <div style={{
            background: 'rgba(239,68,68,0.08)',
            border: '1px solid rgba(239,68,68,0.25)',
            borderRadius: '8px',
            padding: '10px 12px',
            marginBottom: '16px',
          }}>
            <p style={{ fontSize: '11px', color: '#ef4444', fontWeight: 700, marginBottom: '3px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              ⚠ PD12J 2026 — Important Notice
            </p>
            <p style={{ fontSize: '12px', color: 'rgba(26,53,96,0.65)', margin: 0, lineHeight: '1.5' }}>
              The Scott Schedule was removed from PD12J effective 05/01/2026. All fact-finding documents must use the <strong style={{ color: 'rgba(26,53,96,0.85)' }}>Allegations Schedule (PD12J 2026)</strong> format.
            </p>
          </div>

          {/* Search */}
          <input
            className="tool-input"
            placeholder="Search document types…"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            style={{ marginBottom: '16px' }}
          />

          {filteredCategories.map(cat => (
            <div key={cat} style={{ marginBottom: '20px' }}>
              <p className="dash-label" style={{ marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                {cat === 'Domestic Abuse — PD12J 2026' && (
                  <span style={{ background: 'rgba(239,68,68,0.15)', color: '#ef4444', fontSize: '10px', padding: '1px 6px', borderRadius: '4px', fontWeight: 700 }}>PD12J</span>
                )}
                {cat}
              </p>
              <div className="tool-template-grid">
                {filteredTypes.filter(d => d.category === cat).map(docType => (
                  <button
                    key={docType.id}
                    className="tool-template-card"
                    onClick={() => {
                      setSelectedDoc(docType);
                      setInstructions('');
                      setGeneratedContent('');
                      setGenerateError(null);
                      setIsLegalProfessional(false);
                      setLipConfirmed(false);
                      setView('configure');
                    }}
                  >
                    <div className="tool-template-header">
                      <span className="dash-body" style={{ color: 'var(--navy-900)', fontWeight: 600, fontSize: '13px' }}>
                        {docType.title}
                      </span>
                      {docType.isPd12j && (
                        <span style={{ background: 'rgba(239,68,68,0.15)', color: '#ef4444', fontSize: '10px', padding: '1px 6px', borderRadius: '4px', fontWeight: 700, whiteSpace: 'nowrap' }}>
                          PD12J 2026
                        </span>
                      )}
                    </div>
                    <p className="dash-body" style={{ fontSize: '12px', marginTop: '4px', textAlign: 'left', lineHeight: '1.4' }}>
                      {docType.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ))}

          {filteredTypes.length === 0 && (
            <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center', padding: '32px 0', color: 'rgba(26,53,96,0.4)' }}>
              No document types match your search.
            </p>
          )}
        </div>
      )}

      {/* ── Configure & generate ─────────────────────────────────────────── */}
      {view === 'configure' && selectedDoc && !isContinuing && (
        <div className="tool-section">
          <div style={{ marginBottom: '16px' }}>
            <button
              className="tool-back-btn"
              onClick={() => { setView('list'); setSelectedDoc(null); setGenerateError(null); }}
              style={{ marginBottom: '12px' }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                <path d="M19 12H5M12 5l-7 7 7 7" />
              </svg>
              All Document Types
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h3 className="dash-heading" style={{ fontSize: '15px', margin: 0 }}>{selectedDoc.title}</h3>
              {selectedDoc.isPd12j && (
                <span style={{ background: 'rgba(239,68,68,0.15)', color: '#ef4444', fontSize: '10px', padding: '2px 8px', borderRadius: '4px', fontWeight: 700 }}>
                  PD12J 2026
                </span>
              )}
            </div>
            <p className="dash-body" style={{ fontSize: '12px', marginTop: '4px', color: 'rgba(26,53,96,0.5)' }}>
              {selectedDoc.description}
            </p>
          </div>

          {/* Allegations Schedule special notice */}
          {selectedDoc.id === 'allegations-schedule' && (
            <div style={{
              background: 'rgba(239,68,68,0.08)',
              border: '1px solid rgba(239,68,68,0.3)',
              borderRadius: '8px',
              padding: '12px',
              marginBottom: '16px',
            }}>
              <p style={{ fontSize: '12px', color: '#ef4444', fontWeight: 700, marginBottom: '4px' }}>
                PD12J 2026 — Allegations Schedule Format
              </p>
              <p style={{ fontSize: '12px', color: 'rgba(26,53,96,0.65)', margin: 0, lineHeight: '1.5' }}>
                This document uses the <strong style={{ color: 'rgba(26,53,96,0.85)' }}>PD12J 2026 Allegations Schedule</strong> format with columns: No. | Date of Alleged Incident | Allegation | Response | Finding Sought. The Scott Schedule was removed from PD12J effective 05/01/2026 and will never be generated.
              </p>
            </div>
          )}

          {/* Case context auto-populated banner */}
          {caseContextHint && (
            <div style={{
              background: 'rgba(201,168,76,0.08)',
              border: '1px solid rgba(201,168,76,0.2)',
              borderRadius: '8px',
              padding: '10px 12px',
              marginBottom: '14px',
            }}>
              <p style={{ fontSize: '11px', color: '#c9a84c', fontWeight: 700, marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                ✓ Case Data Auto-Populated
              </p>
              <p style={{ fontSize: '12px', color: 'rgba(26,53,96,0.6)', margin: 0, lineHeight: '1.5' }}>
                Your active case details will be automatically included. Add specific instructions below.
              </p>
            </div>
          )}

          {/* Format standard notice */}
          <div style={{
            background: 'rgba(26,53,96,0.04)',
            border: '1px solid rgba(26,53,96,0.08)',
            borderRadius: '8px',
            padding: '10px 12px',
            marginBottom: '16px',
          }}>
            <p style={{ fontSize: '11px', color: 'rgba(26,53,96,0.5)', fontWeight: 700, marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Absolute Format Standard Applied
            </p>
            <p style={{ fontSize: '11px', color: 'rgba(26,53,96,0.4)', margin: 0, lineHeight: '1.5' }}>
              Times New Roman 12pt/14pt Bold · 1.5 line spacing · 1 inch margins · Page numbering · Header/footer · Paragraph numbering
            </p>
          </div>

          {/* Legal professional / LiP status */}
          <div style={{ marginBottom: '16px' }}>
            <p className="dash-label" style={{ marginBottom: '8px' }}>Your Status (for legal submissions)</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={isLegalProfessional}
                  onChange={e => {
                    setIsLegalProfessional(e.target.checked);
                    if (e.target.checked) setLipConfirmed(false);
                  }}
                  style={{ marginTop: '2px', accentColor: '#c9a84c' }}
                />
                <span style={{ fontSize: '12px', color: 'rgba(26,53,96,0.7)', lineHeight: '1.5' }}>
                  I am a qualified legal professional (solicitor, barrister, or legal executive). Legal submissions and arguments may be included.
                </span>
              </label>
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={lipConfirmed}
                  onChange={e => {
                    setLipConfirmed(e.target.checked);
                    if (e.target.checked) setIsLegalProfessional(false);
                  }}
                  style={{ marginTop: '2px', accentColor: '#c9a84c' }}
                />
                <span style={{ fontSize: '12px', color: 'rgba(26,53,96,0.7)', lineHeight: '1.5' }}>
                  I am a litigant in person and I understand the AI is assisting with document structure only. Legal argument placeholders will be clearly marked for solicitor review.
                </span>
              </label>
            </div>
            {!isLegalProfessional && !lipConfirmed && (
              <p style={{ fontSize: '11px', color: 'rgba(26,53,96,0.4)', marginTop: '6px', fontStyle: 'italic' }}>
                If neither is selected, legal argument placeholders will be used throughout.
              </p>
            )}
          </div>

          {/* Instructions */}
          <p className="dash-body" style={{ fontSize: '13px', marginBottom: '8px' }}>
            {caseContextHint
              ? 'Add specific details, instructions, or verbatim quotes for this document:'
              : 'Describe your case and what you need in this document:'}
          </p>
          <textarea
            className="tool-input tool-textarea"
            placeholder={
              selectedDoc.id === 'allegations-schedule' ?'List each allegation with the date, what happened, and the finding you are seeking. Any text you quote verbatim will be reproduced exactly…'
                : selectedDoc.id === 'position-statement' ?'e.g. Case number CF25/12345, Central Family Court. I am the applicant seeking a child arrangements order. The key issues are… My position is… The orders I seek are…'
                : `Describe the specific details needed for this ${selectedDoc.title}…`
            }
            value={instructions}
            onChange={e => setInstructions(e.target.value)}
            rows={7}
          />

          {generateError && (
            <div className="ai-drawer-error" style={{ marginTop: '10px', marginBottom: '10px' }}>
              <span>{generateError}</span>
            </div>
          )}

          <button
            className="tool-btn-primary"
            style={{ width: '100%', marginTop: '12px' }}
            onClick={generate}
            disabled={!instructions.trim() || generating}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 2a10 10 0 1 0 10 10" />
              <path d="M12 8v4l3 3" />
            </svg>
            Generate {selectedDoc.title}
          </button>

          <p style={{ fontSize: '11px', color: 'rgba(26,53,96,0.35)', marginTop: '10px', textAlign: 'center', lineHeight: '1.5' }}>
            Document will be saved to your history and pushed to Secure Vault (if case active). Every generation is a new version — previous versions are preserved.
          </p>
        </div>
      )}

      {/* ── Generating ───────────────────────────────────────────────────── */}
      {view === 'generating' && (
        <div className="tool-section">
          <div className="tool-loading" style={{ padding: '60px 0' }}>
            <div className="tool-spinner" />
            <p className="dash-body" style={{ fontSize: '13px', marginTop: '16px' }}>
              Generating {selectedDoc?.title}…
            </p>
            <p style={{ fontSize: '11px', color: 'rgba(26,53,96,0.4)', marginTop: '6px', textAlign: 'center', lineHeight: '1.5' }}>
              Applying format standard · Paragraph numbering · Mandatory disclaimer
            </p>
          </div>
        </div>
      )}

      {/* ── Result ───────────────────────────────────────────────────────── */}
      {view === 'result' && generatedContent && (
        <div className="tool-section">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <h3 className="dash-heading" style={{ fontSize: '15px', margin: 0 }}>{selectedDoc?.title}</h3>
              <p className="dash-label" style={{ marginTop: '2px' }}>
                Generated {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
                {savedToVault && (
                  <span style={{ marginLeft: '8px', color: '#c9a84c', fontWeight: 600 }}>✓ Saved to Vault</span>
                )}
              </p>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                className="tool-btn-secondary"
                style={{ fontSize: '12px', padding: '5px 12px', display: 'flex', alignItems: 'center', gap: '5px' }}
                onClick={() => exportTextToPDF(generatedContent, selectedDoc?.title || 'document', { title: (selectedDoc?.title || 'Document').toUpperCase() })}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                Export PDF
              </button>
              <button
                className="tool-btn-secondary"
                style={{ fontSize: '12px', padding: '5px 12px', display: 'flex', alignItems: 'center', gap: '5px' }}
                onClick={() => downloadAsWord(generatedContent, selectedDoc?.title || 'document')}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                Save .docx
              </button>
              <button
                className="tool-btn-secondary"
                style={{ fontSize: '12px', padding: '5px 12px', display: 'flex', alignItems: 'center', gap: '5px' }}
                onClick={() => handleCopyDoc(generatedContent)}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
                {copiedDoc ? 'Copied ✓' : 'Copy'}
              </button>
              <button
                className="tool-btn-secondary"
                style={{ fontSize: '12px', padding: '5px 12px' }}
                onClick={() => {
                  setGeneratedContent('');
                  setInstructions('');
                  setGenerateError(null);
                  setView('configure');
                }}
              >
                Regenerate
              </button>
            </div>
          </div>

          {/* Version control notice */}
          {currentDocId && (
            <div style={{
              background: 'rgba(201,168,76,0.06)',
              border: '1px solid rgba(201,168,76,0.15)',
              borderRadius: '6px',
              padding: '8px 12px',
              marginBottom: '12px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#c9a84c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <p style={{ fontSize: '11px', color: 'rgba(26,53,96,0.55)', margin: 0 }}>
                Saved as new version · Previous versions preserved · Document ID: {currentDocId.slice(0, 8)}…
              </p>
            </div>
          )}

          <div className="tool-doc-content">
            <div className="ai-drawer-markdown">
              <ReactMarkdown>{generatedContent}</ReactMarkdown>
            </div>
          </div>

          <button
            className="tool-btn-secondary"
            style={{ width: '100%', marginTop: '12px', fontSize: '12px' }}
            onClick={() => { setView('list'); setSelectedDoc(null); setGeneratedContent(''); }}
          >
            Build Another Document
          </button>
        </div>
      )}

      {/* ── Document history ─────────────────────────────────────────────── */}
      {view === 'history' && (
        <div className="tool-section">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
            <h3 className="dash-heading" style={{ fontSize: '14px', margin: 0 }}>Document History</h3>
            <p className="dash-label" style={{ margin: 0 }}>
              {savedDocs.length} document{savedDocs.length !== 1 ? 's' : ''} · All versions preserved
            </p>
          </div>

          {savedDocs.length === 0 ? (
            <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center', padding: '32px 0', color: 'rgba(26,53,96,0.4)' }}>
              No documents generated yet. Use Build Document to create your first document.
            </p>
          ) : (
            <div className="tool-doc-list">
              {savedDocs.map(doc => (
                <button
                  key={doc.id}
                  className="tool-doc-item"
                  onClick={() => { setViewingDoc(doc); setView('viewing'); }}
                >
                  <div style={{ flex: 1, textAlign: 'left' }}>
                    <p className="dash-body" style={{ color: 'var(--navy-900)', fontWeight: 600, fontSize: '13px', margin: 0 }}>
                      {doc.title}
                    </p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '3px' }}>
                      <CaseIdBadge caseId={doc.case_id} />
                      <p className="dash-label" style={{ fontSize: '11px', margin: 0 }}>
                        {formatDateShort(doc.created_at)}
                        {doc.template_name && (
                          <span style={{ marginLeft: '6px', opacity: 0.6 }}>· {doc.template_name}</span>
                        )}
                      </p>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                    <span className="tool-badge tool-badge--gold">{doc.status}</span>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                      <path d="M9 18l6-6-6-6" />
                    </svg>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
