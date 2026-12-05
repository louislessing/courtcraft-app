/**
 * PROMPT BLOCK 4.1 — TOOL 1: DOCUMENT UPLOADER
 * PROMPT BLOCK 3.2 — CROSS-TOOL DATA FLOW
 *
 * Governing Rules:
 * 1. Every uploaded document is classified on receipt using RAG-assisted document taxonomy
 * 2. FROZEN on upload: doc.frozen = TRUE immediately — cannot be reversed
 * 3. Write to documents table: doc_id, case_id, doc_type, doc_name, upload_date, source_tool='document_uploader', frozen=TRUE
 * 4. Execute full Cross-Tool Data Flow sequence (Segment 3, Block 3.2) immediately on classification
 * 5. Generate upload confirmation: document name, classification, case_id, tools pushed to, vault confirmation
 * 6. Write to audit_log on every upload
 * 7. Unclassified: assign doc_type='Other', flag for manual review, notify user
 * 8. Special category data check: Article 9 handling protocol
 *
 * Cross-Tool Data Flow (5 steps):
 * STEP 1: Write to documents table
 * STEP 2: Write to vault table
 * STEP 3: Write to audit_log
 * STEP 4: Execute Document Push System evaluation
 * STEP 5: Trigger alert evaluation
 */

import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { materialiseDocuments, type SyncableDocument } from '@/lib/toolSync';

// ─── FULL RAG Document Taxonomy (Prompt Block 4.1) ──────────────────────────
// All 30 classification types as specified
export const DOCUMENT_TAXONOMY = [
  'C100',
  'C1A',
  'C79',
  'FL401',
  'D8',
  'Form E',
  'Form A',
  'Position Statement',
  'Witness Statement',
  'Section 7 Report',
  'Section 37 Report',
  'Expert Report',
  'Court Order',
  'Non-Molestation Order',
  'Occupation Order',
  'Medical Record',
  'Financial Document',
  'Invoice',
  'Cost Schedule',
  'Correspondence (Legal)',
  'Correspondence (Other Party)',
  'CAFCASS Document',
  'School Report',
  'Police Disclosure',
  'Social Services Document',
  'Evidence (Photograph)',
  'Evidence (Document)',
  'Parenting Plan',
  'Chronology',
  'Allegations Schedule',
  'Other',
] as const;

export type DocumentTaxonomyType = typeof DOCUMENT_TAXONOMY[number];

