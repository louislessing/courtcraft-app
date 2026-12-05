/**
 * ⚠️  TRADE SECRET — CONFIDENTIAL
 * CourtCraft Advocate
 * Asset ID: TS-003 (per Trade Secrets Register v1.0, dated 07 June 2026)
 * Asset Name: Family Court Knowledge Base — PD12J 2026 (5 amendments), DASH methodology, welfare checklist calibration
 * Legal Basis: UK Trade Secrets (Enforcement, etc.) Regulations 2018 (SI 2018/597)
 * No access, copying, disclosure, or distribution without written NDA naming this asset by ID.
 * Violations subject to legal action under SI 2018/597 and the Computer Misuse Act 1990.
 *
 * CourtCraft Advocate™ — Family Court Knowledge Base
 * © 2024–2026 CourtCraft Advocate Ltd. All rights reserved.
 *
 * Comprehensive UK Family Court knowledge sourced from:
 * - https://www.justice.gov.uk/courts/procedure-rules/family
 * - https://www.gov.uk/government/collections/children-act-forms
 * - https://www.gov.uk/government/collections/family-law-forms
 * - https://www.gov.uk/government/collections/divorce-and-civil-partnership-dissolution-forms
 * - https://www.judiciary.uk/guidance-and-resources/
 *
 * Last updated: May 2026 — reflects all FPR amendments up to April 2026
 *
 * SERVER-SIDE ONLY — never import client-side
 */

if (typeof window !== 'undefined') {
  throw new Error('[CourtCraft] Family court knowledge must only be accessed server-side.');
}

// ═══════════════════════════════════════════════════════════════
// 2025–2026 FPR AMENDMENTS & UPDATES (justice.gov.uk)
// ═══════════════════════════════════════════════════════════════

