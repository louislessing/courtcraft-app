'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createClient, getSafeUser } from '@/lib/supabase/client';
import { formatDateShort } from '@/lib/dateUtils';
import { useDashboardIntegration } from '@/contexts/DashboardIntegrationContext';
import { useActiveCase } from '@/contexts/ActiveCaseContext';
import CaseIdBadge from '../components/CaseIdBadge';

// ── Types ─────────────────────────────────────────────────────────────────────

interface VaultRecord {
  vault_id: string;
  case_id: string;
  doc_id: string | null;
  doc_name: string;
  doc_type: string;
  stored_at: string;
  encryption_status: string;
  special_category: boolean;
  source_tool: string;
  version: number;
  description: string | null;
  frozen: boolean;
  file_upload_id: string | null;
  file_uploads?: {
    id: string;
    file_name: string;
    mime_type: string | null;
    file_size: number | null;
    storage_path: string | null;
    category: string | null;
  } | null;
}

interface PortabilityManifestItem {
  doc_id: string;
  vault_id: string;
  doc_name: string;
  doc_type: string;
  upload_date: string;
  case_id: string;
  source_tool: string;
  version: number;
  special_category: boolean;
  encryption_status: string;
}

const CATEGORIES = ['Evidence', 'Court Orders', 'Correspondence', 'Financial', 'Medical', 'Other'];

const ARTICLE9_CATEGORIES = ['Medical', 'Other'];

// Article 9 special category keywords for client-side detection
const ARTICLE9_KEYWORDS = [
  'domestic abuse', 'domestic violence', 'health', 'medical', 'mental health',
  'ethnicity', 'race', 'sexual orientation', 'religion', 'belief', 'immigration',
  'criminal conviction', 'disability',
];

