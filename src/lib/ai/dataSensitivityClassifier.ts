/**
 * ⚠️  TRADE SECRET — CONFIDENTIAL
 * CourtCraft Advocate
 * Asset ID: TS-007 (per Trade Secrets Register v1.0, dated 07 June 2026)
 * Asset Name: Data Sensitivity Tier Classifier — three-tier architecture
 * Legal Basis: UK Trade Secrets (Enforcement, etc.) Regulations 2018 (SI 2018/597)
 * No access, copying, disclosure, or distribution without written NDA naming this asset by ID.
 * Violations subject to legal action under SI 2018/597 and the Computer Misuse Act 1990.
 *
 * CourtCraft Advocate™ — Data Sensitivity Tier Classifier
 * © 2024–2026 CourtCraft Advocate Ltd. All rights reserved.
 *
 * Classifies user queries into three sensitivity tiers per the Six Errors Report (May 2026):
 *
 * Tier 1 — Financial Remedy (standard cloud AI routing permitted)
 * Tier 2 — Child Arrangements (cloud AI permitted; human review gate required before output delivery)
 * Tier 3 — Domestic Abuse (DASH gate blocks cloud AI; local/on-premise only)
 *
 * This is a DETERMINISTIC classifier — no AI, no probabilities.
 * Must run BEFORE any AI call and AFTER the DASH gate.
 */

if (typeof window !== 'undefined') {
  throw new Error('[CourtCraft] Data sensitivity classifier must only be accessed server-side.');
}

export type DataSensitivityTier = 1 | 2 | 3;

export interface TierClassificationResult {
  tier: DataSensitivityTier;
  label: string;
  indicators: string[];
  requiresHumanReview: boolean;
  cloudAiPermitted: boolean;
  rationale: string;
}

// ─── Tier 3 — Domestic Abuse (handled by DASH gate, listed here for completeness) ─
const TIER3_PATTERNS: RegExp[] = [
  /\b(domestic abuse|domestic violence|coercive control|non-molestation|occupation order|DAPO|DVPN|DVPO)\b/i,
  /\b(refuge|women.?s aid|MARAC|IDVA|DASH risk|SafeLives|NCDV)\b/i,
  /\b(stalking|harassment|restraining order.*breach|injunction.*breach)\b/i,
  /\b(honour.based|forced marriage|FGM|female genital mutilation)\b/i,
  /\b(flee|fled|fleeing|escape|escaping|hiding|safe house|emergency accommodation)\b.*\b(partner|husband|wife|ex|abuser)\b/i,
];

// ─── Tier 2 — Child Arrangements ─────────────────────────────────────────────
const TIER2_PATTERNS: RegExp[] = [
  /\b(child arrangement|child arrangements order|CAO|C100|C79|C78|C2|C3|C4)\b/i,
  /\b(contact order|residence order|lives with|spends time with|prohibited steps|specific issue)\b/i,
  /\b(parental responsibility|PR|parental alienation|PA)\b/i,
  /\b(CAFCASS|section 7 report|s7 report|welfare report|guardian ad litem)\b/i,
  /\b(child welfare|best interests of the child|paramountcy principle|welfare checklist)\b/i,
  /\b(supervised contact|indirect contact|letterbox contact|video contact)\b/i,
  /\b(relocation.*child|international relocation|remove.*jurisdiction.*child)\b/i,
  /\b(abduction|Hague Convention|wrongful removal|wrongful retention)\b/i,
  /\b(special guardianship|SGO|adoption.*child|placement order)\b/i,
  /\b(care order|supervision order|ICO|interim care|section 31|section 47|PLO|public law outline)\b/i,
  /\b(contact.*children|children.*contact|see.*children|visit.*children|access.*children)\b/i,
  /\b(custody|shared care|primary carer|overnight.*child|holiday.*child)\b/i,
  /\b(PD12J|practice direction 12J|finding of fact.*child|fact.?finding.*child)\b/i,
  /\b(child.*court|family court.*child|FHDRA|dispute resolution appointment.*child)\b/i,
];

// ─── Tier 1 — Financial Remedy ────────────────────────────────────────────────
const TIER1_PATTERNS: RegExp[] = [
  /\b(financial remedy|Form E|Form A|Form D|pension sharing|pension attachment|pension offsetting)\b/i,
  /\b(clean break|periodical payments|maintenance|spousal maintenance|child maintenance|CMS|CSA)\b/i,
  /\b(matrimonial home|TOLATA|beneficial interest|equity|mortgage|property.*divorce)\b/i,
  /\b(ancillary relief|financial order|lump sum|property adjustment|MPS|maintenance pending suit)\b/i,
  /\b(FDR|financial dispute resolution|first appointment|FDA|ES1|ES2|Form H)\b/i,
  /\b(divorce|dissolution|separation|decree nisi|decree absolute|conditional order|final order)\b/i,
  /\b(asset.*split|asset.*division|marital assets|non-matrimonial assets|Duxbury|Mesher)\b/i,
  /\b(Calderbank|without prejudice|open offer|costs.*financial)\b/i,
];

// ─── Classifier ───────────────────────────────────────────────────────────────

export function classifyDataSensitivity(userInput: string): TierClassificationResult {
  if (!userInput || typeof userInput !== 'string') {
    return buildResult(1, [], 'No input provided — defaulting to Tier 1');
  }

  const indicators: string[] = [];

  // Tier 3 check first (highest sensitivity)
  for (const pattern of TIER3_PATTERNS) {
    if (pattern.test(userInput)) {
      indicators.push(`T3: ${pattern.source.slice(0, 60)}`);
    }
  }
  if (indicators.length > 0) {
    return buildResult(3, indicators, 'Domestic abuse indicators detected — DASH gate applies; cloud AI blocked');
  }

  // Tier 2 check
  for (const pattern of TIER2_PATTERNS) {
    if (pattern.test(userInput)) {
      indicators.push(`T2: ${pattern.source.slice(0, 60)}`);
    }
  }
  if (indicators.length > 0) {
    return buildResult(2, indicators, 'Child arrangements matter detected — human review gate required before output delivery');
  }

  // Tier 1 check
  for (const pattern of TIER1_PATTERNS) {
    if (pattern.test(userInput)) {
      indicators.push(`T1: ${pattern.source.slice(0, 60)}`);
    }
  }

  return buildResult(1, indicators, indicators.length > 0 ? 'Financial remedy matter — standard cloud AI routing' : 'No specific tier indicators — defaulting to Tier 1 (general family law)');
}

function buildResult(
  tier: DataSensitivityTier,
  indicators: string[],
  rationale: string
): TierClassificationResult {
  const tierMeta: Record<DataSensitivityTier, { label: string; requiresHumanReview: boolean; cloudAiPermitted: boolean }> = {
    1: { label: 'Financial Remedy', requiresHumanReview: false, cloudAiPermitted: true },
    2: { label: 'Child Arrangements', requiresHumanReview: true, cloudAiPermitted: true },
    3: { label: 'Domestic Abuse', requiresHumanReview: false, cloudAiPermitted: false },
  };
  return {
    tier,
    ...tierMeta[tier],
    indicators,
    rationale,
  };
}