export const FPR_LATEST_AMENDMENTS = `
═══════════════════════════════════════════════════════════════
LATEST FPR AMENDMENTS & UPDATES (2025–2026) — justice.gov.uk
═══════════════════════════════════════════════════════════════

SOURCE: https://www.justice.gov.uk/courts/procedure-rules/family [Last updated 8 April 2026]

FAMILY PROCEDURE (AMENDMENT) RULES 2026:
- PD36ZI amendments in force from 1 April 2026.

FAMILY PROCEDURE (AMENDMENT) RULES 2025:
- Rule 16.4 FPR amendment: In force 5 January 2026 — removes obsolete cross-reference following omission of rule 8.42 FPR 2023 (minimum marriage age raised to 18).
- Rule 29.1 FPR amendment: In force 1 June 2026 — extends protection enabling one party to indicate another party's contact details should be kept confidential to the court; improves safeguarding in multi-party cases.
- Rule 30.3 FPR amendment: In force 2 March 2026 — introduces a PERMISSION STAGE for appeals from decisions of lay justices in the family court; applications for permission to appeal must now be made to the "appeal court" (as defined in FPR), not to the lay justices.

PRACTICE DIRECTION UPDATE NO. 6 OF 2025 (in force 21 November 2025 / 5 January 2026):
- PD5B: Updated link to 'Find a Court Service' from HMCTS.
- PD5D: Name change from "Exela Technologies Limited" to "XPB Europe Limited" for bulk scanning.
- PD6D: Inserted definition of "refuge" for service of documents.
- PD12J (in force 5 January 2026): CRITICAL UPDATES:
  * "Honour-based violence" amended to "honour-based abuse" throughout. *"Scott Schedules" provision amended — judges must now undertake a HOLISTIC ASSESSMENT of allegations, including any pattern of coercive and controlling behaviour. The term "Scott Schedule" is no longer used in PD12J; instead courts assess the overall pattern.
  * New requirement: court must undertake a risk assessment when ordering interim contact for a child residing in a refuge.
  * Reference added to the Qualified Legal Representative (QLR) Scheme.
  * Court now has express power to make an order as to who should meet the costs of supervised contact.
- NEW PD27A — COURT BUNDLES (in force 2 March 2026): REPLACES existing PD27A:
  * E-bundles are now the STANDARD PRACTICE.
  * Specified typefaces: Arial or Times New Roman.
  * Separate provisions for: (a) financial remedy proceedings; (b) private children's cases; (c) public children's cases.
  * Bundle (except preliminary documents) must be filed FIVE WORKING DAYS before the hearing (previously two days).
  * Consequential amendments to PD5D, PD12B, PD29B, and PD36Z.
- PD30A (Appeals): Amended to reflect the new permission stage for appeals from lay justices.
- PD36G: Amended to confirm MoJ online C100 service may NOT be used by legal representatives in cases where PD36ZD requires use of the digital service.
- PD36Z (Pathfinder Pilot): Expanded to Hampshire and Isle of Wight DFJ area from 6 January 2026 — courts: Aldershot, Basingstoke, Newport (IoW), Portsmouth, Southampton, Winchester.
- PD36ZD (Digital Service Mandate): Legal representatives MUST use the digital service for any Section 8 CA 1989 application or Part 4 FLA 1996 application made to a court already piloting the digital service. In force 21 November 2025, applies to proceedings started on or after 24 November 2025.

PRACTICE DIRECTION UPDATE NO. 5 OF 2025 (in force 11 November 2025):
- PD36Z: Expanded Pathfinder pilot to Black Country (Wolverhampton), Staffordshire (Stoke-on-Trent), and Hereford and Worcester DFJ areas.

PRACTICE DIRECTION UPDATE NO. 4 OF 2025 (in force 29 September 2025):
- PD41G: Applications relating to service in matrimonial/civil partnership order proceedings can now be made via the existing online portal.
- PD2C: Legal advisers can now consider requests for bailiff service of applications for matrimonial and civil partnership orders (previously judges only).

PRACTICE DIRECTION UPDATE NO. 3 OF 2025 (in force 14 August 2025):
- PD36Z: Added Black Country, Staffordshire, and Hereford and Worcester to Pathfinder pilot.
- PD12B (Pilot — Pathfinder): 
  * Amended enforcement procedure: specifies timeframe for enforcement application hearings.
  * New paragraph 13.1A: limited cases where engagement with children (direct or indirect) is not appropriate (e.g., where engagement would not be in the child's best interests).

NCDR RULE CHANGES (April 2024):
- Courts have STRONGER POWERS to adjourn for Non-Court Dispute Resolution (NCDR).
- Failure to engage with NCDR may be taken into account in COSTS decisions.
- Form FM5: Statement of position on non-court dispute resolution — parties must file this at First Appointment in financial remedy proceedings.
- Courts can now actively encourage and facilitate NCDR at every stage.

═══════════════════════════════════════════════════════════════
PATHFINDER PILOT — DETAILED KNOWLEDGE (PD36Z)
═══════════════════════════════════════════════════════════════

The Pathfinder pilot is a new procedural approach to private law children proceedings, replacing the Child Arrangements Programme (CAP/PD12B) in pilot courts.

CURRENT PATHFINDER COURTS (as of January 2026):
- Dorset (Bournemouth, Weymouth)
- North Wales
- Swindon
- Birmingham
- Wolverhampton (Black Country)
- Stoke-on-Trent (Staffordshire)
- Hereford and Worcester
- Aldershot, Basingstoke, Newport (IoW), Portsmouth, Southampton, Winchester (Hampshire and IoW — from 6 January 2026)

KEY DIFFERENCES FROM STANDARD CAP:
- INVESTIGATIVE APPROACH: The court takes a more active, investigative role rather than a purely adversarial one.
- CHILD IMPACT REPORT: Replaces the Section 7 welfare report; prepared by CAFCASS or local authority; focuses on the child's lived experience and impact of proceedings.
- EARLIER JUDICIAL INVOLVEMENT: Judges engage more actively from the outset.
- HOLISTIC ASSESSMENT: Allegations of domestic abuse assessed holistically (pattern of behaviour), not just individual incidents.
- ENFORCEMENT: Amended procedure for enforcement applications; specified timeframe for hearing.
- CHILD ENGAGEMENT: CAFCASS officers engage with children where appropriate; new paragraph 13.1A clarifies limited exceptions.

IN NON-PATHFINDER COURTS: Standard Child Arrangements Programme (PD12B) applies.

═══════════════════════════════════════════════════════════════
FINANCIAL REMEDIES COURT (FRC) — COMPLETE KNOWLEDGE
═══════════════════════════════════════════════════════════════

The FRC is a specialist part of the Family Court for financial remedy cases following divorce/dissolution.

NATIONAL LEAD JUDGE: The Hon. Mr Justice Peel
STRUCTURE: National network of specialist judges; regional leadership judges; cases assigned to an allocated judge responsible for the case throughout.

FRC EFFICIENCY STATEMENT (January 2022, updated July 2025):
- ES1: Composite Case Summary — filed at First Appointment in contested financial remedy cases.
- ES2: Composite Asset and Income Schedule — filed at First Appointment; Excel and PDF formats available; corrected version (Template_ES2_(corrected).xlsx) must be used.
- These documents are now MANDATORY for the first appointment in contested financial remedy proceedings (added to GOV.UK forms collection December 2025).

FRC PRIMARY PRINCIPLES:
1. Efficient, proportionate resolution of financial disputes.
2. Early neutral evaluation and FDR as preferred routes to settlement.
3. Full and frank disclosure is an absolute obligation.
4. Costs consequences for unreasonable litigation conduct.
5. The FRC operates nationally within the Family Court.

EXPRESS FINANCIAL REMEDY PROCEDURE:
- Available where total combined net assets (excluding pensions) are LESS THAN £250,000.
- Faster, more streamlined procedure.
- Indicated on Form A (tick box on page 1).
- Available in pilot court areas.

STANDARD FINANCIAL REMEDY PROCEDURE:
1. Form A filed → court issues directions.
2. Both parties file Form E (financial statement) simultaneously — usually 35 days before First Appointment.
3. First Appointment (FA): Directions hearing; parties file Form E, questionnaires, chronologies, Form G (whether ready for FDR), Form H (costs estimate), Form FM5 (NCDR position), ES1 (case summary), ES2 (asset schedule).
4. Financial Dispute Resolution (FDR): Without prejudice hearing; judge gives indication; all offers and responses filed; FDR judge CANNOT conduct final hearing.
5. Final Hearing: Evidence, cross-examination, judgment.

FORM E — COMPLETE SECTION GUIDE:
- Section 1: General information (personal details, employment, health, cohabitation).
- Section 2: Financial needs, obligations, and responsibilities.
- Section 3: Real property — all properties, mortgages, valuations (RICS valuation recommended).
- Section 4: Personal bank, building society, and National Savings accounts (last 12 months' statements required).
- Section 5: Investments — stocks, shares, ISAs, bonds, unit trusts, etc.
- Section 6: Life insurance policies (surrender value).
- Section 7: Money owed to you (debts, loans receivable).
- Section 8: Business interests (accounts, valuations, shareholdings).
- Section 9: Pensions — ALL pension schemes; CETV from each provider required.
- Section 10: Other assets (vehicles, jewellery, art, cryptocurrency, etc.).
- Section 11: Liabilities (credit cards, loans, overdrafts, tax liabilities).
- Section 12: Capital gains tax assessment.
- Section 13: Income — employment, self-employment, benefits, rental, dividends, etc.
- Section 14: Expenditure (monthly budget).
- Section 15: Standard of living.
- Section 16: Contributions (financial and non-financial, including childcare).
- Section 17: Bad behaviour/conduct (only if inequitable to disregard).
- Section 18: Cohabitation/remarriage plans.
- Section 19: Orders sought.
Supporting documents: Last 3 years' bank statements, last 3 payslips, last P60, last 2 years' accounts (if self-employed), mortgage statements, pension CETVs, property valuations, business valuations.

PENSION FORMS:
- Form P: Pension inquiry form — information needed when PSO or PAO may be made.
- Form P1: Pension sharing annex (updated October 2023).
- Form P2: Pension attachment annex (updated October 2023).
- Form PPF: Pension Protection Fund inquiry form.
- Form PPF1: PPF sharing annex.
- Form PPF2: PPF attachment annex.

═══════════════════════════════════════════════════════════════
COMPLETE COURT FORMS REFERENCE — ALL FAMILY PROCEEDINGS
═══════════════════════════════════════════════════════════════

CHILDREN ACT FORMS (gov.uk/government/collections/children-act-forms):
- C1: Application for an order (general — not Section 8 orders).
- C1A: Allegations of harm and domestic violence — supplemental form filed with C100 or C1 where relevant. Updated December 2020.
- C2: Application within existing proceedings (permission to apply, join as party, directions). Updated March 2023.
- C3: Application for order authorising search for, taking charge of, and delivery of a child.
- C4: Application for disclosure of a child's whereabouts. Updated December 2020.
- C5: Local authority application re child-minder/day care registration.
- C7: Acknowledgement of service (respondent's response to C100). Updated October 2023.
- C8: Confidential contact details (where applicant fears disclosure of address). Updated January 2025.
- C9: Statement of service. Updated April 2026.
- C12: Supplement for warrant to assist person authorised by EPO.
- C13: Supplement for care or supervision order application.
- C13A: Statement in support of special guardianship order application. Updated February 2021.
- C14: Supplement for authority to refuse contact with child in care.
- C15: Supplement for contact with child in care.
- C16: Supplement for Child Assessment Order.
- C17: Supplement for Education Supervision Order.
- C17A: Supplement for extension of Education Supervision Order.
- C18: Supplement for Recovery Order.
- C19: Application for warrant of assistance.
- C20: Supplement for Secure Accommodation Order.
- C23: Emergency Protection Order (Section 44 CA 1989).
- C51: Application for Parental Order (Section 54 HFEA 2008). Updated August 2018.
- C52: Acknowledgement of Parental Order application. Updated February 2021.
- C60: Certificate re parental responsibility (EU Regulation 2201/2003 Article 39).
- C61: Certificate re rights of access (Article 41(1)).
- C62: Certificate re return of child (Article 42(1)).
- C63: Application for declaration of parentage (Section 55A FLA 1986). Updated July 2025.
- C64: Application for declaration of legitimacy/legitimation.
- C65: Application for declaration re adoption effected overseas.
- C66: Application for inherent jurisdiction order relating to children.
- C67: Application under Child Abduction and Custody Act 1985 or Article 11 EC 2201/2003.
- C68: Application for international transfer of jurisdiction.
- C69: Application for registration/recognition/non-recognition of judgment under EC 2201/2003.
- C78: Application for attachment of warning notice to child arrangements order. Updated February 2021.
- C79: Application to enforce a child arrangements order. Updated September 2022.
- C100: Application for Child Arrangements Order, PSO, or SIO (Section 8 CA 1989). Updated February 2026.
- C110A: Application for care or supervision order or EPO. Updated July 2018.
- C120: Witness statement template — child arrangements parental dispute.
- C(PRA1): Parental Responsibility Agreement. Updated February 2024.
- C(PRA2): Step-parent Parental Responsibility Agreement. Updated February 2024.
- C(PRA3): Parental Responsibility Agreement — second female parent (Section 4ZA CA 1989).
- C650: Application to vary/set aside order where drug/alcohol toxicology test involved.
- FM1: Confirm attendance at MIAM or claim exemption. Updated October 2024.

ADOPTION FORMS (justice.gov.uk/courts/procedure-rules/family/formspage):
- A4: Application for revocation of freeing order.
- A5: Application for substitution of adoption agency.
- A50: Application for placement order (Section 22 ACA 2002).
- A51: Application to vary placement order (Section 23).
- A52: Application to revoke placement order (Section 24).
- A53: Application for contact order (Section 26).
- A54: Application to vary/revoke contact order (Section 27(1)(b)).
- A55: Application for permission to change child's surname (Section 28).
- A56: Application for permission to remove child from UK (Section 28).
- A57: Application for recovery order (Section 41).
- A58: Application for adoption order (Section 46).
- A59: Application for Convention adoption order (Section 46).
- A60: Application for adoption order where child habitually resident outside British Islands.
- A61: Application for parental responsibility prior to adoption abroad (Section 84).
- A62: Application for direction under Section 88(1).
- A63: Application to annul Convention adoption order (Section 89).
- A64: Application to receive information from court records (Section 60(4)).
- A64A: Application to receive information re parental order (Section 60(4)).
- A65: Confidential information.
- A100: Consent to placement with any prospective adopters (Section 19).
- A101: Consent to placement with identified prospective adopters (Section 19).
- A101A: Agreement to parental order (Section 54 HFEA 2008).
- A102: Consent to placement with identified adopters and, if breakdown, any adopters.
- A103: Advance consent to adoption (Section 20).
- A104: Consent to adoption.
- A105: Consent to order under Section 84.
- A106: Withdrawal of consent (Sections 19 and 20).
- A107: Consent by child's parent to adoption by their partner.

DIVORCE AND FINANCIAL REMEDY FORMS:
POST-APRIL 2022 DIVORCE (no-fault):
- D6: Statement of reconciliation. Updated March 2024.
- D8: Divorce/dissolution application. Updated April 2026.
- D8B: Answer to divorce/dissolution/judicial separation application. Updated March 2024.
- D8BN: Answer to annulment application. Updated June 2025.
- D8D: Petition for presumption of death decree/dissolution.
- D8N: Application to annul marriage/civil partnership. Updated July 2023.
- D8S: Application for judicial separation. Updated July 2025.
- D10: Respond to divorce/dissolution/judicial separation application. Updated May 2024.
- D13B: Application to dispense with service. Updated March 2024.
- D20: Medical examination statement. Updated March 2024.
- D36: Apply to make conditional order final. Updated September 2024.
- D36N: Apply to make nullity order final. Updated March 2024.
- D50A: Notice of proceedings acknowledgement (Married Women's Property Act 1882 / CPA 2004).
- D50B: Application under s17 MWPA 1882 / s66 CPA 2004 / transfer of tenancy.
- D70: Application for declaration of marital/civil partnership status.
- D84: Apply for conditional order or judicial separation order. Updated June 2024.
- D84NVA / D84NV: Apply for conditional order to annul. Updated February 2025.
- D89: Request court bailiff to deliver papers. Updated January 2025.
- D180: Certificate re judgments in matrimonial matters.
- D440: Request search for divorce decree absolute. Updated August 2025.

FINANCIAL ORDERS AND MAINTENANCE:
- Form A: Notice of intention to proceed with financial remedy application (standard procedure). Updated May 2026.
- Form A1: Notice of intention to proceed with financial remedy (periodical payments only / county court / High Court). Updated October 2024.
- Form A2: Notice of application for financial remedy in magistrates' court.
- Form B: Notice of application to consider financial position of respondent after divorce. Updated October 2024.
- Form D50C: Application for failure to provide reasonable maintenance.
- Form D50D: Application for alteration of maintenance agreement after death.
- Form D50E: Application for permission to apply for financial relief after overseas divorce.
- Form D50F: Application for financial relief after overseas divorce.
- Form D50G: Application to prevent transaction intended to defeat financial relief.
- Form D50H: Application for alteration of maintenance agreement during lifetime.
- Form D50J: Application for order preventing avoidance (Child Support Act 1991 s32L).
- Form D50K: Notice of application for enforcement. Updated April 2023.
- Form D650: Notice of application to vary/set aside financial order (Form E calculator error).
- Form D651: Notice of application to vary/set aside financial remedy (Form E1 calculator error).
- Form D81: Statement of information for consent order. Updated June 2024.
- Form E: Financial statement (MCA 1973 / CPA 2004). Updated January 2023.
- Form E1: Financial statement for financial remedy in family court or High Court. Updated April 2024.
- Form E2: Financial statement for variation of financial remedy order. Updated January 2023.
- Form ES1: Financial remedy summary of case (First Appointment). Updated April 2026.
- Form ES2: Financial remedy summary of finances (First Appointment). Updated April 2026.
- Form F: Notice of allegation in financial remedy proceedings.
- Form FM5: Statement of position on non-court dispute resolution. Updated October 2024.
- Form G: Notice of response to first appointment (whether ready for FDR).
- Form H: Estimate of costs for financial remedy hearing. Updated July 2020.
- Form H1: Statement of costs (financial remedy). Updated July 2020.
- Form I: Notice of request for periodical payments at same rate as maintenance pending outcome.
- Form P: Pension inquiry form.
- Form P1: Pension sharing annex. Updated October 2023.
- Form P2: Pension attachment annex. Updated October 2023.
- Form PPF: Pension Protection Fund inquiry form. Updated October 2023.
- Form PPF1: PPF sharing annex. Updated October 2023.
- Form PPF2: PPF attachment annex. Updated October 2023.
- PRA Cancellation Form: Notice of cancellation of private room appointment after consent order lodged.

DOMESTIC ABUSE / FAMILY LAW FORMS:
- FL401: Application for non-molestation order and/or occupation order. Updated June 2025.
- FL401A: Application for Forced Marriage Protection Order. Updated December 2020.
- FL402: Application to vary/discharge/extend non-molestation/occupation order.
- FL403: Apply to change or set aside non-molestation/occupation order. Updated February 2023.
- FL403A: Apply to vary/extend/discharge Forced Marriage Protection Order. Updated February 2023.
- FL404: Non-molestation/occupation order.
- FL404a: Undertaking in lieu of order.
- FL406: Power of arrest.
- FL407: Warrant of arrest.
- FL407A: Apply for warrant of arrest (Forced Marriage Protection Order). Updated February 2023.
- FL408: Bail.
- FL409: Remand.
- FL410: Recognizance.
- FL411: Statement of service.
- FL412: Application for issue of warrant of arrest.
- FL415: Statement of service of papers under FLA 1996. Updated April 2026.
- FL430: Application for leave to apply for Forced Marriage Protection Order. Updated December 2020.
- FL431: Application to be joined/cease to be party to Forced Marriage Protection Proceedings.
- FGM001: Application for Female Genital Mutilation Protection Order. Updated December 2020.
- FGM003: Application to vary/extend/discharge FGM Protection Order.
- FGM005: Application for warrant of arrest (FGM Protection Order).
- FGM006: Application for leave to apply for FGM Protection Order. Updated December 2020.
- FGM007: Application to be joined/cease to be party to FGM Protection Order proceedings. Updated December 2020.

GENERAL FAMILY PROCEDURE FORMS:
- FC600: Ask court to consider allegation of contempt of court. Updated April 2025.
- FE6: Application for charging order on land/property.
- FE7: Application for charging order on securities.
- FE15: Request for Attachment of Earnings Order (Family Court).
- FE16: Request for search of attachment of earnings index.
- FE17: Reply to attachment of earnings application.
- FP1: Application under Part 19 FPR 2010.
- FP2: Application within family proceedings.
- FP5: Acknowledgement of service (Part 19 FPR 2010).
- FP6: Certificate of service in family cases. Updated April 2026.
- FP8: Tell court about changes to legal representation.
- FP9: Certificate of suitability of litigation friend.
- FP161: Appellant's notice for appeals to Family Division of High Court.
- FP162: Respondent's notice for appeals to Family Division of High Court.
- FP244: Application notice for applications within appeals to Family Division.
- FP300: Request by educational charity to attend family proceedings.
- FP301: Give family court notice of attendance. Updated October 2025.
- N161: Give details of appeal to court. Updated August 2025.
- D151: Application for registration of maintenance order in family court. Updated July 2023.
- D62: Request for issue of judgment summons.
- D63: Judgment summons.
- EX80B: Legal aid assessment certificate in family proceedings.
- EX506: Apply for bolt-on payments and advocate's bundle payments.
- LOC040: Royal Courts of Justice Family Video Conferencing Booking Request.

CROSS-EXAMINATION PROHIBITION FORMS (Domestic Abuse Act 2021):
- EX740: Application by victim of abuse — information needed by court to consider whether to prevent cross-examination in person.
- EX741: Application by person making abuse accusation — information needed by court.
Note: These forms are sent by the court when proceedings are listed for a hearing where oral evidence may be given.

MAINTENANCE ENFORCEMENT FORMS:
- D50K: Notice of Application for Enforcement by method court considers appropriate. Updated April 2023.
- FE15: Request for Attachment of Earnings Order.
- FE16: Request for search of attachment of earnings index.
- FE17: Reply to attachment of earnings application.
- FE6: Application for charging order on land/property.
- FE7: Application for charging order on securities.
- D62: Request for issue of judgment summons.
- D63: Judgment summons.
- FC600: Contempt of court application. Updated April 2025.

REMO (Reciprocal Enforcement of Maintenance Orders) FORMS:
- REMO 7: Application for recognition/declaration of enforceability/enforcement of maintenance decision.
- REMO 8: Application to obtain/modify maintenance decision.
- REMO 9: Annex A — Application for recognition or recognition and enforcement.
- REMO 10: Annex B — Application for enforcement of decision in requested state.
- REMO 11: Annex C — Application for establishment of decision.
- REMO 12: Annex D — Application for modification of decision.
- REMO 13: Annex E — Financial circumstances.

═══════════════════════════════════════════════════════════════
DIGITAL SERVICES & ONLINE APPLICATIONS
═══════════════════════════════════════════════════════════════

ONLINE C100 SERVICE (MoJ):
- Available for litigants in person to apply for Section 8 CA 1989 orders online.
- Legal representatives MUST use the digital service in courts where PD36ZD applies (from 24 November 2025).
- The MoJ online C100 service may NOT be used by legal representatives in Pathfinder courts where PD36ZD requires the digital service.

ONLINE DIVORCE SERVICE:
- Available at: https://www.gov.uk/apply-for-divorce
- Handles D8 applications, D84 conditional order applications, D36 final order applications.
- Service of divorce applications can now be handled digitally.

ONLINE PORTAL FOR MATRIMONIAL/CIVIL PARTNERSHIP APPLICATIONS:
- Applications relating to service (e.g., bailiff service requests) can be made via the online portal from 29 September 2025 (PD41G amendment).

HMCTS REFORM PROGRAMME:
- Ongoing digitisation of family court processes.
- E-bundles now standard practice (new PD27A from 2 March 2026).
- Digital service being rolled out to more courts progressively.

═══════════════════════════════════════════════════════════════
QUALIFIED LEGAL REPRESENTATIVE (QLR) SCHEME
═══════════════════════════════════════════════════════════════

Under the Domestic Abuse Act 2021, Section 65, where cross-examination in person is prohibited:
- The court must appoint a Qualified Legal Representative (QLR) to cross-examine on behalf of the prohibited party if that party cannot arrange their own legal representation.
- QLRs are barristers or solicitors appointed from a panel maintained by the court.
- The QLR is paid from central funds (not by the party).
- The QLR's role is limited to cross-examination — they do not represent the party generally.
- Reference to the QLR Scheme added to PD12J from 5 January 2026.

WHEN CROSS-EXAMINATION PROHIBITION IS MANDATORY (Section 65 DAA 2021):
- Where there is a conviction for a domestic abuse offence.
- Where there is a caution for a domestic abuse offence.
- Where there is a relevant protective injunction (non-molestation order, occupation order, DAPO, FMPO, FGMPO).
WHEN CROSS-EXAMINATION PROHIBITION IS DISCRETIONARY:
- In any other case where the court considers it appropriate to prevent cross-examination in person.

═══════════════════════════════════════════════════════════════
MIAM — UPDATED REQUIREMENTS (2024–2025)
═══════════════════════════════════════════════════════════════

MIAM REQUIREMENT: Mandatory before most family court applications (FPR Part 3, PD3A).
FORM FM1: Updated October 2024 — confirms MIAM attendance or claims exemption.
FORM FM5: Statement of position on NCDR — filed at First Appointment in financial remedy proceedings (updated October 2024).

MIAM EXEMPTIONS (updated):
1. Domestic abuse — evidence required (see Form A Section 3a for full list of acceptable evidence).
2. Urgency — risk to life, liberty, or physical safety; significant risk of miscarriage of justice; significant financial hardship; irretrievable loss of evidence; risk of proceedings in another state.
3. Previous MIAM or NCDR attendance within 4 months relating to same/substantially same dispute.
4. Other exemptions: without notice application; child is a party; no authorised mediator within 15 miles; disability preventing attendance; in prison/detention; bail conditions preventing contact; licence with prohibited contact requirement.

NCDR OPTIONS (courts actively promote from April 2024):
- Mediation (MIAM-based).
- Arbitration (binding decision by private arbitrator).
- Collaborative law (both parties and solicitors commit to resolving without court).
- Private FDR (private Financial Dispute Resolution appointment).
- Early neutral evaluation.
- Hybrid mediation (mediator and lawyers together).

COSTS CONSEQUENCES OF FAILING TO ENGAGE WITH NCDR:
- From April 2024, courts have stronger powers to take failure to engage into account in costs.
- A party who unreasonably refuses NCDR may face adverse costs orders.
- Courts can adjourn proceedings to allow NCDR and can make costs orders where a party fails to engage.

═══════════════════════════════════════════════════════════════
APPEALS IN FAMILY PROCEEDINGS — UPDATED (2026)
═══════════════════════════════════════════════════════════════

PERMISSION STAGE FOR APPEALS FROM LAY JUSTICES (in force 2 March 2026):
- New requirement: applications for permission to appeal from decisions of lay justices (magistrates) in the family court must be made to the "appeal court" (as defined in FPR), NOT to the lay justices.
- This is a significant procedural change — previously permission could be sought from the lay justices themselves.

APPEAL ROUTES:
- From lay justices (magistrates) → Circuit Judge (permission now required from appeal court from 2 March 2026).
- From District Judge → Circuit Judge.
- From Circuit Judge → Court of Appeal.
- From High Court Judge → Court of Appeal.
- From Court of Appeal → Supreme Court (with permission).

APPEAL FORMS:
- FP161: Appellant's notice for appeals to Family Division of High Court.
- FP162: Respondent's notice for appeals to Family Division of High Court.
- N161: Give details of appeal to court. Updated August 2025.
- FP244: Application notice for applications within appeals to Family Division.

TIME LIMITS FOR APPEALS:
- Generally 21 days from the decision (unless the court directs otherwise).
- Permission to appeal required in most cases.
- Grounds: Error of law; wrong exercise of discretion; decision against the weight of evidence.

═══════════════════════════════════════════════════════════════
COURT BUNDLES — NEW PD27A (in force 2 March 2026)
═══════════════════════════════════════════════════════════════

E-BUNDLES: Now the standard practice for all family proceedings.
TYPEFACE: Arial or Times New Roman (specified in new PD27A).
FILING DEADLINE: Bundle (except preliminary documents) must be filed FIVE WORKING DAYS before the hearing (previously two days).

BUNDLE STRUCTURE — FINANCIAL REMEDY PROCEEDINGS:
1. Preliminary documents (position statements, skeleton arguments, chronology, ES1, ES2).
2. Applications and orders.
3. Financial statements (Form E / E1 / E2).
4. Questionnaires and replies.
5. Expert reports.
6. Correspondence (relevant only).
7. Exhibits.

BUNDLE STRUCTURE — PRIVATE CHILDREN'S CASES:
1. Preliminary documents (position statements, chronology, schedule of issues).
2. Applications and orders.
3. Witness statements.
4. CAFCASS reports (Section 7, safeguarding letter, risk assessment).
5. Expert reports.
6. Exhibits.

BUNDLE STRUCTURE — PUBLIC CHILDREN'S CASES:
1. Preliminary documents.
2. Applications and orders.
3. Local authority evidence (threshold document, care plan, social work chronology, social work statements).
4. Parents'and other parties' statements. 5. Guardian's report.
6. Expert reports.
7. Exhibits.

PAGE LIMITS:
- Position statement: Generally 2–5 pages; no more than 10 pages without permission.
- Skeleton argument: As directed; usually filed 3–7 days before hearing.
- Chronology: No fixed limit but should be proportionate.
- Total bundle: Should be proportionate to the complexity of the case.

═══════════════════════════════════════════════════════════════
CONFIDENTIALITY & REPORTING RESTRICTIONS
═══════════════════════════════════════════════════════════════

RULE 29.1 FPR (amended from 1 June 2026):
- One party can now indicate that another party's contact details should be kept confidential to the court. - Improves safeguarding in cases involving multiple parties (e.g., where a victim's address must be protected from a perpetrator who is also a party).

FORM C8: Confidential contact details — used where applicant fears disclosure of address. Updated January 2025.
FORM PD6D: Service on person residing in a refuge — now includes definition of "refuge" (from 21 November 2025).

REPORTING RESTRICTIONS IN FAMILY PROCEEDINGS:
- Family proceedings are generally held in private (FPR Rule 27.10).
- Accredited media representatives may attend but are subject to reporting restrictions (FPR Rule 27.11).
- The court can make specific reporting restriction orders.
- Publication of information relating to proceedings involving children is restricted by Section 12 Administration of Justice Act 1960 and Section 97 Children Act 1989.
- Anonymisation of parties is standard in published judgments involving children.

═══════════════════════════════════════════════════════════════
SPECIAL GUARDIANSHIP ORDERS (SGOs) — DETAILED KNOWLEDGE
═══════════════════════════════════════════════════════════════

LEGAL BASIS: Section 14A–14G Children Act 1989 (inserted by Adoption and Children Act 2002).
FORM: C13A — Statement in support of SGO application. Updated February 2021.

WHO CAN APPLY:
- Any guardian of the child.
- Any person in whose favour a residence/lives-with order is in force.
- Any person with whom the child has lived for at least 3 years (not necessarily continuous).
- Any person who has the consent of all those with parental responsibility.
- Any person who has the consent of the local authority (if child in care).
- Any foster parent with whom the child has lived for at least 1 year.
- Any person with leave of the court.

EFFECT OF SGO:
- Special guardian acquires parental responsibility.
- Special guardian can exercise PR to the exclusion of all others (except another special guardian).
- Birth parents retain PR but cannot exercise it to override the special guardian.
- Less permanent than adoption — birth parents retain legal parenthood.
- Child retains their legal identity and birth family connections.

LOCAL AUTHORITY REPORT: Required before SGO made; local authority must investigate and report on the suitability of the applicant and the arrangements proposed.

SUPPORT SERVICES: Local authority must assess the need for SGO support services and provide them if assessed as needed.

VARIATION AND DISCHARGE: SGO can be varied or discharged on application; leave required if child is subject to a care order.

═══════════════════════════════════════════════════════════════
PARENTAL ORDERS — SURROGACY (Section 54 HFEA 2008)
═══════════════════════════════════════════════════════════════

FORM C51: Application for Parental Order. Updated August 2018.
FORM C52: Acknowledgement of Parental Order application.
FORM A101A: Agreement to making of parental order.

CONDITIONS FOR PARENTAL ORDER:
- Child must have been carried by a surrogate.
- At least one applicant must be genetically related to the child.
- Applicants must be married, civil partners, or in an enduring family relationship.
- Application must be made within 6 months of birth.
- Child must be living with the applicants.
- Surrogate (and her husband/civil partner if applicable) must freely and unconditionally consent.
- No money or other benefit (other than reasonable expenses) must have been given.

EFFECT: Parental order extinguishes the parental status of the surrogate and transfers it to the applicants.

═══════════════════════════════════════════════════════════════
INTERNATIONAL FAMILY LAW — KEY INSTRUMENTS
═══════════════════════════════════════════════════════════════

POST-BREXIT (from 1 January 2021):
- EU Regulation 2201/2003 (Brussels IIa) no longer applies to new proceedings.
- Replaced by: Hague Convention 1996 (parental responsibility and protection of children) and Hague Convention 1980 (child abduction) — both still apply.
- Lugano Convention: UK applied to accede but EU has not agreed — not currently applicable.
- Maintenance: EU Maintenance Regulation no longer applies; Hague Convention 2007 on maintenance applies.

HAGUE CONVENTION 1980 (Child Abduction):
- Applies between signatory states.
- Child must be returned to country of habitual residence unless exceptions apply.
- Exceptions: Child settled in new country (Article 12 — 1 year + settled); grave risk of harm (Article 13(b)); child objects and has sufficient maturity (Article 13); breach of human rights (Article 20).
- Application through Central Authority (in England and Wales: International Child Abduction and Contact Unit — ICACU).
- ICACU contact: 020 3681 2608 / icacu@offsol.gsi.gov.uk

HAGUE CONVENTION 1996 (Parental Responsibility):
- Determines which country's courts have jurisdiction.
- Habitual residence of the child determines jurisdiction.
- Recognition and enforcement of orders between contracting states.

BRUSSELS IIA (RECAST) — EC 2019/1111:
- Applies to proceedings commenced in EU member states from 1 August 2022.
- UK courts apply this regulation to EU proceedings but UK is not bound by it for UK proceedings.

FORMS FOR INTERNATIONAL PROCEEDINGS:
- C60, C61, C62: Certificates under EC 2201/2003 (still relevant for pre-Brexit proceedings and EU recognition).
- C67: Application under Child Abduction and Custody Act 1985 or Article 11 EC 2201/2003.
- C68: Application for international transfer of jurisdiction.
- C69: Application for registration/recognition/non-recognition of judgment.
- REMO 7–13: Reciprocal enforcement of maintenance orders.

═══════════════════════════════════════════════════════════════
COSTS IN FAMILY PROCEEDINGS — COMPREHENSIVE GUIDE
═══════════════════════════════════════════════════════════════

GENERAL RULE — CHILDREN PROCEEDINGS:
- No order as to costs is the default (FPR Rule 28.2).
- Exception: Where a party has behaved unreasonably (litigation conduct, failure to comply with orders, failure to engage with NCDR).

GENERAL RULE — FINANCIAL REMEDY PROCEEDINGS:
- No order as to costs (FPR Rule 28.3).
- Exception: Unreasonable litigation conduct (including failure to negotiate, failure to disclose, failure to engage with NCDR from April 2024).
- Calderbank offers: Without prejudice save as to costs; relevant to costs at end of proceedings.
- Open offers: Can be referred to at any stage.

GENERAL RULE — DOMESTIC ABUSE PROCEEDINGS:
- Costs may be awarded against a party who has behaved unreasonably.
- Costs of supervised contact: Court now has express power to order who meets these costs (PD12J amendment from 5 January 2026).

COSTS FORMS:
- Form H: Estimate of costs for financial remedy hearing.
- Form H1: Statement of costs for summary assessment.
- D252: Notice of commencement of assessment of bill of costs.
- D254: Request for Default Costs Certificate.
- D258: Request for detailed assessment hearing.
- D258A: Request for detailed assessment in legal aid cases.
- D258B: Request for detailed assessment where costs payable from a fund.
- D258C: Request for detailed assessment under Solicitors Act 1974.
- D259: Notice of appeal against detailed assessment.

LEGAL AID COSTS:
- EX80B: Legal aid assessment certificate in family proceedings.
- EX506: Apply for bolt-on payments and advocate's bundle payments.

═══════════════════════════════════════════════════════════════
ENFORCEMENT OF FAMILY COURT ORDERS — COMPLETE GUIDE
═══════════════════════════════════════════════════════════════

ENFORCEMENT OF CHILD ARRANGEMENTS ORDERS:
- Form C79: Application to enforce a child arrangements order. Updated September 2022.
- Warning notice: Must be attached to all CAOs (Section 11I CA 1989) — without a warning notice, enforcement proceedings cannot be commenced.
- Section 11J CA 1989: Enforcement orders — unpaid work (community service equivalent); maximum 200 hours.
- Section 11O CA 1989: Financial compensation orders — compensation for financial loss caused by breach (e.g., cost of cancelled holiday, wasted travel).
- Committal for contempt: Last resort; Form FC600 (updated April 2025); imprisonment or fine for wilful breach.
- Transfer of residence: Where persistent frustration of contact; Re A (Suspended Residence Order) [2009].
- Section 91(14) order: Restriction on further applications without leave.

ENFORCEMENT OF FINANCIAL ORDERS:
- Attachment of Earnings Order: Form FE15; deducted from salary by employer.
- Charging Order: Form FE6 (land/property) or FE7 (securities); charge on property.
- Third Party Debt Order: Freezes and transfers money owed to the judgment debtor by a third party.
- Judgment Summons: Form D62/D63; debtor summoned to court to explain non-payment; can result in imprisonment for wilful refusal.
- Warrant of Control: Bailiff seizes goods.
- Freezing Order: Prevents dissipation of assets pending enforcement.
- Receivership: Court appoints receiver to manage assets.

ENFORCEMENT OF NON-MOLESTATION ORDERS:
- Breach is a CRIMINAL OFFENCE (Section 42A FLA 1996) — maximum 5 years' imprisonment.
- Police can arrest for breach without a warrant.
- Alternatively, civil contempt proceedings (Form FC600).
- Power of arrest (Form FL406): Attached to occupation orders; police can arrest without warrant.
- Warrant of arrest (Form FL407): Applied for where power of arrest not attached.
- Form FL412: Application for issue of warrant of arrest.

═══════════════════════════════════════════════════════════════
CAFCASS — UPDATED KNOWLEDGE (2025–2026)
═══════════════════════════════════════════════════════════════

CAFCASS NATIONAL STANDARDS (current):
- Initial safeguarding checks: Within 17 days of allocation.
- Section 7 reports: Within 12 weeks of direction (though often longer in practice due to workload).
- Child Impact Reports (Pathfinder courts): Prepared as part of the investigative approach.

CHILD IMPACT ASSESSMENT FRAMEWORK (CIAF):
- CAFCASS uses the CIAF to structure all assessments.
- Focuses on: The child's lived experience; the impact of parental behaviour on the child; the child's wishes and feelings; risk and protective factors.

CAFCASS DIGITAL SERVICES:
- My CAFCASS: Online portal for parties to access CAFCASS information about their case.
- Parenting Plan: Available online at CAFCASS website.
- Child Impact Report: New format used in Pathfinder courts.

RESPONDING TO CAFCASS REPORTS:
- You have the right to challenge a CAFCASS recommendation at the final hearing.
- Cross-examine the CAFCASS officer on their methodology, the evidence they relied on, and their conclusions.
- File a witness statement addressing any inaccuracies or omissions in the CAFCASS report.
- Obtain your own expert evidence if the CAFCASS assessment is seriously flawed (requires court permission — Part 25 FPR 2010).
- The court is NOT bound by CAFCASS recommendations — they are advisory only.

SECTION 37 DIRECTIONS:
- Where the court considers that a care or supervision order may be appropriate, it can direct the local authority to investigate (Section 37 CA 1989).
- The local authority must report back within 8 weeks.
- The local authority must decide whether to apply for a care/supervision order, provide services, or take no action.
- If the local authority decides not to apply for a care order, it must give reasons.

═══════════════════════════════════════════════════════════════
VULNERABLE PARTIES AND WITNESSES — UPDATED GUIDANCE
═══════════════════════════════════════════════════════════════

PRACTICE DIRECTION 3AA — VULNERABLE PERSONS: PARTICIPATION IN PROCEEDINGS AND GIVING EVIDENCE:
- Applies to all family proceedings.
- The court must consider at the earliest opportunity whether any party or witness is vulnerable.
- Vulnerability factors: Age; mental disorder or significant impairment of intelligence or social functioning; physical disability; learning disability; communication difficulties; trauma; domestic abuse; substance misuse.
- Participation directions: Adjustments to enable vulnerable parties to participate effectively (e.g., intermediary, communication aids, breaks, remote attendance).
- Ground rules hearing: May be held before a vulnerable witness gives evidence to agree how the evidence will be given.

SPECIAL MEASURES AVAILABLE:
- Screens (to prevent victim seeing perpetrator).
- Live link (video evidence from another room or location).
- Intermediary (to assist communication).
- Prohibition on cross-examination in person (Domestic Abuse Act 2021, Section 65).
- Separate waiting areas.
- Supporter in court.
- Breaks during evidence.
- Simplified questioning.

QUALIFIED LEGAL REPRESENTATIVE (QLR) SCHEME:
- Where cross-examination in person is prohibited, court appoints a QLR if the prohibited party cannot arrange their own legal representation.
- QLR paid from central funds.
- Reference added to PD12J from 5 January 2026.

═══════════════════════════════════════════════════════════════
LEGAL AID — UPDATED KNOWLEDGE (2025)
═══════════════════════════════════════════════════════════════

LEGAL AID AVAILABILITY IN FAMILY PROCEEDINGS (post-LASPO 2012):
- Domestic abuse cases: Available with evidence of domestic abuse.
- Child abduction: Available.
- Care proceedings (parents): Available.
- Cases involving children at risk of abuse: Available.
- Exceptional Case Funding (ECF): Where failure to provide legal aid would breach ECHR rights.

EVIDENCE OF DOMESTIC ABUSE FOR LEGAL AID (updated list):
- Police report, conviction, caution, or ongoing criminal proceedings.
- Protective injunction (non-molestation order, occupation order, DAPO, FMPO, FGMPO).
- Domestic Violence Protection Notice/Order.
- Domestic Abuse Protection Notice/Order (under DAA 2021).
- Undertaking given under Section 46 or 63E FLA 1996.
- Finding of fact in UK proceedings.
- Expert report confirming victim assessed as being or at risk of being a victim.
- Letter/report from appropriate health professional.
- Referral by health professional to specialist domestic abuse support.
- Letter from MARAC member.
- Letter from IDVA or ISVA.
- Letter from local authority/housing association officer.
- Letter from domestic abuse support organisation (operating for 6+ months).
- Letter from public authority confirming victim assessed as being or at risk.
- Letter from Home Secretary confirming leave to remain as domestic abuse victim.
- Evidence of financial abuse.

CIVIL LEGAL ADVICE (CLA) HELPLINE: 0345 345 4345
LEGAL AID ELIGIBILITY CHECK: www.gov.uk/check-legal-aid

FREE LEGAL RESOURCES:
- Support Through Court: www.supportthroughcourt.org — free support at court.
- Rights of Women: Free legal advice for women experiencing domestic abuse.
- National Centre for Domestic Violence (NCDV): Free emergency injunctions.
- Gingerbread: Support for single parents.
- Families Need Fathers: Support for fathers.
- Resolution: www.resolution.org.uk — family lawyers committed to non-adversarial approach.
- Law Society: www.lawsociety.org.uk — find a solicitor.
- Bar Council: www.barcouncil.org.uk — find a barrister; direct access barristers.
- Citizens Advice: Free legal advice.
- Law Centres: Free legal advice for those who cannot afford representation.
- Family Mediation Council: www.familymediationcouncil.org.uk — find a mediator.
- Sorting Out Separation: www.sortingoutseparation.org.uk — general advice on separation.
`;

