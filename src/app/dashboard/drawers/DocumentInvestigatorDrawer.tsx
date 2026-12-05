'use client';

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useActiveCase } from '@/contexts/ActiveCaseContext';
import DocumentInvestigator from '@/components/DocumentInvestigator';

export default function DocumentInvestigatorDrawer() {
  const { user } = useAuth();
  const { activeCase } = useActiveCase();
  const supabase = useMemo(() => createClient(), []);

  const [vaultFiles, setVaultFiles] = useState<any[]>([]);

  const loadFiles = useCallback(async () => {
    if (!user) return;
    // Load files from both the Secure Vault (context='vault') and
    // Document Uploader (context='document-uploader') so the investigator
    // can analyse any file the user has uploaded.
    const { data } = await supabase
      .from('file_uploads')
      .select('id, case_id, file_name, mime_type, storage_path, context')
      .eq('user_id', user.id)
      .in('context', ['vault', 'document-uploader'])
      .not('storage_path', 'is', null)
      .order('created_at', { ascending: false });
    setVaultFiles(data || []);
  }, [user, supabase]);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  if (!user) return null;

  const caseContext = activeCase
    ? { caseTitle: activeCase.title, caseNumber: activeCase.case_number, caseType: activeCase.case_type }
    : null;

  return (
    <div className="drawer-tool-wrapper">
      <DocumentInvestigator
        secureFiles={vaultFiles}
        userId={user.id}
        caseContext={caseContext}
        onFilesChanged={loadFiles}
      />
    </div>
  );
}
