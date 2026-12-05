'use client';

import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import Icon from '@/components/ui/AppIcon';
import toast from 'react-hot-toast';
import { createClient } from '@/lib/supabase/client';
import CaseIdBadge from '@/app/dashboard/components/CaseIdBadge';

interface VaultFile {
  id: string;
  case_id?: string | null;
  file_name: string;
  mime_type?: string;
  storage_path?: string;
  context?: string;
  doc_type?: string;
  upload_date?: string;
}

interface InvestigationResult {
  report: string;
  reportId: string | null;
  investigatedAt: string;
  sourceDocId: string | null;
  pushedTo: string[];
  docName?: string;
}

interface PastReport {
  id: string;
  case_id: string | null;
  source_file_id: string | null;
  doc_name: string;
  source_doc_name: string | null;
  pushed_to: string[];
  investigated_at: string | null;
  created_at: string;
}

interface DocumentInvestigatorProps {
  secureFiles: VaultFile[];
  userId: string;
  caseContext?: { caseTitle?: string; caseNumber?: string; caseType?: string } | null;
  onFilesChanged?: () => void;
}

const INLINE_UPLOAD_ACCEPT =
  '.pdf,.txt,.csv,.json,.rtf,.doc,.docx,.xls,.xlsx,.odt,.jpg,.jpeg,.png,.gif,.webp';
const INLINE_UPLOAD_MAX_BYTES = 25 * 1024 * 1024;

type ViewMode = 'select' | 'loading' | 'report' | 'history';

const DOCUMENT_TYPE_BADGES: Record<string, { label: string; color: string; bg: string }> = {
  court_order: { label: 'Court Order', color: '#dc2626', bg: 'rgba(220,38,38,0.08)' },
  witness_statement: { label: 'Witness Statement', color: '#2563eb', bg: 'rgba(37,99,235,0.08)' },
  form_e: { label: 'Form E', color: '#7c3aed', bg: 'rgba(124,58,237,0.08)' },
  position_statement: { label: 'Position Statement', color: '#059669', bg: 'rgba(5,150,105,0.08)' },
  other: { label: 'Document', color: '#6b7280', bg: 'rgba(107,114,128,0.08)' },
};

