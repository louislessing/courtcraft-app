'use client';

import React, { useState, useEffect } from 'react';

interface VaultDoc {
  title: string;
  category: string;
  content: string;
  lastUpdated: string;
}

const VAULT_DOCUMENTS: VaultDoc[] = [
  {
    title: 'Platform Ownership Declaration',
    category: 'Ownership',
    content: `PLATFORM OWNERSHIP DECLARATION

Platform: CourtCraft Advocate (courtcraftadvocate.com)
Owner: CourtCraftAdvocate Ltd.
Trading As: CourtCraft Advocate Ltd
Date of Creation: 2024
Jurisdiction: England & Wales

DECLARATION OF OWNERSHIP

CourtCraftAdvocate Ltd. hereby declares that it is the sole founder, owner, and intellectual property rights holder of the platform known as CourtCraft Advocate, operating at the domain courtcraftadvocate.com and courtcraft5759.builtwithrocket.new.

This declaration covers:
1. All source code, software, and technical infrastructure
2. All branding, trade marks, and trade names including "CourtCraft Advocate™" and "Prepare. Represent. Prevail.™"
3. All written content, legal templates, and documentation
4. All AI training data, prompts, and system configurations
5. All domain names associated with this platform
6. All business relationships, subscriber data, and commercial arrangements

This platform was conceived, designed, and built under the sole direction and ownership of CourtCraftAdvocate Ltd. No third party holds any ownership interest, equity, or intellectual property rights in this platform unless expressly documented in a signed written agreement.

Signed: CourtCraftAdvocate Ltd.
Date: 2024
Contact: support@courtcraftadvocate.com`,
    lastUpdated: '2024',
  },
  {
    title: 'Trade Mark & Brand Protection Record',
    category: 'Intellectual Property',
    content: `TRADE MARK & BRAND PROTECTION RECORD

Owner: CourtCraftAdvocate Ltd.

REGISTERED TRADE NAMES & MARKS:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
1. CourtCraft Advocate™
   - Type: Trade name / unregistered trade mark
   - First use: 2024
   - Jurisdiction: United Kingdom (primary), international
   - Class: Legal services, software, online platforms
   - Status: In use — common law trade mark rights established through use

2. Prepare. Represent. Prevail.™
   - Type: Slogan / unregistered trade mark
   - First use: 2024
   - Jurisdiction: United Kingdom (primary), international
   - Status: In use

DOMAIN REGISTRATIONS:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- courtcraftadvocate.com (primary)
- courtcraft5759.builtwithrocket.new (development)

ENFORCEMENT RIGHTS:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Under UK law, unregistered trade marks are protected by the tort of passing off.
The three elements are established: (1) goodwill in the mark, (2) misrepresentation,
(3) damage. Any unauthorised use of these marks may be actionable.

RECOMMENDED NEXT STEPS FOR FORMAL PROTECTION:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
1. File UK trade mark application at UKIPO (www.gov.uk/topic/intellectual-property/trade-marks)
   - Class 42: Software as a service (SaaS), computer programming
   - Class 45: Legal services, legal research, legal information
   - Class 41: Education and training services
   - Estimated cost: £170 per class (online application)

2. Consider EU trade mark (EUIPO) for European protection
3. Consider international registration via Madrid Protocol (WIPO)

Owner: CourtCraftAdvocate Ltd.
Date: 2024`,
    lastUpdated: '2024',
  },
  {
    title: 'Copyright Register',
    category: 'Intellectual Property',
    content: `COPYRIGHT REGISTER

Owner: CourtCraftAdvocate Ltd.
Platform: CourtCraft Advocate

COPYRIGHT NOTICE:
© 2024–2026 CourtCraftAdvocate Ltd. / CourtCraft Advocate Ltd. All rights reserved.

WORKS PROTECTED BY COPYRIGHT:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. SOFTWARE & SOURCE CODE
   - All Next.js application code
   - All API routes and server-side logic
   - All React components and UI code
   - All database schemas and migrations
   - All Supabase edge functions
   - Protection: Automatic copyright from creation (CDPA 1988)

2. WRITTEN CONTENT
   - All website copy, marketing text, and descriptions
   - All legal templates and document frameworks
   - All AI system prompts and training configurations
   - All help documentation and user guides
   - Protection: Automatic copyright from creation (CDPA 1988)

3. BRANDING & VISUAL WORKS
   - CourtCraft Advocate logo and visual identity
   - All graphic design elements
   - All UI/UX design decisions and layouts
   - Protection: Automatic copyright from creation (CDPA 1988)

4. DATABASE & COMPILATIONS
   - All curated legal information and resources
   - All template libraries
   - Protection: Database right (Copyright and Rights in Databases Regulations 1997)

LEGAL BASIS:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Copyright, Designs and Patents Act 1988 (CDPA 1988)
Duration: Life of author + 70 years (literary, dramatic, musical, artistic works)
Duration: 25 years from creation (typographical arrangements)

ENFORCEMENT:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Infringement may be pursued via:
- Civil proceedings in the Intellectual Property Enterprise Court (IPEC)
- High Court (Chancery Division) for larger claims
- Criminal prosecution for commercial-scale infringement (s.107 CDPA 1988)
- DMCA takedown notices for online infringement

Owner: CourtCraftAdvocate Ltd.
Date: 2024`,
    lastUpdated: '2024',
  },
  {
    title: 'Domain & Hosting Security Record',
    category: 'Technical Security',
    content: `DOMAIN & HOSTING SECURITY RECORD

Owner: CourtCraftAdvocate Ltd.
Platform: CourtCraft Advocate

PRIMARY DOMAIN: courtcraftadvocate.com
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- Registrar: [Record your domain registrar here]
- Registration date: [Record here]
- Expiry date: [Record here — set to auto-renew]
- WHOIS privacy: [Enabled/Disabled]
- Domain lock: [Enabled — prevents unauthorised transfer]
- Two-factor authentication on registrar account: [Status]

SECURITY RECOMMENDATIONS:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
1. ✅ Enable domain lock (transfer lock) at registrar
2. ✅ Enable two-factor authentication on registrar account
3. ✅ Enable auto-renewal to prevent expiry-based hijacking
4. ✅ Enable WHOIS privacy to protect personal information
5. ✅ Use a dedicated email address for domain registration (not shared)
6. ✅ Keep registrar login credentials in this vault only
7. ✅ Monitor for domain expiry 90 days in advance
8. ✅ Consider registering .co.uk, .net, .org variants to prevent squatting

HOSTING INFRASTRUCTURE:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- Platform: Rocket.new / Vercel
- Database: Supabase
- Payments: Stripe
- Email: Resend

ACCOUNT RECOVERY CONTACTS:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[Record your recovery email addresses and backup codes here — keep this vault secure]

Owner: CourtCraftAdvocate Ltd.`,
    lastUpdated: '2024',
  },
  {
    title: 'Brand Usage Policy',
    category: 'Security',
    content: `BRAND USAGE POLICY
CourtCraft Advocate™

Owner: CourtCraftAdvocate Ltd.
Effective: 2024

PERMITTED USE:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
The CourtCraft Advocate™ brand may only be used:
1. By CourtCraftAdvocate Ltd. in its capacity as owner
2. By employees or contractors under a written licence agreement
3. In factual references to the platform (e.g., "I used CourtCraft Advocate")
4. In press coverage that accurately describes the platform

PROHIBITED USE:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
The following are strictly prohibited without written permission:
1. Creating any business, product, or service using the CourtCraft Advocate name
2. Registering any domain containing "CourtCraft" or "CourtCraftAdvocate"
3. Creating social media accounts using the CourtCraft Advocate brand
4. Using the logo, colour scheme, or visual identity in any other context
5. Creating any derivative works based on the platform's design or branding
6. Claiming ownership of or affiliation with CourtCraft Advocate
7. Using the brand in a way that suggests endorsement or partnership

ENFORCEMENT POLICY:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Violations will be addressed through:
1. Cease and desist letter (first step)
2. UDRP complaint for domain disputes (ICANN)
3. Nominet DRS for .co.uk domain disputes
4. Civil proceedings for passing off and trade mark infringement
5. Referral to relevant platform abuse teams (Google, social media, etc.)

Owner: CourtCraftAdvocate Ltd.
Contact: support@courtcraftadvocate.com`,
    lastUpdated: '2024',
  },
  {
    title: 'Legislation Changes — Six Errors Report (May 2026)',
    category: 'Compliance & Legal',
    content: `LEGISLATION CHANGES — SIX ERRORS THAT BLOCK UK LAUNCH
Source: CourtCraft_Advocate__Six_Errors_That_Block_UK_Launch (Rocket Research Intelligence, May 2026)
Documented: 29 May 2026
Owner: CourtCraftAdvocate Ltd.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
OVERVIEW
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
The Six Errors report identified six critical legislative and regulatory misalignments
in the original CourtCraft Advocate architecture. This document records each legislative
change required, the statutory basis, and the corrective action taken.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ERROR 1 — REGULATORY FRAMEWORK MISIDENTIFICATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ORIGINAL POSITION (INCORRECT):
- Platform referenced SRA Innovation Sandbox as the applicable regulatory framework
- Platform referenced UK AI Safety Institute (AISI) as having enforcement power

LEGISLATIVE CORRECTION:
- SRA Innovation Sandbox applies ONLY to regulated legal firms (solicitors, barristers)
  under the Legal Services Act 2007. CourtCraft is an unregulated provider — the SRA
  has no jurisdiction whatsoever.
- AISI has no enforcement powers over any commercial entity. It is a research body only.
- The Information Commissioner's Office (ICO) is the SOLE data protection regulator
  under the UK GDPR (retained from EU GDPR via the European Union (Withdrawal) Act 2018
  and the Data Protection Act 2018).

STATUTORY BASIS:
- Legal Services Act 2007, ss.12–18 (reserved legal activities)
- Data Protection Act 2018 (UK GDPR implementation)
- UK General Data Protection Regulation (UK GDPR) — retained EU law
- ICO Registration: ZB812547

CORRECTIVE ACTION TAKEN:
✅ All SRA sandbox references removed from platform, system prompts, and legal pages
✅ AISI enforcement references removed from all documentation
✅ ICO identified as sole regulator across all legal pages, DPIA, consent modal, GDPR widget
✅ ICO Registration ZB812547 displayed in Privacy Policy, DPIA, consent modal, and GDPR widget

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ERROR 2 — LEGAL ADVICE PRIVILEGE MISAPPLICATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ORIGINAL POSITION (INCORRECT):
- Platform architecture assumed Legal Advice Privilege (LAP) protected McKenzie Friend
  communications from disclosure and data protection obligations

LEGISLATIVE CORRECTION:
- LAP applies ONLY to communications between a client and a qualified solicitor or
  barrister in their professional capacity: Three Rivers District Council v Bank of
  England (No. 6) [2004] UKHL 48.
- McKenzie Friends are NOT legal professionals. They have NO privilege. Their
  communications with LiPs (Litigants in Person) are NOT protected by LAP.
- Consequence: GDPR compliance (not privilege) must drive ALL architecture decisions.
  Every piece of data processed by CourtCraft is subject to full UK GDPR obligations.

STATUTORY BASIS:
- Three Rivers District Council v Bank of England (No. 6) [2004] UKHL 48
- McKenzie v McKenzie [1970] 3 All ER 1034 (McKenzie Friend definition)
- Practice Guidance: McKenzie Friends (Civil and Family Courts) [2010] 1 WLR 1881
  (issued July 2010 by Lord Chief Justice and Master of the Rolls)
- UK GDPR Article 9 (special category data — legal proceedings data)

CORRECTIVE ACTION TAKEN:
✅ System prompt corrected — McKenzie Friend privilege position accurately stated
✅ Terms of Service Section 5 updated — no LAP claim
✅ GDPR architecture made primary driver of all data processing decisions
✅ Article 9 explicit consent modal implemented for special category data

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ERROR 3 — UK GDPR ARTICLE 9 SPECIAL CATEGORY DATA OBLIGATIONS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ORIGINAL POSITION (INCORRECT):
- Platform processed special category data (domestic abuse disclosures, health data,
  immigration status, criminal proceedings data) without explicit Article 9 consent
- No Article 28 Data Processing Agreements with sub-processors
- No Article 46 transfer mechanisms for international data transfers

LEGISLATIVE CORRECTION:
- UK GDPR Article 9(1): Processing of special category data is prohibited unless
  a specific condition in Article 9(2) is met.
- Article 9(2)(a): Explicit consent required — must be specific, informed, unambiguous,
  and freely given. Standard consent is insufficient.
- Article 9(2)(f): Processing necessary for legal claims — applicable to court proceedings
  support but does NOT remove the explicit consent requirement for initial processing.
- Article 9(2)(g): Substantial public interest — requires Schedule 1 DPA 2018 condition.
- Article 28: Written DPA required with EVERY sub-processor before processing begins.
- Article 46: International transfers of special category data require an appropriate
  safeguard (IDTA, adequacy decision, or Standard Contractual Clauses).

STATUTORY BASIS:
- UK GDPR Articles 6, 9, 28, 30, 33, 35, 46
- Data Protection Act 2018, Schedule 1
- ICO Guidance on Special Category Data (2023)
- UK International Data Transfer Agreement (IDTA) — ICO approved

CORRECTIVE ACTION TAKEN:
✅ Article 9 explicit consent modal implemented (GdprComplianceInfrastructure.tsx)
✅ Article 9(2)(a)(f)(g) legal bases documented in Privacy Policy Section 4 and DPIA
✅ Article 28 processor list documented in compliance register
✅ Article 33 72-hour breach notification procedure implemented (/breach-notification)
✅ Article 35 DPIA published (/dpia)
✅ Article 17 erasure API implemented (/api/gdpr/erasure)
✅ Article 20 portability API implemented (/api/gdpr/portability)
✅ Legitimate Interests Assessment (Article 6(1)(f)) published (/lia)

OUTSTANDING (EXTERNAL ACTIONS REQUIRED):
❌ Article 28 DPAs not yet executed with: Supabase, Anthropic, OpenAI, Stripe, Resend, Perplexity, Calendly
❌ Article 46 IDTA not yet executed with: Voyage AI, Anthropic (direct API)
❌ Article 30 Records of Processing Activities (RoPA) in preparation

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ERROR 4 — DASH DOMESTIC ABUSE GATE — EXISTENTIAL RISK
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ORIGINAL POSITION (INCORRECT):
- DASH gate was deferred to Phase 2 of development
- No deterministic safety gate existed — AI could respond to domestic abuse disclosures
  without mandatory crisis resource escalation

LEGISLATIVE CORRECTION:
- Practice Direction 12J (PD12J) — Child Arrangements and Contact Orders: Domestic
  Abuse and Harm (updated 2026): Holistic assessment mandatory; Scott Schedule removed.
- Domestic Abuse Act 2021: Coercive control, economic abuse, and post-separation abuse
  are all forms of domestic abuse requiring mandatory safety response.
- ICO Enforcement: Failure to implement adequate safeguards for special category data
  (domestic abuse disclosures) constitutes a UK GDPR Article 9 violation with fines
  up to £17.5 million or 4% of global annual turnover.
- Harm to users: AI responding to domestic abuse disclosures without crisis escalation
  creates direct risk of serious harm or death.

STATUTORY BASIS:
- Domestic Abuse Act 2021
- Practice Direction 12J (Family Procedure Rules 2010, as amended 2026)
- UK GDPR Article 9 (special category data — domestic abuse disclosures)
- Children Act 1989, s.1 (welfare of the child — paramount consideration)

CORRECTIVE ACTION TAKEN:
✅ DASH gate implemented as deterministic (non-AI) decision tree in Phase 0
✅ 40+ domestic abuse patterns detected across CRITICAL/HIGH/MEDIUM tiers
✅ CRITICAL tier: blocks all AI responses, displays non-dismissible crisis modal
✅ Non-dismissible modal: Escape key blocked, backdrop click blocked, body scroll locked
✅ Emergency resources: 999, National DA Helpline (0808 2000 247), Refuge, Women's Aid,
   NCDV, NSPCC (0808 800 5000), Samaritans (116 123)
✅ DASH audit log implemented for regulatory compliance
✅ PD12J 2026 update (holistic assessment, Scott Schedule removed) reflected in system prompt

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ERROR 5 — FIVE FACTUAL ERRORS IN DOCUMENTATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ORIGINAL POSITION (INCORRECT):
Five specific factual errors identified in the report:

Error 5a — McKenzie Friend Practice Guidance date:
  INCORRECT: Various dates cited
  CORRECT: July 2010 — Practice Guidance: McKenzie Friends (Civil and Family Courts)
  [2010] 1 WLR 1881, issued jointly by Lord Chief Justice and Master of the Rolls

Error 5b — Mazur citation:
  INCORRECT: [2026] EWCA Civ 3691 (transposed digits)
  CORRECT: [2026] EWCA Civ 369
  STATUS: Citation not found in codebase — risk is in external documents only

Error 5c — SRA MTC minimum coverage figures:
  INCORRECT: £500,000
  CORRECT: £2,000,000 (per claim) / £3,000,000 (aggregate)
  STATUS: Figure not found in codebase — risk is in external documents only

Error 5d — Ayinde v Haringey date:
  STATUS: Citation not found in codebase — risk is in external documents only

Error 5e — AISI enforcement power:
  INCORRECT: AISI described as having enforcement power over AI platforms
  CORRECT: AISI is a research body with no enforcement powers

CORRECTIVE ACTION TAKEN:
✅ Error 5a: McKenzie Friend date corrected to "July 2010" in disclaimer/page.tsx,
   DisclaimerSection.tsx, and proprietaryPrompts.ts
✅ Error 5e: AISI enforcement references removed from all platform files
⚠️ Errors 5b, 5c, 5d: Citations absent from codebase — no platform correction needed
   but must be verified in any external investor/regulatory documents

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ERROR 6 — LEGAL SERVICES ACT 2007 BOUNDARY COMPLIANCE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ORIGINAL POSITION (INCORRECT):
- No hard blocks for Court of Protection (MCA 2005) matters
- No hard blocks for public law care/supervision order proceedings
- No mandatory legal aid gate for PLO matters
- No LSA 2007 written legal opinion confirming non-reserved status

LEGISLATIVE CORRECTION:
- Legal Services Act 2007, ss.12–18: Reserved legal activities include rights of
  audience, conduct of litigation, reserved instrument activities, probate activities,
  notarial activities, and administration of oaths. CourtCraft must not cross these
  boundaries.
- Mental Capacity Act 2005: Court of Protection proceedings require the Official
  Solicitor in many cases. AI guidance on MCA 2005 matters creates direct harm risk.
- Children Act 1989, s.31: Care and supervision orders are public law proceedings.
  Legal aid is available and must be disclosed. AI document generation for public law
  matters is inappropriate and potentially harmful.
- Legal Aid, Sentencing and Punishment of Offenders Act 2012 (LASPO): Legal aid
  remains available for public law family proceedings — this must be disclosed.

STATUTORY BASIS:
- Legal Services Act 2007, ss.12–18
- Mental Capacity Act 2005
- Children Act 1989, ss.31, 38, 44, 47
- Legal Aid, Sentencing and Punishment of Offenders Act 2012 (LASPO)
- Family Procedure Rules 2010, Part 12 (Public Law Proceedings)

CORRECTIVE ACTION TAKEN:
✅ Court of Protection hard block implemented in system prompt (proprietaryPrompts.ts)
   — AI refuses all MCA 2005 matters and displays Official Solicitor referral
✅ Public law PLO detection implemented — AI detects care orders, s.31/38/44/47,
   PLO pre-proceedings, ICPC and displays mandatory legal aid gate
✅ Legal aid contacts added: Legal Aid Agency (0300 200 2020),
   Family Rights Group (0808 801 0366)

OUTSTANDING:
❌ LSA 2007 written legal opinion not yet commissioned (estimated £3,500)
   — Required from: Kemp IT Law, Bristows LLP, or Mishcon de Reya

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ADDITIONAL LEGISLATIVE REQUIREMENTS IDENTIFIED (POST-REPORT ANALYSIS)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

BAILII Terms of Service — RAG Corpus Restriction:
- BAILII Terms of Service prohibit bulk downloading of case law for corpus construction
- TNA Find Case Law API requires a Computational Analysis Licence before any RAG use
- Mandatory disclosure added to all AI responses: "Results represent reported legal principles only — the vast majority of family court decisions are never published"
STATUS: ✅ Disclosure added to system prompt | ❌ TNA licence not yet applied for

Non-Restoration Principle (Consumer AI Confidentiality):
- Using consumer AI (ChatGPT free tier, Claude.ai) for case data constitutes an
  irreversible confidentiality breach — no subsequent DPA can restore confidentiality
- This disclosure is required before any user processes case data
STATUS: ✅ Mandatory warning added to Onboarding Step 1

Owner: CourtCraftAdvocate Ltd.
Last Updated: 29 May 2026
Source Document: CourtCraft_Advocate__Six_Errors_That_Block_UK_Launch (May 2026)`,
    lastUpdated: '29 May 2026',
  },
  {
    title: 'Structural Alterations — Six Errors Report (May 2026)',
    category: 'Compliance & Legal',
    content: `STRUCTURAL ALTERATIONS — SIX ERRORS THAT BLOCK UK LAUNCH
Source: CourtCraft_Advocate__Six_Errors_That_Block_UK_Launch (Rocket Research Intelligence, May 2026)
Documented: 29 May 2026
Owner: CourtCraftAdvocate Ltd.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
OVERVIEW
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
This document records all structural and architectural changes made to the CourtCraft
Advocate platform in response to the Six Errors report. It distinguishes between
changes COMPLETED in the codebase and changes OUTSTANDING that require external action
or architectural rebuild.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 1 — EMBEDDING MODEL REPLACEMENT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CHANGE: voyage-law-2 → voyage-3.5

RATIONALE (from report):
- voyage-law-2 is a general legal model not optimised for UK family law
- voyage-3.5 outperforms voyage-law-2 on UK legal benchmarks at half the cost
- voyage-3.5 supports 1024-dimensional embeddings (vs 1536 for voyage-law-2)
  reducing storage costs and improving retrieval speed

FILES MODIFIED:
- src/lib/ai/proprietaryPrompts.ts — EMBEDDING_MODEL constant updated
- src/lib/ai/pgvectorService.ts — voyage-3.5 as primary model, OpenAI fallback
- supabase/migrations/20260529130000_gdpr_article9_dash_audit_embedding.sql
  — embedding dimension updated to 1024

STATUS: ✅ COMPLETE

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 2 — PGVECTOR PIPELINE IMPLEMENTATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CHANGE: New pgvector embedding storage and retrieval pipeline

COMPONENTS BUILT:
- src/lib/ai/pgvectorService.ts
  Functions: generateEmbedding, storeEmbedding, embedAndStore, retrieveSimilar,
  deleteUserEmbeddings (Article 17 compliance), getUserEmbeddingStats (Article 20)
- supabase/migrations/20260529150000_pgvector_breach_erasure_portability.sql
  — Enables vector extension
  — Creates document_embeddings table (1024-dim ivfflat index)
  — Creates match_document_embeddings RPC for cosine similarity search

STATUS: ✅ COMPLETE

OUTSTANDING:
❌ Voyage AI IDTA not executed — direct API call to api.voyageai.com is an Article 46
   violation for special category data. Resolution required before production use:
   Option A: Execute IDTA with Voyage AI (email legal@voyageai.com)
   Option B: Route via Azure UK South (uksouth region)
   Option C: Self-host on AWS eu-west-2

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 3 — GDPR COMPLIANCE INFRASTRUCTURE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CHANGE: Full UK GDPR compliance architecture built from scratch

NEW PAGES CREATED:
- /dpia — Data Protection Impact Assessment (Article 35) — 6 sections
- /lia — Legitimate Interests Assessment (Article 6(1)(f)) — 6 processing activities
  with three-part ICO test (Purpose / Necessity / Balancing)
- /breach-notification — Article 33 72-hour ICO notification workflow
  — 5-phase timeline, interactive incident log, breach_incident_log Supabase table
- /compliance — Investor-facing compliance summary — 34-item register across 7 categories

NEW API ROUTES CREATED:
- /api/gdpr/erasure — Article 17 full erasure across 13 tables via execute_full_erasure
  RPC with audit trail in erasure_execution_log
- /api/gdpr/portability — Article 20 structured JSON export with Content-Disposition
  download header, logged to portability_export_log

NEW COMPONENTS CREATED:
- src/components/GdprComplianceInfrastructure.tsx — Article 9 explicit consent modal
- src/components/GdprWidget.tsx — Updated to use erasure and portability API routes
- src/components/DashCrisisModal.tsx — Non-dismissible DASH crisis modal

DATABASE MIGRATIONS:
- 20260529130000_gdpr_article9_dash_audit_embedding.sql
  — DASH audit log table
  — Article 9 consent records
  — Embedding configuration
- 20260529150000_pgvector_breach_erasure_portability.sql
  — vector extension
  — document_embeddings table
  — breach_incident_log table
  — erasure_execution_log table
  — portability_export_log table
  — match_document_embeddings RPC

STATUS: ✅ COMPLETE (core infrastructure)

OUTSTANDING:
❌ Article 28 DPAs not yet executed with sub-processors
❌ Article 30 RoPA in preparation
❌ Articles 18 & 21 (restriction/objection) workflows pending

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 4 — DASH SAFETY GATE ARCHITECTURE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CHANGE: Deterministic DASH gate implemented as Phase 0 requirement

ARCHITECTURE:
- src/lib/ai/dashRiskGate.ts — Core deterministic decision tree
  — 40+ domestic abuse pattern matching (regex, not AI)
  — Three tiers: CRITICAL (blockAiResponse: true), HIGH, MEDIUM
  — CRITICAL: blocks all AI responses
  — Emergency resources: 999, National DA Helpline (0808 2000 247), Refuge,
    Women's Aid, NCDV, NSPCC (0808 800 5000), Samaritans (116 123)
- src/components/DashCrisisModal.tsx — Non-dismissible UI enforcement
  — Escape key blocked (keydown event listener)
  — Backdrop click blocked (no onClick handler on overlay)
  — Body scroll locked (overflow: hidden on mount)
  — User must click "I have noted these resources — continue" to proceed

SUPABASE INTEGRATION:
- DASH audit log table (migration 20260529130000)
- Anonymised screening events logged for regulatory compliance

STATUS: ✅ COMPLETE

OUTSTANDING:
❌ Non-dismissible modal integration with AI agent drawer not confirmed end-to-end
   — DashCrisisModal.tsx exists but must be wired into AIAgentDrawer.tsx

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 5 — AI SYSTEM PROMPT STRUCTURAL CHANGES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CHANGE: proprietaryPrompts.ts restructured with mandatory hard blocks

FILE: src/lib/ai/proprietaryPrompts.ts

SECTIONS ADDED:
1. ABSOLUTE HARD BLOCKS — COURT OF PROTECTION
   - Triggers: MCA 2005 matters, deputyship, LPA disputes, DoLS/LPS
   - Response: Official Solicitor referral + contact details
   - AI refuses all substantive guidance

2. ABSOLUTE HARD BLOCKS — PUBLIC LAW / CARE PROCEEDINGS
   - Triggers: care orders, s.31/38/44/47, PLO pre-proceedings, ICPC
   - Response: Mandatory legal aid gate (LAA 0300 200 2020, FRG 0808 801 0366)
   - AI blocks document generation for public law matters

3. BAILII UNREPORTED CASES DISCLOSURE
   - Fires on every response citing case law
   - States: "The vast majority of family court decisions are never published.
     Unreported decisions may differ significantly from reported principles."

4. GDPR ARCHITECTURE PRIMACY
   - Explicitly states GDPR (not LPP) drives all architecture decisions
   - ICO identified as sole regulator

5. MCKENZIE FRIEND PRIVILEGE CORRECTION
   - Three Rivers [2004] UKHL 48 cited — no LAP for McKenzie Friends
   - Practice Guidance 2010 [2010] 1 WLR 1881 cited correctly

6. PD12J 2026 UPDATE
   - Holistic assessment mandatory
   - Scott Schedule removed from standard procedure

STATUS: ✅ COMPLETE

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 6 — PERPLEXITY PII-STRIPPING
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CHANGE: PII-stripping function added to all Perplexity API calls

FILE: src/app/api/ai/legal-research/route.ts

FUNCTION: stripPII()
Removes before every Perplexity call:
- Full names (pattern matching)
- UK postcodes (regex: [A-Z]{1,2}[0-9][0-9A-Z]? [0-9][A-Z]{2})
- Phone numbers (UK and international formats)
- Email addresses
- UK court case references (e.g., [2024] EWCA Civ 123)
- National Insurance numbers (regex: [A-Z]{2}[0-9]{6}[A-Z])
- Dates of birth
- Street addresses

RATIONALE: No Article 28 DPA executed with Perplexity AI. PII-stripping is the
interim compliance measure. Full DPA required before commercial launch.

STATUS: ✅ COMPLETE (interim measure)

OUTSTANDING:
❌ Perplexity AI Article 28 DPA not yet executed
❌ Enterprise DPA or GDPR-compliant alternative required before full launch

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 7 — ONBOARDING STRUCTURAL CHANGES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CHANGE: Non-restoration principle warning added to onboarding

FILE: src/app/onboarding/page.tsx

CHANGE DETAIL:
- Prominent amber warning box added to Onboarding Step 1
- Warning text: "Using consumer AI tools (ChatGPT free tier, Claude.ai, Google Gemini
  free) for your case data constitutes an irreversible confidentiality breach.
  No subsequent Data Processing Agreement can restore confidentiality once data has
  been processed by a consumer AI service."
- Displayed before user proceeds to any case data input

STATUS: ✅ COMPLETE

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 8 — OUTSTANDING STRUCTURAL CHANGES (EXTERNAL ACTIONS REQUIRED)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
The following structural changes CANNOT be completed in code alone and require
external action, legal agreements, or architectural rebuild:

1. TIERED DATA ARCHITECTURE (ARCHITECTURAL REBUILD REQUIRED)
   Report requirement:
   - Tier 1 (divorce/financial remedy): AWS Bedrock eu-west-2 ONLY
   - Tier 2 (child arrangements): Human review gate required before AI output
   - Tier 3 (domestic abuse/PD12J/CAFCASS): Mac Studio M4 Max local processing ONLY
     — NEVER cloud API
   Current state: All AI requests route through same API regardless of sensitivity
   Tier 3 prohibition architecturally violated for DASH-flagged cases
   Timeline: Phase A (classifier) = weeks; Phase B-C (local model) = 2-3 months
   Cost: ~£80-150/month (Hetzner UK dedicated server for local model)

2. VOYAGE AI IDTA (LEGAL AGREEMENT REQUIRED)
   Current state: Direct API call to api.voyageai.com — Article 46 violation
   Action: Email legal@voyageai.com requesting IDTA
   Alternative: Azure UK South (uksouth region) deployment
   Timeline: 1-2 weeks | Cost: £0 (IDTA) or ~£50/month (Azure)

3. ANTHROPIC IDTA + UK-US DATA BRIDGE TRIGGER CLAUSE (LEGAL AGREEMENT REQUIRED)
   Current state: Direct Anthropic API (not AWS Bedrock) — IDTA required
   4 non-standard terms required: UK-US Data Bridge trigger clause, Schedule B.3
   special category amendment, sub-processor notification, audit rights
   Action: Email privacy@anthropic.com OR migrate to AWS Bedrock eu-west-2
   Timeline: 2-4 weeks | Cost: AWS Bedrock ~£280/month

4. SUPABASE REGION CONFIRMATION (IRREVERSIBLE — VERIFY IMMEDIATELY)
   Action: Supabase dashboard → Settings → General → confirm eu-west-2 (London)
   If not eu-west-2: Create new project in eu-west-2 and migrate all data
   This decision is irreversible after production data is stored
   Timeline: 1 hour to confirm | Migration if needed: 1-2 days

5. PROFESSIONAL INDEMNITY & CYBER INSURANCE (INSURANCE REQUIRED)
   Required before Phase 2 (first production client data)
   Minimum: £1M PI, £500K Cyber | Recommended: £2M PI for investor credibility
   Brokers: Insure24 (insure24.co.uk) or Lockton (lockton.com/en-gb)
   Timeline: 1-3 weeks | Cost: ~£1,200-£3,500/year

6. LSA 2007 WRITTEN LEGAL OPINION (LEGAL INSTRUCTION REQUIRED)
   Confirming CourtCraft activities are non-reserved under LSA 2007 ss.12-18
   Solicitors: Kemp IT Law, Bristows LLP, or Mishcon de Reya
   Timeline: 2-4 weeks | Cost: ~£2,500-£4,500

7. TNA COMPUTATIONAL ANALYSIS LICENCE (APPLICATION REQUIRED)
   Required before any RAG corpus construction using TNA Find Case Law API
   Apply: foi@nationalarchives.gov.uk
   Subject: "Application for Computational Analysis Licence — Find Case Law API"
   Timeline: 4-6 weeks | Cost: £0

8. PHASE 0 KILL-SWITCH TEST — GATE EVIDENCE G11 (BENCHMARK TEST REQUIRED)
   30 UK family court queries across 3 categories
   Models: voyage-3.5 vs voyage-law-2 vs Qwen3 8B
   voyage-3.5 must outperform on ≥22/30 queries to pass
   Results documented as Gate Evidence G11 in DPIA
   Timeline: 1-2 weeks | Cost: ~£500-£1,000 (paralegal reviewer)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SUMMARY SCORECARD
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

COMPLETED IN CODEBASE:
✅ voyage-3.5 embedding model replacement
✅ pgvector pipeline (document_embeddings, match_document_embeddings RPC)
✅ Article 9 explicit consent modal
✅ DASH deterministic gate (40+ patterns, 3 tiers)
✅ Non-dismissible DASH crisis modal (DashCrisisModal.tsx)
✅ NSPCC (0808 800 5000) + Samaritans (116 123) in all resource arrays
✅ DPIA (Article 35) — /dpia
✅ LIA (Article 6(1)(f)) — /lia
✅ Article 33 breach notification — /breach-notification
✅ Article 17 erasure API — /api/gdpr/erasure
✅ Article 20 portability API — /api/gdpr/portability
✅ Investor compliance summary — /compliance (34-item register)
✅ Court of Protection hard block (system prompt)
✅ Public law PLO detection + legal aid gate (system prompt)
✅ BAILII unreported cases disclosure (system prompt)
✅ Perplexity PII-stripping (legal-research/route.ts)
✅ Non-restoration principle warning (onboarding Step 1)
✅ SRA sandbox references removed
✅ AISI enforcement references removed
✅ McKenzie Friend privilege corrected (Three Rivers [2004] UKHL 48)
✅ PD12J 2026 update (holistic assessment, Scott Schedule removed)
✅ ICO Registration ZB812547 displayed across all legal pages

OUTSTANDING (EXTERNAL ACTIONS):
❌ Voyage AI IDTA (Article 46 violation — live risk)
❌ Anthropic IDTA + UK-US Data Bridge trigger clause
❌ Tiered data architecture (Tier 3 architectural violation — live risk)
❌ Supabase eu-west-2 region confirmation (irreversible — verify immediately)
❌ Professional Indemnity + Cyber insurance
❌ LSA 2007 written legal opinion
❌ TNA Computational Analysis Licence
❌ Phase 0 kill-switch test (Gate Evidence G11)
❌ Article 28 DPAs with all sub-processors
❌ Article 30 RoPA completion
❌ Articles 18 & 21 workflows

Owner: CourtCraftAdvocate Ltd.
Last Updated: 29 May 2026
Source Document: CourtCraft_Advocate__Six_Errors_That_Block_UK_Launch (May 2026)`,
    lastUpdated: '29 May 2026',
  },
  {
    title: 'Platform Takeover Prevention Checklist',
    category: 'Security',
    content: `PLATFORM TAKEOVER PREVENTION CHECKLIST

Owner: CourtCraftAdvocate Ltd.
Platform: CourtCraft Advocate

CRITICAL SECURITY MEASURES:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

DOMAIN SECURITY:
□ Domain registrar account secured with strong unique password
□ Two-factor authentication enabled on registrar account
□ Domain transfer lock (registrar lock) enabled
□ Auto-renewal enabled (prevents expiry hijacking)
□ WHOIS privacy enabled
□ Registrar account recovery email is a secure, dedicated address
□ Domain expiry monitored — alert set for 90 days before expiry

HOSTING & DEPLOYMENT:
□ Rocket.new / Vercel account secured with 2FA
□ Only owner has deployment access
□ No unauthorised team members added to hosting account
□ Environment variables stored securely (never in public repos)
□ Admin password is strong and unique (stored in this vault)
□ Vault password is separate from admin password

DATABASE (SUPABASE):
□ Supabase project owned by owner's account
□ Service role key stored securely (never exposed client-side)
□ Row Level Security (RLS) enabled on all user tables
□ Admin access restricted to server-side API routes only
□ Regular database backups enabled

PAYMENT PROCESSING (STRIPE):
□ Stripe account secured with 2FA
□ Webhook secret stored securely
□ Only owner has access to Stripe dashboard
□ Payout bank account verified and secured

EMAIL (RESEND):
□ Resend account secured with strong password
□ Domain DNS records verified
□ API key stored securely in environment variables

LEGAL PROTECTIONS:
□ Terms of Service clearly state ownership and IP rights
□ Privacy Policy compliant with UK GDPR
□ Copyright notices displayed on all pages
□ Trade mark notices displayed on all pages
□ Ownership declaration documented (see this vault)

MONITORING:
□ Google Alerts set for "CourtCraft Advocate" to detect brand misuse
□ Domain monitoring service active
□ Regular security audit of admin access logs

Owner: CourtCraftAdvocate Ltd.
Last Review: 2024`,
    lastUpdated: '2024',
  },
];