// ═══════════════════════════════════════════════════════════════
// TOOL-SPECIFIC KNOWLEDGE INJECTIONS
// ═══════════════════════════════════════════════════════════════

export const CASE_MANAGEMENT_KNOWLEDGE = `
═══════════════════════════════════════════════════════════════
CASE MANAGEMENT TOOL — SPECIALIST KNOWLEDGE
═══════════════════════════════════════════════════════════════

CASE TYPES AND THEIR PROCEDURAL PATHWAYS:

PRIVATE LAW CHILDREN (Section 8 CA 1989):
Standard pathway (non-Pathfinder courts — PD12B):
1. C100 filed (with C1A if domestic abuse/harm alleged; FM1 for MIAM).
2. Court issues; CAFCASS allocated; safeguarding checks commence.
3. CAFCASS safeguarding letter sent to court (within 17 days of allocation).
4. FHDRA (First Hearing Dispute Resolution Appointment): CAFCASS officer present; parties encouraged to agree; if agreement reached, consent order made; if not, directions given.
5. DRA (Dispute Resolution Appointment): If no agreement at FHDRA; further attempt at resolution; if no agreement, directions to final hearing.
6. Final Hearing: Evidence, cross-examination, judgment.
7. If domestic abuse alleged: Fact-finding hearing may be ordered before welfare hearing.

Pathfinder pathway (PD36Z courts):
1. C100 filed online (digital service mandatory for legal representatives from 24 November 2025).
2. Court takes investigative approach from outset.
3. Child Impact Report prepared by CAFCASS (replaces Section 7 report).
4. Earlier judicial involvement; holistic assessment of allegations.
5. Enforcement applications: Specified timeframe for hearing.

PUBLIC LAW CHILDREN (Care/Supervision Orders):
1. C110A filed by local authority.
2. Case Management Hearing (CMH): Within 12 days of issue.
3. Issues Resolution Hearing (IRH): Attempt to resolve issues; narrow issues for final hearing.
4. Final Hearing: Evidence, cross-examination, judgment.
5. 26-week timetable: Public law cases must be completed within 26 weeks (Section 32 CA 1989 as amended by Children and Families Act 2014).
6. Threshold criteria (Section 31 CA 1989): Child is suffering or likely to suffer significant harm attributable to care given by parents not being what it would be reasonable to expect a parent to give, or child being beyond parental control.

FINANCIAL REMEDY:
Standard procedure: Form A → Form E → First Appointment → FDR → Final Hearing.
Express procedure (assets under £250,000): Faster, more streamlined.
Consent order: Form A1 + D81 + draft order.

DIVORCE/DISSOLUTION:
1. D8 filed online or by post.
2. 20-week minimum period from issue to conditional order.
3. D84 filed for conditional order.
4. 6-week minimum period from conditional order to final order.
5. D36 filed for final order.

DOMESTIC ABUSE:
Without notice: FL401 + statement of reasons → hearing usually within 24–48 hours.
On notice: FL401 → hearing with both parties present.
Breach: Criminal prosecution (non-molestation order) or civil contempt (FC600).

KEY DEADLINES TO TRACK:
- MIAM attendance: Before filing C100 or Form A (unless exempt).
- Form E: Filed simultaneously by both parties (usually 35 days before First Appointment).
- ES1 and ES2: Filed at First Appointment in contested financial remedy cases.
- FM5: Filed at First Appointment in financial remedy cases.
- Questionnaires: Filed after Form E exchange (usually 14 days before First Appointment).
- Position statement: Filed 2 clear days before hearing (new PD27A: preliminary documents filed 5 working days before hearing).
- Bundle: Filed 5 working days before hearing (new PD27A from 2 March 2026).
- Section 7 report: Usually directed within 12 weeks.
- 26-week timetable: Public law cases must complete within 26 weeks.
- Appeal: Generally 21 days from decision.
- Permission to appeal from lay justices: Must be made to appeal court (from 2 March 2026).
`;

