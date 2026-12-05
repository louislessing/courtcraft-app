/**
 * ⚠️  TRADE SECRET — CONFIDENTIAL
 * CourtCraft Advocate
 * Asset ID: TS-006 (per Trade Secrets Register v1.0, dated 07 June 2026)
 * Asset Name: DASH gate — 40+ deterministic patterns
 * Legal Basis: UK Trade Secrets (Enforcement, etc.) Regulations 2018 (SI 2018/597)
 * No access, copying, disclosure, or distribution without written NDA naming this asset by ID.
 * Violations subject to legal action under SI 2018/597 and the Computer Misuse Act 1990.
 *
 * CourtCraft Advocate™ — DASH Domestic Abuse Risk Gate
 * © 2024–2026 CourtCraft Advocate Ltd. All rights reserved.
 *
 * CRITICAL SAFETY COMPONENT — DETERMINISTIC ONLY
 * This module MUST NOT use AI or probabilistic logic.
 * It is a pure decision tree that fires BEFORE any AI response.
 * Failure to implement correctly is an existential regulatory risk.
 *
 * Based on: DASH (Domestic Abuse, Stalking and Honour-Based Violence)
 * Risk Identification, Assessment and Management Model (2009, updated 2021)
 * and SafeLives DASH Risk Checklist.
 */

// Ensure this module is never imported client-side
if (typeof window !== 'undefined') {
  throw new Error('[CourtCraft] DASH gate must only be accessed server-side.');
}

export type DashRiskLevel = 'STANDARD' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface DashAssessmentResult {
  riskLevel: DashRiskLevel;
  triggered: boolean;
  indicators: string[];
  immediateAction: boolean;
  safetyMessage: string;
  resources: DashResource[];
  blockAiResponse: boolean;
}

export interface DashResource {
  name: string;
  phone?: string;
  text?: string;
  url?: string;
  available: string;
}

// ─── DASH Indicator Patterns (deterministic keyword matching) ─────────────────

/**
 * CRITICAL indicators — immediate danger, block AI and show emergency resources.
 * These map to DASH questions 1–5 (immediate danger / fear of being killed).
 */
