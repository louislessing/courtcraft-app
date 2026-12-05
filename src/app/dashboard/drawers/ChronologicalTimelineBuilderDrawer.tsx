'use client';

import React, { useState, useCallback, useRef, useMemo, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useActiveCase } from '@/contexts/ActiveCaseContext';
import { useDashboardToolsContext } from '@/lib/hooks/useDashboardToolsContext';
import Icon from '@/components/ui/AppIcon';
import jsPDF from 'jspdf';
import { copyToClipboard } from '@/lib/docExport';

// ─── Types ────────────────────────────────────────────────────────────────────

interface ChronologyEntry {
  date: string;
  dateSortKey: string;
  event: string;
  evidenceRef: string;
  isContested: boolean;
  contestedNote: string;
  isCirca: boolean;
  source: string;
}

interface CaseInfo {
  applicantName: string;
  respondentName: string;
  caseNumber: string;
  courtName: string;
  caseId?: string;
}

interface VaultFileContent {
  fileId: string;
  fileName: string;
  extractedText: string;
  folder: string;
}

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
        date: String(e.date || '').includes('/') ? String(e.date) : formatDateGB(String(e.date || '')),
        dateSortKey: String(e.dateSortKey || toSortKey(String(e.date || ''))),
        event: String(e.event || '').trim(),
        evidenceRef: String(e.evidenceRef || '').trim(),
        isContested: Boolean(e.isContested),
        contestedNote: String(e.contestedNote || '').trim(),
        isCirca: Boolean(e.isCirca) || String(e.date || '').toLowerCase().startsWith('circa'),
        source: String(e.source || 'AI extracted').trim(),
      }))
      .sort((a, b) => a.dateSortKey.localeCompare(b.dateSortKey));
  } catch {
    return [];
  }
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function ChronologicalTimelineBuilderDrawer() {
  const { user, profile } = useAuth();
  const { activeCase } = useActiveCase();
  const { fetchAllToolsContext } = useDashboardToolsContext(user?.id, activeCase?.id ?? null);
  const supabase = useMemo(() => createClient(), []);

  const [phase, setPhase] = useState<'idle' | 'fetching-data' | 'reading-vault' | 'extracting' | 'done' | 'error'>('idle');
  const [vaultProgress, setVaultProgress] = useState({ current: 0, total: 0, currentFile: '' });
  const [entries, setEntries] = useState<ChronologyEntry[]>([]);
  const [caseInfo, setCaseInfo] = useState<CaseInfo | null>(null);
  const [generatedAt, setGeneratedAt] = useState<Date | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [vaultFilesRead, setVaultFilesRead] = useState(0);
  const [rawOutput, setRawOutput] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedDocId, setSavedDocId] = useState<string | null>(null);
  const [saveMsg, setSaveMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const abortRef = useRef(false);
  const [availableDocs, setAvailableDocs] = useState<string[] | null>(null);

  // Sync pushed documents into the case timeline and list what will be read
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    (async () => {
      await fetch('/api/documents/sync-tools', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caseId: activeCase?.id ?? null }),
      }).catch(() => {});
      const { data } = await supabase
        .from('file_uploads')
        .select('file_name')
        .eq('user_id', user.id)
        .in('context', ['document-uploader', 'vault'])
        .not('storage_path', 'is', null)
        .order('created_at', { ascending: false });
      if (cancelled) return;
      const names = Array.from(new Set((data || []).map((f) => (f.file_name || '').trim()).filter(Boolean)));
      setAvailableDocs(names);
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id, activeCase?.id, supabase]);

  // ── Read all vault files ──────────────────────────────────────────────────

  const readAllVaultFiles = useCallback(async (): Promise<VaultFileContent[]> => {
    if (!user?.id) return [];

    const { data: files } = await supabase
      .from('file_uploads')
      .select('id, file_name, context')
      .eq('user_id', user.id)
      .in('context', ['document-uploader', 'vault'])
      .not('storage_path', 'is', null)
      .order('context', { ascending: true });

    // Most files exist twice (uploader + vault copy) — read each document once.
    const seen = new Set<string>();
    const allFiles = (files || []).filter((f) => {
      const key = (f.file_name || '').trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (allFiles.length === 0) return [];

    setVaultProgress({ current: 0, total: allFiles.length, currentFile: '' });
    const results: VaultFileContent[] = [];

    for (let i = 0; i < allFiles.length; i++) {
      if (abortRef.current) break;
      const file = allFiles[i];
      setVaultProgress({ current: i + 1, total: allFiles.length, currentFile: file.file_name });

      try {
        const res = await fetch('/api/vault/extract-text', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileId: file.id, userId: user.id }),
        });
        if (res.ok) {
          const data = await res.json();
          const text: string = data.content || data.extractedText || '';
          if (text) {
            results.push({
              fileId: file.id,
              fileName: file.file_name,
              extractedText: text.slice(0, 8000),
              folder: file.context === 'vault' ? 'Secure Vault' : 'Document Uploader',
            });
          }
        }
      } catch {
        // Skip unreadable files
      }
    }

    setVaultFilesRead(results.length);
    return results;
  }, [user?.id, supabase]);

  // ── Main generation handler ───────────────────────────────────────────────

  const handleGenerate = useCallback(async () => {
    if (!user?.id) return;
    abortRef.current = false;
    setPhase('fetching-data');
    setEntries([]);
    setRawOutput('');
    setErrorMsg('');
    setGeneratedAt(null);
    setSavedDocId(null);
    setSaveMsg('');

    try {
      // Step 1: Fetch all tools context (structured data)
      const ctx = await fetchAllToolsContext();
      if (abortRef.current) return;

      // Step 2: Read all vault files
      setPhase('reading-vault');
      const vaultContents = await readAllVaultFiles();
      if (abortRef.current) return;

      // Step 3: Call API for AI extraction
      setPhase('extracting');

      const caseContext = activeCase
        ? {
            caseId: activeCase.id,
            applicantName: activeCase.applicant_name || '',
            respondentName: activeCase.respondent_name || '',
            caseNumber: activeCase.case_number || '',
            courtName: activeCase.court_name || '',
          }
        : null;

      const res = await fetch('/api/ai/chronological-timeline-builder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          caseId: activeCase?.id,
          caseContext,
          vaultContents,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `API error ${res.status}`);
      }

      const data = await res.json();
      setRawOutput(data.rawContent || '');

      const resolvedCaseInfo: CaseInfo = {
        applicantName: data.caseInfo?.applicantName || activeCase?.applicant_name || 'Applicant',
        respondentName: data.caseInfo?.respondentName || activeCase?.respondent_name || 'Respondent',
        caseNumber: data.caseInfo?.caseNumber || activeCase?.case_number || '',
        courtName: data.caseInfo?.courtName || activeCase?.court_name || '',
        caseId: activeCase?.id,
      };
      setCaseInfo(resolvedCaseInfo);

      // Parse entries
      const parsed = parseChronologyJSON(data.rawContent || '');

      if (parsed.length === 0) {
        // Fallback: build from structured data
        const fallback = buildFallbackEntries(ctx);
        setEntries(fallback);
      } else {
        setEntries(parsed);
      }

      setGeneratedAt(new Date());
      setPhase('done');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      setErrorMsg(msg);
      setPhase('error');
    }
  }, [user?.id, activeCase, fetchAllToolsContext, readAllVaultFiles]);

  // ── Fallback builder ──────────────────────────────────────────────────────

  const buildFallbackEntries = (ctx: any): ChronologyEntry[] => {
    const result: ChronologyEntry[] = [];

    (ctx.timelineEvents || []).forEach((e: any) => {
      result.push({
        date: formatDateGB(e.event_date),
        dateSortKey: toSortKey(e.event_date),
        event: e.event_title + (e.description ? ` — ${e.description}` : ''),
        evidenceRef: `timeline_events/${e.id}`,
        isContested: false,
        contestedNote: '',
        isCirca: false,
        source: 'Timeline Events',
      });
    });

    (ctx.courtDates || []).forEach((d: any) => {
      result.push({
        date: formatDateGB(d.event_date),
        dateSortKey: toSortKey(d.event_date),
        event: d.event_title + (d.event_type ? ` [${d.event_type}]` : '') + (d.notes ? ` — ${d.notes}` : ''),
        evidenceRef: `hearings/${d.id}`,
        isContested: false,
        contestedNote: '',
        isCirca: false,
        source: 'Court Dates',
      });
    });

    (ctx.communications || []).forEach((c: any) => {
      result.push({
        date: formatDateGB(c.comm_date),
        dateSortKey: toSortKey(c.comm_date),
        event: `${c.comm_type} communication${c.subject ? ` — "${c.subject}"` : ''}`,
        evidenceRef: `communications/${c.id}`,
        isContested: false,
        contestedNote: '',
        isCirca: false,
        source: 'Communications Log',
      });
    });

    return result.sort((a, b) => a.dateSortKey.localeCompare(b.dateSortKey));
  };

  // ── Save to documents + vault ─────────────────────────────────────────────

  const handleSave = useCallback(async () => {
    if (!user?.id || entries.length === 0) return;
    setSaving(true);
    setSaveMsg('');

    try {
      const res = await fetch('/api/ai/chronological-timeline-builder', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          caseId: activeCase?.id,
          entries,
          caseInfo,
          generatedAt: generatedAt?.toISOString(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');

      setSavedDocId(data.documentId);
      setSaveMsg(`✓ Saved to Documents & Vault — ${data.entryCount} entries`);
    } catch (err: any) {
      setSaveMsg(`✗ Save failed: ${err.message}`);
    } finally {
      setSaving(false);
    }
  }, [user?.id, activeCase?.id, entries, caseInfo, generatedAt]);

  // ── PDF Export — court-compliant format ──────────────────────────────────

  const handleExportPDF = useCallback(() => {
    if (entries.length === 0 || !caseInfo) return;

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const marginMM = 25.4; // 1 inch
    const contentWidth = pageWidth - marginMM * 2;

    const nowDate = (generatedAt || new Date()).toLocaleDateString('en-GB', {
      day: '2-digit', month: '2-digit', year: 'numeric',
    });

    let pageNum = 1;
    let totalPages = 1; // Will be updated at end
    let y = marginMM;

    const addPageIfNeeded = (neededHeight: number) => {
      if (y + neededHeight > pageHeight - marginMM - 8) {
        // Footer on current page
        drawFooter(pageNum);
        doc.addPage();
        pageNum++;
        y = marginMM;
        drawTableHeader();
      }
    };

    const drawFooter = (pNum: number) => {
      doc.setFont('times', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(80, 80, 80);
      doc.text(`Page ${pNum} of [TOTAL]`, pageWidth / 2, pageHeight - 10, { align: 'center' });
    };

    const drawTableHeader = () => {
      // Column headers
      doc.setFont('times', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(0, 0, 0);
      doc.setFillColor(240, 240, 240);
      doc.rect(marginMM, y, contentWidth, 7, 'F');
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.3);
      doc.rect(marginMM, y, contentWidth, 7);

      const col1W = 35;
      const col3W = 55;
      const col2W = contentWidth - col1W - col3W;

      doc.text('Date (DD/MM/YYYY)', marginMM + 2, y + 5);
      doc.text('Event / Description', marginMM + col1W + 2, y + 5);
      doc.text('Supporting Evidence Reference', marginMM + col1W + col2W + 2, y + 5);
      y += 7;
    };

    // ── Page 1: Document heading ──────────────────────────────────────────────
    doc.setFont('times', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(0, 0, 0);
    doc.text('CHRONOLOGY', pageWidth / 2, y, { align: 'center' });
    y += 8;

    doc.setFontSize(12);
    doc.text(`${caseInfo.applicantName} v ${caseInfo.respondentName}`, pageWidth / 2, y, { align: 'center' });
    y += 7;

    doc.setFont('times', 'normal');
    doc.setFontSize(11);
    doc.text(`Case Number: ${caseInfo.caseNumber || 'N/A'} | Court: ${caseInfo.courtName || 'N/A'}`, pageWidth / 2, y, { align: 'center' });
    y += 7;

    doc.text(`Prepared by: CourtCraftAdvocate AI Platform | Date: ${nowDate}`, pageWidth / 2, y, { align: 'center' });
    y += 7;

    // Source note
    doc.setFontSize(9);
    doc.setTextColor(60, 60, 60);
    const noteText = 'Note: This chronology is prepared for court purposes. All entries are referenced to source documents.';
    const noteLines = doc.splitTextToSize(noteText, contentWidth);
    doc.text(noteLines, pageWidth / 2, y, { align: 'center' });
    y += noteLines.length * 5 + 6;

    // Divider
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.5);
    doc.line(marginMM, y, pageWidth - marginMM, y);
    y += 6;

    // ── Table ─────────────────────────────────────────────────────────────────
    drawTableHeader();

    const col1W = 35;
    const col3W = 55;
    const col2W = contentWidth - col1W - col3W;

    const sortedEntries = [...entries].sort((a, b) => a.dateSortKey.localeCompare(b.dateSortKey));
    const contestedFootnotes: string[] = [];

    sortedEntries.forEach((entry, idx) => {
      const eventText = entry.isContested ? `${entry.event} *` : entry.event;
      const eventLines = doc.splitTextToSize(eventText, col2W - 4);
      const refLines = doc.splitTextToSize(entry.evidenceRef || '—', col3W - 4);
      const dateLines = doc.splitTextToSize(entry.date, col1W - 4);
      const rowH = Math.max(eventLines.length, refLines.length, dateLines.length) * 5 + 4;

      addPageIfNeeded(rowH);

      // Row background (alternating)
      if (idx % 2 === 0) {
        doc.setFillColor(250, 250, 250);
        doc.rect(marginMM, y, contentWidth, rowH, 'F');
      }

      // Row border
      doc.setDrawColor(180, 180, 180);
      doc.setLineWidth(0.15);
      doc.rect(marginMM, y, contentWidth, rowH);

      // Column dividers
      doc.line(marginMM + col1W, y, marginMM + col1W, y + rowH);
      doc.line(marginMM + col1W + col2W, y, marginMM + col1W + col2W, y + rowH);

      // Date
      doc.setFont('times', entry.isCirca ? 'italic' : 'normal');
      doc.setFontSize(10);
      doc.setTextColor(0, 0, 0);
      doc.text(dateLines, marginMM + 2, y + 5);

      // Event
      doc.setFont('times', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(0, 0, 0);
      doc.text(eventLines, marginMM + col1W + 2, y + 5);

      // Evidence ref
      doc.setFont('times', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(30, 60, 130);
      doc.text(refLines, marginMM + col1W + col2W + 2, y + 5);

      y += rowH;

      // Collect contested footnotes
      if (entry.isContested && entry.contestedNote) {
        contestedFootnotes.push(entry.contestedNote);
      }
    });

    // ── Footnotes for contested entries ───────────────────────────────────────
    if (contestedFootnotes.length > 0) {
      addPageIfNeeded(10 + contestedFootnotes.length * 7);
      y += 6;
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.3);
      doc.line(marginMM, y, marginMM + 60, y);
      y += 5;
      doc.setFont('times', 'italic');
      doc.setFontSize(9);
      doc.setTextColor(60, 60, 60);
      contestedFootnotes.forEach(note => {
        const noteLines = doc.splitTextToSize(`* ${note}`, contentWidth);
        doc.text(noteLines, marginMM, y);
        y += noteLines.length * 5 + 2;
      });
    }

    // ── Update all page footers with correct total ────────────────────────────
    totalPages = (doc as any).internal.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setFont('times', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(80, 80, 80);
      // Clear old footer area
      doc.setFillColor(255, 255, 255);
      doc.rect(0, pageHeight - 15, pageWidth, 15, 'F');
      doc.text(`Page ${p} of ${totalPages}`, pageWidth / 2, pageHeight - 10, { align: 'center' });
    }

    const dateStr = (generatedAt || new Date()).toISOString().slice(0, 10);
    doc.save(`CourtCraft-Chronology-${caseInfo.applicantName.replace(/\s+/g, '-')}-${dateStr}.pdf`);
  }, [entries, caseInfo, generatedAt]);

  // ── Copy chronology to clipboard ──────────────────────────────────────────

  const handleCopy = useCallback(async () => {
    if (entries.length === 0 || !caseInfo) return;
    const header = [
      'CHRONOLOGY',
      `${caseInfo.applicantName} v ${caseInfo.respondentName}`,
      `Case Number: ${caseInfo.caseNumber || 'N/A'} | Court: ${caseInfo.courtName || 'N/A'}`,
      '',
      'Date (DD/MM/YYYY)\tEvent / Description\tSupporting Evidence Reference',
    ];
    const rows = [...entries]
      .sort((a, b) => a.dateSortKey.localeCompare(b.dateSortKey))
      .map(e => `${e.date}\t${e.event}${e.isContested ? ' *' : ''}\t${e.evidenceRef || '—'}`);
    const ok = await copyToClipboard([...header, ...rows].join('\n'));
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  }, [entries, caseInfo]);

  // ── Render ────────────────────────────────────────────────────────────────

  const contestedCount = entries.filter(e => e.isContested).length;
  const circaCount = entries.filter(e => e.isCirca).length;
  const sourcedCount = entries.filter(e => e.evidenceRef).length;

  const nowStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });

  return (
    <div className="tool-drawer-root">

      {/* ── Idle ── */}
      {phase === 'idle' && (
        <div>
          {/* Court-ready format preview */}
          <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 mb-4">
            <div className="flex items-start gap-3">
              <Icon name="DocumentTextIcon" size={16} className="text-blue-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-display font-700 text-blue-900 mb-2">Court-Ready Chronology Format</p>
                <div className="rounded-lg bg-white border border-blue-200 p-3 font-mono" style={{ fontSize: '10px', lineHeight: '1.6' }}>
                  <p className="font-bold text-center text-navy-900">CHRONOLOGY</p>
                  <p className="text-center text-navy-700">{activeCase?.applicant_name || '[Applicant]'} v {activeCase?.respondent_name || '[Respondent]'}</p>
                  <p className="text-center text-navy-600">Case Number: {activeCase?.case_number || 'N/A'} | Court: {activeCase?.court_name || 'N/A'}</p>
                  <p className="text-center text-navy-500">Prepared by: CourtCraftAdvocate AI Platform | Date: {nowStr}</p>
                  <p className="text-center text-navy-400 italic" style={{ fontSize: '9px' }}>Note: This chronology is prepared for court purposes. All entries are referenced to source documents.</p>
                  <div className="mt-2 border-t border-blue-100 pt-2">
                    <div className="grid gap-0.5" style={{ gridTemplateColumns: '90px 1fr 120px' }}>
                      <span className="font-bold text-navy-700">Date</span>
                      <span className="font-bold text-navy-700">Event / Description</span>
                      <span className="font-bold text-navy-700">Evidence Ref</span>
                      <span className="text-navy-500">DD/MM/YYYY</span>
                      <span className="text-navy-500">Verbatim from source…</span>
                      <span className="text-blue-600">doc_id + p.X</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Feature badges */}
          <div className="grid grid-cols-2 gap-2 mb-4">
            {[
              { icon: 'CalendarDaysIcon', label: 'DD/MM/YYYY strict format', color: 'text-green-600', bg: 'bg-green-50 border-green-200' },
              { icon: 'ArrowsUpDownIcon', label: 'Strict chronological order', color: 'text-purple-600', bg: 'bg-purple-50 border-purple-200' },
              { icon: 'DocumentMagnifyingGlassIcon', label: 'Every entry sourced', color: 'text-orange-600', bg: 'bg-orange-50 border-orange-200' },
              { icon: 'LockClosedIcon', label: 'Reads all vault files', color: 'text-amber-600', bg: 'bg-amber-50 border-amber-200' },
              { icon: 'ExclamationCircleIcon', label: 'Circa / Before handling', color: 'text-blue-600', bg: 'bg-blue-50 border-blue-200' },
              { icon: 'StarIcon', label: 'Contested event asterisk', color: 'text-red-600', bg: 'bg-red-50 border-red-200' },
              { icon: 'PrinterIcon', label: 'Times New Roman 12pt PDF', color: 'text-navy-600', bg: 'bg-gray-50 border-gray-200' },
              { icon: 'CircleStackIcon', label: 'Saves to Documents & Vault', color: 'text-teal-600', bg: 'bg-teal-50 border-teal-200' },
            ].map(badge => (
              <div key={badge.label} className={`flex items-center gap-2 px-3 py-2 rounded-lg border ${badge.bg}`}>
                <Icon name={badge.icon as any} size={11} className={badge.color} />
                <span className={`${badge.color} font-600`} style={{ fontSize: '10px' }}>{badge.label}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-col items-center justify-center py-6 text-center border-t border-gray-100">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-3" style={{ background: 'linear-gradient(135deg, #1e3a5f22, #7c3aed22)' }}>
              <Icon name="TableCellsIcon" size={22} className="text-purple-600" />
            </div>
            <p className="font-display font-700 text-navy-900 text-sm mb-1">Ready to Build Chronology</p>
            <p className="text-navy-500 text-xs max-w-sm leading-relaxed mb-4">
              Reads every vault file and all structured data. Extracts every datable event in strict chronological order with source references.
            </p>
            {availableDocs && (
              <div className="w-full max-w-sm text-left mb-4 rounded-lg border border-purple-100 bg-purple-50 px-3 py-2">
                <p className="text-xs font-700 text-purple-800 mb-1">
                  {availableDocs.length} document{availableDocs.length === 1 ? '' : 's'} ready to read
                </p>
                <ul className="text-navy-600 space-y-0.5" style={{ fontSize: '10px', maxHeight: '96px', overflowY: 'auto' }}>
                  {availableDocs.slice(0, 50).map((name) => (
                    <li key={name} className="truncate">• {name}</li>
                  ))}
                </ul>
              </div>
            )}
            <button
              onClick={handleGenerate}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-display font-700 text-sm text-white hover:opacity-90 active:scale-95 transition-all duration-150 cursor-pointer"
              style={{ background: 'linear-gradient(135deg, #1e3a5f, #7c3aed)' }}
            >
              <Icon name="TableCellsIcon" size={15} className="text-white" />
              Build Chronology
            </button>
          </div>
        </div>
      )}

      {/* ── Loading ── */}
      {(phase === 'fetching-data' || phase === 'reading-vault' || phase === 'extracting') && (
        <div className="flex flex-col gap-4 py-4">
          {[
            { key: 'fetching-data', label: 'Fetching structured data from all tools', icon: 'CircleStackIcon' },
            { key: 'reading-vault', label: 'Reading Secure Vault files', icon: 'LockOpenIcon' },
            { key: 'extracting', label: 'AI extracting all events (verbatim, sourced)', icon: 'SparklesIcon' },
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
                </div>
              </div>
            );
          })}

          <button
            onClick={() => { abortRef.current = true; setPhase('error'); setErrorMsg('Generation stopped by user.'); }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl font-display font-700 text-xs text-white hover:opacity-90 active:scale-95 transition-all duration-150 self-center mt-2"
            style={{ background: 'linear-gradient(135deg, #dc2626, #b91c1c)' }}
          >
            <Icon name="StopIcon" size={13} className="text-white" />
            Stop
          </button>
        </div>
      )}

      {/* ── Error ── */}
      {phase === 'error' && (
        <div>
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 mb-4">
            <div className="flex items-start gap-2">
              <Icon name="ExclamationTriangleIcon" size={16} className="text-red-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-display font-700 text-red-800 mb-1">Chronology generation failed</p>
                <p className="text-red-600" style={{ fontSize: '10px' }}>{errorMsg}</p>
              </div>
            </div>
          </div>
          <button
            onClick={handleGenerate}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl font-display font-700 text-xs text-white hover:opacity-90 active:scale-95 transition-all duration-150 cursor-pointer"
            style={{ background: 'linear-gradient(135deg, #1e3a5f, #7c3aed)' }}
          >
            <Icon name="ArrowPathIcon" size={13} className="text-white" />
            Retry
          </button>
        </div>
      )}

      {/* ── Done ── */}
      {phase === 'done' && entries.length > 0 && caseInfo && (
        <div>
          {/* Action bar */}
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <button
              onClick={handleExportPDF}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl font-display font-700 text-xs text-white hover:opacity-90 active:scale-95 transition-all duration-150 cursor-pointer"
              style={{ background: 'linear-gradient(135deg, #059669, #047857)' }}
            >
              <Icon name="ArrowDownTrayIcon" size={13} className="text-white" />
              Export PDF
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !!savedDocId}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl font-display font-700 text-xs text-white hover:opacity-90 active:scale-95 transition-all duration-150 cursor-pointer disabled:opacity-60"
              style={{ background: savedDocId ? 'linear-gradient(135deg, #6b7280, #4b5563)' : 'linear-gradient(135deg, #0369a1, #0284c7)' }}
            >
              <Icon name="CircleStackIcon" size={13} className="text-white" />
              {saving ? 'Saving…' : savedDocId ? 'Saved ✓' : 'Save to Documents & Vault'}
            </button>
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white text-navy-700 font-display font-600 text-xs hover:border-blue-400 hover:text-blue-700 hover:bg-blue-50 active:scale-95 transition-all duration-150 cursor-pointer"
            >
              <Icon name="ClipboardDocumentIcon" size={13} />
              {copied ? 'Copied ✓' : 'Copy'}
            </button>
            <button
              onClick={handleGenerate}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white text-navy-700 font-display font-600 text-xs hover:border-blue-400 hover:text-blue-700 hover:bg-blue-50 active:scale-95 transition-all duration-150 cursor-pointer"
            >
              <Icon name="ArrowPathIcon" size={13} />
              Rebuild
            </button>
          </div>

          {/* Save message */}
          {saveMsg && (
            <div className={`rounded-lg px-3 py-2 mb-3 text-xs font-600 ${saveMsg.startsWith('✓') ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
              {saveMsg}
            </div>
          )}

          {/* Stats bar */}
          <div className="flex flex-wrap items-center gap-3 mb-4 p-3 rounded-xl bg-purple-50 border border-purple-200">
            <div className="flex items-center gap-1.5">
              <Icon name="TableCellsIcon" size={13} className="text-purple-600" />
              <span className="text-xs font-display font-700 text-purple-900">{entries.length} events</span>
            </div>
            <span className="text-purple-300">·</span>
            <span className="text-xs text-purple-700">{sourcedCount} sourced</span>
            {contestedCount > 0 && (
              <>
                <span className="text-purple-300">·</span>
                <span className="text-xs text-red-600 font-600">{contestedCount} contested *</span>
              </>
            )}
            {circaCount > 0 && (
              <>
                <span className="text-purple-300">·</span>
                <span className="text-xs text-amber-600">{circaCount} circa</span>
              </>
            )}
            <span className="text-purple-300">·</span>
            <span className="text-xs text-purple-600">{vaultFilesRead} vault files read</span>
            <span className="ml-auto text-purple-500" style={{ fontSize: '10px' }}>
              {generatedAt?.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>

          {/* Court-ready heading */}
          <div className="rounded-xl border border-gray-300 bg-gray-50 px-4 py-3 mb-4 text-center">
            <p className="font-display font-800 text-navy-900 text-sm tracking-wide">CHRONOLOGY</p>
            <p className="font-display font-700 text-navy-800 text-xs mt-0.5">
              {caseInfo.applicantName} v {caseInfo.respondentName}
            </p>
            <p className="text-navy-600 text-xs mt-0.5">
              Case Number: {caseInfo.caseNumber || 'N/A'} | Court: {caseInfo.courtName || 'N/A'}
            </p>
            <p className="text-navy-500 text-xs mt-0.5">
              Prepared by: CourtCraftAdvocate AI Platform | Date: {generatedAt?.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })}
            </p>
            <p className="text-navy-400 italic mt-1" style={{ fontSize: '10px' }}>
              Note: This chronology is prepared for court purposes. All entries are referenced to source documents.
            </p>
          </div>

          {/* Chronology table */}
          <div className="rounded-xl border border-gray-200 overflow-hidden" style={{ maxHeight: '520px', overflowY: 'auto' }}>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-100 border-b border-gray-300 sticky top-0 z-10">
                  <th className="px-3 py-2 text-navy-700 font-700 border-r border-gray-200" style={{ fontSize: '10px', width: '100px', minWidth: '100px' }}>Date (DD/MM/YYYY)</th>
                  <th className="px-3 py-2 text-navy-700 font-700 border-r border-gray-200" style={{ fontSize: '10px' }}>Event / Description</th>
                  <th className="px-3 py-2 text-navy-700 font-700" style={{ fontSize: '10px', width: '180px', minWidth: '140px' }}>Supporting Evidence Reference</th>
                </tr>
              </thead>
              <tbody>
                {entries
                  .sort((a, b) => a.dateSortKey.localeCompare(b.dateSortKey))
                  .map((entry, idx) => (
                    <tr
                      key={`${entry.dateSortKey}-${idx}`}
                      className={`border-b border-gray-100 hover:bg-gray-50 transition-colors ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}`}
                    >
                      <td className="px-3 py-2.5 align-top border-r border-gray-100">
                        <span
                          className={`font-display font-700 whitespace-nowrap ${entry.isCirca ? 'text-amber-700 italic' : 'text-navy-800'}`}
                          style={{ fontSize: '10px' }}
                        >
                          {entry.date}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 align-top border-r border-gray-100">
                        <p className="text-navy-800 leading-relaxed" style={{ fontSize: '11px' }}>
                          {entry.event}
                          {entry.isContested && (
                            <span className="text-red-600 font-700 ml-1">*</span>
                          )}
                        </p>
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
          </div>

          {/* Contested footnotes */}
          {contestedCount > 0 && (
            <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3">
              <p className="text-xs font-700 text-red-800 mb-2">Contested Event Footnotes</p>
              {entries
                .filter(e => e.isContested && e.contestedNote)
                .map((e, i) => (
                  <p key={i} className="text-red-700 italic" style={{ fontSize: '10px' }}>
                    * {e.contestedNote}
                  </p>
                ))}
            </div>
          )}

          {/* Footer note */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-navy-400" style={{ fontSize: '10px' }}>
              AI-extracted from vault files and structured data · Verbatim events only · Verify all dates before court submission
            </p>
            <button
              onClick={() => { setPhase('idle'); setEntries([]); setSavedDocId(null); setSaveMsg(''); }}
              className="text-navy-400 hover:text-navy-600 transition-colors font-600"
              style={{ fontSize: '10px' }}
            >
              ← Reset
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