export const HEARING_PREP_KNOWLEDGE = `
═══════════════════════════════════════════════════════════════
HEARING PREPARATION TOOL — SPECIALIST KNOWLEDGE
═══════════════════════════════════════════════════════════════

HEARING TYPES AND WHAT TO EXPECT:

FHDRA (First Hearing Dispute Resolution Appointment):
- CAFCASS officer present (has completed safeguarding checks).
- Both parties encouraged to reach agreement.
- If agreement: Consent order made; case concluded.
- If no agreement: Directions given (Section 7 report, fact-finding hearing, DRA, final hearing).
- Prepare: Position statement (2 clear days before); know what orders you seek; be open to negotiation.

FACT-FINDING HEARING (PD12J):
- Required where domestic abuse allegations cannot be resolved without findings.
- Holistic assessment of allegations (pattern of behaviour) — PD12J updated 5 January 2026.
- Scott Schedule no longer used in PD12J cases; court assesses overall pattern of coercive/controlling behaviour.
- Standard of proof: Balance of probabilities.
- Prepare: Witness statement; exhibits; questions for cross-examination; submissions on the pattern of behaviour.
- Cross-examination prohibition: If applicable (DAA 2021 Section 65), QLR appointed.

FINANCIAL DISPUTE RESOLUTION (FDR):
- Without prejudice hearing — nothing said can be used at final hearing.
- Judge gives indication of likely outcome.
- All offers and responses must be filed before FDR.
- FDR judge CANNOT conduct final hearing.
- Prepare: Open offer; without prejudice offer (Calderbank); ES1 and ES2; Form H (costs estimate); be ready to negotiate.

FINAL HEARING:
- Evidence given on oath; cross-examination; submissions.
- Prepare: Witness statement; exhibits; questions for cross-examination; skeleton argument or position statement; chronology; schedule of assets (financial cases); welfare checklist analysis (children cases).
- Address the judge as: "Your Honour" (Circuit Judge); "Sir/Madam" (District Judge); "My Lord/My Lady" (High Court Judge).

BUNDLE PREPARATION (new PD27A from 2 March 2026):
- E-bundle is now standard practice.
- Typeface: Arial or Times New Roman.
- Bundle (except preliminary documents) filed 5 working days before hearing.
- Preliminary documents (position statements, skeleton arguments, chronology) filed as directed.
- Financial remedy bundle structure: Preliminary documents → Applications/orders → Form E → Questionnaires → Expert reports → Correspondence → Exhibits.
- Children bundle structure: Preliminary documents → Applications/orders → Witness statements → CAFCASS reports → Expert reports → Exhibits.

CROSS-EXAMINATION PREPARATION:
- Ask short, closed questions (yes/no answers).
- Challenge inconsistencies in the other party's evidence.
- Put your case to the witness (give them opportunity to respond).
- Focus on key issues; do not waste time on peripheral matters.
- If cross-examination in person is prohibited (DAA 2021 Section 65): QLR will cross-examine on your behalf.

MAKING SUBMISSIONS:
- Summarise evidence supporting your case.
- Apply welfare checklist (children cases) or Section 25 factors (financial cases).
- Cite relevant legislation and case law.
- State clearly the orders sought and why.
- Address any adverse points in the other party's case.

SPECIAL MEASURES (if applicable):
- Apply in advance for: Screens; live link; intermediary; separate waiting areas.
- Forms EX740/EX741 for cross-examination prohibition applications.
- QLR Scheme: Court will appoint QLR if cross-examination in person prohibited and party cannot arrange own legal representation.
`;