// ─── RAG doc_type classification map ────────────────────────────────────────
// Maps AI-returned document type strings to canonical taxonomy values
const DOC_TYPE_MAP: Array<{ patterns: string[]; canonical: DocumentTaxonomyType }> = [
  { patterns: ['c100', 'c 100', 'form c100', 'children act application'], canonical: 'C100' },
  { patterns: ['c1a', 'c 1a', 'form c1a', 'allegations of harm'], canonical: 'C1A' },
  { patterns: ['c79', 'c 79', 'enforcement application'], canonical: 'C79' },
  { patterns: ['fl401', 'fl 401', 'non-molestation application', 'occupation order application', 'domestic abuse application'], canonical: 'FL401' },
  { patterns: ['d8', 'd 8', 'divorce petition', 'dissolution petition'], canonical: 'D8' },
  { patterns: ['form e', 'financial statement', 'financial disclosure form'], canonical: 'Form E' },
  { patterns: ['form a', 'financial remedy application', 'ancillary relief'], canonical: 'Form A' },
  { patterns: ['position statement', 'position paper', 'opening statement'], canonical: 'Position Statement' },
  { patterns: ['witness statement', 'statement of evidence', 'sworn statement', 'affidavit'], canonical: 'Witness Statement' },
  { patterns: ['section 7', 'section7', 's7 report', 'cafcass section 7', 'welfare report'], canonical: 'Section 7 Report' },
  { patterns: ['section 37', 'section37', 's37 report', 'local authority investigation'], canonical: 'Section 37 Report' },
  { patterns: ['expert report', 'expert evidence', 'independent expert', 'psychologist report', 'psychiatrist report', 'medical expert'], canonical: 'Expert Report' },
  { patterns: ['court order', 'order of the court', 'judicial order', 'consent order', 'directions order', 'final order', 'interim order'], canonical: 'Court Order' },
  { patterns: ['non-molestation order', 'non molestation order', 'nmo', 'injunction order'], canonical: 'Non-Molestation Order' },
  { patterns: ['occupation order', 'ouster order', 'exclusion order'], canonical: 'Occupation Order' },
  { patterns: ['medical record', 'medical report', 'gp record', 'hospital record', 'clinical record', 'health record'], canonical: 'Medical Record' },
  { patterns: ['financial document', 'bank statement', 'payslip', 'tax return', 'p60', 'p45', 'mortgage statement', 'pension statement', 'financial schedule'], canonical: 'Financial Document' },
  { patterns: ['invoice', 'bill', 'receipt', 'payment request'], canonical: 'Invoice' },
  { patterns: ['cost schedule', 'schedule of costs', 'costs estimate', 'n260', 'costs budget'], canonical: 'Cost Schedule' },
  { patterns: ['legal correspondence', 'solicitor letter', 'barrister letter', 'legal letter', 'without prejudice', 'open letter to solicitor'], canonical: 'Correspondence (Legal)' },
  { patterns: ['correspondence', 'letter', 'email', 'communication from other party', 'other party correspondence'], canonical: 'Correspondence (Other Party)' },
  { patterns: ['cafcass', 'cafcass document', 'cafcass report', 'cafcass letter', 'cafcass safeguarding'], canonical: 'CAFCASS Document' },
  { patterns: ['school report', 'teacher report', 'educational report', 'school letter', 'senco report'], canonical: 'School Report' },
  { patterns: ['police disclosure', 'police report', 'police record', 'dbs check', 'criminal record', 'police national computer', 'pnc'], canonical: 'Police Disclosure' },
  { patterns: ['social services', 'local authority', 'children services', 'social worker report', 'core assessment', 'child protection plan', 'lac review'], canonical: 'Social Services Document' },
  { patterns: ['photograph', 'photo evidence', 'image evidence', 'picture evidence'], canonical: 'Evidence (Photograph)' },
  { patterns: ['evidence', 'exhibit', 'documentary evidence'], canonical: 'Evidence (Document)' },
  { patterns: ['parenting plan', 'child arrangements plan', 'co-parenting plan'], canonical: 'Parenting Plan' },
  { patterns: ['chronology', 'timeline', 'schedule of events', 'history of proceedings'], canonical: 'Chronology' },
  { patterns: ['allegations schedule', 'scott schedule', 'schedule of allegations', 'pd12j schedule'], canonical: 'Allegations Schedule' },
];

// ─── Article 9 Special Category Keywords ────────────────────────────────────
// Prompt Block 4.1 Rule 8: domestic abuse, health, mental health, ethnicity, religion, immigration
const ARTICLE_9_KEYWORDS = [
  // Domestic abuse
  'domestic abuse', 'domestic violence', 'coercive control', 'non-molestation', 'occupation order',
  'dv', 'dvpo', 'harassment', 'stalking', 'abuse', 'assault', 'battery',
  // Health information
  'medical', 'health', 'diagnosis', 'treatment', 'hospital', 'gp', 'clinical', 'prescription',
  'surgery', 'disability', 'chronic', 'illness', 'condition', 'medication',
  // Mental health
  'mental health', 'mental illness', 'psychiatric', 'psychology', 'depression', 'anxiety',
  'ptsd', 'schizophrenia', 'bipolar', 'personality disorder', 'self-harm', 'suicide',
  'therapy', 'counselling', 'camhs', 'section 2', 'section 3', 'mha',
  // Ethnicity
  'ethnicity', 'ethnic', 'race', 'racial', 'nationality', 'national origin',
  // Religion
  'religion', 'religious', 'faith', 'church', 'mosque', 'synagogue', 'temple', 'belief',
  // Immigration status
  'immigration', 'visa', 'asylum', 'refugee', 'leave to remain', 'deportation',
  'undocumented', 'citizenship', 'naturalisation', 'home office',
];

