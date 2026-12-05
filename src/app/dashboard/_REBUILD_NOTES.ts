/**
 * ============================================================
 * CourtCraft Advocate™ — Dashboard Rebuild Preparation Marker
 * © 2024–2026 CourtCraft Advocate Ltd. All rights reserved.
 * ============================================================
 *
 * STATUS: REBUILD IN PROGRESS
 * Initiated: 2026-06-06
 *
 * PURPOSE
 * -------
 * This file marks the start of the full dashboard replacement
 * sequence (~40 sequential prompts). It documents what MUST be
 * preserved and what will be replaced.
 *
 * PRESERVED — DO NOT TOUCH
 * -------------------------
 * 1. All Supabase tables and client data:
 *    - profiles, file_uploads, case_management, court_filings
 *    - mckenzie_sessions, insight_schedules, ai_conversation_history
 *    - gdpr_requests, document_embeddings, hearing_prep_checklists
 *    - finance_tracker, communications_log, outcome_tracker
 *    - secure_vault, court_date_reminders, child_contacts
 *
 * 2. All API routes under src/app/api/ — zero modifications:
 *    - /api/ai/*          (courtcraft-agent, chat-completion, etc.)
 *    - /api/documents/*   (process, vault read/write/extract)
 *    - /api/payment/*     (checkout, confirm, mckenzie-intent)
 *    - /api/gdpr/*        (erasure, portability)
 *    - /api/auth/*        (verification, signup, demo-login)
 *    - /api/webhooks/*    (stripe)
 *    - /api/admin/*       (auth, data, diagnostics, health-alerts)
 *    - /api/mckenzie/*    (create-session, webhook)
 *    - /api/email/*       (paywall-unlock, trial-countdown)
 *
 * 3. All integrations and their keys:
 *    - Supabase (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY)
 *    - Stripe (STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_PRICE_ID_GBP)
 *    - Anthropic, OpenAI, Perplexity (via API routes — not touched)
 *    - Resend (RESEND_API_KEY)
 *    - Notion (NOTION_API_KEY, NOTION_BLOG_DATABASE_ID)
 *    - Google Analytics (NEXT_PUBLIC_GA_MEASUREMENT_ID)
 *    - Calendly (integrated via existing components)
 *
 * 4. All contexts:
 *    - AuthContext (src/contexts/AuthContext.tsx)
 *    - ActiveCaseContext (src/contexts/ActiveCaseContext.tsx)
 *    - DashboardIntegrationContext (src/contexts/DashboardIntegrationContext.tsx)
 *    - JurisdictionContext (src/contexts/JurisdictionContext.tsx)
 *    - DrawerContext (src/app/dashboard/contexts/DrawerContext.tsx)
 *
 * 5. All lib utilities:
 *    - src/lib/ai/* (pgvectorService, dashRiskGate, tier2ReviewGate, etc.)
 *    - src/lib/supabase/* (client, server, blogClient)
 *    - src/lib/stripe/client.ts
 *    - src/lib/hooks/* (useChat, useTrialStatus, useDashboardToolsContext)
 *
 * 6. Supabase Edge Functions (supabase/functions/*) — untouched
 * 7. Supabase Migrations (supabase/migrations/*) — untouched
 *
 * ORIGINAL DASHBOARD FINGERPRINT
 * --------------------------------
 * Created: 2026 (see migration 20260315193000_courtcraft advocate_full_schema.sql)
 * Unique features at creation:
 *   - 18 integrated tools on a single data spine
 *   - DASH domestic abuse gate (deterministic, pre-AI)
 *   - Data sensitivity tier classification (Tier 1/2/3)
 *   - DrawerEngine pattern (all tools open as drawers)
 *   - DashboardIntelligenceBar (live cross-tool alert strip)
 *   - Hearing Preparation Checklist (auto-populated by hearing type)
 *   - Case Chronology Builder (vault-aware, court-formatted export)
 *   - Full GDPR rights dashboard (8 rights, Article 9 compliant)
 *   - pgvector RAG (voyage-3.5, 1024d, IVFFlat cosine similarity)
 *   - McKenzie Friend session booking + Stripe payment flow
 *
 * REBUILD SEQUENCE
 * ----------------
 * Each prompt in the ~40-prompt sequence will replace one
 * component or drawer at a time. This file will be updated
 * after each prompt to track progress.
 *
 * DOCUMENT STYLE STANDARD (all generated outputs)
 * -------------------------------------------------
 * Font:    Serif / semi-serif, 11–12pt body
 * Columns: Date (DD/MM/YYYY) | Event/Description | Evidence Ref
 * Tone:    Factual, concise, neutral, plain English
 * Layout:  Clean margins, page numbers, no decorative elements
 * Heading: Court name centred, case number, document title in CAPS
 *
 * ============================================================
 */

export const DASHBOARD_REBUILD_STATUS = {
  initiated: '2026-06-06',
  phase: 'PREPARATION',
  promptsCompleted: 0,
  promptsTotal: 40,
  maintenanceBannerLive: true,
  dataPreserved: true,
  apiRoutesIntact: true,
  integrationsIntact: true,
} as const;