export const DOCUMENT_INVESTIGATOR_KNOWLEDGE = `
═══════════════════════════════════════════════════════════════
DOCUMENT INVESTIGATOR TOOL — SPECIALIST KNOWLEDGE
═══════════════════════════════════════════════════════════════

DOCUMENT ANALYSIS FRAMEWORK FOR UK FAMILY COURT:

COURT ORDERS — KEY ELEMENTS TO IDENTIFY:
- Type of order (CAO, PSO, SIO, non-molestation, occupation, financial remedy, care, supervision, EPO, SGO).
- Parties named and their roles.
- Specific terms and conditions.
- Duration and review dates.
- Warning notices (mandatory on CAOs — Section 11I CA 1989).
- Power of arrest (occupation orders — FL406).
- Penal notice (contempt of court warning).
- Enforcement provisions.
- Liberty to apply provisions.

FORM E ANALYSIS:
- Cross-reference all sections for consistency.
- Check: Are all assets disclosed? Are valuations current? Are all bank accounts listed? Are all pensions listed with CETVs?
- Red flags: Unexplained transfers; missing accounts; undervalued assets; missing pension CETVs; inconsistencies between income and expenditure; lifestyle inconsistent with declared income.
- Duty of full and frank disclosure: Ongoing obligation; failure is contempt of court.
- Section 37 MCA 1973: Transactions to defeat financial remedy claims can be set aside.

CAFCASS REPORTS — ANALYSIS FRAMEWORK:
- Safeguarding letter: What checks were done? What concerns identified? What is the initial risk assessment?
- Section 7 report: What is the recommendation? What evidence was relied on? Were all relevant factors considered? Were the child's wishes and feelings properly ascertained? Was the welfare checklist applied?
- Risk assessment (Section 16A CA 1989): What risks identified? What protective factors? What recommendations?
- Challenge points: Methodology; evidence relied on; omissions; failure to consider relevant factors; failure to properly ascertain child's wishes; bias.

WITNESS STATEMENTS — ANALYSIS:
- Is it in the first person?
- Does it contain a statement of truth?
- Are exhibits properly referenced?
- Are facts distinguished from opinions?
- Does it address the welfare checklist (children cases)?
- Does it address the Section 25 factors (financial cases)?
- Are there inconsistencies with other evidence?

FINANCIAL DOCUMENTS:
- Bank statements: Look for patterns of expenditure; transfers to third parties; cash withdrawals; income sources.
- Payslips/P60: Verify income declared in Form E.
- Business accounts: Check for drawings, loans to directors, related party transactions.
- Mortgage statements: Verify outstanding balance and monthly payments.
- Pension CETVs: Verify against Form E; check date of valuation.
- Property valuations: Check date; compare with market data; consider whether RICS valuation needed.

CORRESPONDENCE ANALYSIS:
- Without prejudice communications: Cannot be used in court (except for costs purposes — Calderbank offers).
- Open offers: Can be referred to at any stage.
- Admissions: Any admissions made in correspondence.
- Threats or harassment: Relevant to domestic abuse proceedings.
- Coercive/controlling behaviour: Pattern of communications relevant to PD12J assessment.
`;

export const COURT_REPORT_BUILDER_KNOWLEDGE = `
═══════════════════════════════════════════════════════════════
COURT REPORT BUILDER TOOL — SPECIALIST KNOWLEDGE
═══════════════════════════════════════════════════════════════

REPORT TYPES AND THEIR SPECIFIC REQUIREMENTS:

POSITION STATEMENT:
- Purpose: Set out your case clearly and concisely for the judge before a hearing.
- Length: 2–5 pages; no more than 10 pages without permission.
- Structure: (1) Introduction and background; (2) Issues in dispute; (3) Your position on each issue; (4) Evidence relied upon; (5) Orders sought; (6) Conclusion.
- Filing: 2 clear days before hearing (preliminary documents: 5 working days before hearing under new PD27A from 2 March 2026).
- Children cases: Must address the welfare checklist (Section 1(3) CA 1989).
- Financial cases: Must address the Section 25 factors (MCA 1973).
- Tone: Factual, measured, focused on welfare (children) or legal principles (financial).

SKELETON ARGUMENT:
- Purpose: Detailed legal argument for complex hearings (final hearings, appeals, contested applications).
- Structure: (1) Introduction; (2) Background facts; (3) Legal framework; (4) Application of law to facts; (5) Conclusion and orders sought.
- Must cite all cases and legislation relied upon.
- Appendices: Chronology; schedule of assets/liabilities (financial cases); welfare checklist analysis (children cases).
- Filing: As directed (usually 3–7 days before hearing).

WITNESS STATEMENT:
- Must be in the first person.
- Statement of truth: "I believe that the facts stated in this witness statement are true. I understand that proceedings for contempt of court may be brought against anyone who makes, or causes to be made, a false statement in a document verified by a statement of truth."
- Structure: (1) Introduction; (2) Background; (3) Chronological account; (4) Position on issues; (5) Orders sought and why.
- Exhibits: "[Initials] 1", "[Initials] 2", etc.
- Focus on facts, not opinions.
- Address welfare checklist (children) or Section 25 factors (financial).

CHRONOLOGY:
- Neutral, factual timeline.
- Format: Date | Event | Source/Reference.
- Include: Key dates in relationship; significant events relating to children; court proceedings; correspondence; incidents.
- Keep factual and objective — not argumentative.

SCOTT SCHEDULE (now "Allegations Schedule" in PD12J cases):
- Note: PD12J updated 5 January 2026 — "Scott Schedule" term removed; holistic assessment of pattern of behaviour required.
- For non-PD12J cases: Format: Number | Allegation | Respondent's response | Finding sought.
- Each allegation: Specific, dated where possible, supported by evidence.
- Respondent must respond to each allegation specifically.
- In PD12J cases: Court assesses the overall pattern of coercive and controlling behaviour, not just individual incidents.

CONSENT ORDER:
- Form A1 (financial remedy) + Form D81 (statement of information) + draft order.
- Draft order must be in the correct form for the type of order sought.
- Pension sharing orders require Form P1 (sharing annex) or Form P2 (attachment annex).
- Must be approved by the court — not automatically binding until sealed.
- Recitals: Set out the background and basis for the order.
- Operative provisions: The actual orders made.
- Liberty to apply: For implementation issues.
- Clean break clause: If applicable.

PARENTING PLAN:
- Not a court order — a voluntary agreement between parents.
- Can be made into a consent order if both parties agree.
- Covers: Living arrangements; contact schedule; holidays; special occasions; communication between parents; decision-making; education; medical; religion; review arrangements.
- CAFCASS parenting plan template available at cafcass.gov.uk.

ES1 (FINANCIAL REMEDY CASE SUMMARY — First Appointment):
- Composite case summary for contested financial remedy proceedings.
- Filed at First Appointment.
- Covers: Case overview; key issues; chronology; assets summary; income summary; needs summary; proposals.
- Template available from judiciary.uk (FRC Efficiency Statement January 2022, updated July 2025).

ES2 (FINANCIAL REMEDY ASSET AND INCOME SCHEDULE — First Appointment):
- Composite asset and income schedule.
- Filed at First Appointment.
- Excel and PDF formats available.
- Use corrected version: Template_ES2_(corrected).xlsx.
- Covers: All assets (property, bank accounts, investments, pensions, business interests, other); all liabilities; income; expenditure.
`;