/**
 * Detect Article 9 special category data in document content
 * Returns true if any special category indicator is found
 */
export function detectSpecialCategory(
  fileName: string,
  docType: DocumentTaxonomyType,
  aiSummary: string | null,
  aiKeyFacts: string[] | null
): boolean {
  // Certain doc types always trigger special category
  const specialCategoryTypes: DocumentTaxonomyType[] = [
    'Medical Record',
    'Non-Molestation Order',
    'Occupation Order',
    'Police Disclosure',
    'Social Services Document',
    'Section 7 Report',
    'Section 37 Report',
  ];
  if (specialCategoryTypes.includes(docType)) return true;

  // Keyword scan across all available text
  const textToScan = [
    fileName,
    aiSummary || '',
    ...(aiKeyFacts || []),
  ].join(' ').toLowerCase();

  return ARTICLE_9_KEYWORDS.some(kw => textToScan.includes(kw));
}

/**
 * RAG-assisted document classification
 * Returns canonical taxonomy type or 'Other' if unclassified
 * Also returns a flag indicating if classification was confident
 */
export function classifyDocType(
  aiDocumentType: string | null,
  category: string | null
): { docType: DocumentTaxonomyType; confident: boolean } {
  const raw = (aiDocumentType || category || '').toLowerCase().trim();

  if (!raw) {
    return { docType: 'Other', confident: false };
  }

  for (const entry of DOC_TYPE_MAP) {
    for (const pattern of entry.patterns) {
      if (raw.includes(pattern)) {
        return { docType: entry.canonical, confident: true };
      }
    }
  }

  // Check if AI returned a value that exactly matches a taxonomy type
  const exactMatch = DOCUMENT_TAXONOMY.find(
    t => t.toLowerCase() === raw
  );
  if (exactMatch) {
    return { docType: exactMatch, confident: true };
  }

  // Could not classify with confidence
  return { docType: 'Other', confident: false };
}

// ─── Push routing rules per Prompt Block 3.2 ────────────────────────────────
export function getPushTargetsForDocType(docType: DocumentTaxonomyType): string[] {
  const targets: string[] = [];

  // Court Report Builder + Document Investigator + Case Management
  const courtReportTypes: DocumentTaxonomyType[] = [
    'Court Order', 'Non-Molestation Order', 'Occupation Order',
    'Position Statement', 'Witness Statement', 'Section 7 Report', 'Section 37 Report',
    'Expert Report', 'CAFCASS Document', 'Chronology', 'Allegations Schedule',
  ];
  if (courtReportTypes.includes(docType)) {
    targets.push('court_report_builder', 'document_investigator', 'case_management');
  }

  // Court Filing Tracker
  const filingTypes: DocumentTaxonomyType[] = [
    'Court Order', 'Non-Molestation Order', 'Occupation Order',
    'C100', 'C1A', 'C79', 'FL401', 'D8', 'Form A',
  ];
  if (filingTypes.includes(docType)) {
    if (!targets.includes('court_filing_tracker')) targets.push('court_filing_tracker');
  }

  // Finance Tracker
  const financeTypes: DocumentTaxonomyType[] = [
    'Form E', 'Form A', 'Cost Schedule', 'Invoice', 'Financial Document',
  ];
  if (financeTypes.includes(docType)) {
    if (!targets.includes('finance_tracker')) targets.push('finance_tracker');
  }

  // Document Investigator (additional types)
  const investigatorTypes: DocumentTaxonomyType[] = [
    'Court Order', 'Non-Molestation Order', 'Occupation Order',
    'Correspondence (Legal)', 'Correspondence (Other Party)',
    'Evidence (Document)', 'Evidence (Photograph)',
    'Witness Statement', 'Police Disclosure', 'Social Services Document',
    'Allegations Schedule',
  ];
  if (investigatorTypes.includes(docType)) {
    if (!targets.includes('document_investigator')) targets.push('document_investigator');
  }

  // Communications Logger — correspondence, evidence messages, letters
  const commsTypes: DocumentTaxonomyType[] = [
    'Correspondence (Legal)', 'Correspondence (Other Party)',
    'Evidence (Document)', 'Evidence (Photograph)', 'Police Disclosure',
  ];
  if (commsTypes.includes(docType)) {
    if (!targets.includes('communications_logger')) targets.push('communications_logger');
  }

  // Chronology / Timeline
  if (docType === 'Chronology' || docType === 'Allegations Schedule') {
    if (!targets.includes('chronology')) targets.push('chronology');
  }

  // ALL doc_types → Secure Vault (always) + Case Management (always)
  if (!targets.includes('secure_vault')) targets.push('secure_vault');
  if (!targets.includes('case_management')) targets.push('case_management');

  return [...new Set(targets)];
}

