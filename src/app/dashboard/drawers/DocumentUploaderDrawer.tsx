'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { createClient, getSafeUser } from '@/lib/supabase/client';
import { formatDateShort } from '@/lib/dateUtils';
import { useDashboardIntegration } from '@/contexts/DashboardIntegrationContext';
import { useDrawer } from '../contexts/DrawerContext';
import { useActiveCase } from '@/contexts/ActiveCaseContext';
import CaseIdBadge from '../components/CaseIdBadge';
import { DOCUMENT_TAXONOMY, type DocumentTaxonomyType } from '@/lib/documentUploadFlow';
import type { UploadConfirmation } from '@/lib/documentUploadFlow';

interface ProcessedDocument {
  id: string;
  case_id: string | null;
  file_name: string;
  file_size: number | null;
  mime_type: string | null;
  category: string | null;
  description: string | null;
  ai_summary: string | null;
  ai_document_type: string | null;
  ai_key_facts: string[] | null;
  ai_parties: string[] | null;
  ai_dates: string[] | null;
  ai_legal_significance: string | null;
  ai_processed_at: string | null;
  storage_path: string | null;
  created_at: string;
  pushed_to?: string[] | null;
  last_pushed_at?: string | null;
}

interface PushTarget {
  id: string;
  label: string;
  drawerId: string;
  icon: string;
  description: string;
}

// ─── Prompt Block 4.1 — Accepted file types ─────────────────────────────────
// PDF, DOCX, DOC, JPG, PNG, TIFF, XLSX
const ACCEPTED_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/jpeg',
  'image/png',
  'image/tiff',
  'image/tif',
  'text/plain',
  'text/csv',
];

const ACCEPT_STRING = '.pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.tif,.tiff,.txt,.csv';

// ─── Prompt Block 4.1 — Full RAG taxonomy as category options ────────────────
const CATEGORIES: DocumentTaxonomyType[] = [...DOCUMENT_TAXONOMY];

// Map document types/categories to applicable push targets
function getPushTargets(doc: ProcessedDocument): PushTarget[] {
  const targets: PushTarget[] = [];
  const docType = (doc.ai_document_type || '').toLowerCase();
  const category = (doc.category || '').toLowerCase();
  const combined = `${docType} ${category}`;

  if (combined.includes('court order') || combined.includes('non-molestation') || combined.includes('occupation order')) {
    targets.push({ id: 'case-management', label: 'Case Management', drawerId: 'case-management', icon: '⚖️', description: 'Add to case timeline' });
    targets.push({ id: 'court-filing', label: 'Court Filing Tracker', drawerId: 'court-filing', icon: '📋', description: 'Track this filing' });
    targets.push({ id: 'document-investigator', label: 'Document Investigator', drawerId: 'document-investigator', icon: '🔍', description: 'Analyse for compliance' });
  }

  if (combined.includes('evidence') || combined.includes('witness') || combined.includes('statement') || combined.includes('allegations')) {
    targets.push({ id: 'document-investigator', label: 'Document Investigator', drawerId: 'document-investigator', icon: '🔍', description: 'Analyse for inconsistencies' });
    targets.push({ id: 'court-report-builder', label: 'Court Report Builder', drawerId: 'court-report-builder', icon: '📄', description: 'Include in court report' });
  }

  if (combined.includes('section 7') || combined.includes('section 37') || combined.includes('cafcass') || combined.includes('expert report')) {
    targets.push({ id: 'court-report-builder', label: 'Court Report Builder', drawerId: 'court-report-builder', icon: '📄', description: 'Include in court report' });
    targets.push({ id: 'document-investigator', label: 'Document Investigator', drawerId: 'document-investigator', icon: '🔍', description: 'Analyse report' });
  }

  if (combined.includes('correspondence') || combined.includes('letter') || combined.includes('email')) {
    targets.push({ id: 'communications', label: 'Communications Logger', drawerId: 'communications', icon: '💬', description: 'Log this communication' });
    targets.push({ id: 'document-investigator', label: 'Document Investigator', drawerId: 'document-investigator', icon: '🔍', description: 'Analyse correspondence' });
  }

  if (combined.includes('form e') || combined.includes('financial') || combined.includes('cost schedule') || combined.includes('invoice') || combined.includes('form a')) {
    targets.push({ id: 'finance-tracker', label: 'Finance Tracker', drawerId: 'finance-tracker', icon: '💰', description: 'Add to financial records' });
  }

  if (combined.includes('c100') || combined.includes('fl401') || combined.includes('c79') || combined.includes('c1a') || combined.includes('d8')) {
    targets.push({ id: 'court-filing', label: 'Court Filing Tracker', drawerId: 'court-filing', icon: '📋', description: 'Track this application' });
  }

  if (combined.includes('police') || combined.includes('social services')) {
    targets.push({ id: 'document-investigator', label: 'Document Investigator', drawerId: 'document-investigator', icon: '🔍', description: 'Analyse disclosure' });
  }

  // Deduplicate by id
  const seen = new Set<string>();
  const unique = targets.filter(t => {
    if (seen.has(t.id)) return false;
    seen.add(t.id);
    return true;
  });

  // Always include Secure Vault
  unique.push({ id: 'secure-vault', label: 'Secure Vault', drawerId: 'secure-vault', icon: '🔒', description: 'Store in vault' });

  return unique;
}

type PushState = 'idle' | 'pushing' | 'pushed' | 'error';

// ─── Prompt Block 8.2 — Push State per document ──────────────────────────────
type DocPushState = 'idle' | 'pushing' | 'pushed' | 'error';