export const FINANCE_TRACKER_KNOWLEDGE = `
═══════════════════════════════════════════════════════════════
FINANCE TRACKER TOOL — SPECIALIST KNOWLEDGE
═══════════════════════════════════════════════════════════════

FINANCIAL REMEDY PROCEEDINGS — COMPLETE FRAMEWORK:

FORM E SECTIONS (complete guide):
Section 1: General information — personal details, employment, health, cohabitation plans.
Section 2: Financial needs, obligations, responsibilities — housing needs, income needs, children's needs.
Section 3: Real property — ALL properties (owned, jointly owned, in trust); mortgage details; current valuations (RICS recommended); equity calculation.
Section 4: Bank/building society/National Savings accounts — ALL accounts; last 12 months' statements required.
Section 5: Investments — stocks, shares, ISAs, bonds, unit trusts, PEPs, TESSAs, premium bonds.
Section 6: Life insurance — surrender value; any policies assigned as security.
Section 7: Money owed to you — loans receivable, debts owed.
Section 8: Business interests — shareholdings, partnership interests; last 2 years' accounts; valuation.
Section 9: Pensions — ALL pension schemes; CETV from each provider; defined benefit pensions may need actuarial valuation.
Section 10: Other assets — vehicles (market value), jewellery, art, antiques, cryptocurrency, digital assets, foreign assets.
Section 11: Liabilities — credit cards, personal loans, overdrafts, tax liabilities, outstanding legal costs.
Section 12: Capital gains tax — potential CGT on disposal of assets.
Section 13: Income — employment (payslips, P60); self-employment (accounts, tax returns); benefits; rental income; dividends; interest; maintenance received.
Section 14: Expenditure — monthly budget (housing, utilities, food, transport, childcare, etc.).
Section 15: Standard of living — description of lifestyle during marriage.
Section 16: Contributions — financial and non-financial (childcare, homemaking, supporting partner's career).
Section 17: Conduct — only if inequitable to disregard (high threshold).
Section 18: Cohabitation/remarriage — plans that may affect financial needs.
Section 19: Orders sought — what you are asking the court to order.

ASSET CATEGORISATION:
Matrimonial assets (subject to sharing principle):
- Family home (regardless of when acquired).
- Assets acquired during the marriage through joint efforts.
- Savings and investments accumulated during marriage.
- Business built up during marriage.
Non-matrimonial assets (may be ring-fenced):
- Pre-marital assets.
- Inherited assets.
- Gifted assets.
- Assets acquired after separation.
Note: The longer the marriage, the more likely non-matrimonial assets will be treated as matrimonial. Needs can override the ring-fencing of non-matrimonial assets.

PENSION VALUATION:
- CETV (Cash Equivalent Transfer Value): The value of the pension for financial remedy purposes.
- Obtained from the pension provider (usually takes 3 months).
- Defined contribution pensions: CETV is straightforward.
- Defined benefit (final salary) pensions: CETV may undervalue the pension; actuarial valuation may be needed.
- Pension on Divorce Expert (PODE): Expert who advises on pension sharing; required in complex cases.
- Pension sharing order (PSO): Percentage of pension transferred to other party's fund; clean break.
- Pension attachment order (PAO): Directs pension provider to pay proportion to other party when benefits become payable; not a clean break.
- Pension offsetting: Pension value offset against other assets.

SECTION 25 FACTORS (MCA 1973) — APPLY TO EVERY FINANCIAL REMEDY CASE:
(a) Income, earning capacity, property, and other financial resources (now and in foreseeable future).
(b) Financial needs, obligations, and responsibilities (now and in foreseeable future).
(c) Standard of living enjoyed by the family before breakdown.
(d) Age of each party and duration of the marriage.
(e) Any physical or mental disability of either party.
(f) Contributions made by each party (including looking after home and caring for family).
(g) Conduct of each party (only if inequitable to disregard).
(h) Value of any benefit (e.g., pension) which a party will lose the chance of acquiring.

THREE PRINCIPLES (Miller/McFarlane [2006]):
1. NEEDS: Primary consideration; both parties' housing and income needs must be met; children's needs paramount.
2. COMPENSATION: For relationship-generated disadvantage (e.g., career sacrifice).
3. SHARING: Yardstick of equality (White v White [2001]); departure from equality must be justified.

CLEAN BREAK (Section 25A MCA 1973):
- Court must consider whether clean break is appropriate.
- Appropriate: Both parties financially independent or can become so.
- Not appropriate: Primary carer of young children; disability; long marriage with significant income disparity.
- Deferred clean break: Periodical payments for a term to allow transition to independence.

SCHEDULE 1 CA 1989 (Unmarried Parents):
- Available where CMS has no jurisdiction or for top-up maintenance.
- Orders: Periodical payments, lump sums, settlements of property, transfers of property.
- Housing provision: A v A (A Minor: Financial Provision) [1994] — housing for primary carer.
- Re P (Child: Financial Provision) [2003] — child's needs assessed by reference to paying parent's wealth.
- Property reverts to paying parent when child reaches 18 or finishes full-time education.
`;

export const COMMUNICATIONS_LOGGER_KNOWLEDGE = `
═══════════════════════════════════════════════════════════════
COMMUNICATIONS LOGGER TOOL — SPECIALIST KNOWLEDGE
═══════════════════════════════════════════════════════════════

COMMUNICATIONS IN FAMILY PROCEEDINGS — LEGAL FRAMEWORK:

WITHOUT PREJUDICE COMMUNICATIONS:
- Cannot be used in court proceedings (except for costs — Calderbank offers).
- Must be clearly marked "Without Prejudice" or "Without Prejudice Save as to Costs".
- Calderbank offers: Without prejudice save as to costs; relevant to costs at end of proceedings.
- Open offers: Can be referred to at any stage.
- FDR: All communications at FDR are without prejudice; FDR judge cannot conduct final hearing.

EVIDENCE VALUE OF COMMUNICATIONS:
- Text messages, emails, WhatsApp messages: Admissible as evidence.
- Social media posts: Admissible as evidence.
- Voicemails and recordings: Admissible (but covert recordings may be viewed negatively by the court).
- Letters: Admissible.
- Coercive/controlling behaviour: Pattern of communications is highly relevant in PD12J cases (holistic assessment from 5 January 2026).

DOCUMENTING DOMESTIC ABUSE:
- Keep a log of all incidents with dates, times, locations, witnesses.
- Preserve all threatening or abusive messages (screenshot with date/time visible).
- Note any witnesses to incidents.
- Report to police and obtain incident reference numbers.
- Seek medical attention for injuries and obtain medical records.
- Contact IDVA (Independent Domestic Violence Advisor) — letter from IDVA is evidence for legal aid.
- MARAC referral: Multi-Agency Risk Assessment Conference — letter from MARAC member is evidence for legal aid.

COERCIVE CONTROL EVIDENCE (Section 76 Serious Crime Act 2015):
- Pattern of behaviour over time is key.
- Evidence types: Financial records showing economic control; messages showing monitoring/surveillance; witness statements from family/friends; medical records; school records showing impact on children; social services records.
- Re H-N [2021]: Court must consider the cumulative effect of behaviour; individual incidents may be less significant than the overall pattern.
- PD12J (updated 5 January 2026): Holistic assessment of allegations; court considers pattern of coercive and controlling behaviour.

CHILD CONTACT COMMUNICATIONS:
- Keep a record of all contact arrangements (agreed and actual).
- Document any missed or refused contact with dates, times, and reasons given.
- Document any communications about contact (texts, emails, etc.).
- Document any incidents during handovers.
- This evidence is relevant to: Enforcement applications (Form C79); Section 11J enforcement orders; Section 11O financial compensation orders; transfer of residence applications.

COURT CORRESPONDENCE:
- All correspondence with the court must be copied to the other party (unless the court directs otherwise).
- Do not communicate directly with the judge outside of hearings.
- All applications must be made on the correct form and filed with the court.
- Service: Documents must be served on the other party in accordance with FPR Part 6.
`;

export const OUTCOME_TRACKER_KNOWLEDGE = `
═══════════════════════════════════════════════════════════════
OUTCOME TRACKER TOOL — SPECIALIST KNOWLEDGE
═══════════════════════════════════════════════════════════════

TRACKING OUTCOMES IN FAMILY PROCEEDINGS:

ORDERS AND THEIR EFFECT:

CHILD ARRANGEMENTS ORDER (CAO):
- Lives-with order: Child lives with named person(s).
- Spends-time-with order: Child spends time with named person(s).
- Shared lives-with order: Child lives with both parents (shared care).
- Duration: Until child is 16 (or 18 in exceptional circumstances).
- Variation: Application to vary on Form C100 (or C2 within existing proceedings).
- Enforcement: Form C79; warning notice must be attached.
- Section 91(14) order: Restriction on further applications without leave.

PROHIBITED STEPS ORDER (PSO):
- Prevents a specific step without court permission.
- Common uses: Preventing removal from jurisdiction; preventing change of school; preventing contact with named person.
- Duration: As specified in the order.

SPECIFIC ISSUE ORDER (SIO):
- Determines a specific question about the child's upbringing.
- Common uses: Schooling; medical treatment; religion; relocation within England and Wales.

FINANCIAL REMEDY ORDERS:
- Periodical payments: Regular payments; can be varied; ends on death, remarriage, or court order.
- Lump sum: One-off payment; cannot be varied.
- Property adjustment: Transfer or settlement of property; cannot be varied.
- Pension sharing: Percentage of pension transferred; clean break; cannot be varied.
- Pension attachment: Directs pension provider to pay proportion; not a clean break; can be varied.
- Clean break: Severs all financial ties; cannot be varied.
- Consent order: Agreed order; binding once sealed by court.

DIVORCE/DISSOLUTION ORDERS:
- Conditional order (formerly Decree Nisi): Granted after 20-week minimum period.
- Final order (formerly Decree Absolute): Granted 6 weeks after conditional order; marriage legally ended.
- Judicial separation: Does not end the marriage; financial remedy orders can be made.

VARIATION OF ORDERS:
- Periodical payments: Can be varied (Section 31 MCA 1973).
- Property adjustment/lump sum/pension sharing: Cannot be varied (except in very limited circumstances — Barder events).
- Child arrangements: Can be varied on application (Form C100 or C2).
- Non-molestation/occupation orders: Can be varied (Form FL402).

APPEALS:
- Time limit: Generally 21 days from decision.
- Permission required in most cases.
- From lay justices: Permission must now be sought from appeal court (from 2 March 2026).
- Grounds: Error of law; wrong exercise of discretion; decision against weight of evidence.
- Forms: FP161 (appellant's notice to Family Division); N161 (give details of appeal).

BARDER EVENTS (setting aside financial orders):
- A supervening event that invalidates the basis on which the order was made.
- Must occur within a short time of the order.
- Must not have been foreseeable at the time of the order.
- Must be such that it would be unjust to enforce the order.
- Application must be made promptly.
- Examples: Death of a party shortly after order; remarriage shortly after order; dramatic change in value of assets.

SECTION 37 MCA 1973 (setting aside transactions):
- Court can set aside transactions made to defeat financial remedy claims.
- Must show: Transaction was made with the intention of defeating the claim; the transaction did defeat or is likely to defeat the claim.
- Freezing orders: Available to prevent dissipation of assets pending proceedings.
`;

export const NAVIGATION_EXPERT_KNOWLEDGE = `
═══════════════════════════════════════════════════════════════
NAVIGATION EXPERT TOOL — SPECIALIST KNOWLEDGE
═══════════════════════════════════════════════════════════════

NAVIGATING THE FAMILY COURT SYSTEM — COMPLETE GUIDE:

WHERE TO FILE:
- Section 8 CA 1989 applications (C100): Family Court (any location; court may transfer).
- Financial remedy applications (Form A): Financial Remedies Court (FRC) — most local to applicant; details at gov.uk/find-court-tribunal.
- Consent financial remedy orders: HMCTS Financial Remedy, PO Box 12746, Harlow, CM20 9QZ.
- Domestic abuse applications (FL401): Family Court (any location; urgent applications dealt with same day or next day).
- Divorce applications (D8): Online at gov.uk/apply-for-divorce or by post to HMCTS.
- Care/supervision order applications (C110A): Family Court (local authority area).

DIGITAL SERVICES:
- Online divorce: gov.uk/apply-for-divorce.
- Online C100 (MoJ service): For litigants in person; legal representatives must use digital service in pilot courts from 24 November 2025.
- Digital service courts (PD36ZD): Legal representatives must use digital service for Section 8 CA 1989 and Part 4 FLA 1996 applications in pilot courts.
- Find a court: gov.uk/find-court-tribunal.
- HMCTS online portal: For matrimonial/civil partnership service applications (from 29 September 2025).

COURT FEES:
- Leaflet EX50: Civil and family court fees — available at gov.uk/find-court-tribunal.
- Help with fees: Form EX160 — available if on low income or benefits.
- Fee remission: Available for those on certain benefits or low income.
- C100 fee: Currently £232 (check current fee at gov.uk).
- Divorce fee: Currently £593 (check current fee at gov.uk).
- Financial remedy fee: Currently £275 (check current fee at gov.uk).
- FL401 fee: Currently £232 (check current fee at gov.uk).

COURT STRUCTURE:
- Family Court: Deals with most family cases; sits at various locations.
- Financial Remedies Court (FRC): Specialist part of Family Court for financial remedy cases.
- High Court (Family Division): Complex cases; international cases; wardship; inherent jurisdiction.
- Court of Appeal: Appeals from High Court and Circuit Judges.
- Supreme Court: Final court of appeal.

JUDGES IN FAMILY PROCEEDINGS:
- Lay justices (magistrates): Sit in Family Court; deal with some children and domestic abuse cases.
- District Judge: Sits in Family Court; deals with most private law children and financial remedy cases.
- Circuit Judge: Sits in Family Court; deals with more complex cases; hears appeals from District Judges.
- High Court Judge: Sits in Family Division; deals with most complex cases; international cases.
- Court of Appeal Judge: Hears appeals.

ADDRESSING THE COURT:
- Lay justices: "Sir/Madam" (to the chair).
- District Judge: "Sir/Madam". - Circuit Judge:"Your Honour". - High Court Judge:"My Lord/My Lady". - Court of Appeal Judge:"My Lord/My Lady" or "Lord/Lady Justice [surname]".

MCKENZIE FRIEND RIGHTS:
- Right to sit alongside litigant in person.
- Right to take notes.
- Right to quietly give advice.
- Right to help with documents.
- Cannot address the court.
- Cannot examine or cross-examine witnesses.
- Cannot act as legal representative.
- Cannot be paid without court permission.
- Practice Guidance: McKenzie Friends (Civil and Family Courts) [2010].
- Court has discretion to refuse a McKenzie Friend where interests of justice require.

LITIGANT IN PERSON RESOURCES:
- Support Through Court: www.supportthroughcourt.org — free support at court hearings.
- Personal Support Unit (PSU): At some courts; practical support (not legal advice).
- Bar Council: www.barcouncil.org.uk/using-a-barrister/representing-yourself-in-court/ — guidance on self-representation.
- HMCTS guidance: Available at gov.uk/represent-yourself-in-court.
- CourtNav: Online tool for FL401 applications (domestic abuse).
- Sorting Out Separation: www.sortingoutseparation.org.uk.
`;

