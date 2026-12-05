/**
 * CourtCraft Advocate™ — Pilot Access Gate & Feature Flags
 * © 2024–2026 CourtCraft Advocate Ltd. All rights reserved.
 *
 * Restricted pilot mode for phased UK launch compliance.
 * Controls access during the compliance completion period.
 *
 * PILOT MODE ACTIVATION:
 * Set NEXT_PUBLIC_PILOT_MODE=true in .env to enable restricted access.
 * Set NEXT_PUBLIC_PILOT_INVITE_CODES=CODE1,CODE2,CODE3 for invite-only access.
 *
 * FEATURE FLAGS:
 * Each flag can be toggled independently to enable/disable features during pilot.
 */

// ── Pilot Mode Configuration ─────────────────────────────────────────────────

export const PILOT_CONFIG = {
  /**
   * Master switch — when true, the platform is in restricted pilot mode.
   * Unauthenticated visitors see the pilot gate instead of the homepage.
   * Authenticated users without pilot access are redirected to the waitlist.
   */
  PILOT_MODE_ENABLED: process.env.NEXT_PUBLIC_PILOT_MODE === 'true',

  /**
   * Comma-separated invite codes for pilot access.
   * Users must enter a valid code to register during pilot mode.
   */
  PILOT_INVITE_CODES: (process.env.NEXT_PUBLIC_PILOT_INVITE_CODES || '')
    .split(',')
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean),

  /**
   * Maximum number of pilot users allowed.
   * Set to 0 for unlimited.
   */
  PILOT_MAX_USERS: parseInt(process.env.NEXT_PUBLIC_PILOT_MAX_USERS || '50', 10),

  /**
   * Pilot phase label shown to users.
   */
  PILOT_PHASE_LABEL: process.env.NEXT_PUBLIC_PILOT_PHASE_LABEL || 'Restricted Pilot — Phase 1',

  /**
   * Contact email for pilot access requests.
   */
  PILOT_CONTACT_EMAIL: 'pilot@courtcraftadvocate.com',
};

// ── Feature Flags ─────────────────────────────────────────────────────────────

export const FEATURE_FLAGS = {
  /**
   * AI-assisted legal guidance (core feature).
   * Disable during compliance review if required.
   */
  AI_LEGAL_GUIDANCE: process.env.NEXT_PUBLIC_FF_AI_LEGAL_GUIDANCE !== 'false',

  /**
   * McKenzie Friend session booking.
   * Disable until DPA with Calendly is executed.
   */
  MCKENZIE_FRIEND_BOOKING: process.env.NEXT_PUBLIC_FF_MCKENZIE_BOOKING !== 'false',

  /**
   * Document builder (AI document generation).
   * Disable during compliance review if required.
   */
  DOCUMENT_BUILDER: process.env.NEXT_PUBLIC_FF_DOCUMENT_BUILDER !== 'false',

  /**
   * Case management tools.
   */
  CASE_MANAGEMENT: process.env.NEXT_PUBLIC_FF_CASE_MANAGEMENT !== 'false',

  /**
   * Secure vault (file upload and storage).
   */
  SECURE_VAULT: process.env.NEXT_PUBLIC_FF_SECURE_VAULT !== 'false',

  /**
   * Legal research (Perplexity AI integration).
   * Disable until DPA with Perplexity is executed.
   */
  LEGAL_RESEARCH: process.env.NEXT_PUBLIC_FF_LEGAL_RESEARCH !== 'false',

  /**
   * Payment processing (Stripe).
   * Disable during pilot if free access is preferred.
   */
  PAYMENTS: process.env.NEXT_PUBLIC_FF_PAYMENTS !== 'false',

  /**
   * Blog and public content.
   */
  BLOG: process.env.NEXT_PUBLIC_FF_BLOG !== 'false',

  /**
   * DPIA page — always enabled for compliance transparency.
   */
  DPIA_PAGE: true,

  /**
   * GDPR compliance centre — always enabled.
   */
  GDPR_CENTRE: true,
};

// ── Pilot Access Validation ───────────────────────────────────────────────────

/**
 * Validates a pilot invite code.
 * Returns true if the code is valid or if pilot mode is not enabled.
 */
export function validatePilotCode(code: string): boolean {
  if (!PILOT_CONFIG.PILOT_MODE_ENABLED) return true;
  if (PILOT_CONFIG.PILOT_INVITE_CODES.length === 0) return true;
  return PILOT_CONFIG.PILOT_INVITE_CODES.includes(code.trim().toUpperCase());
}

/**
 * Returns true if the platform is in open access mode (pilot disabled).
 */
export function isOpenAccess(): boolean {
  return !PILOT_CONFIG.PILOT_MODE_ENABLED;
}

/**
 * Returns the current pilot phase label.
 */
export function getPilotPhaseLabel(): string {
  return PILOT_CONFIG.PILOT_PHASE_LABEL;
}