interface DocPushResult {
  state: DocPushState;
  pushedToLabels: string[];
  confirmation: string;
  error?: string;
}

function fileIcon(name: string, mime: string | null): string {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  const m = (mime || '').toLowerCase();
  if (ext === 'pdf' || m.includes('pdf')) return '📄';
  if (['doc', 'docx'].includes(ext) || m.includes('word')) return '📝';
  if (['xls', 'xlsx'].includes(ext) || m.includes('excel') || m.includes('spreadsheet')) return '📊';
  if (['jpg', 'jpeg', 'png', 'tif', 'tiff'].includes(ext) || m.startsWith('image/')) return '🖼️';
  if (['txt', 'csv'].includes(ext)) return '📃';
  return '📎';
}

function formatSize(bytes: number | null): string {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(d: string): string {
  return formatDateShort(d);
}

// Human-readable tool name map
const TOOL_LABELS: Record<string, string> = {
  court_report_builder: 'Court Report Builder',
  document_investigator: 'Document Investigator',
  case_management: 'Case Management',
  court_filing_tracker: 'Court Filing Tracker',
  finance_tracker: 'Finance Tracker',
  secure_vault: 'Secure Vault',
};

type View = 'upload' | 'library';

export default function DocumentUploaderDrawer() {
  const supabase = useMemo(() => createClient(), []);
  const { refresh: refreshIntegration } = useDashboardIntegration();
  const { openDrawer } = useDrawer();
  const { activeCase } = useActiveCase();
  const [view, setView] = useState<View>('upload');
  const [userId, setUserId] = useState<string | null>(null);
  const [documents, setDocuments] = useState<ProcessedDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [category, setCategory] = useState<DocumentTaxonomyType>('Other');
  const [description, setDescription] = useState('');
  const [caseIdInput, setCaseIdInput] = useState('');
  const caseIdPrefilledRef = useRef(false);
  const [uploading, setUploading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [expandedDoc, setExpandedDoc] = useState<string | null>(null);
  const [filterType, setFilterType] = useState('all');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Upload confirmation state (Prompt Block 4.1 Rule 5)
  const [uploadConfirmation, setUploadConfirmation] = useState<UploadConfirmation | null>(null);

  // Push To state
  const [pushState, setPushState] = useState<Record<string, PushState>>({});
  const [pushResult, setPushResult] = useState<Record<string, string>>({});
  const pushMenuRef = useRef<HTMLDivElement>(null);

  // ── Prompt Block 8.2 — Document Push System state ────────────────────────
  const [docPushState, setDocPushState] = useState<Record<string, DocPushResult>>({});

  const loadDocuments = useCallback(async (uid: string) => {
    setLoading(true);
    try {
      const { data } = await supabase
        .from('file_uploads')
        .select('id, case_id, file_name, file_size, mime_type, category, description, ai_summary, ai_document_type, ai_key_facts, ai_parties, ai_dates, ai_legal_significance, ai_processed_at, storage_path, created_at')
        .eq('user_id', uid)
        .eq('context', 'document-uploader')
        .order('created_at', { ascending: false });
      setDocuments((data as ProcessedDocument[]) || []);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    const init = async () => {
      const user = await getSafeUser();
      if (user) {
        setUserId(user.id);
        loadDocuments(user.id);
      }
    };
    init();
  }, [supabase, loadDocuments]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const ext = f.name.split('.').pop()?.toLowerCase() || '';
    const validExts = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'jpg', 'jpeg', 'png', 'tif', 'tiff', 'txt', 'csv'];
    if (!ACCEPTED_TYPES.includes(f.type) && !validExts.includes(ext)) {
      setUploadError('File type not supported. Accepted: PDF, DOCX, DOC, XLSX, JPG, PNG, TIFF, TXT, CSV.');
      return;
    }
    setUploadError(null);
    setUploadConfirmation(null);
    setSelectedFile(f);
  };

  const handleUploadAndProcess = async () => {
    if (!userId || !selectedFile) return;
    setUploading(true);
    setUploadError(null);
    setUploadConfirmation(null);

    try {
      const resolvedCaseId = await resolveCaseId(userId);

      const storagePath = `${userId}/docs/${Date.now()}_${selectedFile.name}`;
      const { error: storageError } = await supabase.storage
        .from('case-files')
        .upload(storagePath, selectedFile, { upsert: false });

      if (storageError) throw new Error(`Storage upload failed: ${storageError.message}`);

      const { data: insertData, error: insertError } = await supabase
        .from('file_uploads')
        .insert({
          user_id: userId,
          case_id: resolvedCaseId,
          file_name: selectedFile.name,
          file_size: selectedFile.size,
          mime_type: selectedFile.type || null,
          storage_path: storagePath,
          bucket_name: 'case-files',
          context: 'document-uploader',
          category,
          description: description.trim() || null,
        })
        .select('id')
        .single();

      if (insertError || !insertData) throw new Error(`Database insert failed: ${insertError?.message}`);

      const fileUploadId = insertData.id;

      setUploading(false);
      setProcessing(true);

      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('fileUploadId', fileUploadId);
      formData.append('userId', userId);

      let aiDocumentType: string | null = null;
      let aiSummary: string | null = null;
      let aiKeyFacts: string[] | null = null;

      const processRes = await fetch('/api/documents/process', {
        method: 'POST',
        body: formData,
      });

      if (processRes.ok) {
        const processData = await processRes.json().catch(() => ({}));
        aiDocumentType = processData?.analysis?.documentType || null;
        aiSummary = processData?.analysis?.summary || null;
        aiKeyFacts = processData?.analysis?.keyFacts || null;
      } else {
        const errData = await processRes.json().catch(() => ({}));
        console.warn('AI processing failed:', errData.error);
      }

      // ── PROMPT BLOCK 4.1 — Full Document Upload Flow ──────────────────────
      // Executes 5-step sequence: documents → vault → audit_log → push routing → alerts
      // Includes: RAG classification, frozen=TRUE, Article 9 detection, confirmation output
      try {
        const flowRes = await fetch('/api/documents/upload-flow', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId,
            caseId: resolvedCaseId,
            fileUploadId,
            fileName: selectedFile.name,
            storagePath,
            aiDocumentType,
            aiSummary,
            aiKeyFacts,
            category,
            description: description.trim() || null,
          }),
        });

        if (flowRes.ok) {
          const flowData = await flowRes.json().catch(() => ({}));
          if (flowData?.confirmation) {
            setUploadConfirmation(flowData.confirmation);
          }
        }
      } catch (flowErr) {
        // Flow errors are non-blocking — upload is already complete
        console.warn('Cross-tool flow trigger failed (non-blocking):', flowErr);
      }
      // ── END PROMPT BLOCK 4.1 ─────────────────────────────────────────────

      setSelectedFile(null);
      setDescription('');
      setCategory('Other');
      if (fileInputRef.current) fileInputRef.current.value = '';
      loadDocuments(userId);
      refreshIntegration();
    } catch (err: any) {
      setUploadError(err?.message || 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
      setProcessing(false);
    }
  };

  const handleDelete = async (doc: ProcessedDocument) => {
    if (!userId) return;
    try {
      if (doc.storage_path) {
        await supabase.storage.from('case-files').remove([doc.storage_path]);
      }
      await supabase.from('file_uploads').delete().eq('id', doc.id);
      setDocuments(prev => prev.filter(d => d.id !== doc.id));
      if (expandedDoc === doc.id) setExpandedDoc(null);
      refreshIntegration();
    } catch {
      // silent
    }
  };

  const handleDownload = async (doc: ProcessedDocument) => {
    if (!doc.storage_path) {
      window.alert('This document has no stored file path — it cannot be downloaded. Please re-upload it.');
      return;
    }
    try {
      const { data, error } = await supabase.storage.from('case-files').createSignedUrl(doc.storage_path, 120);
      if (error || !data?.signedUrl) {
        window.alert(error?.message || 'Download failed. Please try again or re-upload the file.');
        return;
      }
      const a = document.createElement('a');
      a.href = data.signedUrl;
      a.download = doc.file_name;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err: any) {
      window.alert(err?.message || 'Download failed. Please try again.');
    }
  };

  const handlePushTo = useCallback(async (doc: ProcessedDocument, target: PushTarget) => {
    if (!userId) return;
    const key = `${doc.id}:${target.id}`;
    setPushState(prev => ({ ...prev, [key]: 'pushing' }));

    try {
      if (target.id === 'secure-vault') {
        // Register the EXISTING file_upload in the vault (do not create an orphan
        // duplicate file_uploads row — that broke Secure Vault downloads).
        const caseId = doc.case_id || activeCase?.id || null;
        if (!caseId) {
          throw new Error('Assign a Case ID before pushing to the Secure Vault.');
        }
        const res = await fetch('/api/ai/secure-vault', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'register',
            userId,
            caseId,
            fileUploadId: doc.id,
            docName: doc.file_name,
            docType: doc.ai_document_type || doc.category || 'document',
            sourceTool: 'document-uploader',
            description: doc.description || doc.ai_summary?.slice(0, 200) || null,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Vault registration failed');
        }
        refreshIntegration();
        setPushState(prev => ({ ...prev, [key]: 'pushed' }));
        setPushResult(prev => ({
          ...prev,
          [key]: data.already_registered ? 'Already in Vault' : 'Saved to Vault',
        }));
        return;
      }

      if (target.id === 'case-management') {
        const { data: caseData } = await supabase
          .from('cases')
          .select('id')
          .eq('user_id', userId)
          .eq('status', 'active')
          .limit(1)
          .maybeSingle();

        if (caseData?.id) {
          const { error } = await supabase.from('timeline_events').insert({
            case_id: caseData.id,
            title: `Document: ${doc.file_name}`,
            description: doc.ai_summary || doc.description || null,
            event_date: doc.created_at?.slice(0, 10) || new Date().toISOString().slice(0, 10),
            importance: 'medium',
            has_evidence: true,
          });
          if (error) throw error;
        }
        refreshIntegration();
        setPushState(prev => ({ ...prev, [key]: 'pushed' }));
        setPushResult(prev => ({ ...prev, [key]: 'Added to Case Timeline' }));
        return;
      }

      if (target.id === 'court-filing') {
        const { error } = await supabase.from('court_filings').insert({
          user_id: userId,
          document_title: doc.file_name,
          document_type: doc.ai_document_type || doc.category || 'Other',
          submission_date: doc.created_at?.slice(0, 10) || new Date().toISOString().slice(0, 10),
          response_status: 'pending',
          court_name: '',
          case_number: '',
          notes: doc.ai_summary || doc.description || '',
        });
        if (error) throw error;
        refreshIntegration();
        setPushState(prev => ({ ...prev, [key]: 'pushed' }));
        setPushResult(prev => ({ ...prev, [key]: 'Added to Court Filings' }));
        return;
      }

      if (target.id === 'communications') {
        const { data: caseData } = await supabase
          .from('cases')
          .select('id')
          .eq('user_id', userId)
          .eq('status', 'active')
          .limit(1)
          .maybeSingle();

        if (caseData?.id) {
          const { error } = await supabase.from('communications').insert({
            user_id: userId,
            case_id: caseData.id,
            comm_date: doc.created_at?.slice(0, 10) || new Date().toISOString().slice(0, 10),
            channel: 'Letter',
            message: `[Document] ${doc.file_name}${doc.ai_summary ? ` — ${doc.ai_summary.slice(0, 300)}` : ''}`,
            sentiment: 'neutral',
            is_flagged: false,
          });
          if (error) throw error;
        }
        refreshIntegration();
        setPushState(prev => ({ ...prev, [key]: 'pushed' }));
        setPushResult(prev => ({ ...prev, [key]: 'Logged in Communications' }));
        return;
      }

      openDrawer({
        id: target.drawerId as any,
        title: target.label,
        subtitle: `Reviewing: ${doc.file_name}`,
        payload: {
          prefillDocId: doc.id,
          prefillDocName: doc.file_name,
          prefillDocSummary: doc.ai_summary,
          prefillDocType: doc.ai_document_type,
          prefillStoragePath: doc.storage_path,
        },
      });
      setPushState(prev => ({ ...prev, [key]: 'pushed' }));
      setPushResult(prev => ({ ...prev, [key]: `Opened in ${target.label}` }));
    } catch (err: any) {
      console.error('Push failed:', err);
      setPushState(prev => ({ ...prev, [key]: 'error' }));
      setPushResult(prev => ({ ...prev, [key]: 'Push failed — try again' }));
    }
  }, [userId, supabase, refreshIntegration, openDrawer, activeCase]);

  // ── Prompt Block 8.2 — Execute full push evaluation for a document ────────
  const handleDocumentPush = useCallback(async (doc: ProcessedDocument) => {
    if (!userId) return;
    setDocPushState(prev => ({
      ...prev,
      [doc.id]: { state: 'pushing', pushedToLabels: [], confirmation: '' },
    }));

    try {
      const res = await fetch('/api/ai/document-push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'push',
          userId,
          fileUploadId: doc.id,
          docName: doc.file_name,
          docType: doc.ai_document_type || '',
          category: doc.category || '',
          fileName: doc.file_name,
          caseId: doc.case_id || activeCase?.id || null,
          pushSource: 'manual',
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Push failed');
      }

      setDocPushState(prev => ({
        ...prev,
        [doc.id]: {
          state: 'pushed',
          pushedToLabels: data.pushed_to_labels || [],
          confirmation: data.confirmation || `Document pushed to: ${(data.pushed_to_labels || []).join(', ')}. Available immediately in each tool.`,
        },
      }));

      // Refresh document list to show updated pushed_to field
      loadDocuments(userId);
      refreshIntegration();
    } catch (err: any) {
      setDocPushState(prev => ({
        ...prev,
        [doc.id]: {
          state: 'error',
          pushedToLabels: [],
          confirmation: '',
          error: err.message || 'Push failed — try again',
        },
      }));
    }
  }, [userId, activeCase, loadDocuments, refreshIntegration]);

  // Prefill the Case ID field once with the active case reference (user can override).
  useEffect(() => {
    if (!caseIdPrefilledRef.current && activeCase && !caseIdInput) {
      setCaseIdInput(activeCase.case_number || activeCase.title || '');
      caseIdPrefilledRef.current = true;
    }
  }, [activeCase, caseIdInput]);

  // Resolve the typed Case ID to a real case id (UUID).
  // Empty → active case. Matches an existing case (by number or title) → that case.
  // No match → auto-create a case so the reference works across every tool.
  const resolveCaseId = useCallback(async (uid: string): Promise<string | null> => {
    const entered = caseIdInput.trim();
    if (!entered) return activeCase?.id || null;

    const { data: byNum } = await supabase
      .from('cases')
      .select('id')
      .eq('user_id', uid)
      .ilike('case_number', entered)
      .limit(1)
      .maybeSingle();
    if (byNum?.id) return byNum.id;

    const { data: byTitle } = await supabase
      .from('cases')
      .select('id')
      .eq('user_id', uid)
      .ilike('title', entered)
      .limit(1)
      .maybeSingle();
    if (byTitle?.id) return byTitle.id;

    // Don't hijack the active case selection when one already exists.
    const status = activeCase?.id ? 'pending' : 'active';
    const { data: created, error: createErr } = await supabase
      .from('cases')
      .insert({ user_id: uid, title: entered, case_number: entered, status })
      .select('id')
      .single();
    if (createErr || !created) {
      console.warn('Case auto-create failed:', createErr?.message);
      return activeCase?.id || null;
    }
    return created.id;
  }, [caseIdInput, activeCase, supabase]);

  const docTypes: string[] = [
    'all',
    ...Array.from(new Set(documents.map(d => d.ai_document_type).filter((t): t is string => !!t))),
  ];
  const filtered = documents.filter(d => filterType === 'all' || d.ai_document_type === filterType);

  const isWorking = uploading || processing;

  return (
    <div className="tool-drawer-root">
      {/* Tabs */}
      <div className="tool-tabs">
        <button className={`tool-tab${view === 'upload' ? ' tool-tab--active' : ''}`} onClick={() => setView('upload')}>
          Upload &amp; Analyse
        </button>
        <button className={`tool-tab${view === 'library' ? ' tool-tab--active' : ''}`} onClick={() => { setView('library'); if (userId) loadDocuments(userId); }}>
          Document Library {documents.length > 0 && <span className="tool-count-badge">{documents.length}</span>}
        </button>
      </div>

      {/* ── UPLOAD VIEW ── */}
      {view === 'upload' && (
        <div className="tool-section">

          {/* ── Upload Confirmation Panel (Prompt Block 4.1 Rule 5) ── */}
          {uploadConfirmation && (
            <div style={{
              marginBottom: '20px',
              padding: '14px',
              background: uploadConfirmation.specialCategoryDetected
                ? 'rgba(239,68,68,0.06)'
                : 'rgba(34,197,94,0.06)',
              border: `1px solid ${uploadConfirmation.specialCategoryDetected ? 'rgba(239,68,68,0.25)' : 'rgba(34,197,94,0.25)'}`,
              borderRadius: '10px',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={uploadConfirmation.specialCategoryDetected ? '#ef4444' : '#22c55e'} strokeWidth="2.5" aria-hidden="true">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <span style={{ fontSize: '13px', fontWeight: 700, color: uploadConfirmation.specialCategoryDetected ? '#ef4444' : '#22c55e' }}>
                  Upload Complete
                </span>
                {uploadConfirmation.frozenStatus && (
                  <span style={{ fontSize: '10px', padding: '2px 7px', borderRadius: '20px', background: 'rgba(212,175,55,0.15)', color: 'var(--gold-400)', fontWeight: 700, letterSpacing: '0.05em' }}>
                    🔒 FROZEN
                  </span>
                )}
              </div>

              {/* Document name */}
              <div style={{ marginBottom: '8px' }}>
                <span className="dash-label" style={{ fontSize: '11px' }}>Document</span>
                <p className="dash-body" style={{ fontSize: '13px', fontWeight: 600, marginTop: '2px' }}>{uploadConfirmation.documentName}</p>
              </div>

              {/* Classification */}
              <div style={{ marginBottom: '8px' }}>
                <span className="dash-label" style={{ fontSize: '11px' }}>Classification Assigned</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                  <span className="tool-badge tool-badge--gold" style={{ fontSize: '11px' }}>
                    {uploadConfirmation.classificationAssigned}
                  </span>
                  {uploadConfirmation.classificationConfident ? (
                    <span style={{ fontSize: '11px', color: '#22c55e' }}>✓ RAG classified</span>
                  ) : (
                    <span style={{ fontSize: '11px', color: '#f59e0b' }}>⚠ Manual review required</span>
                  )}
                </div>
              </div>

              {/* Manual review notification (Rule 7) */}
              {uploadConfirmation.manualReviewRequired && (
                <div style={{ marginBottom: '8px', padding: '8px 10px', background: 'rgba(245,158,11,0.1)', borderRadius: '6px', border: '1px solid rgba(245,158,11,0.25)' }}>
                  <p style={{ fontSize: '12px', color: '#f59e0b', margin: 0, lineHeight: '1.5' }}>
                    Document type could not be automatically determined. Please confirm the document type to ensure correct routing.
                  </p>
                </div>
              )}

              {/* Article 9 special category (Rule 8) */}
              {uploadConfirmation.article9Protocol && (
                <div style={{ marginBottom: '8px', padding: '8px 10px', background: 'rgba(239,68,68,0.08)', borderRadius: '6px', border: '1px solid rgba(239,68,68,0.2)' }}>
                  <p style={{ fontSize: '12px', color: '#ef4444', margin: 0, lineHeight: '1.5', fontWeight: 600 }}>
                    🛡 Article 9 Special Category Data Detected — Enhanced protection applied. UK GDPR Article 9 handling protocol active.
                  </p>
                </div>
              )}

              {/* Case ID */}
              {uploadConfirmation.caseId && (
                <div style={{ marginBottom: '8px' }}>
                  <span className="dash-label" style={{ fontSize: '11px' }}>Case ID</span>
                  <p style={{ fontSize: '11px', fontFamily: 'monospace', color: 'rgba(26,53,96,0.6)', marginTop: '2px' }}>{uploadConfirmation.caseId}</p>
                </div>
              )}

              {/* Tools pushed to */}
              {uploadConfirmation.toolsPushedTo.length > 0 && (
                <div style={{ marginBottom: '8px' }}>
                  <span className="dash-label" style={{ fontSize: '11px' }}>Distributed To</span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px' }}>
                    {uploadConfirmation.toolsPushedTo.map(tool => (
                      <span key={tool} style={{ fontSize: '10px', padding: '2px 8px', borderRadius: '20px', background: 'rgba(26,53,96,0.08)', color: 'rgba(26,53,96,0.7)', fontWeight: 600 }}>
                        {TOOL_LABELS[tool] || tool.replace(/_/g, ' ')}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Vault confirmation */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px' }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={uploadConfirmation.vaultConfirmed ? '#22c55e' : 'rgba(26,53,96,0.4)'} strokeWidth="2" aria-hidden="true">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <span style={{ fontSize: '11px', color: uploadConfirmation.vaultConfirmed ? '#22c55e' : 'rgba(26,53,96,0.5)' }}>
                  {uploadConfirmation.vaultConfirmed ? 'Secured in Vault ✓' : 'Vault entry pending case assignment'}
                </span>
                {uploadConfirmation.auditLogWritten && (
                  <span style={{ fontSize: '11px', color: 'rgba(26,53,96,0.5)', marginLeft: '8px' }}>• Audit log written ✓</span>
                )}
              </div>

              <button
                className="tool-btn-secondary"
                style={{ marginTop: '12px', fontSize: '12px', padding: '5px 12px' }}
                onClick={() => setUploadConfirmation(null)}
              >
                Dismiss
              </button>
            </div>
          )}

          <div style={{ marginBottom: '16px' }}>
            <p className="dash-label" style={{ marginBottom: '4px' }}>AI Document Processor</p>
            <p className="dash-body" style={{ fontSize: '13px', color: 'rgba(26,53,96,0.6)' }}>
              Upload any document — PDF, DOCX, DOC, XLSX, JPG, PNG, or TIFF. AI reads and classifies it using the full RAG taxonomy, then distributes it to all applicable tools automatically.
            </p>
          </div>

          {/* File drop zone */}
          <div className="tool-file-drop" style={{ marginBottom: '12px' }}>
            <input
              ref={fileInputRef}
              type="file"
              id="doc-uploader-input"
              style={{ display: 'none' }}
              accept={ACCEPT_STRING}
              onChange={handleFileSelect}
              disabled={isWorking}
            />
            <label htmlFor="doc-uploader-input" className="tool-file-label" style={{ cursor: isWorking ? 'not-allowed' : 'pointer' }}>
              {selectedFile ? (
                <div style={{ textAlign: 'center' }}>
                  <span style={{ fontSize: '28px', display: 'block', marginBottom: '6px' }}>{fileIcon(selectedFile.name, selectedFile.type)}</span>
                  <span className="dash-body" style={{ color: 'var(--gold-400)', fontSize: '13px', fontWeight: 600 }}>{selectedFile.name}</span>
                  <span className="dash-label" style={{ display: 'block', marginTop: '4px' }}>{formatSize(selectedFile.size)}</span>
                </div>
              ) : (
                <div style={{ textAlign: 'center' }}>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ margin: '0 auto 8px', display: 'block', opacity: 0.5 }} aria-hidden="true">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" />
                  </svg>
                  <span className="dash-body" style={{ fontSize: '13px' }}>Click to select a file</span>
                  <span className="dash-label" style={{ display: 'block', marginTop: '4px', fontSize: '11px' }}>PDF · DOCX · DOC · XLSX · JPG · PNG · TIFF</span>
                </div>
              )}
            </label>
          </div>

          {/* Case ID — links the document to a case across every tool */}
          <div style={{ marginBottom: '10px' }}>
            <label className="dash-label" style={{ display: 'block', marginBottom: '4px' }}>Case ID</label>
            <input
              className="tool-input"
              placeholder="e.g. ZW24P00456 or a case name…"
              value={caseIdInput}
              onChange={e => setCaseIdInput(e.target.value)}
              disabled={isWorking}
            />
            <p style={{ fontSize: '11px', color: 'rgba(26,53,96,0.5)', marginTop: '4px' }}>
              This Case ID follows the document through every tool. Enter an existing case reference to link it, or a new one to create a case automatically.
            </p>
          </div>

          {/* Document Type — full RAG taxonomy */}
          <div style={{ marginBottom: '10px' }}>
            <label className="dash-label" style={{ display: 'block', marginBottom: '4px' }}>Document Type</label>
            <select
              className="tool-input"
              value={category}
              onChange={e => setCategory(e.target.value as DocumentTaxonomyType)}
              disabled={isWorking}
            >
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <p style={{ fontSize: '11px', color: 'rgba(26,53,96,0.5)', marginTop: '4px' }}>
              AI will auto-classify on upload. Select a type to assist routing if known.
            </p>
          </div>

          {/* Description */}
          <div style={{ marginBottom: '16px' }}>
            <label className="dash-label" style={{ display: 'block', marginBottom: '4px' }}>Description (optional)</label>
            <input
              className="tool-input"
              placeholder="Brief note about this document…"
              value={description}
              onChange={e => setDescription(e.target.value)}
              disabled={isWorking}
            />
          </div>

          {uploadError && (
            <div className="ai-drawer-error" style={{ marginBottom: '12px' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
              <span>{uploadError}</span>
            </div>
          )}

          {uploading && (
            <div className="tool-loading" style={{ padding: '12px 0', marginBottom: '12px' }}>
              <div className="tool-spinner" />
              <p className="dash-body" style={{ fontSize: '13px' }}>Uploading to secure vault…</p>
            </div>
          )}
          {processing && (
            <div className="tool-loading" style={{ padding: '12px 0', marginBottom: '12px' }}>
              <div className="tool-spinner" />
              <p className="dash-body" style={{ fontSize: '13px' }}>AI reading and classifying document — RAG taxonomy applied…</p>
            </div>
          )}

          <button
            className="tool-btn-primary"
            style={{ width: '100%' }}
            onClick={handleUploadAndProcess}
            disabled={!selectedFile || isWorking}
          >
            {isWorking ? (
              <>Processing…</>
            ) : (
              <>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10" /><path d="M12 8v4l3 3" /><circle cx="18" cy="6" r="3" /></svg>
                Upload &amp; Classify with AI
              </>
            )}
          </button>

          {/* Governing rules info */}
          <div style={{ marginTop: '20px', padding: '12px', background: 'rgba(255,255,255,0.03)', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.06)' }}>
            <p className="dash-label" style={{ marginBottom: '8px' }}>Document Uploader — Governing Rules</p>
            {[
              { icon: '🔒', label: 'Frozen on upload', desc: 'Every document is frozen immediately — cannot be modified' },
              { icon: '🗂', label: 'RAG taxonomy', desc: '30 classification types: C100, FL401, Section 7, Court Order, and more' },
              { icon: '🔄', label: 'Auto-distribution', desc: 'Upload once — appears in all applicable tools automatically' },
              { icon: '🏛', label: 'Vault entry', desc: 'All documents enter the Secure Vault without exception' },
              { icon: '🛡', label: 'Article 9 detection', desc: 'Special category data (health, DV, immigration) flagged automatically' },
              { icon: '📋', label: 'Audit log', desc: 'Every upload is written to the immutable audit log' },
            ].map(item => (
              <div key={item.label} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', marginBottom: '6px' }}>
                <span style={{ fontSize: '14px', flexShrink: 0 }}>{item.icon}</span>
                <div>
                  <span className="dash-body" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--navy-900)' }}>{item.label}</span>
                  <span className="dash-body" style={{ fontSize: '12px', color: 'rgba(26,53,96,0.55)' }}> — {item.desc}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── LIBRARY VIEW ── */}
      {view === 'library' && (
        <div className="tool-section">
          {docTypes.length > 1 && (
            <div style={{ marginBottom: '16px' }}>
              <select className="tool-input" value={filterType} onChange={e => setFilterType(e.target.value)} style={{ width: '100%' }}>
                {docTypes.map(t => (
                  <option key={t} value={t}>{t === 'all' ? 'All document types' : t}</option>
                ))}
              </select>
            </div>
          )}

          {loading ? (
            <div className="tool-loading">
              <div className="tool-spinner" />
              <p className="dash-body" style={{ fontSize: '13px' }}>Loading documents…</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="tool-empty-state">
              <div className="tool-empty-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" />
                </svg>
              </div>
              <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center' }}>
                No documents yet. Upload your first document to get AI classification.
              </p>
              <button className="tool-btn-secondary" style={{ marginTop: '12px' }} onClick={() => setView('upload')}>
                Upload a Document
              </button>
            </div>
          ) : (
            <div>
              {filtered.map(doc => {
                const pushResult = docPushState[doc.id];
                const isPushing = pushResult?.state === 'pushing';
                const isPushed = pushResult?.state === 'pushed';
                const isError = pushResult?.state === 'error';
                const alreadyPushed = doc.pushed_to && doc.pushed_to.length > 0;

                return (
                  <div
                    key={doc.id}
                    style={{
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid rgba(255,255,255,0.07)',
                      borderRadius: '10px',
                      marginBottom: '10px',
                      overflow: 'visible',
                      position: 'relative',
                    }}
                  >
                    {/* Doc header */}
                    <div
                      style={{ padding: '12px 14px', cursor: 'pointer', display: 'flex', gap: '10px', alignItems: 'flex-start' }}
                      onClick={() => setExpandedDoc(expandedDoc === doc.id ? null : doc.id)}
                    >
                      <span style={{ fontSize: '20px', flexShrink: 0, marginTop: '2px' }}>{fileIcon(doc.file_name, doc.mime_type)}</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p className="dash-body" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--navy-900)', marginBottom: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {doc.file_name}
                        </p>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                          <CaseIdBadge caseId={doc.case_id} />
                          {doc.ai_document_type && (
                            <span className="tool-badge tool-badge--gold" style={{ fontSize: '10px' }}>{doc.ai_document_type}</span>
                          )}
                          {doc.category && (
                            <span className="dash-label" style={{ fontSize: '11px' }}>{doc.category}</span>
                          )}
                          <span className="dash-label" style={{ fontSize: '11px' }}>{formatDate(doc.created_at)}</span>
                          <span style={{ fontSize: '10px', color: 'var(--gold-400)', fontWeight: 700 }}>🔒 FROZEN</span>
                          {doc.ai_processed_at ? (
                            <span style={{ fontSize: '10px', color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '3px' }}>
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg>
                              AI Classified
                            </span>
                          ) : (
                            <span style={{ fontSize: '10px', color: 'rgba(26,53,96,0.45)' }}>Pending AI</span>
                          )}
                          {alreadyPushed && !isPushed && (
                            <span style={{ fontSize: '10px', color: '#22c55e', fontWeight: 600 }}>
                              ✓ Pushed ({doc.pushed_to!.length} tools)
                            </span>
                          )}
                        </div>
                      </div>
                      <svg
                        width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                        style={{ flexShrink: 0, transform: expandedDoc === doc.id ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', marginTop: '4px', opacity: 0.5 }}
                        aria-hidden="true"
                      >
                        <polyline points="6 9 12 15 18 9" />
                      </svg>
                    </div>

                    {/* ── Prompt Block 8.2 — Push To bar ── */}
                    <div
                      style={{
                        padding: '8px 14px',
                        borderTop: '1px solid rgba(255,255,255,0.05)',
                        background: 'rgba(255,255,255,0.015)',
                      }}
                      onClick={e => e.stopPropagation()}
                    >
                      {/* Push confirmation message */}
                      {isPushed && pushResult.confirmation && (
                        <div style={{
                          marginBottom: '8px',
                          padding: '8px 12px',
                          background: 'rgba(34,197,94,0.08)',
                          border: '1px solid rgba(34,197,94,0.25)',
                          borderRadius: '8px',
                        }}>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5" style={{ flexShrink: 0, marginTop: '1px' }} aria-hidden="true">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                            <p style={{ fontSize: '12px', color: '#22c55e', margin: 0, lineHeight: '1.5', fontWeight: 600 }}>
                              {pushResult.confirmation}
                            </p>
                          </div>
                          {pushResult.pushedToLabels.length > 0 && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '6px' }}>
                              {pushResult.pushedToLabels.map(label => (
                                <span key={label} style={{
                                  fontSize: '10px',
                                  padding: '2px 7px',
                                  borderRadius: '20px',
                                  background: 'rgba(34,197,94,0.12)',
                                  color: '#22c55e',
                                  fontWeight: 600,
                                  border: '1px solid rgba(34,197,94,0.2)',
                                }}>
                                  {label}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Error message */}
                      {isError && (
                        <div style={{
                          marginBottom: '8px',
                          padding: '7px 10px',
                          background: 'rgba(239,68,68,0.08)',
                          border: '1px solid rgba(239,68,68,0.2)',
                          borderRadius: '6px',
                        }}>
                          <p style={{ fontSize: '12px', color: '#ef4444', margin: 0 }}>
                            {pushResult.error || 'Push failed — try again'}
                          </p>
                        </div>
                      )}

                      {/* Push To button */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <button
                          onClick={() => handleDocumentPush(doc)}
                          disabled={isPushing}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '5px 14px',
                            borderRadius: '20px',
                            border: isPushed
                              ? '1px solid rgba(34,197,94,0.4)'
                              : isError
                              ? '1px solid rgba(239,68,68,0.4)'
                              : '1px solid rgba(212,175,55,0.4)',
                            background: isPushed
                              ? 'rgba(34,197,94,0.1)'
                              : isError
                              ? 'rgba(239,68,68,0.1)'
                              : 'rgba(212,175,55,0.1)',
                            color: isPushed
                              ? '#22c55e'
                              : isError
                              ? '#ef4444' :'var(--gold-400)',
                            fontSize: '12px',
                            fontWeight: 700,
                            cursor: isPushing ? 'default' : 'pointer',
                            transition: 'all 0.2s',
                            letterSpacing: '0.02em',
                          }}
                        >
                          {isPushing ? (
                            <>
                              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" style={{ animation: 'toolSpin 0.7s linear infinite' }}>
                                <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                              </svg>
                              Pushing…
                            </>
                          ) : isPushed ? (
                            <>
                              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                                <polyline points="20 6 9 17 4 12" />
                              </svg>
                              Pushed ✓
                            </>
                          ) : isError ? (
                            <>
                              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                                <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                              </svg>
                              Retry Push
                            </>
                          ) : (
                            <>
                              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M22 2L11 13" /><path d="M22 2L15 22 11 13 2 9l20-7z" />
                              </svg>
                              Push To
                            </>
                          )}
                        </button>

                        {/* Already pushed indicator */}
                        {alreadyPushed && !isPushed && (
                          <span style={{ fontSize: '11px', color: 'rgba(26,53,96,0.45)', fontStyle: 'italic' }}>
                            Previously pushed to {doc.pushed_to!.length} tool{doc.pushed_to!.length !== 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Expanded AI analysis */}
                    {expandedDoc === doc.id && (
                      <div style={{ padding: '0 14px 14px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                        {doc.ai_summary ? (
                          <>
                            <div style={{ marginTop: '12px', marginBottom: '12px' }}>
                              <p className="dash-label" style={{ marginBottom: '6px' }}>AI Summary</p>
                              <p className="dash-body" style={{ fontSize: '13px', lineHeight: '1.6' }}>{doc.ai_summary}</p>
                            </div>

                            {doc.ai_legal_significance && (
                              <div style={{ marginBottom: '12px', padding: '10px', background: 'rgba(212,175,55,0.08)', borderRadius: '6px', border: '1px solid rgba(212,175,55,0.15)' }}>
                                <p className="dash-label" style={{ marginBottom: '4px', color: 'var(--gold-400)' }}>Legal Significance</p>
                                <p className="dash-body" style={{ fontSize: '12px', lineHeight: '1.5' }}>{doc.ai_legal_significance}</p>
                              </div>
                            )}

                            {doc.ai_key_facts && doc.ai_key_facts.length > 0 && (
                              <div style={{ marginBottom: '12px' }}>
                                <p className="dash-label" style={{ marginBottom: '6px' }}>Key Facts</p>
                                <ul style={{ margin: 0, paddingLeft: '16px' }}>
                                  {doc.ai_key_facts.map((fact, i) => (
                                    <li key={i} className="dash-body" style={{ fontSize: '12px', marginBottom: '3px', lineHeight: '1.5' }}>{fact}</li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '12px' }}>
                              {doc.ai_parties && doc.ai_parties.length > 0 && (
                                <div>
                                  <p className="dash-label" style={{ marginBottom: '4px' }}>Parties</p>
                                  {doc.ai_parties.map((p, i) => (
                                    <p key={i} className="dash-body" style={{ fontSize: '12px', marginBottom: '2px' }}>• {p}</p>
                                  ))}
                                </div>
                              )}
                              {doc.ai_dates && doc.ai_dates.length > 0 && (
                                <div>
                                  <p className="dash-label" style={{ marginBottom: '4px' }}>Key Dates</p>
                                  {doc.ai_dates.map((d, i) => (
                                    <p key={i} className="dash-body" style={{ fontSize: '12px', marginBottom: '2px' }}>• {d}</p>
                                  ))}
                                </div>
                              )}
                            </div>
                          </>
                        ) : (
                          <div style={{ marginTop: '12px', marginBottom: '12px' }}>
                            <p className="dash-body" style={{ fontSize: '13px', color: 'rgba(26,53,96,0.55)' }}>
                              AI analysis not yet available for this document.
                            </p>
                          </div>
                        )}

                        {doc.description && (
                          <p className="dash-label" style={{ marginBottom: '10px', fontSize: '12px' }}>Note: {doc.description}</p>
                        )}

                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button className="tool-btn-secondary" style={{ flex: 1, fontSize: '12px', padding: '6px 10px' }} onClick={() => handleDownload(doc)}>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
                            Download
                          </button>
                          <button
                            className="tool-btn-secondary"
                            style={{ flex: 1, fontSize: '12px', padding: '6px 10px', color: 'var(--danger)', borderColor: 'rgba(239,68,68,0.3)' }}
                            onClick={() => handleDelete(doc)}
                          >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6M14 11v6" /></svg>
                            Delete
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
