'use client';

import React, { useState, useCallback, useRef } from 'react';
import Icon from '@/components/ui/AppIcon';
import { DashboardToolsContext } from '@/lib/hooks/useDashboardToolsContext';
import jsPDF from 'jspdf';
import toast from 'react-hot-toast';
import { getStreamingChatCompletionWithProgress } from '@/lib/ai/chatCompletion';

// ─── Types ───────────────────────────────────────────────────────────────────

interface ChronologyEntry {
  date: string;
  dateSortKey: string;
  event: string;
  evidenceRef: string;
  topic?: string;
  source: string;
}

interface VaultFileContent {
  fileId: string;
  fileName: string;
  extractedText: string;
  folder: string;
}

interface CaseChronologyBuilderProps {
  caseContext: {
    caseId?: string;
    caseTitle?: string;
    caseNumber?: string;
    caseType?: string;
    courtName?: string;
    applicantName?: string;
    respondentName?: string;
    caseStatus?: string;
  } | null;
  fetchAllToolsContext: () => Promise<DashboardToolsContext>;
  userId?: string;
  userName?: string;
  supabaseUrl?: string;
}

// ─── Topic colour map ─────────────────────────────────────────────────────────

const TOPIC_COLOURS: Record<string, { bg: string; text: string; border: string }> = {
  'Court Proceedings':      { bg: '#eff6ff', text: '#1d4ed8', border: '#bfdbfe' },
  'Child Contact':          { bg: '#f0fdf4', text: '#166534', border: '#bbf7d0' },
  'Financial Matters':      { bg: '#fffbeb', text: '#92400e', border: '#fde68a' },
  'Communications':         { bg: '#fdf4ff', text: '#7e22ce', border: '#e9d5ff' },
  'Documents & Evidence':   { bg: '#fff7ed', text: '#9a3412', border: '#fed7aa' },
  'Welfare & Safeguarding': { bg: '#fef2f2', text: '#991b1b', border: '#fecaca' },
  'General':                { bg: '#f9fafb', text: '#374151', border: '#e5e7eb' },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDateGB(dateStr: string): string {
  if (!dateStr) return '';
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(dateStr)) return dateStr;
  const m = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return dateStr;
}

function toSortKey(dateStr: string): string {
  if (!dateStr) return '9999-99-99';
  const m = dateStr.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  if (/^\d{4}-\d{2}-\d{2}/.test(dateStr)) return dateStr.slice(0, 10);
  return '9999-99-99';
}

