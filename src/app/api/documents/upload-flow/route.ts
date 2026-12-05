/**
 * POST /api/documents/upload-flow
 * Triggers Prompt Block 4.1 — Tool 1: Document Uploader
 * Triggers Prompt Block 3.2 — Cross-Tool Data Flow Trigger Sequence
 *
 * Called after AI document processing completes in /api/documents/process
 * Executes full 5-step sequence with:
 * - Full RAG taxonomy classification (30 types)
 * - frozen=TRUE on upload
 * - Article 9 special category detection
 * - Upload confirmation output
 * - Audit log on every upload
 * - Manual review flag for unclassified documents
 */

import { NextRequest, NextResponse } from 'next/server';
import { executeDocumentUploadFlow } from '@/lib/documentUploadFlow';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      userId,
      caseId,
      fileUploadId,
      fileName,
      storagePath,
      aiDocumentType,
      aiSummary,
      aiKeyFacts,
      category,
      description,
    } = body;

    if (!userId || !fileUploadId || !fileName) {
      return NextResponse.json(
        { error: 'Missing required fields: userId, fileUploadId, fileName' },
        { status: 400 }
      );
    }

    const uploadDate = new Date().toISOString();

    const flowResult = await executeDocumentUploadFlow({
      userId,
      caseId: caseId || null,
      fileUploadId,
      fileName,
      storagePath: storagePath || null,
      aiDocumentType: aiDocumentType || null,
      aiSummary: aiSummary || null,
      aiKeyFacts: aiKeyFacts || null,
      category: category || null,
      description: description || null,
      uploadDate,
    });

    return NextResponse.json({
      success: flowResult.success,
      docId: flowResult.docId,
      vaultId: flowResult.vaultId,
      auditLogId: flowResult.auditLogId,
      pushedTo: flowResult.pushedTo,
      alertsCreated: flowResult.alertsCreated,
      errors: flowResult.errors,
      confirmation: flowResult.confirmation,
    });
  } catch (err: any) {
    console.error('Document upload flow error:', err);
    return NextResponse.json(
      { error: 'Upload flow failed', details: err?.message || String(err) },
      { status: 500 }
    );
  }
}