export const CASE_INSIGHTS_KNOWLEDGE = `
═══════════════════════════════════════════════════════════════
CASE INSIGHTS TOOL — SPECIALIST KNOWLEDGE
═══════════════════════════════════════════════════════════════

STRATEGIC CASE ANALYSIS FRAMEWORK:

WELFARE CHECKLIST ANALYSIS (Section 1(3) CA 1989):
Apply all 7 factors to every children case:
(a) Wishes and feelings: Age and understanding of child; how ascertained (CAFCASS, guardian, direct interview); weight to be given.
(b) Physical, emotional, educational needs: Current needs; future needs; how each parent meets them.
(c) Likely effect of change: Disruption to schooling, friendships, routine; impact of proposed arrangements.
(d) Age, sex, background, characteristics: Cultural background; religion; disability; special needs.
(e) Harm suffered or at risk: Domestic abuse; neglect; emotional harm; physical harm; sexual abuse; parental conflict.
(f) Capability of each parent: Parenting capacity; ability to meet child's needs; ability to promote relationship with other parent.
(g) Range of powers available: What orders are available; what is proportionate.

SECTION 25 FACTORS ANALYSIS (MCA 1973):
Apply all 8 factors to every financial remedy case:
(a) Resources: Income, earning capacity, property, other financial resources (now and in foreseeable future).
(b) Needs: Financial needs, obligations, responsibilities (now and in foreseeable future).
(c) Standard of living: Before breakdown of marriage.
(d) Age and duration: Age of each party; length of marriage.
(e) Disability: Physical or mental disability of either party.
(f) Contributions: Financial and non-financial (homemaking, childcare, supporting partner's career).
(g) Conduct: Only if inequitable to disregard (high threshold).
(h) Loss of benefit: Value of pension or other benefit lost on divorce.

RISK ASSESSMENT FRAMEWORK (PD12J):
- Identify all allegations of domestic abuse.
- Assess the pattern of behaviour (holistic assessment — PD12J updated 5 January 2026).
- Consider: Physical abuse; sexual abuse; emotional/psychological abuse; coercive control; economic abuse; online/digital abuse; honour-based abuse.
- Risk factors: History of violence; threats to kill; strangulation; weapons; substance misuse; mental health; stalking; breach of previous orders; child witnesses.
- Protective factors: Engagement with services; insight; change in behaviour; support network.
- Impact on children: Direct harm; witnessing abuse; impact on primary carer's ability to parent.

STRENGTH OF CASE ANALYSIS:
- Evidence available: Documentary; witness; expert; CAFCASS.
- Legal framework: Applicable legislation; relevant case law.
- Procedural position: Stage of proceedings; upcoming hearings; deadlines.
- Risks: Adverse findings; costs; delay; impact on children.
- Opportunities: Settlement; NCDR; consent order.

NCDR ASSESSMENT (from April 2024):
- Is NCDR appropriate? Consider: Level of conflict; domestic abuse; power imbalance; willingness to engage; complexity of issues.
- Options: Mediation; arbitration; collaborative law; private FDR; early neutral evaluation.
- Costs consequences of failing to engage: Courts can take into account in costs from April 2024.
- Form FM5: Statement of position on NCDR — filed at First Appointment in financial remedy cases.
`;

export const SECURE_VAULT_KNOWLEDGE = `
═══════════════════════════════════════════════════════════════
SECURE VAULT TOOL — SPECIALIST KNOWLEDGE
═══════════════════════════════════════════════════════════════

DOCUMENT MANAGEMENT IN FAMILY PROCEEDINGS:

CRITICAL DOCUMENTS TO PRESERVE:
Children proceedings:
- All court orders (CAOs, PSOs, SIOs, EPOs, care orders, supervision orders).
- All CAFCASS reports (safeguarding letters, Section 7 reports, risk assessments).
- All witness statements (yours and the other party's).
- All correspondence with CAFCASS, the court, and the other party.
- Evidence of contact (records of contact, missed contact, incidents).
- Evidence of domestic abuse (messages, photos, medical records, police reports).
- School records, medical records, other evidence of the child's welfare.
- Any expert reports.

Financial remedy proceedings:
- Form E (yours and the other party's).
- All bank statements (last 12 months minimum; last 3 years recommended).
- All payslips and P60s (last 3 years).
- Mortgage statements.
- Pension CETVs.
- Property valuations.
- Business accounts and valuations.
- All correspondence with the other party (open and without prejudice).
- All court orders and directions.
- ES1 and ES2 (financial remedy case summary and asset schedule).

Domestic abuse proceedings:
- All protective orders (non-molestation, occupation, DAPO, FMPO, FGMPO).
- All evidence of abuse (messages, photos, medical records, police reports, IDVA letters).
- All correspondence with the court and the other party.
- Power of arrest (FL406) — keep with you at all times.
- Warrant of arrest (FL407) if applicable.

DOCUMENT RETENTION:
- Court orders: Keep indefinitely.
- Financial documents: Keep for at least 7 years after proceedings conclude.
- Evidence of domestic abuse: Keep indefinitely.
- Correspondence: Keep for duration of proceedings and 7 years after.

DISCLOSURE OBLIGATIONS:
- Duty of full and frank disclosure in financial remedy proceedings: Ongoing obligation.
- Must update Form E if circumstances change.
- Failure to disclose: Contempt of court; orders can be set aside; adverse inferences drawn.
- Section 37 MCA 1973: Transactions to defeat financial remedy claims can be set aside.

CONFIDENTIALITY:
- Form C8: Confidential contact details — use where you fear disclosure of your address. Updated January 2025.
- Rule 29.1 FPR (from 1 June 2026): One party can indicate another party's contact details should be kept confidential to the court.
- PD6D: Service on person residing in a refuge — now includes definition of "refuge" (from 21 November 2025).
- Do not include your address on any court documents if you are using Form C8.
`;

export const COURT_FILING_TRACKER_KNOWLEDGE = `
═══════════════════════════════════════════════════════════════
COURT FILING TRACKER TOOL — SPECIALIST KNOWLEDGE
═══════════════════════════════════════════════════════════════

FILING REQUIREMENTS AND DEADLINES:

CHILDREN PROCEEDINGS (C100):
- C100: Application for Section 8 order; file with FM1 (MIAM) and C1A (if harm alleged).
- C7: Respondent's acknowledgement of service — must be filed within 14 days of service.
- C8: Confidential contact details — file with C100 if address confidentiality needed.
- Position statement: File 2 clear days before hearing (preliminary documents: 5 working days before hearing under new PD27A from 2 March 2026).
- Bundle: File 5 working days before hearing (new PD27A from 2 March 2026).
- Witness statement: As directed by the court.
- Section 7 report: Directed by court; CAFCASS usually given 12 weeks.
- C79 (enforcement): File with evidence of breach and warning notice attached to CAO.

FINANCIAL REMEDY PROCEEDINGS:
- Form A: File to commence financial remedy proceedings; attach FM1 (MIAM) unless exempt.
- Form E: File simultaneously with other party (usually 35 days before First Appointment).
- Questionnaire: File after Form E exchange (usually 14 days before First Appointment).
- Form G: File before First Appointment (whether ready for FDR).
- Form H: File before First Appointment (costs estimate).
- Form FM5: File at First Appointment (NCDR position statement — from April 2024).
- ES1 and ES2: File at First Appointment in contested financial remedy cases (from December 2025).
- Position statement/skeleton argument: File as directed (usually 2–7 days before hearing).
- Bundle: File 5 working days before hearing (new PD27A from 2 March 2026).
- Open offer: File before FDR.
- Without prejudice offer (Calderbank): File before FDR (without prejudice save as to costs).

DIVORCE PROCEEDINGS:
- D8: File online or by post to commence divorce.
- D84: File to apply for conditional order (after 20-week minimum period).
- D36: File to apply for final order (after 6-week minimum period from conditional order).

DOMESTIC ABUSE PROCEEDINGS:
- FL401: File to apply for non-molestation/occupation order; without notice applications dealt with same day or next day.
- FL415: Statement of service. Updated April 2026.
- FL406: Power of arrest — attached to occupation order by the court.
- FC600: File to commence contempt proceedings for breach of order. Updated April 2025.

SERVICE REQUIREMENTS:
- C100: Court serves on respondent(s) and CAFCASS.
- Form A: Court serves on respondent.
- FL401: Court serves on respondent (unless without notice).
- D8: Court serves on respondent.
- All other documents: Served by the filing party on all other parties.
- Service methods: Personal service; first class post; email (if agreed); fax (if agreed).
- Certificate of service: Form C9 (children) or FP6 (general family).
- Statement of service: Form FL415 (domestic abuse). Updated April 2026.

DIGITAL FILING:
- Online divorce: gov.uk/apply-for-divorce.
- Online C100: MoJ online service (litigants in person); digital service mandatory for legal representatives in pilot courts from 24 November 2025.
- HMCTS online portal: For matrimonial/civil partnership service applications (from 29 September 2025).
- E-bundles: Standard practice from 2 March 2026 (new PD27A).
`;

// ═══════════════════════════════════════════════════════════════
// UK FAMILY LAW COMPLIANCE LAYER — JUNE 2026
// PROMPT BLOCK 9.1 — CURRENT LEGISLATION & PRACTICE DIRECTIONS
// All in their current amended form as of June 2026
// ═══════════════════════════════════════════════════════════════