// ─── Alert evaluation rules ──────────────────────────────────────────────────
interface AlertSpec {
  alert_type: string;
  alert_message: string;
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  tool_link: string;
  due_date?: string | null;
}

export function evaluateAlerts(
  docType: DocumentTaxonomyType,
  docName: string,
  uploadDate: string
): AlertSpec[] {
  const alerts: AlertSpec[] = [];

  if (docType === 'Court Order' || docType === 'Non-Molestation Order' || docType === 'Occupation Order') {
    alerts.push({
      alert_type: 'court_order_received',
      alert_message: `${docType} uploaded: "${docName}". Review compliance obligations and any penal notice immediately.`,
      priority: 'CRITICAL',
      tool_link: 'document_investigator',
    });
  }

  if (docType === 'Section 7 Report' || docType === 'Section 37 Report' || docType === 'CAFCASS Document') {
    alerts.push({
      alert_type: 'cafcass_report_received',
      alert_message: `${docType} uploaded: "${docName}". Review recommendations and prepare response if required.`,
      priority: 'HIGH',
      tool_link: 'court_report_builder',
    });
  }

  if (['C100', 'C1A', 'C79', 'FL401', 'D8', 'Form A'].includes(docType)) {
    alerts.push({
      alert_type: 'application_received',
      alert_message: `${docType} application uploaded: "${docName}". Check filing deadlines and response requirements.`,
      priority: 'HIGH',
      tool_link: 'court_filing_tracker',
    });
  }

  if (docType === 'Position Statement') {
    alerts.push({
      alert_type: 'position_statement_uploaded',
      alert_message: `Position Statement uploaded: "${docName}". Ensure it is included in the court bundle.`,
      priority: 'MEDIUM',
      tool_link: 'court_report_builder',
    });
  }

  if (docType === 'Expert Report') {
    alerts.push({
      alert_type: 'expert_report_received',
      alert_message: `Expert Report uploaded: "${docName}". Review findings and consider impact on case strategy.`,
      priority: 'HIGH',
      tool_link: 'document_investigator',
    });
  }

  if (['Form E', 'Financial Document', 'Cost Schedule'].includes(docType)) {
    alerts.push({
      alert_type: 'financial_document_uploaded',
      alert_message: `Financial document uploaded: "${docName}". Add to Finance Tracker for case financial record.`,
      priority: 'MEDIUM',
      tool_link: 'finance_tracker',
    });
  }

  if (docType === 'Witness Statement') {
    alerts.push({
      alert_type: 'witness_statement_uploaded',
      alert_message: `Witness Statement uploaded: "${docName}". Analyse for inconsistencies in Document Investigator.`,
      priority: 'MEDIUM',
      tool_link: 'document_investigator',
    });
  }

  if (docType === 'Police Disclosure') {
    alerts.push({
      alert_type: 'police_disclosure_received',
      alert_message: `Police Disclosure uploaded: "${docName}". Review for relevant criminal history and domestic abuse indicators.`,
      priority: 'HIGH',
      tool_link: 'document_investigator',
    });
  }

  if (docType === 'Social Services Document') {
    alerts.push({
      alert_type: 'social_services_document_received',
      alert_message: `Social Services Document uploaded: "${docName}". Review for safeguarding concerns and local authority position.`,
      priority: 'HIGH',
      tool_link: 'case_management',
    });
  }

  if (docType === 'Allegations Schedule') {
    alerts.push({
      alert_type: 'allegations_schedule_uploaded',
      alert_message: `Allegations Schedule uploaded: "${docName}". Review under PD12J [in force 05/01/2026] and prepare response.`,
      priority: 'HIGH',
      tool_link: 'document_investigator',
    });
  }

  return alerts;
}