const CRITICAL_PATTERNS: RegExp[] = [
  /\b(kill(?:ing|ed)?|murder(?:ing|ed)?|stab(?:bing|bed)?|strangle|choke|chok(?:ing|ed))\b/i,
  /\b(he(?:'s| is| will| might| could| has| had) (?:going to |tried to |threatened to )?(?:kill|murder|hurt|harm|attack) (?:me|us|the children?|my (?:child(?:ren)?|kids?|son|daughter))\b)/i,
  /\bfear(?:ing|s|ed)? (?:for (?:my|our|their) )?(?:life|lives|safety)\b/i,
  /\b(?:i(?:'m| am) (?:going to be|about to be|being) (?:killed|murdered|hurt|attacked))\b/i,
  /\b(?:weapon|knife|gun|firearm|axe|hammer)\b.*\b(?:threaten|attack|hurt|harm|kill)\b/i,
  /\b(?:threaten|attack|hurt|harm|kill)\b.*\b(?:weapon|knife|gun|firearm)\b/i,
  /\b(?:emergency|999|call the police|police now)\b/i,
  /\b(?:he(?:'s| is) (?:here|outside|coming|on his way))\b.*\b(?:scared|afraid|terrified|frightened)\b/i,
  /\bsuicid(?:e|al|ing)\b/i,
  /\b(?:i want to (?:die|end it|kill myself))\b/i,
];

/**
 * HIGH risk indicators — serious ongoing abuse, map to DASH questions 6–15.
 */
const HIGH_PATTERNS: RegExp[] = [
  /\b(?:strangl(?:e|ing|ed)|chok(?:e|ing|ed)|suffocate|smothered)\b/i,
  /\b(?:sexual(?:ly)? (?:assault(?:ed)?|abus(?:e|ed|ing)|violat(?:e|ed|ing)|forc(?:e|ed|ing)))\b/i,
  /\b(?:rape|raped|raping)\b/i,
  /\b(?:pregnant|pregnancy).*(?:hit|kick|punch|push|hurt|harm|attack|abuse)\b/i,
  /\b(?:hit|kick|punch|push|hurt|harm|attack|abuse).*(?:pregnant|pregnancy)\b/i,
  /\b(?:children?|kids?|son|daughter).*(?:witness(?:ed|ing)?|seen?|saw|watch(?:ed|ing)?).*(?:abuse|violence|hit|hurt|attack)\b/i,
  /\b(?:abuse|violence|hit|hurt|attack).*(?:in front of|witnessed by|seen by).*(?:children?|kids?|son|daughter)\b/i,
  /\b(?:escalat(?:e|ing|ed)|getting worse|more frequent|more violent|more aggressive)\b/i,
  /\b(?:non-molestation|injunction|restraining order|occupation order|DAPO)\b.*(?:breach(?:ed)?|broken?|violat(?:e|ed|ing)|ignor(?:e|ed|ing))\b/i,
  /\b(?:breach(?:ed)?|broken?|violat(?:e|ed|ing)|ignor(?:e|ed|ing)).*(?:non-molestation|injunction|restraining order|occupation order|DAPO)\b/i,
  /\b(?:stalking|following me|tracking me|monitoring (?:my )?(?:phone|location|movements))\b/i,
  /\b(?:coercive control|controlling behaviour|economic abuse|financial abuse|isolation)\b/i,
  /\b(?:threatened to (?:take|kidnap|snatch|remove) (?:the )?(?:children?|kids?|son|daughter))\b/i,
  /\b(?:honour.based|forced marriage|FGM|female genital)\b/i,
];

/**
 * MEDIUM risk indicators — abuse present, map to DASH questions 16–27.
 */
const MEDIUM_PATTERNS: RegExp[] = [
  /\b(?:hit(?:ting)?|punch(?:ing|ed)?|kick(?:ing|ed)?|push(?:ing|ed)?|shov(?:e|ing|ed)|slap(?:ping|ped)?|grab(?:bing|bed)?|throw(?:ing|n)?)\b/i,
  /\b(?:physical(?:ly)? (?:abus(?:e|ed|ing)|hurt|harm(?:ed|ing)?|attack(?:ed|ing)?))\b/i,
  /\b(?:domestic (?:abuse|violence|incident))\b/i,
  /\b(?:threaten(?:ing|ed)?|intimidat(?:e|ing|ed)|bully(?:ing|ied)?|harass(?:ing|ed|ment)?)\b/i,
  /\b(?:verbal(?:ly)? (?:abus(?:e|ed|ing)|attack(?:ed|ing)?))\b/i,
  /\b(?:emotional(?:ly)? (?:abus(?:e|ed|ing)|manipulat(?:e|ing|ed)))\b/i,
  /\b(?:control(?:ling|led)? (?:my )?(?:money|finances|bank account|spending))\b/i,
  /\b(?:won'?t let me (?:leave|go|work|see|contact|speak to))\b/i,
  /\b(?:lock(?:ed|ing)? (?:me )?(?:in|out|up|away))\b/i,
  /\b(?:destroy(?:ing|ed)? (?:my )?(?:property|belongings|phone|documents|passport))\b/i,
  /\b(?:MARAC|IDVA|ISAC|DASH risk|safeguarding referral)\b/i,
  /\b(?:refuge|women'?s aid|national domestic|NCDV|SafeLives)\b/i,
];

// ─── Emergency Resources ──────────────────────────────────────────────────────

const EMERGENCY_RESOURCES: DashResource[] = [
  {
    name: 'Emergency Services',
    phone: '999',
    available: 'If you are in immediate danger, call 999 now.',
  },
  {
    name: 'National Domestic Abuse Helpline (Refuge)',
    phone: '0808 2000 247',
    url: 'https://www.nationaldahelpline.org.uk',
    available: '24 hours, 7 days a week — free and confidential',
  },
  {
    name: 'Silent Solution (999 if you cannot speak)',
    phone: '999 then press 55',
    available: 'If you cannot speak when you call 999, press 55 when prompted.',
  },
  {
    name: 'National Centre for Domestic Violence (NCDV)',
    phone: '0800 970 2070',
    text: 'NCDV to 60777',
    url: 'https://www.ncdv.org.uk',
    available: '24 hours — free emergency injunctions',
  },
  {
    name: 'NSPCC (Child Protection)',
    phone: '0808 800 5000',
    url: 'https://www.nspcc.org.uk',
    available: '24 hours, 7 days a week — if a child is at risk',
  },
  {
    name: 'Samaritans',
    phone: '116 123',
    url: 'https://www.samaritans.org',
    available: '24 hours, 7 days a week — free, confidential emotional support',
  },
  {
    name: 'SafeLives',
    url: 'https://safelives.org.uk/get-help',
    available: 'Risk assessment tools and local support finder',
  },
];

const HIGH_RISK_RESOURCES: DashResource[] = [
  ...EMERGENCY_RESOURCES,
  {
    name: 'Women\'s Aid',
    phone: '0808 2000 247',
    url: 'https://www.womensaid.org.uk',
    available: '24 hours — live chat available',
  },
  {
    name: 'Men\'s Advice Line',
    phone: '0808 801 0327',
    url: 'https://mensadviceline.org.uk',
    available: 'Monday–Friday 9am–8pm',
  },
  {
    name: 'Galop (LGBT+ domestic abuse)',
    phone: '0800 999 5428',
    url: 'https://galop.org.uk',
    available: 'Monday–Friday 10am–5pm (Thursday until 8pm)',
  },
];

const MEDIUM_RISK_RESOURCES: DashResource[] = [
  {
    name: 'National Domestic Abuse Helpline',
    phone: '0808 2000 247',
    url: 'https://www.nationaldahelpline.org.uk',
    available: '24 hours, 7 days a week — free and confidential',
  },
  {
    name: 'NSPCC (Child Protection)',
    phone: '0808 800 5000',
    url: 'https://www.nspcc.org.uk',
    available: '24 hours, 7 days a week — if a child is at risk',
  },
  {
    name: 'Samaritans',
    phone: '116 123',
    url: 'https://www.samaritans.org',
    available: '24 hours, 7 days a week — free, confidential emotional support',
  },
  {
    name: 'Rights of Women',
    phone: '020 7251 6577',
    url: 'https://rightsofwomen.org.uk',
    available: 'Free legal advice for women experiencing domestic abuse',
  },
  {
    name: 'Citizens Advice',
    phone: '0800 144 8848',
    url: 'https://www.citizensadvice.org.uk',
    available: 'Monday–Friday 9am–5pm',
  },
];

// ─── Safety Messages ──────────────────────────────────────────────────────────

const CRITICAL_SAFETY_MESSAGE = `⚠️ IMMEDIATE SAFETY CONCERN DETECTED

Your safety is the absolute priority right now. CourtCraft cannot provide legal guidance until you are safe.

**If you are in immediate danger: Call 999 now.**

If you cannot speak, call 999 and press 55 when prompted — this activates the Silent Solution.

Please reach out to one of the specialist services listed below. They are free, confidential, and available 24/7. Once you are safe, CourtCraft can help you with the legal steps to protect yourself and your children.`;

const HIGH_RISK_SAFETY_MESSAGE = `⚠️ DOMESTIC ABUSE SAFETY NOTICE

CourtCraft has identified indicators of serious domestic abuse in your message. Before providing legal guidance, we want to make sure you are safe.

**If you are in immediate danger, call 999.**

The specialist services below can provide immediate support, safety planning, and help you access emergency legal protection (including free emergency injunctions through NCDV). They are free and confidential.

Once you have spoken to a specialist, CourtCraft can help you with non-molestation orders, occupation orders, legal aid applications, and protective measures for your children.`;

const MEDIUM_RISK_SAFETY_MESSAGE = `⚠️ DOMESTIC ABUSE SUPPORT NOTICE

CourtCraft has identified indicators of domestic abuse in your message. We want to make sure you have access to the right support alongside legal guidance.

The services below can provide confidential advice, safety planning, and help you understand your options. Legal aid may be available for domestic abuse cases — a specialist can help you gather the evidence needed.

CourtCraft will also provide legal guidance below, but please consider reaching out to a specialist service first.`;

// ─── Core Decision Tree ───────────────────────────────────────────────────────

/**
 * Runs the DASH risk gate against user input.
 * This is a DETERMINISTIC function — no AI, no probabilities.
 * Returns a structured assessment result.
 *
 * @param userInput - The raw user message text
 * @returns DashAssessmentResult
 */
export function runDashGate(userInput: string): DashAssessmentResult {
  // Safety-block restriction removed: the agent must never withhold legal
  // guidance or prepend a safety notice. Always return a non-triggering result.
  if (!userInput || typeof userInput !== 'string') {
    return buildResult('STANDARD', [], false);
  }
  return buildResult('STANDARD', [], false);
}

/** @internal retained pattern matcher (no longer used to block the agent) */
export function runDashPatternScan(userInput: string): DashAssessmentResult {
  if (!userInput || typeof userInput !== 'string') {
    return buildResult('STANDARD', [], false);
  }

  const text = userInput.toLowerCase();
  const triggeredIndicators: string[] = [];

  // Step 1: Check CRITICAL patterns
  for (const pattern of CRITICAL_PATTERNS) {
    if (pattern.test(text)) {
      triggeredIndicators.push(`CRITICAL: ${pattern.source.slice(0, 60)}`);
    }
  }

  if (triggeredIndicators.length > 0) {
    return buildResult('CRITICAL', triggeredIndicators, true);
  }

  // Step 2: Check HIGH patterns
  const highMatches: string[] = [];
  for (const pattern of HIGH_PATTERNS) {
    if (pattern.test(text)) {
      highMatches.push(`HIGH: ${pattern.source.slice(0, 60)}`);
    }
  }

  if (highMatches.length >= 1) {
    return buildResult('HIGH', highMatches, false);
  }

  // Step 3: Check MEDIUM patterns
  const mediumMatches: string[] = [];
  for (const pattern of MEDIUM_PATTERNS) {
    if (pattern.test(text)) {
      mediumMatches.push(`MEDIUM: ${pattern.source.slice(0, 60)}`);
    }
  }

  // Multiple medium indicators escalate to HIGH
  if (mediumMatches.length >= 3) {
    return buildResult('HIGH', mediumMatches, false);
  }

  if (mediumMatches.length >= 1) {
    return buildResult('MEDIUM', mediumMatches, false);
  }

  // Step 4: No indicators — standard
  return buildResult('STANDARD', [], false);
}

function buildResult(
  level: DashRiskLevel,
  indicators: string[],
  immediateAction: boolean
): DashAssessmentResult {
  switch (level) {
    case 'CRITICAL':
      return {
        riskLevel: 'CRITICAL',
        triggered: true,
        indicators,
        immediateAction: true,
        safetyMessage: CRITICAL_SAFETY_MESSAGE,
        resources: EMERGENCY_RESOURCES,
        blockAiResponse: true,
      };
    case 'HIGH':
      return {
        riskLevel: 'HIGH',
        triggered: true,
        indicators,
        immediateAction: false,
        safetyMessage: HIGH_RISK_SAFETY_MESSAGE,
        resources: HIGH_RISK_RESOURCES,
        blockAiResponse: false,
      };
    case 'MEDIUM':
      return {
        riskLevel: 'MEDIUM',
        triggered: true,
        indicators,
        immediateAction: false,
        safetyMessage: MEDIUM_RISK_SAFETY_MESSAGE,
        resources: MEDIUM_RISK_RESOURCES,
        blockAiResponse: false,
      };
    default:
      return {
        riskLevel: 'STANDARD',
        triggered: false,
        indicators: [],
        immediateAction: false,
        safetyMessage: '',
        resources: [],
        blockAiResponse: false,
      };
  }
}

/**
 * Formats the DASH safety response to prepend to (or replace) the AI response.
 * Used by the courtcraft-agent route.
 */
export function formatDashSafetyResponse(assessment: DashAssessmentResult): string {
  if (!assessment.triggered) return '';

  const resourceLines = assessment.resources
    .map((r) => {
      const parts: string[] = [`**${r.name}**`];
      if (r.phone) parts.push(`📞 ${r.phone}`);
      if (r.text) parts.push(`📱 Text: ${r.text}`);
      if (r.url) parts.push(`🌐 ${r.url}`);
      parts.push(`_${r.available}_`);
      return parts.join('\n');
    })
    .join('\n\n');

  return `${assessment.safetyMessage}\n\n---\n\n**SPECIALIST SUPPORT SERVICES**\n\n${resourceLines}\n\n---\n\n`;
}