export default function DocumentInvestigator({
  secureFiles,
  userId,
  caseContext,
  onFilesChanged,
}: DocumentInvestigatorProps) {
  const [selectedFileId, setSelectedFileId] = useState<string>('');
  const [viewMode, setViewMode] = useState<ViewMode>('select');
  const [investigationResult, setInvestigationResult] = useState<InvestigationResult | null>(null);
  const [pastReports, setPastReports] = useState<PastReport[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [openingReportId, setOpeningReportId] = useState<string | null>(null);
  const [inlineUploading, setInlineUploading] = useState(false);
  const inlineFileInputRef = useRef<HTMLInputElement>(null);
  const reportRef = useRef<HTMLDivElement>(null);

  const readableFiles = secureFiles.filter((f) => {
    const mt = f.mime_type || '';
    return (
      mt.startsWith('image/') ||
      mt === 'application/pdf'|| mt.startsWith('text/') ||
      mt === 'application/json' ||
      mt === 'application/rtf' ||
      mt === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      mt === 'application/msword' ||
      mt === 'application/vnd.oasis.opendocument.text' ||
      mt === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
      mt === 'application/vnd.ms-excel' ||
      mt === 'application/vnd.oasis.opendocument.spreadsheet'
    );
  });

  const handleInlineUpload = useCallback(
    async (file: File) => {
      if (!userId) return;
      if (file.size > INLINE_UPLOAD_MAX_BYTES) {
        toast.error(`File too large. Max ${INLINE_UPLOAD_MAX_BYTES / (1024 * 1024)} MB.`);
        return;
      }
      setInlineUploading(true);
      try {
        const supabase = createClient();
        const sanitised = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_+/g, '_');
        const path = `${userId}/${Date.now()}_${sanitised}`;
        const { error: storageErr } = await supabase.storage
          .from('case-files')
          .upload(path, file, { upsert: false, contentType: file.type || 'application/octet-stream' });
        if (storageErr) throw new Error(storageErr.message);

        const { error: insErr } = await supabase.from('file_uploads').insert({
          user_id: userId,
          file_name: file.name,
          mime_type: file.type || null,
          file_size: file.size,
          category: 'Evidence',
          description: null,
          storage_path: path,
          context: 'vault',
        });
        if (insErr) throw new Error(insErr.message);

        toast.success(`Uploaded ${file.name}`);
        onFilesChanged?.();
      } catch (err: any) {
        toast.error(`Upload failed: ${err?.message || 'Unknown error'}`);
      } finally {
        setInlineUploading(false);
        if (inlineFileInputRef.current) inlineFileInputRef.current.value = '';
      }
    },
    [userId, onFilesChanged]
  );

  const loadHistory = useCallback(async () => {
    if (!userId) return;
    setLoadingHistory(true);
    try {
      const params = new URLSearchParams({ userId });
      const res = await fetch(`/api/ai/document-investigator?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setPastReports(data.reports || []);
      }
    } catch {
      // Non-blocking
    } finally {
      setLoadingHistory(false);
    }
  }, [userId]);

  // Load saved reports on mount so already-analysed documents are flagged in the
  // selection list (the user can re-open a report instead of re-investigating).
  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  // Latest saved report per source document — powers the "Analysed" badge and
  // the one-click "View report" shortcut in the selection list.
  const latestReportByFile = React.useMemo(() => {
    const map = new Map<string, PastReport>();
    for (const r of pastReports) {
      if (!r.source_file_id) continue;
      if (!map.has(r.source_file_id)) map.set(r.source_file_id, r);
    }
    return map;
  }, [pastReports]);

  // Open a previously-saved report (full text) without re-running analysis.
  const openSavedReport = useCallback(
    async (reportId: string) => {
      if (!userId) return;
      setOpeningReportId(reportId);
      try {
        const params = new URLSearchParams({ userId, reportId });
        const res = await fetch(`/api/ai/document-investigator?${params.toString()}`);
        if (!res.ok) throw new Error('Could not load saved report');
        const data = await res.json();
        const r = data.report;
        if (!r?.report_content) throw new Error('Saved report is empty');
        const investigatedAt = r.investigated_at || r.created_at;
        setInvestigationResult({
          report: r.report_content,
          reportId: r.id,
          investigatedAt: investigatedAt
            ? new Date(investigatedAt).toLocaleDateString('en-GB', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
              })
            : '',
          sourceDocId: r.source_file_id || null,
          pushedTo: r.pushed_to || [],
          docName: r.source_doc_name || r.doc_name,
        });
        setViewMode('report');
      } catch (err: any) {
        toast.error(err?.message || 'Could not open saved report');
      } finally {
        setOpeningReportId(null);
      }
    },
    [userId]
  );

  const handleInvestigate = useCallback(async () => {
    if (!selectedFileId) {
      toast.error('Please select a document to investigate');
      return;
    }

    const selectedFile = secureFiles.find((f) => f.id === selectedFileId);
    if (!selectedFile) {
      toast.error('Selected file not found');
      return;
    }

    setViewMode('loading');

    // Reads a fetch Response as JSON, but degrades gracefully when the server
    // returns an HTML error/timeout page (e.g. a 504 gateway page). Without this
    // the raw "Unexpected token '<', "<!DOCTYPE"… is not valid JSON" leaked to
    // the user with no indication of what actually went wrong.
    const parseJsonSafe = async (res: Response): Promise<any> => {
      const text = await res.text();
      try {
        return JSON.parse(text);
      } catch {
        const looksLikeHtml = /^\s*<(?:!doctype|html)/i.test(text);
        throw new Error(
          looksLikeHtml
            ? 'The analysis took too long and the server timed out before the report was ready. Please try again — large documents can take a minute. If it keeps failing, try a smaller document.'
            : `Unexpected response from the server (status ${res.status}).`
        );
      }
    };

    try {
      // Step 1: Extract document text via vault extract-text API
      const extractRes = await fetch('/api/vault/extract-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileId: selectedFileId, userId }),
      });

      if (!extractRes.ok) {
        const extractErr = await parseJsonSafe(extractRes).catch((e) => ({ error: e.message }));
        throw new Error(
          extractErr?.error
            ? `Could not read document: ${extractErr.error}`
            : 'Failed to extract document content'
        );
      }

      const extractData = await parseJsonSafe(extractRes);
      if (!extractData?.content) {
        throw new Error('No content could be extracted from this document');
      }

      // Step 2: Build vault document list for cross-reference mapping
      const allVaultDocuments = readableFiles.map((f) => ({
        id: f.id,
        file_name: f.file_name,
        doc_type: f.doc_type || null,
        upload_date: f.upload_date || null,
      }));

      // Step 3: Start the investigation job. The analysis runs in the
      // background (Netlify Background Function in prod / inline on the preview
      // server) so it isn't killed by the ~30s serverless timeout.
      const startRes = await fetch('/api/ai/document-investigator', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentContent: extractData.content,
          documentName: selectedFile.file_name,
          documentId: selectedFileId,
          caseId: selectedFile.case_id || null,
          userId,
          allVaultDocuments,
        }),
      });

      if (!startRes.ok) {
        const errData = await parseJsonSafe(startRes).catch((e) => ({ error: e.message }));
        throw new Error(errData?.error || 'Could not start the investigation');
      }

      const startData = await parseJsonSafe(startRes);
      const jobId: string | undefined = startData?.jobId;
      if (!jobId) throw new Error('Could not start the investigation (no job id)');

      // Step 4: Poll the job until the report is ready. Background analysis can
      // take up to a couple of minutes for large documents.
      const POLL_INTERVAL_MS = 4000;
      const MAX_WAIT_MS = 8 * 60 * 1000; // 8 minutes
      const startedAt = Date.now();
      const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

      let finalReport: any = null;
      while (Date.now() - startedAt < MAX_WAIT_MS) {
        await sleep(POLL_INTERVAL_MS);
        let pollData: any;
        try {
          const pollRes = await fetch(
            `/api/ai/document-investigator?userId=${encodeURIComponent(userId)}&reportId=${encodeURIComponent(jobId)}`
          );
          if (!pollRes.ok) continue; // transient — keep polling
          pollData = await pollRes.json();
        } catch {
          continue; // network blip — keep polling
        }
        const r = pollData?.report;
        if (!r) continue;
        if (r.status === 'complete') {
          finalReport = r;
          break;
        }
        if (r.status === 'error') {
          throw new Error(r.error_message || 'The analysis failed. Please try again.');
        }
        // status === 'processing' → keep waiting
      }

      if (!finalReport) {
        throw new Error(
          'The analysis is taking longer than expected. It will keep running — check the History tab again shortly for the saved report.'
        );
      }

      setInvestigationResult({
        report: finalReport.report_content,
        reportId: finalReport.id,
        investigatedAt: finalReport.investigated_at
          ? new Date(finalReport.investigated_at).toLocaleDateString('en-GB', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
            })
          : '',
        sourceDocId: finalReport.source_file_id || null,
        pushedTo: finalReport.pushed_to || [],
        docName: selectedFile.file_name,
      });
      setViewMode('report');
      // Refresh saved history so the document is flagged as analysed.
      loadHistory();

      if (finalReport.pushed_to?.length) {
        toast.success('Investigation complete — findings pushed to Case Insights & Court Report Builder');
      } else {
        toast.success('Investigation report generated');
      }
    } catch (err: any) {
      toast.error(err.message || 'Investigation failed. Please try again.');
      setViewMode('select');
    }
  }, [selectedFileId, secureFiles, readableFiles, userId, loadHistory]);

  const handleExportPDF = useCallback(() => {
    if (!investigationResult?.report) return;

    // Build a printable HTML page and trigger browser print
    const reportContent = investigationResult.report;
    const docName = secureFiles.find((f) => f.id === selectedFileId)?.file_name || 'Document';
    const dateStr = investigationResult.investigatedAt;

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error('Pop-up blocked — please allow pop-ups to export PDF');
      return;
    }

    printWindow.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>Investigation Report — ${docName}</title>
  <style>
    body { font-family: 'Times New Roman', Times, serif; font-size: 12pt; line-height: 1.5; margin: 25mm; color: #111; }
    h1 { font-size: 14pt; font-weight: bold; }
    h2 { font-size: 13pt; font-weight: bold; border-bottom: 1px solid #ccc; padding-bottom: 4px; margin-top: 20px; }
    h3 { font-size: 12pt; font-weight: bold; }
    p { margin: 8px 0; }
    pre, code { font-family: 'Courier New', monospace; font-size: 10pt; background: #f5f5f5; padding: 4px; }
    .header-box { border: 2px solid #111; padding: 12px; margin-bottom: 20px; background: #f9f9f9; }
    .footer { position: fixed; bottom: 10mm; left: 25mm; right: 25mm; font-size: 9pt; color: #666; border-top: 1px solid #ccc; padding-top: 4px; text-align: center; }
    @page { margin: 25mm; }
    @media print { .footer { position: fixed; } }
  </style>
</head>
<body>
  <div class="header-box">
    <strong>DOCUMENT INVESTIGATION REPORT</strong><br/>
    Document: ${docName}<br/>
    Investigated: ${dateStr}<br/>
    AI analysis only — verify findings with a qualified solicitor
  </div>
  <div>${reportContent
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/^## (.*?)$/gm, '<h2>$1</h2>')
    .replace(/^### (.*?)$/gm, '<h3>$1</h3>')
    .replace(/^# (.*?)$/gm, '<h1>$1</h1>')
    .replace(/\n/g, '<br/>')}</div>
  <div class="footer">Generated by CourtCraftAdvocate AI Platform — ${dateStr} — Not legal advice — courtcraftadvocate.com</div>
</body>
</html>`);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 500);
  }, [investigationResult, secureFiles, selectedFileId]);

  const selectedFile = secureFiles.find((f) => f.id === selectedFileId);
  const mt = selectedFile?.mime_type || '';
  const fileIconName =
    mt === 'application/pdf' ?'DocumentTextIcon' : mt.startsWith('image/')
      ? 'PhotoIcon' :'DocumentIcon';

  return (
    <div className="flex flex-col gap-5">
      {/* ── Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, #1e3a5f, #7c3aed)' }}
          >
            <Icon name="DocumentMagnifyingGlassIcon" size={16} className="text-white" />
          </div>
          <div>
            <h3 className="font-display font-700 text-gray-900 text-sm tracking-tight">
              Document Investigator
            </h3>
            <p className="text-gray-400" style={{ fontSize: '10px' }}>
              Tool 9 — Prompt Block 5.3 · Read-only analysis · Frozen document rule
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {viewMode === 'report' && (
            <>
              <button
                onClick={handleExportPDF}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-600 transition-all bg-gray-50 border border-gray-200 text-gray-600 hover:bg-gray-100"
              >
                <Icon name="ArrowDownTrayIcon" size={12} />
                Export PDF
              </button>
              <button
                onClick={() => {
                  setViewMode('select');
                  setInvestigationResult(null);
                  setSelectedFileId('');
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-700 transition-all hover:opacity-90"
                style={{ background: 'linear-gradient(135deg, #1e3a5f, #7c3aed)', color: 'white' }}
              >
                <Icon name="ArrowPathIcon" size={12} className="text-white" />
                New Investigation
              </button>
            </>
          )}
          <button
            onClick={() => {
              if (viewMode !== 'history') {
                setViewMode('history');
                loadHistory();
              } else {
                setViewMode('select');
              }
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-600 transition-all"
            style={{
              background: viewMode === 'history' ? 'rgba(124,58,237,0.08)' : '#f9fafb',
              border: `1px solid ${viewMode === 'history' ? 'rgba(124,58,237,0.25)' : '#e5e7eb'}`,
              color: viewMode === 'history' ? '#7c3aed' : '#6b7280',
            }}
          >
            <Icon name="ClockIcon" size={12} />
            History
          </button>
        </div>
      </div>

      {/* ── Frozen Document Rule Notice ── */}
      <div
        className="flex items-start gap-2.5 px-4 py-3 rounded-2xl"
        style={{ background: 'rgba(30,58,95,0.04)', border: '1px solid rgba(30,58,95,0.12)' }}
      >
        <Icon name="LockClosedIcon" size={13} className="text-blue-900 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-blue-900 leading-relaxed">
          <span className="font-700">FROZEN DOCUMENT RULE:</span> Document Investigator reads and
          analyses only. It never modifies, edits, paraphrases, restructures, or changes any source
          document under any circumstance.
        </p>
      </div>

      {/* ── Document Selection View ── */}
      {(viewMode === 'select' || viewMode === 'loading') && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-700 text-gray-700 flex items-center gap-1.5">
              <Icon name="PaperClipIcon" size={12} className="text-purple-500" />
              Select Document to Investigate
            </p>
            <div className="flex items-center gap-3">
              {readableFiles.length > 0 && (
                <>
                  <input
                    ref={inlineFileInputRef}
                    type="file"
                    accept={INLINE_UPLOAD_ACCEPT}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleInlineUpload(f);
                    }}
                    disabled={inlineUploading}
                  />
                  <button
                    type="button"
                    onClick={() => inlineFileInputRef.current?.click()}
                    disabled={inlineUploading}
                    className="inline-flex items-center gap-1 text-xs font-700 text-purple-600 hover:text-purple-700 transition-colors disabled:opacity-50"
                  >
                    {inlineUploading ? (
                      <>
                        <span className="inline-block w-2.5 h-2.5 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
                        Uploading…
                      </>
                    ) : (
                      <>
                        <Icon name="ArrowUpTrayIcon" size={11} className="text-purple-600" />
                        Upload more
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          </div>

          {readableFiles.length === 0 ? (
            <div className="py-8 px-6 text-center rounded-2xl bg-gray-50 border border-dashed border-gray-200">
              <Icon name="DocumentIcon" size={24} className="text-gray-300 mx-auto mb-2" />
              <p className="text-sm font-700 text-gray-900 mb-1">No documents in vault</p>
              <p className="text-xs text-gray-400 mb-4">
                Upload a court order, witness statement, Form E, or other document to investigate
              </p>
              <input
                ref={inlineFileInputRef}
                type="file"
                accept={INLINE_UPLOAD_ACCEPT}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleInlineUpload(f);
                }}
                disabled={inlineUploading}
              />
              <button
                type="button"
                onClick={() => inlineFileInputRef.current?.click()}
                disabled={inlineUploading}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-700 text-white transition-all disabled:opacity-50"
                style={{ background: '#7c3aed' }}
              >
                {inlineUploading ? (
                  <>
                    <span className="inline-block w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Uploading…
                  </>
                ) : (
                  <>
                    <Icon name="ArrowUpTrayIcon" size={12} className="text-white" />
                    Upload a Document
                  </>
                )}
              </button>
              <p className="text-[10px] text-gray-400 mt-3">
                Accepted: PDF · DOCX · XLSX · CSV · TXT · JPG · PNG · WEBP (max 25 MB)
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-1.5 max-h-64 overflow-y-auto mb-4">
                {readableFiles.map((file) => {
                  const isSelected = selectedFileId === file.id;
                  const existingReport = latestReportByFile.get(file.id);
                  const folder = file.context?.replace('dashboard-secure/', '') || 'Vault';
                  const fileMt = file.mime_type || '';
                  const iconName =
                    fileMt === 'application/pdf' ?'DocumentTextIcon' : fileMt.startsWith('image/')
                      ? 'PhotoIcon' :'DocumentIcon';
                  return (
                    <button
                      key={file.id}
                      onClick={() => setSelectedFileId(isSelected ? '' : file.id)}
                      className="w-full flex items-center gap-3 p-3 rounded-xl transition-all text-left"
                      style={{
                        background: isSelected ? 'rgba(30,58,95,0.06)' : '#f9fafb',
                        border: `1px solid ${isSelected ? 'rgba(30,58,95,0.25)' : '#e5e7eb'}`,
                      }}
                    >
                      <div
                        className="flex-shrink-0 w-7 h-7 rounded-lg flex items-center justify-center"
                        style={{ background: isSelected ? 'rgba(30,58,95,0.1)' : '#f3f4f6' }}
                      >
                        <Icon
                          name={iconName as any}
                          size={13}
                          style={{ color: isSelected ? '#1e3a5f' : '#9ca3af' }}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p
                          className="text-xs font-600 truncate"
                          style={{ color: isSelected ? '#1e3a5f' : '#111827' }}
                        >
                          {file.file_name}
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5" style={{ flexWrap: 'wrap' }}>
                          <CaseIdBadge caseId={file.case_id} />
                          {existingReport && (
                            <span
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full font-700"
                              style={{ fontSize: '9px', background: 'rgba(5,150,105,0.1)', color: '#059669' }}
                            >
                              <Icon name="CheckCircleIcon" size={9} style={{ color: '#059669' }} />
                              Analysed
                            </span>
                          )}
                          <p className="text-gray-400 truncate" style={{ fontSize: '10px' }}>
                            {folder} · {fileMt.split('/')[1]?.toUpperCase() || 'FILE'}
                          </p>
                        </div>
                      </div>
                      {existingReport ? (
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => {
                            e.stopPropagation();
                            openSavedReport(existingReport.id);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              e.stopPropagation();
                              openSavedReport(existingReport.id);
                            }
                          }}
                          className="flex-shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-700 transition-all hover:opacity-80"
                          style={{ background: 'rgba(124,58,237,0.1)', color: '#7c3aed' }}
                        >
                          {openingReportId === existingReport.id ? (
                            <span className="inline-block w-3 h-3 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <Icon name="EyeIcon" size={11} style={{ color: '#7c3aed' }} />
                          )}
                          View report
                        </span>
                      ) : (
                        <div
                          className="flex-shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all"
                          style={{
                            borderColor: isSelected ? '#1e3a5f' : '#d1d5db',
                            background: isSelected ? '#1e3a5f' : 'transparent',
                          }}
                        >
                          {isSelected && <Icon name="CheckIcon" size={10} className="text-white" />}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Investigation types info */}
              {selectedFileId && (
                <div className="mb-4 rounded-2xl p-4" style={{ background: 'rgba(30,58,95,0.04)', border: '1px solid rgba(30,58,95,0.12)' }}>
                  <p className="text-xs font-700 text-blue-900 mb-2 flex items-center gap-1.5">
                    <Icon name="InformationCircleIcon" size={13} className="text-blue-700" />
                    Investigation will automatically apply:
                  </p>
                  <div className="grid grid-cols-1 gap-1.5">
                    {[
                      { icon: 'ScaleIcon', color: '#dc2626', label: 'Court Orders', desc: 'Order date, judge, verbatim orders, penal notice, FPR r.30.4 appeal deadline' },
                      { icon: 'UserIcon', color: '#2563eb', label: 'Witness Statements', desc: 'Author, Statement of Truth (FPR r.17.2), paragraph & page numbering compliance' },
                      { icon: 'CurrencyPoundIcon', color: '#7c3aed', label: 'Form E', desc: 'All sections, income/capital/liabilities, pension CETVs, inconsistency flags' },
                      { icon: 'DocumentMagnifyingGlassIcon', color: '#059669', label: 'All Documents', desc: 'Key dates, parties, obligations, cross-reference mapping, missing information flags' },
                    ].map((item) => (
                      <div key={item.label} className="flex items-start gap-2">
                        <div
                          className="w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 mt-0.5"
                          style={{ background: `${item.color}15` }}
                        >
                          <Icon name={item.icon as any} size={10} style={{ color: item.color }} />
                        </div>
                        <div>
                          <span className="text-xs font-700 text-gray-800">{item.label}: </span>
                          <span className="text-xs text-gray-500">{item.desc}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Investigate button */}
              {selectedFileId && viewMode !== 'loading' && (
                <button
                  onClick={handleInvestigate}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-700 transition-all hover:opacity-90"
                  style={{ background: 'linear-gradient(135deg, #1e3a5f, #7c3aed)', color: 'white' }}
                >
                  <Icon name="DocumentMagnifyingGlassIcon" size={15} className="text-white" />
                  Investigate Document
                </button>
              )}
            </>
          )}

          {/* Loading state */}
          {viewMode === 'loading' && (
            <div
              className="mt-4 flex items-center gap-3 px-4 py-4 rounded-2xl"
              style={{ background: 'rgba(30,58,95,0.06)', border: '1px solid rgba(30,58,95,0.15)' }}
            >
              <div
                className="w-5 h-5 rounded-full border-2 border-t-transparent animate-spin flex-shrink-0"
                style={{ borderColor: '#1e3a5f' }}
              />
              <div>
                <p className="text-xs font-700 text-blue-900">
                  Investigating document…
                </p>
                <p className="text-xs text-blue-700 mt-0.5">
                  Running the full analysis — this can take up to a minute or two for large
                  documents. The report is saved automatically and will also appear in History.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Investigation Report View ── */}
      {viewMode === 'report' && investigationResult && (
        <div>
          {/* Report metadata bar */}
          <div
            className="flex items-center gap-3 mb-4 px-4 py-3 rounded-2xl flex-wrap"
            style={{ background: 'rgba(30,58,95,0.06)', border: '1px solid rgba(30,58,95,0.15)' }}
          >
            <Icon name="DocumentMagnifyingGlassIcon" size={14} className="text-blue-900 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-700 text-blue-900 truncate">
                {selectedFile?.file_name || investigationResult.docName || 'Document'}
              </p>
              <p className="text-blue-700" style={{ fontSize: '10px' }}>
                Investigated: {investigationResult.investigatedAt} · doc_type: investigation_report
              </p>
            </div>
            {investigationResult.pushedTo?.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {investigationResult.pushedTo.map((tool) => (
                  <span
                    key={tool}
                    className="px-2 py-0.5 rounded-full text-white font-700"
                    style={{ fontSize: '9px', background: '#059669' }}
                  >
                    ✓ {tool === 'case_insights' ? 'Case Insights' : 'Court Report Builder'}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Report content */}
          <div
            ref={reportRef}
            className="rounded-2xl p-5 overflow-y-auto"
            style={{ maxHeight: '560px', background: '#f9fafb', border: '1px solid #e5e7eb' }}
          >
            <div className="prose prose-xs max-w-none text-xs leading-relaxed text-gray-700">
              <ReactMarkdown>{investigationResult.report}</ReactMarkdown>
            </div>
          </div>

          {/* Governing rules compliance footer */}
          <div
            className="mt-3 px-4 py-3 rounded-2xl"
            style={{ background: 'rgba(5,150,105,0.04)', border: '1px solid rgba(5,150,105,0.15)' }}
          >
            <p className="text-xs font-700 text-green-800 mb-1.5 flex items-center gap-1.5">
              <Icon name="CheckCircleIcon" size={13} className="text-green-600" />
              Prompt Block 5.3 Governing Rules Applied
            </p>
            <div className="grid grid-cols-2 gap-1">
              {[
                'Rule 1: Every finding cites source doc_id',
                'Rule 2: All content verbatim — not paraphrased',
                'Rule 3: Investigation report header applied',
                'Rule 4: Saved as investigation_report in documents table',
                'Rule 5: Findings pushed to Case Insights & Court Report Builder',
                'Frozen Document Rule: Source document not modified',
              ].map((rule) => (
                <p key={rule} className="text-xs text-green-700 flex items-start gap-1">
                  <span className="text-green-500 flex-shrink-0">✓</span>
                  {rule}
                </p>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── History View ── */}
      {viewMode === 'history' && (
        <div>
          <div className="flex items-center gap-2 mb-4">
            <Icon name="ClockIcon" size={14} className="text-purple-600" />
            <span className="text-xs font-700 text-gray-800">Past Investigation Reports</span>
            <span
              className="ml-auto px-2 py-0.5 rounded-full text-white font-700"
              style={{ fontSize: '9px', background: '#7c3aed' }}
            >
              doc_type: investigation_report
            </span>
          </div>

          {loadingHistory ? (
            <div className="flex items-center gap-2 py-6 justify-center">
              <div className="w-4 h-4 rounded-full border-2 border-purple-600 border-t-transparent animate-spin" />
              <span className="text-xs text-gray-500">Loading history…</span>
            </div>
          ) : pastReports.length === 0 ? (
            <div className="py-8 text-center rounded-2xl bg-gray-50 border border-dashed border-gray-200">
              <Icon name="DocumentIcon" size={20} className="text-gray-300 mx-auto mb-2" />
              <p className="text-xs font-700 text-gray-500">No investigation reports yet</p>
              <p className="text-xs text-gray-400 mt-1">
                Reports are saved automatically when you investigate a document
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {pastReports.map((report) => {
                const isOpening = openingReportId === report.id;
                return (
                  <button
                    key={report.id}
                    type="button"
                    onClick={() => openSavedReport(report.id)}
                    disabled={isOpening}
                    className="w-full text-left p-3 rounded-xl transition-all hover:shadow-sm disabled:opacity-60"
                    style={{ background: '#f9fafb', border: '1px solid #e5e7eb' }}
                  >
                    <div className="flex items-start gap-2">
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                        style={{ background: 'rgba(30,58,95,0.08)' }}
                      >
                        <Icon name="DocumentMagnifyingGlassIcon" size={13} className="text-blue-900" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-700 text-gray-900 truncate">
                          {report.source_doc_name || report.doc_name}
                        </p>
                        <p className="text-gray-400 mt-0.5" style={{ fontSize: '10px' }}>
                          {new Date(report.investigated_at || report.created_at).toLocaleDateString('en-GB', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                          {report.pushed_to?.length > 0 && (
                            <span className="ml-2 text-green-600">
                              ✓ Pushed to {report.pushed_to.join(', ')}
                            </span>
                          )}
                        </p>
                      </div>
                      <span
                        className="px-2 py-0.5 rounded-full font-700 flex-shrink-0 inline-flex items-center gap-1"
                        style={{ fontSize: '9px', background: 'rgba(124,58,237,0.1)', color: '#7c3aed' }}
                      >
                        {isOpening ? (
                          <>
                            <span className="inline-block w-2.5 h-2.5 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
                            Opening…
                          </>
                        ) : (
                          <>
                            <Icon name="EyeIcon" size={10} style={{ color: '#7c3aed' }} />
                            View report
                          </>
                        )}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