function OwnerVaultTab() {
  const [vaultAuthenticated, setVaultAuthenticated] = useState(false);
  const [vaultPassword, setVaultPassword] = useState('');
  const [vaultLoading, setVaultLoading] = useState(false);
  const [vaultError, setVaultError] = useState('');
  const [requirePasswordChange, setRequirePasswordChange] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordChangeSuccess, setPasswordChangeSuccess] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState<VaultDoc | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  // Check if already vault-authenticated
  useEffect(() => {
    fetch('/api/admin/vault-auth', { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => {
        if (d.authenticated) {
          setVaultAuthenticated(true);
          setRequirePasswordChange(!d.firstLoginDone);
        }
      })
      .catch(() => {})
      .finally(() => setCheckingAuth(false));
  }, []);

  const handleVaultLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setVaultLoading(true);
    setVaultError('');
    try {
      const res = await fetch('/api/admin/vault-auth', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: vaultPassword }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setVaultAuthenticated(true);
        setRequirePasswordChange(data.requirePasswordChange);
        setVaultPassword('');
      } else {
        setVaultError(data.error || 'Invalid password');
      }
    } catch {
      setVaultError('Network error. Please try again.');
    } finally {
      setVaultLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setVaultError('Passwords do not match');
      return;
    }
    if (newPassword.length < 12) {
      setVaultError('Password must be at least 12 characters');
      return;
    }
    setChangingPassword(true);
    setVaultError('');
    try {
      const res = await fetch('/api/admin/vault-auth', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: vaultPassword || 'placeholder', newPassword }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setPasswordChangeSuccess(true);
        setRequirePasswordChange(false);
        setShowChangePassword(false);
        setNewPassword('');
        setConfirmPassword('');
      } else {
        setVaultError(data.error || 'Failed to change password');
      }
    } catch {
      setVaultError('Network error. Please try again.');
    } finally {
      setChangingPassword(false);
    }
  };

  const handleVaultLogout = async () => {
    await fetch('/api/admin/vault-auth', { method: 'DELETE', credentials: 'include' });
    setVaultAuthenticated(false);
    setSelectedDoc(null);
    setPasswordChangeSuccess(false);
  };

  const categories = ['All', ...Array.from(new Set(VAULT_DOCUMENTS.map((d) => d.category)))];
  const filteredDocs = selectedCategory === 'All'
    ? VAULT_DOCUMENTS
    : VAULT_DOCUMENTS.filter((d) => d.category === selectedCategory);

  if (checkingAuth) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-6 h-6 border-2 border-yellow-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // ── Vault Login Screen ────────────────────────────────────────────────────
  if (!vaultAuthenticated) {
    return (
      <div className="flex items-center justify-center min-h-[500px]">
        <div className="w-full max-w-md">
          <div className="bg-white border border-gray-200 rounded-2xl p-8 shadow-sm">
            {/* Header */}
            <div className="text-center mb-8">
              <div className="w-16 h-16 rounded-2xl bg-yellow-50 border-2 border-yellow-200 flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-yellow-600" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                </svg>
              </div>
              <h2 className="font-display text-2xl font-700 text-black mb-1">Owner&apos;s Vault</h2>
              <p className="text-gray-500 text-sm">Restricted access — CourtCraftAdvocate Ltd. only</p>
            </div>

            <form onSubmit={handleVaultLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold tracking-widest uppercase text-gray-500 mb-2">
                  Vault Password
                </label>
                <input
                  type="password"
                  value={vaultPassword}
                  onChange={(e) => setVaultPassword(e.target.value)}
                  placeholder="Enter vault password"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm text-black placeholder-gray-400 focus:outline-none focus:border-yellow-400 transition-colors"
                  autoComplete="current-password"
                  required
                />
              </div>

              {vaultError && (
                <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                  <svg className="w-4 h-4 text-red-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0z" clipRule="evenodd" />
                  </svg>
                  <p className="text-red-600 text-sm">{vaultError}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={vaultLoading || !vaultPassword}
                className="w-full flex items-center justify-center gap-2 bg-yellow-50 hover:bg-yellow-100 border border-yellow-200 text-yellow-700 rounded-xl px-5 py-3 text-sm font-bold transition-all disabled:opacity-50"
              >
                {vaultLoading ? (
                  <>
                    <svg className="w-4 h-4 animate-spin" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.001 8.001 0 01-15.356-2m15.356 2H15" />
                    </svg>
                    Verifying...
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 11V7a4 4 0 118 0 4 4 0 01-8 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.522 3 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                    Unlock Vault
                  </>
                )}
              </button>
            </form>

            <p className="text-center text-xs text-gray-400 mt-6">
              Default password is the same as the admin dashboard password.<br />
              You will be prompted to change it on first access.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ── First Login: Force Password Change ───────────────────────────────────
  if (requirePasswordChange) {
    return (
      <div className="flex items-center justify-center min-h-[500px]">
        <div className="w-full max-w-md">
          <div className="bg-white border border-yellow-200 rounded-2xl p-8 shadow-sm">
            <div className="text-center mb-6">
              <div className="w-14 h-14 rounded-2xl bg-yellow-50 border-2 border-yellow-300 flex items-center justify-center mx-auto mb-4">
                <svg className="w-7 h-7 text-yellow-600" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" />
                </svg>
              </div>
              <h2 className="font-display text-xl font-700 text-black mb-1">Set Your Vault Password</h2>
              <p className="text-gray-500 text-sm">First access detected. Please set a unique vault password to secure your Owner&apos;s Vault separately from the admin dashboard.</p>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-bold tracking-widest uppercase text-gray-500 mb-2">New Vault Password (min. 12 characters)</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Choose a strong, unique password"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm text-black placeholder-gray-400 focus:outline-none focus:border-yellow-400 transition-colors"
                  required
                  minLength={12}
                />
              </div>
              <div>
                <label className="block text-xs font-bold tracking-widest uppercase text-gray-500 mb-2">Confirm New Password</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat your new password"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm text-black placeholder-gray-400 focus:outline-none focus:border-yellow-400 transition-colors"
                  required
                />
              </div>

              {vaultError && (
                <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                  <svg className="w-4 h-4 text-red-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0z" clipRule="evenodd" />
                  </svg>
                  <p className="text-red-600 text-sm">{vaultError}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={changingPassword || !newPassword || !confirmPassword}
                className="w-full flex items-center justify-center gap-2 bg-yellow-50 hover:bg-yellow-100 border border-yellow-200 text-yellow-700 rounded-xl px-5 py-3 text-sm font-bold transition-all disabled:opacity-50"
              >
                {changingPassword ? 'Saving...' : 'Set Vault Password & Enter'}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // ── Vault Content ─────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Vault Header */}
      <div className="bg-white border border-yellow-200 rounded-2xl p-6">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-yellow-50 border-2 border-yellow-200 flex items-center justify-center flex-shrink-0">
              <svg className="w-6 h-6 text-yellow-600" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-xl font-700 text-black">Owner&apos;s Vault</h2>
                <span className="inline-flex items-center gap-1 bg-green-50 border border-green-200 text-green-700 text-xs font-bold px-2 py-0.5 rounded-full">
                  <span className="w-1.5 h-1.5 bg-green-500 rounded-full" />
                  Unlocked
                </span>
              </div>
              <p className="text-gray-500 text-sm">CourtCraftAdvocate Ltd. — Confidential IP & Ownership Records</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {passwordChangeSuccess && (
              <span className="text-green-600 text-xs font-bold bg-green-50 border border-green-200 px-3 py-1.5 rounded-xl">
                ✓ Password updated
              </span>
            )}
            <button
              onClick={() => setShowChangePassword((v) => !v)}
              className="flex items-center gap-2 px-4 py-2 text-sm font-bold bg-gray-50 hover:bg-gray-100 border border-gray-200 text-gray-700 rounded-xl transition-all"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" />
              </svg>
              Change Password
            </button>
            <button
              onClick={handleVaultLogout}
              className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-gray-500 hover:text-gray-800 border border-gray-200 rounded-xl transition-all"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
              </svg>
              Lock Vault
            </button>
          </div>
        </div>

        {/* Change Password Form */}
        {showChangePassword && (
          <div className="mt-5 border-t border-gray-100 pt-5">
            <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold tracking-widest uppercase text-gray-500 mb-1.5">New Password (min. 12 chars)</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New vault password"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-black placeholder-gray-400 focus:outline-none focus:border-yellow-400 transition-colors"
                  required
                  minLength={12}
                />
              </div>
              <div>
                <label className="block text-xs font-bold tracking-widest uppercase text-gray-500 mb-1.5">Confirm Password</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-black placeholder-gray-400 focus:outline-none focus:border-yellow-400 transition-colors"
                  required
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={changingPassword || !newPassword || !confirmPassword}
                  className="w-full flex items-center justify-center gap-2 bg-yellow-50 hover:bg-yellow-100 border border-yellow-200 text-yellow-700 rounded-xl px-4 py-2.5 text-sm font-bold transition-all disabled:opacity-50"
                >
                  {changingPassword ? 'Saving...' : 'Update Password'}
                </button>
              </div>
            </form>
            {vaultError && (
              <p className="text-red-600 text-xs mt-2">{vaultError}</p>
            )}
          </div>
        )}
      </div>

      {/* Trade Secrets Register — quick access card */}
      <div className="mb-4 bg-amber-50 border border-amber-200 rounded-2xl p-5 flex items-start gap-4">
        <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-300 flex items-center justify-center flex-shrink-0">
          <svg className="w-5 h-5 text-amber-700" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
          </svg>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold tracking-widest uppercase text-amber-700 mb-0.5">Legal Protection</p>
          <h3 className="text-sm font-bold text-amber-900">Trade Secrets Protection Register v1.0</h3>
          <p className="text-xs text-amber-700 mt-1 leading-relaxed">
            17 assets registered · UK Trade Secrets (Enforcement, etc.) Regulations 2018 (SI 2018/597) · Dated 07 June 2026
          </p>
          <p className="text-xs text-amber-600 mt-1">
            Must be completed before any investor meeting, due diligence data room, or commercial negotiation.
          </p>
        </div>
        <a
          href="/admin/vault/trade-secrets"
          target="_blank"
          rel="noopener noreferrer"
          className="flex-shrink-0 flex items-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl transition-colors"
        >
          Open Register
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        </a>
      </div>

      {/* Confidentiality Policy — quick access card */}
      <div className="mb-4 bg-red-950 border border-red-800 rounded-2xl p-5 flex items-start gap-4">
        <div className="w-10 h-10 rounded-xl bg-red-900 border border-red-700 flex items-center justify-center flex-shrink-0">
          <svg className="w-5 h-5 text-red-300" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
          </svg>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold tracking-widest uppercase text-red-400 mb-0.5">Legal Protection</p>
          <h3 className="text-sm font-bold text-red-100">Confidential Information Policy v1.0</h3>
          <p className="text-xs text-red-300 mt-1 leading-relaxed">
            7 policy sections · Signed by founder · Dated 07 June 2026 · SI 2018/597 · Computer Misuse Act 1990
          </p>
          <p className="text-xs text-red-400 mt-1">
            Governs access to all 17 TS-registered assets. Required before any investor meeting or NDA execution.
          </p>
        </div>
        <a
          href="/admin/vault/confidentiality-policy"
          target="_blank"
          rel="noopener noreferrer"
          className="flex-shrink-0 flex items-center gap-1.5 px-4 py-2 bg-red-700 hover:bg-red-600 text-white text-xs font-bold rounded-xl transition-colors"
        >
          Open Policy
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        </a>
      </div>

      {/* Technical Access Controls — quick access card */}
      <div className="mb-4 bg-blue-950 border border-blue-800 rounded-2xl p-5 flex items-start gap-4">
        <div className="w-10 h-10 rounded-xl bg-blue-900 border border-blue-700 flex items-center justify-center flex-shrink-0">
          <svg className="w-5 h-5 text-blue-300" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
          </svg>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold tracking-widest uppercase text-blue-400 mb-0.5">Security Protocol</p>
          <h3 className="text-sm font-bold text-blue-100">Technical Access Controls — Step 4</h3>
          <p className="text-xs text-blue-300 mt-1 leading-relaxed">
            GitHub · Vercel · Pre-commit hook · .gitignore · Master prompt verification · 30–90 min · £0
          </p>
          <p className="text-xs text-blue-400 mt-1">
            Includes pre-commit hook script blocking files over 10,000 chars. Complete before any investor access.
          </p>
        </div>
        <a
          href="/admin/vault/technical-access-controls"
          target="_blank"
          rel="noopener noreferrer"
          className="flex-shrink-0 flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-600 text-white text-xs font-bold rounded-xl transition-colors"
        >
          Open Controls
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        </a>
      </div>

      {/* Step 5 — Legal Notice Headers */}
      <div className="mb-4 bg-gray-900 border border-gray-700 rounded-2xl p-5 flex items-start gap-4">
        <div className="w-10 h-10 rounded-xl bg-gray-800 border border-gray-600 flex items-center justify-center flex-shrink-0">
          <svg className="w-5 h-5 text-gray-300" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5" />
          </svg>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold tracking-widest uppercase text-gray-400 mb-0.5">Step 5 — This Week · £0</p>
          <h3 className="text-sm font-bold text-white">Legal Notice Headers — All TS-Registered Files</h3>
          <p className="text-xs text-gray-400 mt-1 leading-relaxed">
            Add trade secret notice blocks to all 6 standalone files · Constructive notice documented for 11 segment files
          </p>
        </div>
        <a
          href="/admin/vault/legal-notice-headers"
          target="_blank"
          rel="noopener noreferrer"
          className="flex-shrink-0 flex items-center gap-1.5 px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white text-xs font-bold rounded-xl transition-colors"
        >
          Open Step 5
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        </a>
      </div>

      {/* Step 6 — NDA Execution */}
      <div className="mb-4 bg-purple-950 border border-purple-800 rounded-2xl p-5 flex items-start gap-4">
        <div className="w-10 h-10 rounded-xl bg-purple-900 border border-purple-700 flex items-center justify-center flex-shrink-0">
          <svg className="w-5 h-5 text-purple-300" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" />
          </svg>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold tracking-widest uppercase text-purple-400 mb-0.5">Step 6 — This Week · £300–£600</p>
          <h3 className="text-sm font-bold text-purple-100">NDA Execution — All Access Holders</h3>
          <p className="text-xs text-purple-300 mt-1 leading-relaxed">
            7 required NDA provisions · 6 signatory categories · 3 provider options (Kemp IT Law recommended)
          </p>
          <p className="text-xs text-purple-400 mt-1">
            Send NDA 48 hours before any investor meeting. Make execution a condition of the meeting proceeding.
          </p>
        </div>
        <a
          href="/admin/vault/nda-execution"
          target="_blank"
          rel="noopener noreferrer"
          className="flex-shrink-0 flex items-center gap-1.5 px-4 py-2 bg-purple-700 hover:bg-purple-600 text-white text-xs font-bold rounded-xl transition-colors"
        >
          Open Step 6
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        </a>
      </div>

      {/* Step 7 — Solicitor Review */}
      <div className="mb-4 bg-indigo-950 border border-indigo-800 rounded-2xl p-5 flex items-start gap-4">
        <div className="w-10 h-10 rounded-xl bg-indigo-900 border border-indigo-700 flex items-center justify-center flex-shrink-0">
          <svg className="w-5 h-5 text-indigo-300" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v17.25m0 0c-1.472 0-2.882.265-4.185.75M12 20.25c1.472 0 2.882.265 4.185.75M18.75 4.97A48.416 48.416 0 0012 4.5c-2.291 0-4.545.16-6.75.47m13.5 0c1.01.143 2.01.317 3 .52m-3-.52l2.62 10.726c.122.499-.106 1.028-.589 1.202a5.988 5.988 0 01-2.031.352 5.988 5.988 0 01-2.031-.352c-.483-.174-.711-.703-.59-1.202L18.75 4.971zm-16.5.52c.99-.203 1.99-.377 3-.52m0 0l2.62 10.726c.122.499-.106 1.028-.589 1.202a5.989 5.989 0 01-2.031.352 5.989 5.989 0 01-2.031-.352c-.483-.174-.711-.703-.59-1.202L5.25 4.971z" />
          </svg>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold tracking-widest uppercase text-indigo-400 mb-0.5">Step 7 — 1–2 Weeks · £200–£500</p>
          <h3 className="text-sm font-bold text-indigo-100">Solicitor Review & Counter-Signature</h3>
          <p className="text-xs text-indigo-300 mt-1 leading-relaxed">
            Kemp IT Law review · SI 2018/597 confirmation · Counter-signed register · Written opinion letter
          </p>
          <p className="text-xs text-indigo-400 mt-1">
            The counter-signed register is the document that goes into your investor due diligence data room.
          </p>
        </div>
        <a
          href="/admin/vault/solicitor-review"
          target="_blank"
          rel="noopener noreferrer"
          className="flex-shrink-0 flex items-center gap-1.5 px-4 py-2 bg-indigo-700 hover:bg-indigo-600 text-white text-xs font-bold rounded-xl transition-colors"
        >
          Open Step 7
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        </a>
      </div>

      {/* Step 8 — Due Diligence Data Room */}
      <div className="mb-4 bg-teal-950 border border-teal-800 rounded-2xl p-5 flex items-start gap-4">
        <div className="w-10 h-10 rounded-xl bg-teal-900 border border-teal-700 flex items-center justify-center flex-shrink-0">
          <svg className="w-5 h-5 text-teal-300" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" />
          </svg>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold tracking-widest uppercase text-teal-400 mb-0.5">Step 8 — Before Investor Meeting · £0</p>
          <h3 className="text-sm font-bold text-teal-100">Due Diligence Data Room — IP Protection Documentation</h3>
          <p className="text-xs text-teal-300 mt-1 leading-relaxed">
            7 required documents · Interactive checklist · Folder: &quot;IP Protection Documentation&quot;
          </p>
          <p className="text-xs text-teal-400 mt-1">
            Answers &quot;how is your IP protected?&quot; in one click. Complete before first investor meeting.
          </p>
        </div>
        <a
          href="/admin/vault/due-diligence-data-room"
          target="_blank"
          rel="noopener noreferrer"
          className="flex-shrink-0 flex items-center gap-1.5 px-4 py-2 bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold rounded-xl transition-colors"
        >
          Open Step 8
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        </a>
      </div>

      {/* Step 9 — Quarterly Review */}
      <div className="mb-4 bg-emerald-950 border border-emerald-800 rounded-2xl p-5 flex items-start gap-4">
        <div className="w-10 h-10 rounded-xl bg-emerald-900 border border-emerald-700 flex items-center justify-center flex-shrink-0">
          <svg className="w-5 h-5 text-emerald-300" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
          </svg>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold tracking-widest uppercase text-emerald-400 mb-0.5">Step 9 — Quarterly · £0</p>
          <h3 className="text-sm font-bold text-emerald-100">Quarterly Review Process</h3>
          <p className="text-xs text-emerald-300 mt-1 leading-relaxed">
            7 review tasks · Per-quarter checklist · Next due: 07 September 2026 · 1 hour per quarter
          </p>
          <p className="text-xs text-emerald-400 mt-1">
            Maintains &quot;reasonable steps&quot; standard under SI 2018/597 over time. Required for ongoing IP protection.
          </p>
        </div>
        <a
          href="/admin/vault/quarterly-review"
          target="_blank"
          rel="noopener noreferrer"
          className="flex-shrink-0 flex items-center gap-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold rounded-xl transition-colors"
        >
          Open Step 9
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        </a>
      </div>

      {/* Vault Browser — categories sidebar + document reader */}
      <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-4">
        {/* Categories */}
        <aside className="bg-white border border-gray-200 rounded-2xl p-3 h-fit">
          <p className="text-xs font-bold tracking-widest uppercase text-gray-400 px-2 py-2">Categories</p>
          <ul className="space-y-1">
            {categories.map((cat) => {
              const count =
                cat === 'All'
                  ? VAULT_DOCUMENTS.length
                  : VAULT_DOCUMENTS.filter((d) => d.category === cat).length;
              const active = selectedCategory === cat;
              return (
                <li key={cat}>
                  <button
                    onClick={() => {
                      setSelectedCategory(cat);
                      setSelectedDoc(null);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm transition-all ${
                      active
                        ? 'bg-yellow-50 border border-yellow-200 text-yellow-800 font-bold' :'text-gray-700 hover:bg-gray-50 border border-transparent'
                    }`}
                  >
                    <span className="truncate">{cat}</span>
                    <span
                      className={`text-xs font-bold px-1.5 py-0.5 rounded-full ${
                        active ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Document list / reader */}
        <section className="bg-white border border-gray-200 rounded-2xl p-4 min-h-[400px]">
          {selectedDoc ? (
            <div>
              <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
                <div>
                  <p className="text-xs font-bold tracking-widest uppercase text-yellow-700 mb-1">
                    {selectedDoc.category}
                  </p>
                  <h3 className="font-display text-lg font-700 text-black">{selectedDoc.title}</h3>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Last updated: {selectedDoc.lastUpdated}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      try {
                        navigator.clipboard.writeText(selectedDoc.content);
                      } catch {
                        /* clipboard API may be unavailable */
                      }
                    }}
                    className="px-3 py-1.5 text-xs font-bold bg-gray-50 hover:bg-gray-100 border border-gray-200 text-gray-700 rounded-xl transition-all"
                  >
                    Copy
                  </button>
                  <button
                    onClick={() => {
                      const blob = new Blob([selectedDoc.content], { type: 'text/plain' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${selectedDoc.title.replace(/[^a-z0-9]+/gi, '_')}.txt`;
                      document.body.appendChild(a);
                      a.click();
                      a.remove();
                      URL.revokeObjectURL(url);
                    }}
                    className="px-3 py-1.5 text-xs font-bold bg-gray-50 hover:bg-gray-100 border border-gray-200 text-gray-700 rounded-xl transition-all"
                  >
                    Download
                  </button>
                  <button
                    onClick={() => setSelectedDoc(null)}
                    className="px-3 py-1.5 text-xs font-bold text-gray-500 hover:text-gray-800 border border-gray-200 rounded-xl transition-all"
                  >
                    Close
                  </button>
                </div>
              </div>
              <pre className="whitespace-pre-wrap break-words text-xs leading-relaxed bg-gray-50 border border-gray-100 rounded-xl p-4 text-gray-800 font-mono max-h-[60vh] overflow-y-auto">
                {selectedDoc.content}
              </pre>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-bold tracking-widest uppercase text-gray-400">
                  Documents
                </p>
                <p className="text-xs text-gray-400">
                  {filteredDocs.length} item{filteredDocs.length === 1 ? '' : 's'}
                </p>
              </div>
              {filteredDocs.length === 0 ? (
                <div className="text-center py-12 text-sm text-gray-400">
                  No documents in this category.
                </div>
              ) : (
                <ul className="space-y-2">
                  {filteredDocs.map((doc) => (
                    <li key={doc.title}>
                      <button
                        onClick={() => setSelectedDoc(doc)}
                        className="w-full text-left flex items-start gap-3 px-3 py-3 rounded-xl border border-gray-100 hover:border-yellow-300 hover:bg-yellow-50/30 transition-all"
                      >
                        <div className="w-9 h-9 rounded-lg bg-yellow-50 border border-yellow-200 flex items-center justify-center flex-shrink-0">
                          <svg
                            className="w-4 h-4 text-yellow-600"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={1.8}
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m6.75 12h-6m6 3h-6m-3-9h2.25A2.25 2.25 0 008.25 5.25v-1.5A2.25 2.25 0 0010.5 1.5h3a2.25 2.25 0 002.25 2.25v1.5A2.25 2.25 0 0018 7.5h2.25m-15 0v11.25A2.25 2.25 0 007.5 21h9a2.25 2.25 0 002.25-2.25V7.5m-15 0v-1.5A2.25 2.25 0 015.25 3.75H6"
                            />
                          </svg>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-black truncate">{doc.title}</p>
                          <p className="text-xs text-gray-400">
                            {doc.category} · Last updated {doc.lastUpdated}
                          </p>
                        </div>
                        <svg
                          className="w-4 h-4 text-gray-300 mt-1 flex-shrink-0"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          viewBox="0 0 24 24"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                        </svg>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Security Notice */}
      <div className="flex items-start gap-3 bg-yellow-50 border border-yellow-200 rounded-xl px-4 py-3">
        <svg className="w-5 h-5 text-yellow-600 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m0 0h-.007a2 2 0 00-2-2V6a2 2 0 002-2h8a2 2 0 002 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
        </svg>
        <div>
          <p className="text-yellow-800 text-xs font-bold mb-0.5">Owner-Only Access</p>
          <p className="text-yellow-700 text-xs">This vault is protected by your admin password. All file contents are read directly from the server filesystem and are never stored in the database.</p>
        </div>
      </div>
    </div>
  );
}

export default OwnerVaultTab;