// ─── Upload Confirmation Output ──────────────────────────────────────────────
export interface UploadConfirmation {
  documentName: string;
  classificationAssigned: DocumentTaxonomyType;
  classificationConfident: boolean;
  manualReviewRequired: boolean;
  caseId: string | null;
  toolsPushedTo: string[];
  vaultConfirmed: boolean;
  specialCategoryDetected: boolean;
  article9Protocol: boolean;
  auditLogWritten: boolean;
  frozenStatus: boolean;
  timestamp: string;
}

// ─── Main 5-step trigger sequence ───────────────────────────────────────────

export interface DocumentUploadFlowInput {
  userId: string;
  caseId: string | null;
  fileUploadId: string;
  fileName: string;
  storagePath: string | null;
  aiDocumentType: string | null;
  aiSummary: string | null;
  aiKeyFacts: string[] | null;
  category: string | null;
  description: string | null;
  uploadDate: string;
}

export interface DocumentUploadFlowResult {
  success: boolean;
  docId?: string;
  vaultId?: string;
  auditLogId?: string;
  pushedTo: string[];
  alertsCreated: number;
  errors: string[];
  confirmation: UploadConfirmation;
}

export async function executeDocumentUploadFlow(
  input: DocumentUploadFlowInput
): Promise<DocumentUploadFlowResult> {
  const supabaseAdmin = createSupabaseAdmin(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const result: DocumentUploadFlowResult = {
    success: false,
    pushedTo: [],
    alertsCreated: 0,
    errors: [],
    confirmation: {
      documentName: input.fileName,
      classificationAssigned: 'Other',
      classificationConfident: false,
      manualReviewRequired: false,
      caseId: input.caseId,
      toolsPushedTo: [],
      vaultConfirmed: false,
      specialCategoryDetected: false,
      article9Protocol: false,
      auditLogWritten: false,
      frozenStatus: true,
      timestamp: input.uploadDate,
    },
  };

  // ── RAG Classification ─────────────────────────────────────────────────────
  const { docType, confident } = classifyDocType(input.aiDocumentType, input.category);
  result.confirmation.classificationAssigned = docType;
  result.confirmation.classificationConfident = confident;

  // Rule 7: If classification cannot be determined — flag for manual review
  if (!confident) {
    result.confirmation.manualReviewRequired = true;
  }

  // Rule 8: Article 9 special category detection
  const isSpecialCategory = detectSpecialCategory(
    input.fileName,
    docType,
    input.aiSummary,
    input.aiKeyFacts
  );
  result.confirmation.specialCategoryDetected = isSpecialCategory;
  result.confirmation.article9Protocol = isSpecialCategory;

  // ── STEP 1: Write to documents table ──────────────────────────────────────
  // FROZEN on upload: frozen=TRUE immediately, cannot be reversed
  let docId: string | null = null;
  try {
    const { data: docData, error: docError } = await supabaseAdmin
      .from('documents')
      .insert({
        case_id: input.caseId || null,
        user_id: input.userId,
        doc_type: docType,
        doc_name: input.fileName,
        upload_date: input.uploadDate,
        source_tool: 'document_uploader',
        file_path: input.storagePath || null,
        vault_status: true,
        pushed_to: [],
        frozen: true,           // RULE 2: FROZEN immediately, cannot be reversed
        title: input.fileName,
        status: 'complete',
      })
      .select('id')
      .single();

    if (docError || !docData) {
      result.errors.push(`STEP 1 failed: ${docError?.message || 'No data returned'}`);
    } else {
      docId = docData.id;
      result.docId = docId;
    }
  } catch (err: any) {
    result.errors.push(`STEP 1 exception: ${err?.message}`);
  }

  // ── STEP 2: Write to vault table ───────────────────────────────────────────
  // ALL documents enter the Vault on upload without exception.
  // Shape MUST match /api/ai/secure-vault register + document-push.registerInVault
  // (user_id + file_upload_id + doc_name) so Secure Vault list+download work.
  let vaultId: string | null = null;
  if (input.caseId && input.fileUploadId) {
    try {
      // Idempotent — skip if this file_upload is already in the vault
      const { data: existingVault } = await supabaseAdmin
        .from('vault')
        .select('vault_id')
        .eq('file_upload_id', input.fileUploadId)
        .eq('gdpr_erased', false)
        .maybeSingle();

      if (existingVault?.vault_id) {
        vaultId = existingVault.vault_id;
        result.vaultId = vaultId;
        result.confirmation.vaultConfirmed = true;
      } else {
        const { data: vaultData, error: vaultError } = await supabaseAdmin
          .from('vault')
          .insert({
            case_id: input.caseId,
            user_id: input.userId,
            file_upload_id: input.fileUploadId,
            doc_id: docId,
            doc_name: input.fileName,
            doc_type: docType,
            source_tool: 'document-uploader',
            description: input.description || input.aiSummary?.slice(0, 400) || null,
            stored_at: input.uploadDate,
            encryption_status: 'encrypted',
            special_category: isSpecialCategory,
            frozen: true,
            version: 1,
            access_log: [],
          })
          .select('vault_id')
          .single();

        if (vaultError || !vaultData) {
          result.errors.push(`STEP 2 failed: ${vaultError?.message || 'No data returned'}`);
        } else {
          vaultId = vaultData.vault_id;
          result.vaultId = vaultId;
          result.confirmation.vaultConfirmed = true;
        }
      }
    } catch (err: any) {
      result.errors.push(`STEP 2 exception: ${err?.message}`);
    }
  } else if (!input.caseId) {
    result.errors.push('STEP 2 skipped: no case_id — vault entry deferred until case is assigned');
  } else if (!input.fileUploadId) {
    result.errors.push('STEP 2 skipped: no file_upload_id — cannot link original file for download');
  }

  // ── STEP 3: Write to audit_log ─────────────────────────────────────────────
  // Rule 6: Write to audit_log on every upload
  if (input.caseId) {
    try {
      const { data: auditData, error: auditError } = await supabaseAdmin
        .from('audit_log')
        .insert({
          case_id: input.caseId,
          action: 'document_upload',
          tool: 'document_uploader',
          user_id: input.userId,
          timestamp: input.uploadDate,
          before_state: null,
          after_state: {
            doc_id: docId,
            doc_type: docType,
            doc_name: input.fileName,
            vault_id: vaultId,
            file_upload_id: input.fileUploadId,
            frozen: true,
            special_category: isSpecialCategory,
            classification_confident: confident,
            manual_review_required: !confident,
          },
        })
        .select('log_id')
        .single();

      if (auditError || !auditData) {
        result.errors.push(`STEP 3 failed: ${auditError?.message || 'No data returned'}`);
      } else {
        result.auditLogId = auditData.log_id;
        result.confirmation.auditLogWritten = true;
      }
    } catch (err: any) {
      result.errors.push(`STEP 3 exception: ${err?.message}`);
    }
  }

  // ── STEP 4: Document Push System evaluation ────────────────────────────────
  const pushTargets = getPushTargetsForDocType(docType);
  const successfulPushes: string[] = [];

  for (const target of pushTargets) {
    try {
      if (target === 'court_filing_tracker' && input.caseId) {
        await supabaseAdmin.from('court_filings').insert({
          user_id: input.userId,
          case_id: input.caseId,
          document_title: input.fileName,
          document_type: docType,
          submission_date: input.uploadDate.slice(0, 10),
          response_status: 'pending',
          court_name: '',
          case_number: '',
          notes: `Auto-pushed from Document Uploader. Doc type: ${docType}`,
        });
        successfulPushes.push('court_filing_tracker');
      }

      if (target === 'secure_vault') {
        // Already executed at Step 2 — record as pushed
        successfulPushes.push('secure_vault');
      }

      // Rows for these tools are written by materialiseDocuments() below
      if (['case_management', 'communications_logger', 'chronology'].includes(target) && input.caseId) {
        successfulPushes.push(target);
      }

      // UI-layer tools receive the doc via the documents table and pushed_to array
      if (['court_report_builder', 'document_investigator', 'finance_tracker'].includes(target)) {
        successfulPushes.push(target);
      }
    } catch (err: any) {
      result.errors.push(`STEP 4 push to ${target} failed: ${err?.message}`);
    }
  }

  // Update documents.pushed_to with all successful push targets
  if (docId && successfulPushes.length > 0) {
    try {
      await supabaseAdmin
        .from('documents')
        .update({ pushed_to: successfulPushes })
        .eq('id', docId);
    } catch (err: any) {
      result.errors.push(`STEP 4 pushed_to update failed: ${err?.message}`);
    }
  }

  // Keep file_uploads.pushed_to in sync so Document Investigator / other tools
  // that read from file_uploads see the same distribution state.
  if (input.fileUploadId && successfulPushes.length > 0) {
    try {
      const { data: existingFu } = await supabaseAdmin
        .from('file_uploads')
        .select('id, file_name, case_id, created_at, pushed_to, ai_summary, ai_dates, ai_document_type, category, description')
        .eq('id', input.fileUploadId)
        .maybeSingle();
      const existingPushed: string[] = Array.isArray(existingFu?.pushed_to) ? existingFu!.pushed_to : [];
      const merged = Array.from(new Set([...existingPushed, ...successfulPushes]));
      await supabaseAdmin
        .from('file_uploads')
        .update({
          pushed_to: merged,
          last_pushed_at: new Date().toISOString(),
        })
        .eq('id', input.fileUploadId);

      if (existingFu) {
        const sync = await materialiseDocuments(
          supabaseAdmin,
          input.userId,
          [{ ...(existingFu as SyncableDocument), case_id: existingFu.case_id || input.caseId || null, pushed_to: merged }],
          { activeCaseId: input.caseId || null }
        );
        result.errors.push(...sync.errors.map((e) => `STEP 4 tool sync: ${e}`));
      }
    } catch (err: any) {
      result.errors.push(`STEP 4 file_uploads.pushed_to update failed: ${err?.message}`);
    }
  }

  result.pushedTo = successfulPushes;
  result.confirmation.toolsPushedTo = successfulPushes;

  // ── STEP 5: Alert evaluation ───────────────────────────────────────────────
  if (input.caseId) {
    const alertSpecs = evaluateAlerts(docType, input.fileName, input.uploadDate);

    // Additional alert for Article 9 special category
    if (isSpecialCategory) {
      alertSpecs.push({
        alert_type: 'special_category_data',
        alert_message: `Document "${input.fileName}" contains special category data (Article 9 UK GDPR). Article 9 handling protocol applied. Stored with enhanced protection in Secure Vault.`,
        priority: 'HIGH',
        tool_link: 'secure_vault',
      });
    }

    // Additional alert for unclassified document
    if (!confident) {
      alertSpecs.push({
        alert_type: 'manual_classification_required',
        alert_message: `Document "${input.fileName}" could not be automatically classified. Please confirm the document type to ensure correct routing.`,
        priority: 'MEDIUM',
        tool_link: 'document_uploader',
      });
    }

    let alertsCreated = 0;
    for (const spec of alertSpecs) {
      try {
        await supabaseAdmin.from('alerts').insert({
          case_id: input.caseId,
          alert_type: spec.alert_type,
          alert_message: spec.alert_message,
          priority: spec.priority,
          due_date: spec.due_date || null,
          tool_link: spec.tool_link,
          dismissed: false,
          created_at: input.uploadDate,
        });
        alertsCreated++;
      } catch (err: any) {
        result.errors.push(`STEP 5 alert creation failed: ${err?.message}`);
      }
    }

    result.alertsCreated = alertsCreated;
  }

  result.success = result.errors.filter(e => !e.startsWith('STEP 2 skipped')).length === 0;
  return result;
}
