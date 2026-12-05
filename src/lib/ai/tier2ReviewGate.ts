/**
 * ⚠️  TRADE SECRET — CONFIDENTIAL
 * CourtCraft Advocate
 * Asset ID: TS-015 (per Trade Secrets Register v1.0, dated 07 June 2026)
 * Asset Name: Tier 2 Human Review Gate
 * Legal Basis: UK Trade Secrets (Enforcement, etc.) Regulations 2018 (SI 2018/597)
 * No access, copying, disclosure, or distribution without written NDA naming this asset by ID.
 * Violations subject to legal action under SI 2018/597 and the Computer Misuse Act 1990.
 *
 * CourtCraft Advocate™ — Tier 2 Human Review Gate
 * © 2024–2026 CourtCraft Advocate Ltd. All rights reserved.
 *
 * Implements the human review gate required for all Tier 2 (child arrangements) AI outputs.
 * Per the Six Errors Report (May 2026), AI responses on child arrangement matters must not
 * be delivered directly to the user without a human review confirmation step.
 *
 * Gate behaviour:
 * 1. AI generates response as normal
 * 2. Response is held in a pending state with a unique review token
 * 3. User sees a holding screen explaining the review requirement
 * 4. A McKenzie Friend / reviewer confirms the response is appropriate
 * 5. Confirmed response is released to the user
 *
 * For Phase 0 (pre-launch), the review confirmation is self-certification by the user
 * with a mandatory acknowledgement of the AI limitations notice.
 * Phase 1+ will require a qualified McKenzie Friend to confirm.
 */

if (typeof window !== 'undefined') {
  throw new Error('[CourtCraft] Tier 2 review gate must only be accessed server-side.');
}

export interface Tier2ReviewToken {
  token: string;
  createdAt: string;
  expiresAt: string;
  tier: 2;
  queryHash: string;
}

export interface Tier2ReviewNotice {
  heading: string;
  body: string;
  acknowledgementRequired: string;
  legalBasis: string;
  reviewType: 'self_certification' | 'mckenzie_review';
}

/**
 * Generates a review token for a Tier 2 response.
 * The token is used to identify the held response and confirm release.
 */
export function generateTier2ReviewToken(queryText: string): Tier2ReviewToken {
  const now = new Date();
  const expires = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24 hours

  // Simple hash of query for audit trail (not cryptographic)
  const queryHash = Buffer.from(queryText.slice(0, 100))
    .toString('base64')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 16);

  const token = `T2-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

  return {
    token,
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    tier: 2,
    queryHash,
  };
}

/**
 * Returns the human review notice to display to the user before releasing a Tier 2 AI response.
 * Phase 0: self-certification. Phase 1+: McKenzie Friend review.
 */
export function getTier2ReviewNotice(phase: 'phase0' | 'phase1' = 'phase0'): Tier2ReviewNotice {
  if (phase === 'phase1') {
    return {
      heading: 'Child Arrangements — McKenzie Friend Review Required',
      body: 'This response relates to child arrangements. Under CourtCraft\'s safeguarding protocol, AI guidance on child arrangements matters is reviewed by a qualified McKenzie Friend before delivery. Your response is being prepared and will be available shortly.',
      acknowledgementRequired: 'I understand this guidance has been reviewed by a McKenzie Friend and does not constitute legal advice. I will seek independent legal advice before making any decisions that affect my children.',
      legalBasis: 'Children Act 1989 s.1 — welfare of the child is the paramount consideration. CourtCraft Advocate Tier 2 Safeguarding Protocol v1.0 (May 2026).',
      reviewType: 'mckenzie_review',
    };
  }

  return {
    heading: 'Child Arrangements — Important Notice Before You Proceed',
    body: 'Your question relates to child arrangements. AI guidance on matters affecting children carries heightened responsibility. Before viewing this response, please read and acknowledge the notice below. This ensures you understand the limitations of AI guidance in child arrangements proceedings.',
    acknowledgementRequired: 'I understand that: (1) this AI response does not constitute legal advice; (2) the welfare of my children is the paramount consideration in all decisions; (3) I should seek independent legal advice, particularly from a specialist family solicitor or McKenzie Friend, before relying on this guidance in court proceedings; (4) CAFCASS and the court will make independent assessments of my children\'s welfare that may differ from this guidance.',
    legalBasis: 'Children Act 1989 s.1 (paramountcy principle). CourtCraft Advocate Tier 2 Safeguarding Protocol v1.0 (May 2026). LSA 2007 compliance — non-reserved legal activity boundary.',
    reviewType: 'self_certification',
  };
}

/**
 * Formats the Tier 2 gate header to prepend to AI responses on child arrangements matters.
 * This is injected into the system prompt to ensure the AI itself signals the tier.
 */
export function getTier2SystemPromptAddendum(): string {
  return `\n\nTIER 2 — CHILD ARRANGEMENTS MATTER: This query relates to child arrangements. You MUST:
1. Begin your response with: "⚠️ CHILD ARRANGEMENTS GUIDANCE — Please read the important notice before proceeding."
2. Emphasise throughout that the welfare of the child is the paramount consideration under s.1 Children Act 1989.
3. Recommend CAFCASS involvement and independent legal advice at least once in your response.
4. Do NOT make definitive predictions about court outcomes in child arrangements cases.
5. If the query involves any safeguarding concern, direct the user to CAFCASS (0300 456 4000) and NSPCC (0808 800 5000) immediately.`;
}