function parseChronologyJSON(raw: string): ChronologyEntry[] {
  const jsonMatch = raw.match(/\[\s*\{[\s\S]*\}\s*\]/);
  if (!jsonMatch) return [];
  try {
    const parsed = JSON.parse(jsonMatch[0]);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((e: any) => e && e.date && e.event)
      .map((e: any) => ({
        date: formatDateGB(String(e.date || '')),
        dateSortKey: toSortKey(String(e.date || '')),
        event: String(e.event || '').trim(),
        evidenceRef: String(e.evidenceRef || e.evidence_ref || '').trim(),
        topic: String(e.topic || 'General').trim(),
        source: String(e.source || 'AI extracted').trim(),
      }))
      .sort((a, b) => a.dateSortKey.localeCompare(b.dateSortKey));
  } catch {
    return [];
  }
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function CaseChronologyBuilder({
  caseContext,
  fetchAllToolsContext,
  userId,
  userName,
  supabaseUrl: _supabaseUrl,
}: CaseChronologyBuilderProps) {
  const [phase, setPhase] = useState<'idle' | 'fetching-data' | 'reading-vault' | 'extracting' | 'done' | 'error'>('idle');
  const [vaultProgress, setVaultProgress] = useState({ current: 0, total: 0, currentFile: '' });
  const [rawAIOutput, setRawAIOutput] = useState('');
  const [entries, setEntries] = useState<ChronologyEntry[]>([]);
  const [generatedAt, setGeneratedAt] = useState<Date | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [groupByTopic, setGroupByTopic] = useState(false);
  const [filterTopic, setFilterTopic] = useState<string>('All');
  const [vaultFilesRead, setVaultFilesRead] = useState(0);
  const abortRef = useRef(false);

  // ── Read all vault files ──────────────────────────────────────────────────

  const readAllVaultFiles = useCallback(async (
    vaultFiles: DashboardToolsContext['vaultFiles'],
    uploadedDocs: DashboardToolsContext['uploadedDocuments']
  ): Promise<VaultFileContent[]> => {
    const allFiles = [
      ...vaultFiles.map(f => ({ id: f.id, name: f.file_name, folder: 'Secure Vault' })),
      ...uploadedDocs.map(d => ({ id: d.id, name: d.file_name, folder: 'Document Uploader' })),
    ];

    if (allFiles.length === 0) return [];

    setVaultProgress({ current: 0, total: allFiles.length, currentFile: '' });
    const results: VaultFileContent[] = [];

    for (let i = 0; i < allFiles.length; i++) {
      if (abortRef.current) break;
      const file = allFiles[i];
      setVaultProgress({ current: i + 1, total: allFiles.length, currentFile: file.name });

      try {
        const res = await fetch('/api/vault/extract-text', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileId: file.id, userId }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.extractedText) {
            results.push({
              fileId: file.id,
              fileName: file.name,
              extractedText: data.extractedText.slice(0, 8000),
              folder: file.folder,
            });
          }
        }
      } catch {
        // Skip unreadable files silently
      }
    }

    setVaultFilesRead(results.length);
    return results;
  }, [userId]);

  // ── Build structured data summary ─────────────────────────────────────────

  const buildStructuredSummary = useCallback((ctx: DashboardToolsContext): string => {
    const lines: string[] = [];
    const today = new Date();

    const c = caseContext || (ctx.cases[0] ? {
      caseTitle: ctx.cases[0].title,
      caseNumber: ctx.cases[0].case_number,
      caseType: ctx.cases[0].case_type,
      courtName: ctx.cases[0].court_name,
      applicantName: ctx.cases[0].applicant_name,
      respondentName: ctx.cases[0].respondent_name,
    } : null);

    if (c?.caseTitle) {
      lines.push(`CASE: "${c.caseTitle}"${c.caseNumber ? ` | Ref: ${c.caseNumber}` : ''}`);
      if (c.caseType) lines.push(`Type: ${c.caseType}`);
      if (c.courtName) lines.push(`Court: ${c.courtName}`);
      if (c.applicantName) lines.push(`Applicant: ${c.applicantName}`);
      if (c.respondentName) lines.push(`Respondent: ${c.respondentName}`);
    }

    if (ctx.timelineEvents.length > 0) {
      lines.push(`\n=== TIMELINE EVENTS (${ctx.timelineEvents.length}) ===`);
      ctx.timelineEvents
        .slice().sort((a, b) => a.event_date.localeCompare(b.event_date))
        .forEach(e => {
          lines.push(`DATE: ${e.event_date} | EVENT: ${e.event_title}${e.event_type ? ` [${e.event_type}]` : ''}${e.description ? ` — ${e.description}` : ''} | EVIDENCE: ${e.has_evidence ? 'YES — Timeline record' : 'NONE'}`);
        });
    }

    if (ctx.courtDates.length > 0) {
      lines.push(`\n=== COURT DATES (${ctx.courtDates.length}) ===`);
      ctx.courtDates
        .slice().sort((a, b) => a.event_date.localeCompare(b.event_date))
        .forEach(d => {
          const past = new Date(d.event_date) < today;
          lines.push(`DATE: ${d.event_date} | EVENT: ${d.event_title}${d.event_type ? ` [${d.event_type}]` : ''}${d.is_urgent ? ' [URGENT]' : ''}${d.notes ? ` — ${d.notes}` : ''} | STATUS: ${past ? 'Past hearing' : 'Upcoming hearing'} | EVIDENCE: Court record`);
        });
    }

    if (ctx.childContacts.length > 0) {
      lines.push(`\n=== CHILD CONTACT RECORDS (${ctx.childContacts.length}) ===`);
      ctx.childContacts
        .slice().sort((a, b) => a.contact_date.localeCompare(b.contact_date))
        .forEach(cc => {
          lines.push(`DATE: ${cc.contact_date} | EVENT: Child contact — ${cc.child_name}, ${cc.contact_type.replace(/_/g, ' ')} [${cc.status.toUpperCase()}]${cc.location ? ` at ${cc.location}` : ''}${cc.notes ? ` — ${cc.notes}` : ''} | EVIDENCE: ${cc.status === 'missed' ? 'Missed contact record' : 'Contact record'}`);
        });
    }

    if (ctx.communications.length > 0) {
      lines.push(`\n=== COMMUNICATIONS LOG (${ctx.communications.length}) ===`);
      ctx.communications
        .slice().sort((a, b) => a.comm_date.localeCompare(b.comm_date))
        .forEach(comm => {
          lines.push(`DATE: ${comm.comm_date} | EVENT: ${comm.comm_type} communication${comm.subject ? ` — "${comm.subject}"` : ''}${comm.summary ? `: ${comm.summary.slice(0, 200)}` : ''} | EVIDENCE: Communications log entry`);
        });
    }

    if (ctx.financeEntries.length > 0) {
      lines.push(`\n=== FINANCE ENTRIES (${ctx.financeEntries.length}) ===`);
      ctx.financeEntries
        .slice().sort((a, b) => a.entry_date.localeCompare(b.entry_date))
        .forEach(f => {
          lines.push(`DATE: ${f.entry_date} | EVENT: Financial — ${f.entry_type === 'income' ? 'Income' : 'Expense'} £${Number(f.amount).toFixed(2)}: ${f.description}${f.category ? ` [${f.category}]` : ''} | EVIDENCE: Finance tracker record`);
        });
    }

    if (ctx.courtFilings.length > 0) {
      lines.push(`\n=== COURT FILINGS (${ctx.courtFilings.length}) ===`);
      ctx.courtFilings
        .slice().sort((a, b) => a.submission_date.localeCompare(b.submission_date))
        .forEach(f => {
          lines.push(`DATE: ${f.submission_date} | EVENT: Court filing — ${f.document_title} (${f.document_type})${f.court_name ? ` at ${f.court_name}` : ''}${f.court_reference_number ? ` Ref: ${f.court_reference_number}` : ''} — Status: ${f.response_status}${f.notes ? ` — ${f.notes}` : ''} | EVIDENCE: Court filing record — ${f.document_title}`);
        });
    }

    if (ctx.uploadedDocuments && ctx.uploadedDocuments.length > 0) {
      lines.push(`\n=== AI-ANALYSED UPLOADED DOCUMENTS (${ctx.uploadedDocuments.length}) ===`);
      ctx.uploadedDocuments.forEach(d => {
        lines.push(`DOCUMENT: "${d.file_name}"${d.ai_document_type ? ` [${d.ai_document_type}]` : ''}`);
        if (d.ai_summary) lines.push(`  Summary: ${d.ai_summary}`);
        if (d.ai_key_facts?.length) lines.push(`  Key Facts: ${(d.ai_key_facts as string[]).join('; ')}`);
        if (d.ai_dates?.length) lines.push(`  Dates mentioned: ${(d.ai_dates as string[]).join(', ')}`);
        if (d.ai_legal_significance) lines.push(`  Legal significance: ${d.ai_legal_significance}`);
      });
    }

    if (ctx.vaultFiles.length > 0) {
      lines.push(`\n=== SECURE VAULT FILES (${ctx.vaultFiles.length}) ===`);
      ctx.vaultFiles.forEach(f => {
        lines.push(`FILE: "${f.file_name}" — uploaded ${new Date(f.created_at).toLocaleDateString('en-GB')}`);
      });
    }

    return lines.join('\n');
  }, [caseContext]);

  // ── Build AI prompt ───────────────────────────────────────────────────────

  const buildChronologyPrompt = useCallback((
    structuredSummary: string,
    vaultContents: VaultFileContent[],
    caseName: string,
    caseRef: string
  ): string => {
    const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });

    const vaultSection = vaultContents.length > 0
      ? vaultContents.map(f =>
          `\n--- VAULT FILE: "${f.fileName}" (${f.folder}) ---\n${f.extractedText}\n--- END FILE ---`
        ).join('\n')
      : '\n[No vault file content available]';

    return `Today is ${today}. You are a senior UK family law specialist preparing a formal Case Chronology for ${caseName || 'the case'}${caseRef ? ` (Ref: ${caseRef})` : ''} for submission to the Family Court.

Your task is to extract EVERY datable event from ALL the data sources below and output a complete, court-ready chronology in strict JSON format.

EXTRACTION RULES:
1. Extract EVERY event that has a specific date or date range — from structured data AND from vault file content
2. Include: court hearings, orders made, applications filed, contact visits (completed AND missed), communications, financial events, key incidents, document dates, correspondence dates, any dates mentioned in vault files
3. For each event, identify the most relevant supporting evidence reference (document name, filing reference, vault file name, or record type)
4. Leave evidenceRef as empty string "" if no supporting document exists
5. Assign each event to the most appropriate topic from: "Court Proceedings", "Child Contact", "Financial Matters", "Communications", "Documents & Evidence", "Welfare & Safeguarding", "General"
6. Use DD/MM/YYYY date format ONLY
7. For date ranges, use "DD/MM/YYYY to DD/MM/YYYY" format
8. Keep event descriptions factual, concise, and in third-person formal language appropriate for UK family court
9. Do NOT invent events — only extract events that are explicitly stated in the data
10. Sort events chronologically from earliest to most recent

OUTPUT FORMAT — respond with ONLY a valid JSON array, no other text before or after:
[
  {
    "date": "DD/MM/YYYY",
    "event": "Factual description of the event in formal court language",
    "evidenceRef": "Document/file name or record reference, or empty string",
    "topic": "One of the 7 topic categories above",
    "source": "Where this came from (e.g. Timeline Events, Court Dates, Vault: filename.pdf)"
  }
]

=== STRUCTURED CASE DATA ===
${structuredSummary}

=== VAULT FILE CONTENTS ===
${vaultSection}
=== END OF ALL DATA ===

Now output the JSON array only:`;
  }, []);

  // ── Fallback: build from structured data directly ─────────────────────────

  const buildFallbackEntries = useCallback((ctx: DashboardToolsContext): ChronologyEntry[] => {
    const result: ChronologyEntry[] = [];

    ctx.timelineEvents.forEach(e => {
      result.push({
        date: formatDateGB(e.event_date),
        dateSortKey: toSortKey(e.event_date),
        event: e.event_title + (e.description ? ` — ${e.description}` : ''),
        evidenceRef: e.has_evidence ? 'Timeline record' : '',
        topic: 'General',
        source: 'Timeline Events',
      });
    });

    ctx.courtDates.forEach(d => {
      result.push({
        date: formatDateGB(d.event_date),
        dateSortKey: toSortKey(d.event_date),
        event: d.event_title + (d.event_type ? ` [${d.event_type}]` : '') + (d.notes ? ` — ${d.notes}` : ''),
        evidenceRef: 'Court record',
        topic: 'Court Proceedings',
        source: 'Court Dates',
      });
    });

    ctx.childContacts.forEach(cc => {
      result.push({
        date: formatDateGB(cc.contact_date),
        dateSortKey: toSortKey(cc.contact_date),
        event: `Child contact — ${cc.child_name}, ${cc.contact_type.replace(/_/g, ' ')} [${cc.status.toUpperCase()}]${cc.location ? ` at ${cc.location}` : ''}`,
        evidenceRef: cc.status === 'missed' ? 'Missed contact record' : 'Contact record',
        topic: 'Child Contact',
        source: 'Child Contact Records',
      });
    });

    ctx.courtFilings.forEach(f => {
      result.push({
        date: formatDateGB(f.submission_date),
        dateSortKey: toSortKey(f.submission_date),
        event: `Court filing: ${f.document_title} (${f.document_type})${f.court_name ? ` — ${f.court_name}` : ''}`,
        evidenceRef: f.document_title + (f.court_reference_number ? ` (Ref: ${f.court_reference_number})` : ''),
        topic: 'Court Proceedings',
        source: 'Court Filings',
      });
    });

    ctx.communications.forEach(comm => {
      result.push({
        date: formatDateGB(comm.comm_date),
        dateSortKey: toSortKey(comm.comm_date),
        event: `${comm.comm_type} communication${comm.subject ? ` — "${comm.subject}"` : ''}${comm.summary ? `: ${comm.summary.slice(0, 150)}` : ''}`,
        evidenceRef: 'Communications log',
        topic: 'Communications',
        source: 'Communications Log',
      });
    });

    return result.sort((a, b) => a.dateSortKey.localeCompare(b.dateSortKey));
  }, []);

  // ── Main generation handler ───────────────────────────────────────────────

  const handleGenerate = useCallback(async () => {
    abortRef.current = false;
    setPhase('fetching-data');
    setEntries([]);
    setRawAIOutput('');
    setErrorMsg('');
    setGeneratedAt(null);
    setVaultFilesRead(0);

    try {
      const ctx = await fetchAllToolsContext();
      const summary = buildStructuredSummary(ctx);

      setPhase('reading-vault');
      const vaultContents = await readAllVaultFiles(ctx.vaultFiles, ctx.uploadedDocuments);

      if (abortRef.current) return;

      setPhase('extracting');
      const caseName = caseContext?.caseTitle || ctx.cases[0]?.title || 'Case';
      const caseRef = caseContext?.caseNumber || ctx.cases[0]?.case_number || '';
      const prompt = buildChronologyPrompt(summary, vaultContents, caseName, caseRef);

      let fullOutput = '';

      await new Promise<void>((resolve, reject) => {
        let resolved = false;
        getStreamingChatCompletionWithProgress(
          'ANTHROPIC',
          'claude-sonnet-4-6',
          [{ role: 'user', content: prompt }],
          (chunk: any) => {
            if (abortRef.current) return;
            const content = chunk?.choices?.[0]?.delta?.content;
            if (content) {
              fullOutput += content;
              setRawAIOutput(fullOutput);
            }
          },
          () => {
            if (!resolved) { resolved = true; resolve(); }
          },
          (err: Error) => {
            if (!resolved) { resolved = true; reject(err); }
          },
          undefined,
          { max_tokens: 8000 },
          2
        );
      });

      if (abortRef.current) return;

      const parsed = parseChronologyJSON(fullOutput);

      if (parsed.length === 0) {
        const fallback = buildFallbackEntries(ctx);
        setEntries(fallback);
        toast('Chronology built from structured data', { icon: 'ℹ️' });
      } else {
        setEntries(parsed);
        toast.success(`Chronology built — ${parsed.length} events extracted`);
      }

      setGeneratedAt(new Date());
      setPhase('done');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      setErrorMsg(msg);
      setPhase('error');
      toast.error('Chronology generation failed. Please try again.');
    }
  }, [fetchAllToolsContext, buildStructuredSummary, readAllVaultFiles, buildChronologyPrompt, buildFallbackEntries, caseContext]);

  const handleStop = useCallback(() => {
    abortRef.current = true;
    setPhase('error');
    setErrorMsg('Generation stopped by user.');
  }, []);

  // ── PDF Export (native jsPDF, no autotable) ───────────────────────────────

  const handleExportPDF = useCallback(() => {
    if (entries.length === 0) return;

    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 12;
    const contentWidth = pageWidth - margin * 2;

    const caseName = caseContext?.caseTitle || 'Case';
    const caseRef = caseContext?.caseNumber || '';
    const headingText = `CHRONOLOGY OF EVENTS — ${caseName.toUpperCase()}${caseRef ? ` — ${caseRef}` : ''}`;
    const generatedStr = (generatedAt || new Date()).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });

    // ── Cover page ──
    doc.setFillColor(10, 15, 30);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');
    doc.setFillColor(201, 168, 76);
    doc.rect(0, 0, 5, pageHeight, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(201, 168, 76);
    doc.text('CourtCraft Advocate', margin + 8, 22);

    doc.setFontSize(14);
    doc.setTextColor(255, 255, 255);
    const headingLines = doc.splitTextToSize(headingText, contentWidth - 20);
    doc.text(headingLines, margin + 8, 34);

    const afterHeading = 34 + headingLines.length * 7 + 4;
    doc.setFontSize(8.5);
    doc.setTextColor(180, 180, 200);
    doc.text(`Prepared: ${generatedStr}  ·  Prepared by: ${userName || 'CourtCraft User'}  ·  Total Events: ${entries.length}`, margin + 8, afterHeading);

    const caseDetails = [
      caseContext?.caseTitle ? `Case: ${caseContext.caseTitle}` : '',
      caseContext?.caseNumber ? `Reference: ${caseContext.caseNumber}` : '',
      caseContext?.caseType ? `Type: ${caseContext.caseType}` : '',
      caseContext?.courtName ? `Court: ${caseContext.courtName}` : '',
      caseContext?.applicantName ? `Applicant: ${caseContext.applicantName}` : '',
      caseContext?.respondentName ? `Respondent: ${caseContext.respondentName}` : '',
    ].filter(Boolean);

    let detailY = afterHeading + 10;
    doc.setFontSize(8);
    caseDetails.forEach(line => {
      doc.setTextColor(140, 150, 180);
      doc.text(line, margin + 8, detailY);
      detailY += 6;
    });

    doc.setFontSize(6.5);
    doc.setTextColor(100, 110, 140);
    const disclaimer = 'IMPORTANT: This chronology is AI-generated from data entered by the user. It is not legal advice. Always verify all dates and events against original source documents before submitting to court. CourtCraft Advocate provides McKenzie Friend lay support services only.';
    const disclaimerLines = doc.splitTextToSize(disclaimer, contentWidth - 20);
    doc.text(disclaimerLines, margin + 8, pageHeight - 18);

    doc.setFontSize(7);
    doc.setTextColor(100, 110, 140);
    doc.text('© 2024–2026 CourtCraft Advocate™ Ltd. All rights reserved. courtcraftadvocate.com', pageWidth / 2, pageHeight - 6, { align: 'center' });

    // ── Table pages ──
    const sortedEntries = groupByTopic
      ? [...entries].sort((a, b) => {
          const tc = (a.topic || 'General').localeCompare(b.topic || 'General');
          return tc !== 0 ? tc : a.dateSortKey.localeCompare(b.dateSortKey);
        })
      : [...entries].sort((a, b) => a.dateSortKey.localeCompare(b.dateSortKey));

    doc.addPage();

    // Column widths (landscape A4 = 297mm wide)
    const colDate = 28;
    const colEvidence = 60;
    const colTopic = 35;
    const colEvent = contentWidth - colDate - colEvidence - colTopic - 10;
    const rowHeight = 7;
    const headerHeight = 9;

    let y = 22;
    let pageNum = 1;
    let currentTopic = '';

    const drawPageHeader = () => {
      doc.setFillColor(10, 15, 30);
      doc.rect(0, 0, pageWidth, 16, 'F');
      doc.setFillColor(201, 168, 76);
      doc.rect(0, 0, 4, 16, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(201, 168, 76);
      doc.text('CourtCraft Advocate', 8, 10);
      doc.setTextColor(180, 180, 200);
      const shortH = headingText.length > 90 ? headingText.slice(0, 87) + '…' : headingText;
      doc.text(shortH, pageWidth / 2, 10, { align: 'center' });
      doc.text(generatedStr, pageWidth - margin, 10, { align: 'right' });
    };

    const drawPageFooter = (pNum: number) => {
      doc.setDrawColor(201, 168, 76);
      doc.setLineWidth(0.2);
      doc.line(margin, pageHeight - 10, pageWidth - margin, pageHeight - 10);
      doc.setFontSize(6.5);
      doc.setTextColor(140, 140, 160);
      doc.text('CourtCraft Advocate — AI-generated chronology. Not legal advice. Verify before court submission.', margin, pageHeight - 5);
      doc.text(`Page ${pNum}`, pageWidth - margin, pageHeight - 5, { align: 'right' });

      // Watermark
      doc.saveGraphicsState();
      doc.setFontSize(8);
      doc.setTextColor(201, 168, 76);
      (doc as any).setGState(new (doc as any).GState({ opacity: 0.06 }));
      doc.text('© CourtCraft Advocate™ Ltd — Proprietary & Confidential', pageWidth / 2, pageHeight / 2, { align: 'center', angle: 45 });
      (doc as any).setGState(new (doc as any).GState({ opacity: 1 }));
      doc.restoreGraphicsState();
    };

    const drawTableHeader = () => {
      doc.setFillColor(10, 15, 30);
      doc.rect(margin, y, contentWidth, headerHeight, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(201, 168, 76);
      let x = margin + 2;
      doc.text('#', x, y + 6); x += 8;
      doc.text('Date (DD/MM/YYYY)', x, y + 6); x += colDate;
      doc.text('Event / Description', x, y + 6); x += colEvent;
      doc.text('Supporting Evidence Reference', x, y + 6); x += colEvidence;
      doc.text('Topic', x, y + 6);
      y += headerHeight + 1;
    };

    drawPageHeader();
    drawPageFooter(pageNum);
    drawTableHeader();

    sortedEntries.forEach((entry, idx) => {
      // Topic subheading (when grouped)
      if (groupByTopic && entry.topic !== currentTopic) {
        currentTopic = entry.topic || 'General';
        if (y + 10 > pageHeight - 18) {
          drawPageFooter(pageNum);
          doc.addPage();
          pageNum++;
          y = 22;
          drawPageHeader();
          drawPageFooter(pageNum);
          drawTableHeader();
        }
        doc.setFillColor(230, 235, 255);
        doc.rect(margin, y, contentWidth, 7, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(30, 50, 120);
        doc.text(`▸ ${currentTopic}`, margin + 3, y + 5);
        y += 8;
      }

      // Wrap event text
      const eventLines = doc.splitTextToSize(entry.event, colEvent - 4);
      const evidenceLines = doc.splitTextToSize(entry.evidenceRef || '—', colEvidence - 4);
      const rowH = Math.max(eventLines.length, evidenceLines.length) * 4.5 + 3;

      if (y + rowH > pageHeight - 18) {
        drawPageFooter(pageNum);
        doc.addPage();
        pageNum++;
        y = 22;
        drawPageHeader();
        drawPageFooter(pageNum);
        drawTableHeader();
      }

      // Row background
      if (idx % 2 === 0) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentWidth, rowH, 'F');
      }

      // Row border
      doc.setDrawColor(220, 225, 235);
      doc.setLineWidth(0.15);
      doc.line(margin, y + rowH, margin + contentWidth, y + rowH);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(40, 50, 70);

      let x = margin + 2;
      // Row number
      doc.setTextColor(160, 170, 190);
      doc.text(String(idx + 1), x, y + 5);
      x += 8;

      // Date
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(20, 30, 60);
      doc.setFontSize(7.5);
      doc.text(entry.date, x, y + 5);
      x += colDate;

      // Event
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(30, 40, 60);
      doc.setFontSize(7.5);
      doc.text(eventLines, x, y + 5);
      x += colEvent;

      // Evidence ref
      if (entry.evidenceRef) {
        doc.setTextColor(30, 80, 160);
      } else {
        doc.setTextColor(180, 185, 200);
      }
      doc.text(evidenceLines, x, y + 5);
      x += colEvidence;

      // Topic
      doc.setTextColor(80, 90, 120);
      doc.setFontSize(6.5);
      const topicLines = doc.splitTextToSize(entry.topic || 'General', colTopic - 2);
      doc.text(topicLines, x, y + 5);

      y += rowH;
    });

    // Update total pages on all pages
    const totalPages = (doc as any).internal.getNumberOfPages();
    for (let p = 2; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setFontSize(6.5);
      doc.setTextColor(140, 140, 160);
      doc.text(`Page ${p - 1} of ${totalPages - 1}`, pageWidth - margin, pageHeight - 5, { align: 'right' });
    }

    const dateStr = (generatedAt || new Date()).toISOString().slice(0, 10);
    doc.save(`CourtCraft-Chronology-${dateStr}.pdf`);
    toast.success('Chronology exported as PDF');
  }, [entries, caseContext, generatedAt, userName, groupByTopic]);

  // ── Derived display data ──────────────────────────────────────────────────

  const allTopics = Array.from(new Set(entries.map(e => e.topic || 'General'))).sort();

  const filteredEntries = filterTopic === 'All'
    ? entries
    : entries.filter(e => (e.topic || 'General') === filterTopic);

  const displayEntries = groupByTopic
    ? [...filteredEntries].sort((a, b) => {
        const tc = (a.topic || 'General').localeCompare(b.topic || 'General');
        return tc !== 0 ? tc : a.dateSortKey.localeCompare(b.dateSortKey);
      })
    : [...filteredEntries].sort((a, b) => a.dateSortKey.localeCompare(b.dateSortKey));

  const groupedEntries: Record<string, ChronologyEntry[]> = {};
  if (groupByTopic) {
    displayEntries.forEach(e => {
      const t = e.topic || 'General';
      if (!groupedEntries[t]) groupedEntries[t] = [];
      groupedEntries[t].push(e);
    });
  }

  const caseName = caseContext?.caseTitle || 'Case';
  const caseRef = caseContext?.caseNumber || '';

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="surface-card rounded-2xl hover:shadow-lg transition-shadow duration-200">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, #1e3a5f, #7c3aed)' }}
          >
            <Icon name="TableCellsIcon" size={16} className="text-white" />
          </div>
          <div>
            <h3 className="font-display font-700 text-navy-900 text-sm leading-tight">Case Chronology</h3>
            <p className="text-navy-500 mt-0.5" style={{ fontSize: '10px' }}>
              UK Family Court · Reads every vault file · Strict chronological order · Court-ready table
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {phase === 'done' && entries.length > 0 && (
            <>
              <button
                onClick={handleExportPDF}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl font-display font-700 text-xs text-white hover:opacity-90 active:scale-95 transition-all duration-150 cursor-pointer"
                style={{ background: 'linear-gradient(135deg, #059669, #047857)' }}
              >
                <Icon name="ArrowDownTrayIcon" size={13} className="text-white" />
                Export PDF
              </button>
              <button
                onClick={handleGenerate}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white text-navy-700 font-display font-600 text-xs hover:border-blue-400 hover:text-blue-700 hover:bg-blue-50 active:scale-95 transition-all duration-150 cursor-pointer"
              >
                <Icon name="ArrowPathIcon" size={13} />
                Rebuild
              </button>
            </>
          )}
          {(phase === 'fetching-data' || phase === 'reading-vault' || phase === 'extracting') && (
            <button
              onClick={handleStop}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl font-display font-700 text-xs text-white hover:opacity-90 active:scale-95 transition-all duration-150"
              style={{ background: 'linear-gradient(135deg, #dc2626, #b91c1c)' }}
            >
              <Icon name="StopIcon" size={13} className="text-white" />
              Stop
            </button>
          )}
          {(phase === 'idle' || phase === 'error') && (
            <button
              onClick={handleGenerate}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl font-display font-700 text-xs text-white hover:opacity-90 active:scale-95 transition-all duration-150 cursor-pointer"
              style={{ background: 'linear-gradient(135deg, #1e3a5f, #7c3aed)' }}
            >
              <Icon name="TableCellsIcon" size={13} className="text-white" />
              {phase === 'error' ? 'Retry Chronology' : 'Build Chronology'}
            </button>
          )}
        </div>
      </div>

      <div className="p-5 sm:p-6">

        {/* ── Idle ── */}
        {phase === 'idle' && (
          <div>
            <div className="rounded-xl border border-purple-200 bg-purple-50 p-4 mb-5">
              <div className="flex items-start gap-3">
                <Icon name="InformationCircleIcon" size={16} className="text-purple-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-display font-700 text-purple-900 mb-1.5">How this works</p>
                  <ul className="space-y-1">
                    {[
                      'Reads every file in your Secure Vault and Document Uploader — PDFs, Word docs, images, spreadsheets',
                      'Pulls all structured data: timeline events, court dates, child contacts, communications, filings',
                      'AI intelligently extracts every datable event and sorts them in strict chronological order',
                      'Outputs a court-ready table: Date (DD/MM/YYYY) · Event/Description · Supporting Evidence Reference',
                      'Exports as a professional PDF with proper heading, page numbers, and UK family court formatting',
                    ].map(item => (
                      <li key={item} className="flex items-start gap-2 text-purple-800" style={{ fontSize: '10px' }}>
                        <Icon name="CheckCircleIcon" size={10} className="text-purple-500 flex-shrink-0 mt-0.5" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {(caseName || caseRef) && (
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 mb-5">
                <p className="text-xs font-600 text-navy-600 mb-1.5">Chronology heading will read:</p>
                <p className="font-display font-700 text-navy-900 text-sm">
                  CHRONOLOGY OF EVENTS — {caseName.toUpperCase()}{caseRef ? ` — ${caseRef}` : ''}
                </p>
                {caseContext?.courtName && (
                  <p className="text-navy-500 text-xs mt-1">{caseContext.courtName}</p>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-5">
              {[
                { icon: 'ScaleIcon', label: 'UK Family Court Compliant', color: 'text-blue-600', bg: 'bg-blue-50 border-blue-200' },
                { icon: 'CalendarDaysIcon', label: 'DD/MM/YYYY Date Format', color: 'text-green-600', bg: 'bg-green-50 border-green-200' },
                { icon: 'ArrowsUpDownIcon', label: 'Strict Chronological Order', color: 'text-purple-600', bg: 'bg-purple-50 border-purple-200' },
                { icon: 'DocumentMagnifyingGlassIcon', label: 'Evidence References', color: 'text-orange-600', bg: 'bg-orange-50 border-orange-200' },
                { icon: 'LockClosedIcon', label: 'Reads All Vault Files', color: 'text-amber-600', bg: 'bg-amber-50 border-amber-200' },
                { icon: 'PrinterIcon', label: 'PDF with Page Numbers', color: 'text-navy-600', bg: 'bg-gray-50 border-gray-200' },
              ].map(badge => (
                <div key={badge.label} className={`flex items-center gap-2 px-3 py-2 rounded-lg border ${badge.bg}`}>
                  <Icon name={badge.icon as any} size={12} className={badge.color} />
                  <span className={`${badge.color} font-600`} style={{ fontSize: '10px' }}>{badge.label}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-col items-center justify-center py-6 text-center border-t border-gray-100">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-3" style={{ background: 'linear-gradient(135deg, #1e3a5f22, #7c3aed22)' }}>
                <Icon name="TableCellsIcon" size={22} className="text-purple-600" />
              </div>
              <p className="font-display font-700 text-navy-900 text-sm mb-1">Ready to Build Chronology</p>
              <p className="text-navy-500 text-xs max-w-sm leading-relaxed">
                Click <strong>Build Chronology</strong> to read all vault files and extract every event into a court-ready chronological table.
              </p>
            </div>
          </div>
        )}

        {/* ── Loading ── */}
        {(phase === 'fetching-data' || phase === 'reading-vault' || phase === 'extracting') && (
          <div className="flex flex-col gap-5 py-4">
            <div className="flex flex-col gap-3">
              {[
                { key: 'fetching-data', label: 'Fetching structured data from all tools', icon: 'CircleStackIcon' },
                { key: 'reading-vault', label: 'Reading vault files', icon: 'LockOpenIcon' },
                { key: 'extracting', label: 'AI extracting and sorting all events', icon: 'SparklesIcon' },
              ].map(step => {
                const order = ['fetching-data', 'reading-vault', 'extracting'];
                const ci = order.indexOf(phase);
                const si = order.indexOf(step.key);
                const isDone = si < ci;
                const isActive = si === ci;
                return (
                  <div
                    key={step.key}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-all ${
                      isActive ? 'border-blue-300 bg-blue-50' : isDone ? 'border-green-200 bg-green-50' : 'border-gray-200 bg-gray-50 opacity-40'
                    }`}
                  >
                    {isDone ? (
                      <Icon name="CheckCircleIcon" size={16} className="text-green-500 flex-shrink-0" />
                    ) : isActive ? (
                      <div className="w-4 h-4 rounded-full border-2 border-blue-400 border-t-transparent animate-spin flex-shrink-0" />
                    ) : (
                      <Icon name={step.icon as any} size={16} className="text-gray-400 flex-shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs font-600 ${isActive ? 'text-blue-800' : isDone ? 'text-green-700' : 'text-gray-400'}`}>
                        {step.label}
                      </p>
                      {isActive && step.key === 'reading-vault' && vaultProgress.total > 0 && (
                        <div className="mt-1.5">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-blue-600 truncate max-w-xs" style={{ fontSize: '10px' }}>{vaultProgress.currentFile}</span>
                            <span className="text-blue-500 flex-shrink-0 ml-2" style={{ fontSize: '10px' }}>{vaultProgress.current}/{vaultProgress.total}</span>
                          </div>
                          <div className="w-full bg-blue-100 rounded-full h-1">
                            <div
                              className="bg-blue-500 h-1 rounded-full transition-all duration-300"
                              style={{ width: `${(vaultProgress.current / vaultProgress.total) * 100}%` }}
                            />
                          </div>
                        </div>
                      )}
                      {isActive && step.key === 'reading-vault' && vaultProgress.total === 0 && (
                        <p className="text-blue-500 mt-0.5" style={{ fontSize: '10px' }}>Scanning vault…</p>
                      )}
                      {isActive && step.key === 'extracting' && (
                        <p className="text-blue-500 mt-0.5" style={{ fontSize: '10px' }}>
                          Analysing {vaultFilesRead} vault file{vaultFilesRead !== 1 ? 's' : ''} + all structured data…
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {phase === 'extracting' && rawAIOutput && (
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
                <p className="text-xs font-600 text-navy-600 mb-2 flex items-center gap-1.5">
                  <span className="inline-block w-1.5 h-3 bg-purple-500 animate-pulse rounded-sm" />
                  Extracting events…
                </p>
                <pre className="text-navy-500 overflow-hidden" style={{ fontSize: '9px', maxHeight: '80px', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {rawAIOutput.slice(-400)}
                </pre>
              </div>
            )}
          </div>
        )}

        {/* ── Error ── */}
        {phase === 'error' && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 mb-4">
            <div className="flex items-start gap-2">
              <Icon name="ExclamationTriangleIcon" size={16} className="text-red-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-display font-700 text-red-800 mb-1">Chronology generation failed</p>
                <p className="text-red-600" style={{ fontSize: '10px' }}>{errorMsg}</p>
              </div>
            </div>
          </div>
        )}

        {/* ── Done: Chronology table ── */}
        {phase === 'done' && entries.length > 0 && (
          <div>
            {/* Meta bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4 p-3 rounded-xl bg-purple-50 border border-purple-200">
              <div className="flex items-center gap-2 flex-wrap">
                <Icon name="TableCellsIcon" size={14} className="text-purple-600" />
                <span className="text-xs font-display font-700 text-purple-900">{entries.length} events extracted</span>
                <span className="text-purple-400">·</span>
                <span className="text-xs text-purple-700">{vaultFilesRead} vault file{vaultFilesRead !== 1 ? 's' : ''} read</span>
                <span className="text-purple-400">·</span>
                <span className="text-xs text-purple-700">{entries.filter(e => e.evidenceRef).length} with evidence refs</span>
              </div>
              <span className="text-purple-600" style={{ fontSize: '10px' }}>
                Generated: {generatedAt?.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>

            {/* Chronology heading */}
            <div className="rounded-xl border border-gray-300 bg-gray-50 px-4 py-3 mb-4 text-center">
              <p className="font-display font-800 text-navy-900 text-sm tracking-wide">
                CHRONOLOGY OF EVENTS — {caseName.toUpperCase()}{caseRef ? ` — ${caseRef}` : ''}
              </p>
              {caseContext?.courtName && (
                <p className="text-navy-500 text-xs mt-0.5">{caseContext.courtName}</p>
              )}
              <p className="text-navy-400 mt-1" style={{ fontSize: '10px' }}>
                Prepared: {generatedAt?.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })} · {entries.length} events
              </p>
            </div>

            {/* Controls */}
            <div className="flex flex-wrap items-center gap-3 mb-4">
              <div className="flex items-center gap-2">
                <label className="text-xs font-600 text-navy-700">Filter:</label>
                <select
                  value={filterTopic}
                  onChange={e => setFilterTopic(e.target.value)}
                  className="input-navy text-xs py-1.5 pr-6"
                  style={{ minWidth: '160px' }}
                >
                  <option value="All">All Topics ({entries.length})</option>
                  {allTopics.map(t => (
                    <option key={t} value={t}>{t} ({entries.filter(e => (e.topic || 'General') === t).length})</option>
                  ))}
                </select>
              </div>

              <button
                onClick={() => setGroupByTopic(prev => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-600 transition-all cursor-pointer ${
                  groupByTopic
                    ? 'border-purple-400 bg-purple-50 text-purple-700' :'border-gray-200 bg-white text-navy-600 hover:border-gray-300'
                }`}
              >
                <Icon name="Squares2X2Icon" size={12} className={groupByTopic ? 'text-purple-500' : 'text-gray-400'} />
                Group by Topic
              </button>

              <span className="text-navy-400 text-xs ml-auto">
                Showing {filteredEntries.length} of {entries.length} events
              </span>
            </div>

            {/* Table */}
            <div className="rounded-xl border border-gray-200 overflow-hidden" style={{ maxHeight: '600px', overflowY: 'auto' }}>
              {groupByTopic ? (
                Object.entries(groupedEntries).map(([topic, topicEntries]) => {
                  const colours = TOPIC_COLOURS[topic] || TOPIC_COLOURS['General'];
                  return (
                    <div key={topic}>
                      <div
                        className="px-4 py-2 border-b font-display font-700 text-xs sticky top-0 z-10"
                        style={{ background: colours.bg, color: colours.text, borderColor: colours.border }}
                      >
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: colours.text }} />
                          {topic} — {topicEntries.length} event{topicEntries.length !== 1 ? 's' : ''}
                        </div>
                      </div>
                      <ChronologyTable entries={topicEntries} />
                    </div>
                  );
                })
              ) : (
                <ChronologyTable entries={displayEntries} />
              )}
            </div>

            {/* Footer */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <p className="text-navy-400" style={{ fontSize: '10px' }}>
                AI-extracted from vault files and structured data · Not legal advice · Verify all dates before court submission
              </p>
              <button
                onClick={() => { setPhase('idle'); setEntries([]); setRawAIOutput(''); }}
                className="text-navy-400 hover:text-navy-600 transition-colors font-600"
                style={{ fontSize: '10px' }}
              >
                ← Reset
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Chronology Table ─────────────────────────────────────────────────────────

function ChronologyTable({ entries }: { entries: ChronologyEntry[] }) {
  return (
    <table className="w-full text-left border-collapse">
      <thead>
        <tr className="bg-gray-50 border-b border-gray-200 sticky top-0 z-10">
          <th className="px-3 py-2 text-navy-500 font-700 text-center" style={{ fontSize: '10px', width: '36px' }}>#</th>
          <th className="px-3 py-2 text-navy-700 font-700" style={{ fontSize: '10px', width: '110px' }}>Date</th>
          <th className="px-3 py-2 text-navy-700 font-700" style={{ fontSize: '10px' }}>Event / Description</th>
          <th className="px-3 py-2 text-navy-700 font-700" style={{ fontSize: '10px', width: '200px' }}>Supporting Evidence Reference</th>
        </tr>
      </thead>
      <tbody>
        {entries.map((entry, idx) => (
          <tr
            key={`${entry.dateSortKey}-${idx}`}
            className={`border-b border-gray-100 hover:bg-gray-50 transition-colors ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}`}
          >
            <td className="px-3 py-2.5 text-center text-navy-400 font-600" style={{ fontSize: '10px' }}>{idx + 1}</td>
            <td className="px-3 py-2.5 align-top">
              <span className="font-display font-700 text-navy-800 whitespace-nowrap" style={{ fontSize: '11px' }}>
                {entry.date}
              </span>
            </td>
            <td className="px-3 py-2.5 align-top">
              <p className="text-navy-800 leading-relaxed" style={{ fontSize: '11px' }}>{entry.event}</p>
              {entry.source && (
                <p className="text-navy-400 mt-0.5" style={{ fontSize: '9px' }}>Source: {entry.source}</p>
              )}
            </td>
            <td className="px-3 py-2.5 align-top">
              {entry.evidenceRef ? (
                <span className="inline-flex items-start gap-1 text-blue-700 leading-relaxed" style={{ fontSize: '10px' }}>
                  <Icon name="DocumentTextIcon" size={10} className="text-blue-400 flex-shrink-0 mt-0.5" />
                  {entry.evidenceRef}
                </span>
              ) : (
                <span className="text-gray-300 italic" style={{ fontSize: '10px' }}>—</span>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