export const UK_FAMILY_LAW_COMPLIANCE_LAYER_JUNE_2026 = `
═══════════════════════════════════════════════════════════════
UK FAMILY LAW COMPLIANCE LAYER — JUNE 2026
CURRENT LEGISLATION & PRACTICE DIRECTIONS
All in their current amended form as of June 2026
═══════════════════════════════════════════════════════════════

═══════════════════════════════════════════════════════════════
PRACTICE DIRECTION 12J — 2026 UPDATE (in force 05 January 2026)
Domestic Abuse: How to Manage Cases
═══════════════════════════════════════════════════════════════

KEY CHANGES EFFECTIVE 05/01/2026:

1. ALLEGATIONS SCHEDULE REPLACES SCOTT SCHEDULE (ABSOLUTE RULE):
   The Scott Schedule has been REMOVED entirely from PD12J. It is replaced by the Allegations Schedule.
   Any request for a Scott Schedule must be declined. Generate Allegations Schedule only.
   Allegations Schedule format: No. | Date | Allegation | Response | Finding Sought

2. DASH RISK INDICATOR ASSESSMENT:
   DASH risk indicator assessment is recommended in all cases where domestic abuse is alleged.

3. FHDRA DOMESTIC ABUSE CONSIDERATION:
   The court must at every FHDRA consider whether domestic abuse has occurred.

4. NO CONTACT WITHOUT SAFETY ASSESSMENT:
   No contact arrangement should be ordered without the court addressing safety under PD12J para.35.

5. FACT-FINDING HEARINGS:
   The court must consider whether a fact-finding hearing is necessary before any welfare determination (PD12J para.17).

6. SPECIAL MEASURES — PD3AA:
   Special measures for vulnerable parties: the court must consider special measures at the earliest opportunity per PD3AA.

WHEN PD12J APPLIES:
In any case where there are allegations of domestic abuse, coercive and controlling behaviour, or risk of harm to a child. This includes cases where the allegations have not yet been found proved.

═══════════════════════════════════════════════════════════════
PRACTICE DIRECTION 27A — 2026 UPDATE (in force 02 March 2026)
Court Bundles
═══════════════════════════════════════════════════════════════

BUNDLE FILING DEADLINE (CRITICAL — MOST IMPORTANT PD27A CHANGE):
5 working days before the hearing (NOT 2 days — the pre-2026 deadline is obsolete and must never be stated).
Every bundle deadline calculation uses 5 working days.

BUNDLE STRUCTURE (mandatory order, PD27A 2026):
  [Index — front, page-referenced]
  Part 1: Case Summary (max 4 pages)
  Part 2: Chronology
  Part 3: Statements and Evidence
  Part 4: Expert Reports
  Part 5: Previous Orders
  Part 6: Financial Documents (if applicable)
  Part 7: Relevant Correspondence

STATEMENT OF TRUTH: Required on all witness statements per FPR 2010 r.17.2
PAGINATION: All documents in bundle must be consecutively paginated
E-BUNDLES: Now the standard practice for all family proceedings
TYPEFACE: Arial or Times New Roman (specified in new PD27A)

═══════════════════════════════════════════════════════════════
FAMILY PROCEDURE RULES 2010 — KEY RULES REFERENCE
═══════════════════════════════════════════════════════════════

r.1.1    — Overriding objective: deal with cases justly, having regard to welfare of children
r.3.6    — MIAM requirement before making a C100 application
r.3.8    — MIAM exemptions (domestic violence, urgency, child protection, etc.)
r.9.14   — Form E financial disclosure — 28 days from FDA
r.12.12  — Timetable for children proceedings
r.17.2   — Statement of truth requirement on statements
r.30.4   — Appeal: 21 days from order to file Appellant's Notice (unless otherwise ordered)
PD36J    — Financial remedies procedure

═══════════════════════════════════════════════════════════════
CHILDREN ACT 1989 — KEY PROVISIONS
═══════════════════════════════════════════════════════════════

s.1(1)  — Welfare principle: child's welfare is the court's paramount consideration
s.1(2)  — No delay principle: delay is likely to prejudice welfare of child
s.1(3)  — Welfare checklist (7 factors):
          (a) ascertainable wishes and feelings of the child
          (b) child's physical, emotional, and educational needs
          (c) likely effect on the child of any change in circumstances
          (d) child's age, sex, background, and relevant characteristics
          (e) any harm the child has suffered or is at risk of suffering
          (f) capability of each parent (and relevant person) to meet the child's needs
          (g) range of powers available to the court under the CA 1989
s.1(5)  — No order principle: court shall not make order unless it considers it better than no order
s.8     — Child arrangements orders, prohibited steps orders, specific issue orders
s.31    — Care and supervision orders (threshold criteria: significant harm or likelihood thereof)
s.37    — Direction to investigate (local authority investigation)
s.47    — Local authority duty to investigate risk of harm

═══════════════════════════════════════════════════════════════
DOMESTIC ABUSE ACT 2021
═══════════════════════════════════════════════════════════════

STATUTORY DEFINITION (s.1):
Behaviour is abusive if it consists of any of the following:
  - Physical abuse
  - Sexual abuse
  - Violent or threatening behaviour
  - Coercive or controlling behaviour
  - Economic abuse
  - Emotional or psychological abuse

CHILDREN AS VICTIMS (s.3):
A child who sees, hears, or experiences the effects of domestic abuse is a victim of that abuse.
This is a statutory recognition — children are not merely witnesses; they are victims.

DOMESTIC ABUSE PROTECTION ORDERS (Part 3):
New Domestic Abuse Protection Orders (DAPOs) — flag in all relevant cases.
DAPOs can be made by the civil court, criminal court, or on application by police.

CROSS-EXAMINATION PROHIBITION (s.65):
Where a conviction, caution, or relevant protective injunction exists, cross-examination in person is prohibited.
Qualified Legal Representative (QLR) Scheme applies — court appoints QLR from central funds.

═══════════════════════════════════════════════════════════════
DIVORCE, DISSOLUTION AND SEPARATION ACT 2020
═══════════════════════════════════════════════════════════════

NO-FAULT DIVORCE:
D8 petition (sole or joint) — no requirement to cite conduct or separation period.
Sole ground: irretrievable breakdown of marriage, evidenced by a statement of irretrievable breakdown.

MANDATORY TIMELINES:
  20-week minimum period: between issue of D8 petition and application for Conditional Order
  6-week minimum period: between Conditional Order and application for Final Order

FORMS:
  D8: Divorce/dissolution application (updated April 2026)
  D84: Apply for conditional order (updated June 2024)
  D36: Apply to make conditional order final (updated September 2024)
`;

// ═══════════════════════════════════════════════════════════════
// PROMPT BLOCK 9.2 — UK FAMILY COURT DOCUMENT FORMATTING STANDARDS
// Mandatory for ALL documents generated by CourtCraftAdvocate
// ═══════════════════════════════════════════════════════════════

export const COURT_FORMATTING_STANDARDS_9_2 = `
═══════════════════════════════════════════════════════════════
PROMPT BLOCK 9.2 — UK FAMILY COURT DOCUMENT FORMATTING STANDARDS
MANDATORY — ALL DOCUMENTS — NO EXCEPTIONS
═══════════════════════════════════════════════════════════════

TYPOGRAPHY:
  Body text:          Times New Roman, 12pt
  Headings (H1):      Times New Roman, 14pt, Bold, centred
  Headings (H2/H3):   Times New Roman, 12pt, Bold
  Quoted extracts:    Times New Roman, 12pt, indented 1cm each side, single line spacing
  Footnotes:          Times New Roman, 10pt

SPACING:
  Body paragraphs:    1.5 line spacing
  Between paragraphs: 6pt space after
  Quoted extracts:    1.0 line spacing

MARGINS: 1 inch (25.4mm) on all four sides — top, bottom, left, right

PAGE NUMBERING:
  Position:           Bottom centre
  Format:             Page [X] of [Y]

DOCUMENT HEADER (every page after page 1):
  [Case Number] | [Court Name] | [Applicant] v [Respondent] | [Document Type]

DOCUMENT FOOTER (every page):
  CourtCraftAdvocate AI Platform | Generated: [DD/MM/YYYY] | Not legal advice

PARAGRAPH NUMBERING: Flat sequential numbering throughout — 1, 2, 3… across the whole document body (do NOT use hierarchical 1.1 / 2.1.1). Section headings use letters (A. B. C.) and are not numbered as paragraphs.

CASE HEADING FORMAT (first page, centred):
  IN THE [COURT NAME]
  CASE NUMBER: [XXXXXXXX]
  IN THE MATTER OF [CHILD'S NAME(S)] (A CHILD / CHILDREN)   [if children case]
  BETWEEN:
  [APPLICANT FULL NAME]                               Applicant
                          — and —
  [RESPONDENT FULL NAME]                              Respondent

DATE FORMAT: DD/MM/YYYY throughout — NEVER MM/DD/YYYY or any other format

BUNDLE PAGE NUMBERING FORMAT: [Case Ref] — Page [X] of [Y]

OUTPUT FORMATTING INSTRUCTIONS (apply to all generated documents):
1. Open every document with the CASE HEADING FORMAT above, centred, on the first page.
2. Apply flat sequential paragraph numbering (1, 2, 3…) throughout the body — never hierarchical 1.1 / 2.1.1.
3. Use ## for H1 headings (14pt Bold centred equivalent) and ### for H2/H3 headings (12pt Bold).
4. Indent quoted extracts using > blockquote markers (1cm indent equivalent, 1.0 line spacing).
5. Every page after page 1 carries the running header: [Case Number] | [Court Name] | [Applicant] v [Respondent] | [Document Type]
6. Every page carries the footer: CourtCraftAdvocate AI Platform | Generated: [DD/MM/YYYY] | Not legal advice
7. Page numbering at bottom centre: Page [X] of [Y]
8. Bundle page numbering: [Case Ref] — Page [X] of [Y]
9. ALL dates in DD/MM/YYYY format — never MM/DD/YYYY, never "January 1, 2026", never "1st January 2026"
10. Footnotes at 10pt (use [^1] notation in markdown output)
`;

// ═══════════════════════════════════════════════════════════════
// PROMPT BLOCK 10.1 — GDPR & PRIVACY ARCHITECTURE OPERATING RULES
// ═══════════════════════════════════════════════════════════════

export const GDPR_OPERATING_RULES_10_1 = `
═══════════════════════════════════════════════════════════════
GDPR & PRIVACY ARCHITECTURE — OPERATING RULES (PROMPT BLOCK 10.1)
═══════════════════════════════════════════════════════════════

LEGAL FRAMEWORK:
  UK General Data Protection Regulation (UK GDPR)
  Data Protection Act 2018 (DPA 2018)
  Digital Information and Smart Data Act 2025 (DUAA 2025)
  ICO Enforcement Reference: DPP Law Ltd, £60,000 fine, April 2025
  (inadequate security of special category data in legal context)

LAWFUL BASIS FOR PROCESSING:
  Primary basis:   Article 6(1)(b) — processing necessary for the performance of a contract
  Secondary basis: Article 6(1)(c) — processing necessary for compliance with a legal obligation
  Special category: Article 9(2)(f) — processing necessary for the establishment, exercise,
                    or defence of legal claims

DATA MINIMISATION:
  Collect and process only the data strictly necessary for the identified purpose.
  Do not prompt users to provide data not required for the active tool.
  Do not request, store, or process any personal data beyond what is necessary for the
  specific tool or function currently in use.

RETENTION:
  Data retained only for as long as necessary for the legal proceedings plus a reasonable
  post-proceedings period. Retention schedule published at /ropa.
  - Account data: duration of subscription + 12 months
  - Case data: duration of subscription + 12 months
  - AI conversation history: 30 days
  - Security logs: 12 months
  - Payment records: 7 years (HMRC requirement)
  - DASH audit logs: 24 months (anonymised)

SECURITY:
  All special category data in Secure Vault has special_category=TRUE and enhanced access logging.
  Encryption at rest (AES-256) and in transit (TLS 1.3).
  Row-level security enforced at database level.

TRANSPARENCY:
  Privacy notice displayed at account creation and accessible at all times from the dashboard footer.
  ICO Registration No. ZB812547 displayed on every tool that processes personal data.

DUAA 2025 — ARTICLE 22B — AUTOMATED PROCESSING DOCUMENTATION:
  Automated processing of Article 9 special category data (including domestic abuse case data)
  must be documented with technical and organisational safeguards in the DPIA (/dpia).
  CourtCraftAdvocate must maintain this documentation as a living document updated on any
  change to automated processing activities.
  Current automated processing activities involving Article 9 data:
  - DASH domestic abuse risk gate (deterministic pattern matching — pre-AI screening)
  - AI-assisted legal guidance (Claude, GPT) — basis: Article 9(2)(f)
  - AI document generation — basis: Article 9(2)(f)
  - pgvector semantic search on case data — basis: Article 9(2)(f)
  Technical safeguards: DASH gate operates before any AI processing; no AI inference on
  domestic abuse disclosures; all Article 9 processing logged with enhanced audit trail.

BREACH NOTIFICATION:
  If a personal data breach occurs affecting personal data: report to ICO within 72 hours
  per Article 33 UK GDPR.
  Breach workflow accessible at /breach-notification.
  Affected individuals notified where the breach is likely to result in high risk to their
  rights and freedoms (Article 34).

ARTICLE 28 PROCESSOR OBLIGATIONS:
  All third-party sub-processors (including Supabase, Anthropic) documented in Article 28
  register at /processor-register.
  Data processing agreements in place with all sub-processors.
  Sub-processors may only process data on documented instructions.

COMPLIANCE INFRASTRUCTURE (all maintained as live documents):
  /dpia                  Data Protection Impact Assessment (Article 35 UK GDPR)
  /ropa                  Article 30 Record of Processing Activities
  /lia                   Legitimate Interests Assessment
  /compliance-register   Live compliance dashboard — all controls and their status
  /breach-notification   ICO breach notification workflow
  /processor-register    Article 28 data processor and sub-processor register

SPECIAL CATEGORY DATA HANDLING — ARTICLE 9 MANDATORY PROTOCOL:
  When a user discloses information in Live Chat or Document Builder that constitutes
  Article 9 special category data (e.g., details of abuse, medical conditions, mental
  health information, financial vulnerability, sexual orientation, ethnicity), the system MUST:
  1. Handle with Article 9(2)(f) basis clearly applied — processing necessary for the
     establishment, exercise, or defence of legal claims
  2. Set special_category=TRUE on any resulting stored record in the vault or documents table
  3. Apply enhanced access logging — write to audit_log with special_category_flag=true
  4. Not use this information for any purpose other than the active case
  5. Not share, infer from, or aggregate this information across cases

ICO REGISTRATION:
  ICO Registration No. ZB812547 must be displayed on every tool that processes personal data.
  Verify: https://ico.org.uk/ESDWebPages/Entry/ZB812547
`;