function detectArticle9Client(text: string): boolean {
  const lower = text.toLowerCase();
  return ARTICLE9_KEYWORDS.some(kw => lower.includes(kw));
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatSize(bytes: number | null) {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function fileIcon(mime: string | null, fileName?: string) {
  const m = (mime || '').toLowerCase();
  const ext = (fileName || '').split('.').pop()?.toLowerCase() || '';
  if (m.includes('pdf') || ext === 'pdf') return '📄';
  if (m.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) return '🖼️';
  if (m.includes('word') || ['doc', 'docx'].includes(ext)) return '📝';
  if (m.includes('excel') || m.includes('spreadsheet') || ['xls', 'xlsx'].includes(ext)) return '📊';
  if (m.startsWith('video/') || ['mp4', 'mov', 'avi'].includes(ext)) return '🎥';
  if (m.startsWith('audio/') || ['mp3', 'wav', 'm4a'].includes(ext)) return '🎵';
  return '📎';
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function SecureVaultDrawer() {
  const supabase = useMemo(() => createClient(), []);
  const { refresh: refreshIntegration } = useDashboardIntegration();
  const { activeCaseId } = useActiveCase();

  const [records, setRecords] = useState<VaultRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newFile, setNewFile] = useState({ description: '', category: 'Evidence' });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'vault' | 'portability'>('vault');
  const [portabilityLoading, setPortabilityLoading] = useState(false);
  const [portabilityManifest, setPortabilityManifest] = useState<PortabilityManifestItem[] | null>(null);
  const [portabilityExportedAt, setPortabilityExportedAt] = useState<string | null>(null);
  const [expandedRecord, setExpandedRecord] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  // ── Load vault records ────────────────────────────────────────────────────
  const loadVaultRecords = useCallback(async (uid: string) => {
    setLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams({ userId: uid });
      if (activeCaseId) params.set('caseId', activeCaseId);
      const res = await fetch(`/api/ai/secure-vault?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setRecords(data.documents || []);
      } else {
        setRecords([]);
        setLoadError(data.error || 'The vault could not be loaded. Please try again.');
      }
    } catch (err: any) {
      setRecords([]);
      setLoadError(err?.message || 'The vault could not be loaded. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, [activeCaseId]);

  useEffect(() => {
    const init = async () => {
      const user = await getSafeUser();
      if (user) {
        setUserId(user.id);
        loadVaultRecords(user.id);
      }
    };
    init();
  }, [loadVaultRecords]);

  // ── Upload file to vault ──────────────────────────────────────────────────
  const handleUpload = async () => {
    if (!userId || !selectedFile) return;
    if (!activeCaseId) {
      setUploadError('Please select an active case before uploading to the Vault.');
      return;
    }
    setUploading(true);
    setUploadError(null);
    try {
      const sanitizedName = selectedFile.name
        .replace(/[^a-zA-Z0-9._-]/g, '_')
        .replace(/_+/g, '_');
      const path = `${userId}/${Date.now()}_${sanitizedName}`;

      // 1. Upload to storage
      const { error: storageError } = await supabase.storage
        .from('case-files')
        .upload(path, selectedFile, { upsert: false });
      if (storageError) throw storageError;

      // 2. Register in file_uploads
      const { data: fileRecord, error: insertError } = await supabase
        .from('file_uploads')
        .insert({
          user_id: userId,
          file_name: selectedFile.name,
          mime_type: selectedFile.type || null,
          file_size: selectedFile.size,
          category: newFile.category,
          description: newFile.description.trim() || null,
          storage_path: path,
          context: 'vault',
        })
        .select('id')
        .single();
      if (insertError) throw insertError;

      // 3. Universal Receipt Rule — register in Vault via API
      const isArticle9 = detectArticle9Client(
        `${selectedFile.name} ${newFile.category} ${newFile.description}`
      ) || ARTICLE9_CATEGORIES.includes(newFile.category);

      const vaultRes = await fetch('/api/ai/secure-vault', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'register',
          userId,
          caseId: activeCaseId,
          fileUploadId: fileRecord.id,
          docName: selectedFile.name,
          docType: newFile.category.toLowerCase(),
          sourceTool: 'secure-vault',
          description: newFile.description.trim() || null,
        }),
      });
      const vaultData = await vaultRes.json();

      setSelectedFile(null);
      setNewFile({ description: '', category: 'Evidence' });
      setShowAddForm(false);
      loadVaultRecords(userId);
      refreshIntegration();

      if (vaultData.special_category) {
        // Article 9 flag acknowledged — no UI alert needed, logged server-side
      }
    } catch (err: any) {
      setUploadError(err?.message || 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  // ── Download file ─────────────────────────────────────────────────────────
  // Do NOT require activeCaseId — vault rows already carry case_id. Requiring an
  // "active case" silently blocked downloads when the user had documents but no
  // case selected in the dashboard context (Louis / Recording 1).
  const handleDownload = async (record: VaultRecord) => {
    setDownloadError(null);
    if (!userId) {
      setDownloadError('Please sign in again to download this file.');
      return;
    }

    let storagePath = record.file_uploads?.storage_path || null;

    // Resolve storage path if the join was missing (legacy vault rows).
    if (!storagePath && record.file_upload_id) {
      try {
        const { data: fu } = await supabase
          .from('file_uploads')
          .select('storage_path')
          .eq('id', record.file_upload_id)
          .maybeSingle();
        storagePath = fu?.storage_path || null;
      } catch {
        // fall through
      }
    }

    if (!storagePath) {
      setDownloadError(
        `Cannot download "${record.doc_name}" — the original file is not linked in storage. Re-upload it via Document Uploader or Secure Vault.`
      );
      return;
    }

    try {
      // Log access event (best-effort — never block the download)
      const caseIdForLog = activeCaseId || record.case_id || null;
      if (caseIdForLog) {
        fetch('/api/ai/secure-vault', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'log_access',
            userId,
            caseId: caseIdForLog,
            vaultId: record.vault_id,
            accessAction: 'DOWNLOAD',
            sourceTool: 'secure-vault',
          }),
        }).catch(() => {});
      }

      const { data, error: signError } = await supabase.storage
        .from('case-files')
        .createSignedUrl(storagePath, 120);

      if (signError || !data?.signedUrl) {
        setDownloadError(
          signError?.message ||
            `Download failed for "${record.doc_name}". Please try again or re-upload the file.`
        );
        return;
      }

      const a = document.createElement('a');
      a.href = data.signedUrl;
      a.download = record.doc_name || 'document';
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err: any) {
      setDownloadError(err?.message || 'Download failed. Please try again.');
    }
  };

  // ── GDPR Article 20 Portability Export ───────────────────────────────────
  const handlePortabilityExport = async () => {
    if (!userId || !activeCaseId) return;
    setPortabilityLoading(true);
    try {
      const res = await fetch(
        `/api/ai/secure-vault?userId=${userId}&caseId=${activeCaseId}&action=portability`
      );
      const data = await res.json();
      if (data.success) {
        setPortabilityManifest(data.manifest || []);
        setPortabilityExportedAt(data.exported_at);
      }
    } catch {
      // silent
    } finally {
      setPortabilityLoading(false);
    }
  };

  const downloadPortabilityManifest = () => {
    if (!portabilityManifest) return;
    const exportData = {
      gdpr_article: 'Article 20 — Right to Data Portability',
      platform: 'CourtCraftAdvocate',
      exported_at: portabilityExportedAt,
      case_id: activeCaseId,
      doc_count: portabilityManifest.length,
      manifest: portabilityManifest,
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vault-portability-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ── Filter ────────────────────────────────────────────────────────────────
  const filtered = records.filter(r => {
    if (filterCategory !== 'all' && r.doc_type !== filterCategory.toLowerCase()) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        r.doc_name.toLowerCase().includes(q) ||
        (r.description || '').toLowerCase().includes(q) ||
        r.source_tool.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const specialCategoryCount = records.filter(r => r.special_category).length;
  const totalSize = records.reduce((s, r) => s + (r.file_uploads?.file_size || 0), 0);

  if (loading) {
    return (
      <div className="tool-loading">
        <div className="tool-spinner" />
        <p className="dash-body">Loading Secure Vault…</p>
      </div>
    );
  }

  return (
    <div className="tool-drawer-root">
      {/* ── Vault Header Banner ── */}
      <div style={{
        background: 'linear-gradient(135deg, rgba(26,53,96,0.08) 0%, rgba(167,139,250,0.10) 100%)',
        border: '1px solid rgba(167,139,250,0.25)',
        borderRadius: '10px',
        padding: '14px 16px',
        marginBottom: '18px',
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
      }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--gold-400)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
        <div>
          <p className="dash-body" style={{ fontWeight: 700, fontSize: '13px', color: 'var(--navy-900)' }}>
            Encrypted Master Repository
          </p>
          <p className="dash-label" style={{ fontSize: '11px', marginTop: '2px' }}>
            All documents are frozen, encrypted, and access-logged. GDPR Article 9 special categories are automatically flagged.
          </p>
        </div>
      </div>

      {/* ── Stats Row ── */}
      <div className="tool-stats-row" style={{ marginBottom: '18px' }}>
        <div className="tool-stat">
          <p className="dash-value" style={{ fontSize: '26px' }}>{records.length}</p>
          <p className="dash-label">Documents</p>
        </div>
        <div className="tool-stat">
          <p className="dash-value" style={{ fontSize: '26px' }}>{formatSize(totalSize)}</p>
          <p className="dash-label">Total Size</p>
        </div>
        <div className="tool-stat">
          <p className="dash-value" style={{ fontSize: '26px', color: specialCategoryCount > 0 ? '#f59e0b' : undefined }}>
            {specialCategoryCount}
          </p>
          <p className="dash-label">Art. 9 Flagged</p>
        </div>
      </div>

      {/* ── Tabs ── */}
      <div style={{ display: 'flex', gap: '4px', marginBottom: '16px', borderBottom: '1px solid var(--border-subtle)' }}>
        {(['vault', 'portability'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              padding: '8px 16px',
              fontSize: '13px',
              fontWeight: activeTab === tab ? 700 : 500,
              color: activeTab === tab ? 'var(--gold-400)' : 'var(--text-muted)',
              background: 'none',
              border: 'none',
              borderBottom: activeTab === tab ? '2px solid var(--gold-400)' : '2px solid transparent',
              cursor: 'pointer',
              textTransform: 'capitalize',
            }}
          >
            {tab === 'vault' ? '🔒 Vault Documents' : '📦 GDPR Portability'}
          </button>
        ))}
      </div>

      {/* ── VAULT TAB ── */}
      {activeTab === 'vault' && (
        <>
          {/* Load error banner */}
          {loadError && (
            <div style={{
              padding: '12px 14px',
              background: 'rgba(220,38,38,0.08)',
              border: '1px solid rgba(220,38,38,0.3)',
              borderRadius: '10px',
              marginBottom: '14px',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '10px',
            }}>
              <span style={{ flexShrink: 0, fontSize: '15px' }}>⚠️</span>
              <div style={{ flex: 1 }}>
                <p className="dash-body" style={{ fontSize: '13px', color: '#b91c1c', fontWeight: 600, margin: 0 }}>
                  Vault failed to load
                </p>
                <p className="dash-label" style={{ fontSize: '12px', color: '#b91c1c', margin: '2px 0 0', wordBreak: 'break-word' }}>
                  {loadError}
                </p>
                <button
                  onClick={() => userId && loadVaultRecords(userId)}
                  style={{
                    marginTop: '8px',
                    padding: '5px 12px',
                    fontSize: '12px',
                    fontWeight: 600,
                    color: '#b91c1c',
                    background: 'rgba(220,38,38,0.06)',
                    border: '1px solid rgba(220,38,38,0.3)',
                    borderRadius: '8px',
                    cursor: 'pointer',
                  }}
                >
                  Retry
                </button>
              </div>
            </div>
          )}

          {/* Search + filter */}
          <div className="tool-filter-row">
            <input
              className="tool-input"
              placeholder="Search vault…"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{ flex: 1 }}
            />
            <select
              className="tool-input"
              value={filterCategory}
              onChange={e => setFilterCategory(e.target.value)}
              style={{ width: 'auto' }}
            >
              <option value="all">All Types</option>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {/* Upload button */}
          <div className="tool-section-header" style={{ marginTop: '14px', marginBottom: '12px' }}>
            <p className="dash-label">{filtered.length} document{filtered.length !== 1 ? 's' : ''}</p>
            <button className="tool-add-btn" onClick={() => setShowAddForm(!showAddForm)}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Upload to Vault
            </button>
          </div>

          {downloadError && (
            <div
              role="alert"
              style={{
                padding: '10px 12px',
                marginBottom: '12px',
                background: 'rgba(239,68,68,0.08)',
                border: '1px solid rgba(239,68,68,0.35)',
                borderRadius: '8px',
                display: 'flex',
                justifyContent: 'space-between',
                gap: '12px',
                alignItems: 'flex-start',
              }}
            >
              <p className="dash-body" style={{ fontSize: '12px', color: '#dc2626', margin: 0 }}>{downloadError}</p>
              <button
                type="button"
                className="tool-icon-btn"
                aria-label="Dismiss download error"
                onClick={() => setDownloadError(null)}
                style={{ flexShrink: 0 }}
              >
                ×
              </button>
            </div>
          )}

          {/* Upload form */}
          {showAddForm && (
            <div className="tool-add-form">
              {!activeCaseId && (
                <div style={{ padding: '10px 12px', background: 'rgba(245,158,11,0.10)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: '8px', marginBottom: '10px' }}>
                  <p className="dash-body" style={{ fontSize: '12px', color: '#f59e0b' }}>
                    ⚠️ No active case selected. Please select a case to upload documents to the Vault.
                  </p>
                </div>
              )}
              <div className="tool-file-drop">
                <input type="file" id="vault-file-input" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) setSelectedFile(f); }} />
                <label htmlFor="vault-file-input" className="tool-file-label">
                  {selectedFile ? (
                    <span className="dash-body" style={{ color: 'var(--gold-400)', fontSize: '13px' }}>
                      {fileIcon(selectedFile.type, selectedFile.name)} {selectedFile.name} ({formatSize(selectedFile.size)})
                    </span>
                  ) : (
                    <>
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" />
                      </svg>
                      <span className="dash-body" style={{ fontSize: '13px' }}>Click to select a file</span>
                    </>
                  )}
                </label>
              </div>
              <select className="tool-input" value={newFile.category} onChange={e => setNewFile(p => ({ ...p, category: e.target.value }))}>
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <input
                className="tool-input"
                placeholder="Description (optional — used for Article 9 classification)"
                value={newFile.description}
                onChange={e => setNewFile(p => ({ ...p, description: e.target.value }))}
              />
              {(detectArticle9Client(`${newFile.description} ${newFile.category}`) || ARTICLE9_CATEGORIES.includes(newFile.category)) && (
                <div style={{ padding: '8px 12px', background: 'rgba(245,158,11,0.10)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: '8px' }}>
                  <p className="dash-body" style={{ fontSize: '11px', color: '#f59e0b' }}>
                    🔶 Article 9 Special Category detected — enhanced access logging will apply to this document.
                  </p>
                </div>
              )}
              {uploadError && <p style={{ color: 'var(--danger)', fontSize: '12px' }}>{uploadError}</p>}
              <div className="tool-form-actions">
                <button className="tool-btn-secondary" onClick={() => { setShowAddForm(false); setSelectedFile(null); setUploadError(null); }}>Cancel</button>
                <button className="tool-btn-primary" onClick={handleUpload} disabled={!selectedFile || uploading || !activeCaseId}>
                  {uploading ? 'Uploading…' : 'Upload to Vault'}
                </button>
              </div>
            </div>
          )}

          {/* Document list */}
          {filtered.length === 0 ? (
            <div className="tool-empty-state">
              <div className="tool-empty-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </div>
              <p className="dash-body" style={{ fontSize: '13px', textAlign: 'center' }}>
                {searchQuery || filterCategory !== 'all' ?'No documents match your search.' :'Your vault is empty. Upload your first document.'}
              </p>
            </div>
          ) : (
            <div className="tool-file-list">
              {filtered.map(record => {
                const fu = record.file_uploads;
                const isExpanded = expandedRecord === record.vault_id;
                return (
                  <div key={record.vault_id} className="tool-file-item" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '0' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                      <div className="tool-file-icon">{fileIcon(fu?.mime_type || null, record.doc_name)}</div>
                      <div className="tool-file-info" style={{ flex: 1, minWidth: 0 }}>
                        <p className="dash-body" style={{ color: 'var(--navy-900)', fontWeight: 600, fontSize: '13px', wordBreak: 'break-all' }}>
                          {record.doc_name}
                        </p>
                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap', marginTop: '3px' }}>
                          <CaseIdBadge caseId={record.case_id} />
                          {record.special_category && (
                            <span className="tool-badge" style={{ background: 'rgba(245,158,11,0.15)', color: '#f59e0b', border: '1px solid rgba(245,158,11,0.3)', fontSize: '10px', padding: '1px 6px', borderRadius: '4px' }}>
                              🔶 Art. 9
                            </span>
                          )}
                          <span className="tool-badge tool-badge--blue">{record.doc_type}</span>
                          <span className="tool-badge" style={{ background: 'rgba(34,197,94,0.10)', color: '#22c55e', border: '1px solid rgba(34,197,94,0.25)', fontSize: '10px', padding: '1px 6px', borderRadius: '4px' }}>
                            🔒 {record.encryption_status}
                          </span>
                          {record.version > 1 && (
                            <span className="tool-badge" style={{ background: 'rgba(167,139,250,0.12)', color: '#a78bfa', border: '1px solid rgba(167,139,250,0.3)', fontSize: '10px', padding: '1px 6px', borderRadius: '4px' }}>
                              v{record.version}
                            </span>
                          )}
                          <span className="dash-label" style={{ fontSize: '11px' }}>{formatSize(fu?.file_size || null)}</span>
                          <span className="dash-label" style={{ fontSize: '11px' }}>{formatDateShort(record.stored_at)}</span>
                        </div>
                        {record.source_tool && record.source_tool !== 'secure-vault' && (
                          <p className="dash-label" style={{ fontSize: '11px', marginTop: '2px' }}>
                            Source: {record.source_tool.replace(/-/g, ' ')}
                          </p>
                        )}
                        {record.description && (
                          <p className="dash-body" style={{ fontSize: '12px', marginTop: '2px', color: 'var(--text-muted)' }}>{record.description}</p>
                        )}
                      </div>
                      <div className="tool-file-actions" style={{ flexShrink: 0 }}>
                        <button
                          className="tool-icon-btn"
                          onClick={() => setExpandedRecord(isExpanded ? null : record.vault_id)}
                          aria-label="View vault record details"
                          title="View details"
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                          </svg>
                        </button>
                        <button
                          className="tool-icon-btn"
                          onClick={() => handleDownload(record)}
                          aria-label="Download original file"
                          title={
                            fu?.storage_path || record.file_upload_id
                              ? 'Download original file'
                              : 'Download (will try to locate original file)'
                          }
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
                          </svg>
                        </button>
                      </div>
                    </div>

                    {/* Expanded vault record details */}
                    {isExpanded && (
                      <div style={{
                        marginTop: '10px',
                        padding: '10px 12px',
                        background: 'rgba(26,53,96,0.04)',
                        borderRadius: '8px',
                        border: '1px solid var(--border-subtle)',
                        fontSize: '12px',
                      }}>
                        <p className="dash-label" style={{ fontWeight: 700, marginBottom: '6px', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                          Vault Record — {record.vault_id.slice(0, 8)}…
                        </p>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 12px' }}>
                          <p className="dash-label" style={{ fontSize: '11px' }}>Stored: {new Date(record.stored_at).toLocaleString('en-GB')}</p>
                          <p className="dash-label" style={{ fontSize: '11px' }}>Frozen: {record.frozen ? '✅ Yes' : '❌ No'}</p>
                          <p className="dash-label" style={{ fontSize: '11px' }}>Encryption: {record.encryption_status}</p>
                          <p className="dash-label" style={{ fontSize: '11px' }}>Version: {record.version}</p>
                          <p className="dash-label" style={{ fontSize: '11px' }}>Special Category: {record.special_category ? '🔶 Article 9' : 'No'}</p>
                          <p className="dash-label" style={{ fontSize: '11px' }}>Source Tool: {record.source_tool || '—'}</p>
                        </div>
                        <p className="dash-label" style={{ fontSize: '10px', marginTop: '6px', color: 'var(--text-muted)' }}>
                          Every access to this document is logged to the immutable audit trail. This record cannot be modified or deleted (GDPR Article 5(1)(f)).
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ── PORTABILITY TAB ── */}
      {activeTab === 'portability' && (
        <div>
          <div style={{
            padding: '14px 16px',
            background: 'rgba(34,197,94,0.06)',
            border: '1px solid rgba(34,197,94,0.2)',
            borderRadius: '10px',
            marginBottom: '16px',
          }}>
            <p className="dash-body" style={{ fontWeight: 700, fontSize: '13px', marginBottom: '4px' }}>
              GDPR Article 20 — Right to Data Portability
            </p>
            <p className="dash-label" style={{ fontSize: '12px', lineHeight: '1.5' }}>
              Export all your vault documents as a structured package. The export includes a manifest listing every document with its doc_id, doc_type, upload_date, and case_id in machine-readable JSON format.
            </p>
          </div>

          {!activeCaseId ? (
            <div style={{ padding: '12px', background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)', borderRadius: '8px' }}>
              <p className="dash-body" style={{ fontSize: '13px', color: '#f59e0b' }}>
                ⚠️ Please select an active case to generate a portability export.
              </p>
            </div>
          ) : (
            <>
              <button
                className="tool-btn-primary"
                onClick={handlePortabilityExport}
                disabled={portabilityLoading}
                style={{ width: '100%', marginBottom: '16px' }}
              >
                {portabilityLoading ? (
                  <>
                    <div className="tool-spinner" style={{ width: '14px', height: '14px', marginRight: '8px' }} />
                    Generating Export…
                  </>
                ) : (
                  '📦 Generate Portability Export'
                )}
              </button>

              {portabilityManifest !== null && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <div>
                      <p className="dash-body" style={{ fontWeight: 700, fontSize: '13px' }}>
                        Export Ready — {portabilityManifest.length} document{portabilityManifest.length !== 1 ? 's' : ''}
                      </p>
                      {portabilityExportedAt && (
                        <p className="dash-label" style={{ fontSize: '11px' }}>
                          Generated: {new Date(portabilityExportedAt).toLocaleString('en-GB')}
                        </p>
                      )}
                    </div>
                    <button className="tool-btn-secondary" onClick={downloadPortabilityManifest} style={{ fontSize: '12px' }}>
                      ⬇ Download JSON
                    </button>
                  </div>

                  {portabilityManifest.length === 0 ? (
                    <p className="dash-body" style={{ fontSize: '13px', color: 'var(--text-muted)', textAlign: 'center', padding: '20px 0' }}>
                      No documents found in the vault for this case.
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {portabilityManifest.map((item, i) => (
                        <div key={item.vault_id} style={{
                          padding: '10px 12px',
                          background: 'var(--surface-raised)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <p className="dash-body" style={{ fontWeight: 600, fontSize: '12px', wordBreak: 'break-all' }}>
                              {i + 1}. {item.doc_name}
                            </p>
                            {item.special_category && (
                              <span style={{ fontSize: '10px', color: '#f59e0b', flexShrink: 0, marginLeft: '8px' }}>🔶 Art.9</span>
                            )}
                          </div>
                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
                            <span className="dash-label" style={{ fontSize: '10px' }}>Type: {item.doc_type}</span>
                            <span className="dash-label" style={{ fontSize: '10px' }}>Uploaded: {new Date(item.upload_date).toLocaleDateString('en-GB')}</span>
                            <span className="dash-label" style={{ fontSize: '10px' }}>v{item.version}</span>
                          </div>
                          <p className="dash-label" style={{ fontSize: '10px', marginTop: '3px', wordBreak: 'break-all' }}>
                            ID: {item.doc_id}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
