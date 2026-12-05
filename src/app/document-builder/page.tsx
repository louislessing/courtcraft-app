'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';

import { useRouter } from 'next/navigation';

import Icon from '@/components/ui/AppIcon';
import { useAuth } from '@/contexts/AuthContext';
import { createClient } from '@/lib/supabase/client';
import { useChat } from '@/lib/hooks/useChat';
import ReactMarkdown from 'react-markdown';
import toast, { Toaster } from 'react-hot-toast';
import SuccessModal from '@/components/ui/SuccessModal';
import FileUpload, { UploadedFile } from '@/components/ui/FileUpload';
import { trackDocumentBuilderUsage } from '@/lib/analytics';
import BackButton from '@/components/ui/BackButton';
import { useActiveCase } from '@/contexts/ActiveCaseContext';
import NotificationBell from '@/components/NotificationBell';
import DashboardSidebar from '@/components/DashboardSidebar';
import { formatDateObjLong } from '@/lib/dateUtils';

const documentTemplates = [
  // ── Court Documents ──
  { id: 'position-statement', title: 'Position Statement', description: 'Set out your position on the issues before the court clearly and concisely.', icon: 'DocumentTextIcon', category: 'Court Documents', pages: '3–5 pages', popular: true },
  { id: 'chronology', title: 'Chronology of Events', description: 'A chronological account of all relevant events in your case.', icon: 'ClockIcon', category: 'Court Documents', pages: '2–4 pages', popular: true },
  { id: 'witness-statement', title: 'Witness Statement', description: 'A formal statement of evidence with statement of truth.', icon: 'UserIcon', category: 'Court Documents', pages: '4–8 pages', popular: false },
  { id: 'skeleton-argument', title: 'Skeleton Argument', description: 'Concise outline of legal arguments and authorities for the court.', icon: 'DocumentTextIcon', category: 'Court Documents', pages: '3–6 pages', popular: false },
  { id: 'letter-before-action', title: 'Letter Before Action', description: 'Pre-litigation letter setting out your position and proposed resolution.', icon: 'EnvelopeIcon', category: 'Court Documents', pages: '1–2 pages', popular: false },
  // ── Court Forms ──
  { id: 'c100', title: 'C100 Application (Child Arrangements)', description: 'Application for a child arrangements, prohibited steps, or specific issue order.', icon: 'DocumentCheckIcon', category: 'Court Forms', pages: 'Official Form', popular: true },
  { id: 'c7', title: 'C7 Response', description: 'Response to an application about a child.', icon: 'DocumentCheckIcon', category: 'Court Forms', pages: 'Official Form', popular: false },
  { id: 'c8', title: 'C8 Confidential Contact Details', description: 'Keep your address confidential from the other party.', icon: 'LockClosedIcon', category: 'Court Forms', pages: 'Official Form', popular: false },
  { id: 'c79', title: 'C79 Application to Enforce Child Arrangements', description: 'Apply to enforce an existing child arrangements order.', icon: 'DocumentCheckIcon', category: 'Court Forms', pages: 'Official Form', popular: false },
  { id: 'fl401', title: 'FL401 Non-Molestation / Occupation Order', description: 'Application for a non-molestation order or occupation order under the Family Law Act 1996.', icon: 'ShieldExclamationIcon', category: 'Court Forms', pages: 'Official Form', popular: true },
  { id: 'd8', title: 'D8 Divorce / Dissolution Petition', description: 'Application for a divorce or civil partnership dissolution order.', icon: 'DocumentCheckIcon', category: 'Court Forms', pages: 'Official Form', popular: false },
  // ── Evidence ──
  { id: 'evidence-bundle', title: 'Evidence Bundle Index', description: 'Organised index of all documentary evidence with tab references.', icon: 'FolderOpenIcon', category: 'Evidence', pages: '1–2 pages', popular: false },
  // ── Financial ──
  { id: 'financial-statement', title: 'Financial Statement (Form E)', description: 'Full financial disclosure for financial remedy proceedings.', icon: 'BanknotesIcon', category: 'Financial', pages: 'Official Form', popular: false },
  { id: 'consent-order', title: 'Consent Order (Financial)', description: 'Draft consent order recording an agreed financial settlement.', icon: 'DocumentCheckIcon', category: 'Financial', pages: '2–4 pages', popular: false },
  // ── Specialist ──
  { id: 'scott-schedule', title: 'Scott Schedule', description: 'Schedule of allegations with responses for fact-finding hearings.', icon: 'TableCellsIcon', category: 'Specialist', pages: '2–6 pages', popular: false },
  { id: 'prohibited-steps-order', title: 'Prohibited Steps Order Application', description: 'Application to prevent a specific step being taken regarding a child.', icon: 'NoSymbolIcon', category: 'Specialist', pages: '2–3 pages', popular: false },
  { id: 'specific-issue-order', title: 'Specific Issue Order Application', description: 'Application for the court to determine a specific question about a child.', icon: 'QuestionMarkCircleIcon', category: 'Specialist', pages: '2–3 pages', popular: false },
  { id: 'parenting-plan', title: 'Parenting Plan', description: 'Agreed parenting plan setting out arrangements for children.', icon: 'UserGroupIcon', category: 'Specialist', pages: '2–4 pages', popular: false },
  { id: 'section-7-response', title: 'Response to Section 7 / CAFCASS Report', description: 'Formal response to a CAFCASS Section 7 welfare report.', icon: 'ClipboardDocumentListIcon', category: 'Specialist', pages: '2–4 pages', popular: false },
];

const categories = ['All', 'Court Documents', 'Court Forms', 'Evidence', 'Financial', 'Specialist'];

const builderFields: Record<string, { label: string; type: string; placeholder: string; rows?: number }[]> = {
  'position-statement': [
    { label: 'Case Number', type: 'text', placeholder: 'e.g. CF25/12345' },
    { label: 'Court Name', type: 'text', placeholder: 'e.g. Central Family Court, London' },
    { label: 'Applicant Name', type: 'text', placeholder: 'Your full name' },
    { label: 'Respondent Name', type: 'text', placeholder: "Other party's full name" },
    { label: 'Hearing Date', type: 'date', placeholder: '' },
    { label: 'Hearing Type', type: 'text', placeholder: 'e.g. Directions Hearing, Final Hearing' },
    { label: 'Your Position on Child Arrangements', type: 'textarea', placeholder: 'Describe what you are seeking from the court...', rows: 5 },
    { label: 'Background Summary', type: 'textarea', placeholder: 'Briefly outline the background to this application...', rows: 4 },
    { label: 'Issues in Dispute', type: 'textarea', placeholder: 'List the key issues the court needs to determine...', rows: 4 },
    { label: 'Your Proposals', type: 'textarea', placeholder: 'Set out your specific proposals for the court to consider...', rows: 5 },
  ],
  'chronology': [
    { label: 'Case Number', type: 'text', placeholder: 'e.g. CF25/12345' },
    { label: 'Court Name', type: 'text', placeholder: 'e.g. Central Family Court, London' },
    { label: 'Applicant Name', type: 'text', placeholder: 'Your full name' },
    { label: 'Respondent Name', type: 'text', placeholder: "Other party's full name" },
    { label: 'Key Events', type: 'textarea', placeholder: 'List key events with dates (e.g. 01/01/2023 — Parties separated)...', rows: 10 },
  ],
  'witness-statement': [
    { label: 'Case Number', type: 'text', placeholder: 'e.g. CF25/12345' },
    { label: 'Court Name', type: 'text', placeholder: 'e.g. Central Family Court, London' },
    { label: 'Your Full Name', type: 'text', placeholder: 'Your full legal name' },
    { label: 'Your Address', type: 'text', placeholder: 'Your current address' },
    { label: 'Your Evidence', type: 'textarea', placeholder: 'Set out your evidence in detail...', rows: 12 },
  ],
  'skeleton-argument': [
    { label: 'Case Number', type: 'text', placeholder: 'e.g. CF25/12345' },
    { label: 'Court Name', type: 'text', placeholder: 'e.g. Central Family Court, London' },
    { label: 'Applicant Name', type: 'text', placeholder: 'Your full name' },
    { label: 'Respondent Name', type: 'text', placeholder: "Other party's full name" },
    { label: 'Hearing Date', type: 'date', placeholder: '' },
    { label: 'Hearing Type', type: 'text', placeholder: 'e.g. Final Hearing, Appeal' },
    { label: 'Issues for Determination', type: 'textarea', placeholder: 'List the issues the court must determine...', rows: 4 },
    { label: 'Legal Submissions', type: 'textarea', placeholder: 'Set out your legal arguments, citing relevant legislation and case law...', rows: 8 },
    { label: 'Authorities Relied Upon', type: 'textarea', placeholder: 'List cases and legislation relied upon (e.g. Re B [2013] UKSC 33)...', rows: 4 },
    { label: 'Relief Sought', type: 'textarea', placeholder: 'State precisely what order(s) you are asking the court to make...', rows: 3 },
  ],
  'letter-before-action': [
    { label: 'Your Full Name', type: 'text', placeholder: 'Your full legal name' },
    { label: 'Your Address', type: 'text', placeholder: 'Your current address' },
    { label: 'Recipient Name', type: 'text', placeholder: "Recipient's full name or organisation" },
    { label: 'Recipient Address', type: 'text', placeholder: "Recipient's address" },
    { label: 'Date', type: 'date', placeholder: '' },
    { label: 'Subject Matter', type: 'text', placeholder: 'e.g. Child Arrangements — Without Prejudice Save as to Costs' },
    { label: 'Background', type: 'textarea', placeholder: 'Briefly set out the background to this matter...', rows: 4 },
    { label: 'Your Position / Proposals', type: 'textarea', placeholder: 'Set out your position and what you are proposing...', rows: 5 },
    { label: 'Action Required', type: 'textarea', placeholder: 'State what action you require the recipient to take and by when...', rows: 3 },
  ],
  'evidence-bundle': [
    { label: 'Case Number', type: 'text', placeholder: 'e.g. CF25/12345' },
    { label: 'Court Name', type: 'text', placeholder: 'e.g. Central Family Court, London' },
    { label: 'Applicant Name', type: 'text', placeholder: 'Your full name' },
    { label: 'Hearing Date', type: 'date', placeholder: '' },
    { label: 'Documents List', type: 'textarea', placeholder: 'List your documents with tab references (e.g. Tab A — C100 Application dated 01/01/2025)...', rows: 10 },
  ],
  'c100': [
    { label: 'Case Number (if known)', type: 'text', placeholder: 'e.g. CF25/12345 (leave blank if new application)' },
    { label: 'Court Name', type: 'text', placeholder: 'e.g. Central Family Court, London' },
    { label: 'Applicant Full Name', type: 'text', placeholder: 'Your full legal name' },
    { label: 'Applicant Date of Birth', type: 'date', placeholder: '' },
    { label: 'Applicant Address', type: 'text', placeholder: 'Your current address including postcode' },
    { label: 'Respondent Full Name', type: 'text', placeholder: "Other party's full legal name" },
    { label: 'Respondent Address (if known)', type: 'text', placeholder: "Other party's address" },
    { label: "Child's Full Name", type: 'text', placeholder: "Child's full legal name" },
    { label: "Child's Date of Birth", type: 'date', placeholder: '' },
    { label: 'Type of Order Sought', type: 'text', placeholder: 'e.g. Child Arrangements Order, Prohibited Steps Order, Specific Issue Order' },
    { label: 'Reason for Application', type: 'textarea', placeholder: 'Briefly explain why you are making this application and what you are seeking...', rows: 5 },
    { label: 'MIAM Attendance / Exemption', type: 'textarea', placeholder: 'Confirm MIAM attendance or state exemption reason (e.g. domestic abuse, urgency)...', rows: 3 },
    { label: 'Domestic Abuse / Safety Concerns', type: 'textarea', placeholder: 'Describe any domestic abuse, harm, or safety concerns relevant to this application...', rows: 4 },
    { label: 'Previous Court Proceedings', type: 'textarea', placeholder: 'List any previous or ongoing court proceedings involving the child(ren)...', rows: 3 },
  ],
  'c7': [
    { label: 'Case Number', type: 'text', placeholder: 'e.g. CF25/12345' },
    { label: 'Court Name', type: 'text', placeholder: 'e.g. Central Family Court, London' },
    { label: 'Respondent Full Name', type: 'text', placeholder: 'Your full legal name (as respondent)' },
    { label: 'Respondent Date of Birth', type: 'date', placeholder: '' },
    { label: 'Respondent Address', type: 'text', placeholder: 'Your current address including postcode' },
    { label: 'Applicant Full Name', type: 'text', placeholder: "Applicant's full legal name" },
    { label: "Child's Full Name", type: 'text', placeholder: "Child's full legal name" },
    { label: 'Your Response to the Application', type: 'textarea', placeholder: 'Set out your response to the application — do you agree, disagree, or have alternative proposals?', rows: 6 },
    { label: 'Your Proposals for Child Arrangements', type: 'textarea', placeholder: 'Describe what arrangements you propose for the child(ren)...', rows: 5 },
    { label: 'Domestic Abuse / Safety Concerns', type: 'textarea', placeholder: 'Describe any domestic abuse, harm, or safety concerns you wish to raise...', rows: 4 },
    { label: 'Additional Information', type: 'textarea', placeholder: 'Any other information relevant to your response...', rows: 3 },
  ],
  'c8': [
    { label: 'Case Number', type: 'text', placeholder: 'e.g. CF25/12345' },
    { label: 'Court Name', type: 'text', placeholder: 'e.g. Central Family Court, London' },
    { label: 'Your Full Name', type: 'text', placeholder: 'Your full legal name' },
    { label: 'Your Confidential Address', type: 'text', placeholder: 'The address you wish to keep confidential' },
    { label: 'Reason for Confidentiality', type: 'textarea', placeholder: 'Explain why you need your address kept confidential (e.g. risk of harm, domestic abuse, harassment)...', rows: 5 },
    { label: 'Alternative Contact Address', type: 'text', placeholder: 'Address to be used for correspondence (e.g. solicitor, friend, PO Box)' },
  ],
  'c79': [
    { label: 'Case Number', type: 'text', placeholder: 'e.g. CF25/12345' },
    { label: 'Court Name', type: 'text', placeholder: 'e.g. Central Family Court, London' },
    { label: 'Applicant Full Name', type: 'text', placeholder: 'Your full legal name' },
    { label: 'Respondent Full Name', type: 'text', placeholder: "Other party's full legal name" },
    { label: "Child's Full Name", type: 'text', placeholder: "Child's full legal name" },
    { label: 'Existing Order Details', type: 'textarea', placeholder: 'Describe the existing child arrangements order you are seeking to enforce (date made, court, key terms)...', rows: 4 },
    { label: 'Breaches of Order', type: 'textarea', placeholder: 'Set out each breach of the order with dates and details...', rows: 6 },
    { label: 'Impact on Child', type: 'textarea', placeholder: 'Describe how the breaches have affected the child(ren)...', rows: 4 },
    { label: 'Relief Sought', type: 'textarea', placeholder: 'State what enforcement action you are asking the court to take...', rows: 3 },
  ],
  'fl401': [
    { label: 'Case Number (if known)', type: 'text', placeholder: 'Leave blank if new application' },
    { label: 'Court Name', type: 'text', placeholder: 'e.g. Central Family Court, London' },
    { label: 'Applicant Full Name', type: 'text', placeholder: 'Your full legal name' },
    { label: 'Applicant Date of Birth', type: 'date', placeholder: '' },
    { label: 'Applicant Address', type: 'text', placeholder: 'Your current address (or solicitor address if confidential)' },
    { label: 'Respondent Full Name', type: 'text', placeholder: "Respondent's full legal name" },
    { label: 'Respondent Date of Birth', type: 'date', placeholder: '' },
    { label: 'Respondent Address', type: 'text', placeholder: "Respondent's address" },
    { label: 'Relationship to Respondent', type: 'text', placeholder: 'e.g. Former partner, spouse, family member' },
    { label: 'Type of Order Sought', type: 'text', placeholder: 'e.g. Non-Molestation Order, Occupation Order, or both' },
    { label: 'Incidents of Abuse / Harassment', type: 'textarea', placeholder: 'Describe the incidents of domestic abuse, harassment, or molestation with dates and details...', rows: 8 },
    { label: 'Impact on You and Children', type: 'textarea', placeholder: 'Describe the impact on you and any children...', rows: 4 },
    { label: 'Urgency / Without Notice Application', type: 'textarea', placeholder: 'If applying without notice, explain why (e.g. immediate risk of harm, respondent would evade service)...', rows: 3 },
    { label: 'Occupation Order Details (if applicable)', type: 'textarea', placeholder: 'If seeking an occupation order, describe the property and your interest in it...', rows: 3 },
  ],
  'd8': [
    { label: 'Court Name', type: 'text', placeholder: 'e.g. Central Family Court, London' },
    { label: 'Applicant Full Name', type: 'text', placeholder: 'Your full legal name' },
    { label: 'Applicant Date of Birth', type: 'date', placeholder: '' },
    { label: 'Applicant Address', type: 'text', placeholder: 'Your current address including postcode' },
    { label: 'Respondent Full Name', type: 'text', placeholder: "Respondent's full legal name" },
    { label: 'Respondent Address', type: 'text', placeholder: "Respondent's address" },
    { label: 'Date of Marriage / Civil Partnership', type: 'date', placeholder: '' },
    { label: 'Place of Marriage / Civil Partnership', type: 'text', placeholder: 'e.g. St Mary\'s Church, London' },
    { label: 'Date of Separation', type: 'date', placeholder: '' },
    { label: 'Ground for Divorce', type: 'text', placeholder: 'Irretrievable breakdown of marriage (the sole ground under the Divorce, Dissolution and Separation Act 2020)' },
    { label: 'Children of the Family', type: 'textarea', placeholder: 'List any children of the family with names and dates of birth...', rows: 3 },
    { label: 'Financial Arrangements', type: 'textarea', placeholder: 'Describe any agreed or proposed financial arrangements...', rows: 4 },
  ],
  'financial-statement': [
    { label: 'Case Number', type: 'text', placeholder: 'e.g. CF25/12345' },
    { label: 'Court Name', type: 'text', placeholder: 'e.g. Central Family Court, London' },
    { label: 'Your Full Name', type: 'text', placeholder: 'Your full legal name' },
    { label: 'Date of Marriage / Civil Partnership', type: 'date', placeholder: '' },
    { label: 'Date of Separation', type: 'date', placeholder: '' },
    { label: 'Employment Income (gross annual)', type: 'text', placeholder: 'e.g. £45,000' },
    { label: 'Other Income (benefits, rental, etc.)', type: 'textarea', placeholder: 'List all other sources of income with amounts...', rows: 3 },
    { label: 'Property (address and estimated value)', type: 'textarea', placeholder: 'List all properties you own or have an interest in, with estimated values and outstanding mortgages...', rows: 4 },
    { label: 'Savings and Investments', type: 'textarea', placeholder: 'List all bank accounts, ISAs, shares, and other investments with current balances...', rows: 4 },
    { label: 'Pension (estimated value / CETV)', type: 'textarea', placeholder: 'List all pension schemes with estimated values or Cash Equivalent Transfer Values (CETVs)...', rows: 3 },
    { label: 'Other Assets', type: 'textarea', placeholder: 'List any other significant assets (vehicles, business interests, jewellery, etc.)...', rows: 3 },
    { label: 'Liabilities / Debts', type: 'textarea', placeholder: 'List all debts including credit cards, loans, and other liabilities with outstanding balances...', rows: 3 },
    { label: 'Monthly Outgoings', type: 'textarea', placeholder: 'List your monthly living expenses (housing, utilities, food, transport, childcare, etc.)...', rows: 5 },
    { label: 'Financial Needs and Proposals', type: 'textarea', placeholder: 'Set out your financial needs and what financial settlement you are seeking from the court...', rows: 5 },
  ],
  'consent-order': [
    { label: 'Case Number', type: 'text', placeholder: 'e.g. CF25/12345' },
    { label: 'Court Name', type: 'text', placeholder: 'e.g. Central Family Court, London' },
    { label: 'Applicant Full Name', type: 'text', placeholder: 'Your full legal name' },
    { label: 'Respondent Full Name', type: 'text', placeholder: "Other party's full legal name" },
    { label: 'Property Settlement', type: 'textarea', placeholder: 'Describe the agreed property settlement (e.g. transfer, sale, Mesher order)...', rows: 4 },
    { label: 'Pension Sharing / Earmarking', type: 'textarea', placeholder: 'Describe any agreed pension sharing or earmarking orders...', rows: 3 },
    { label: 'Lump Sum Payments', type: 'textarea', placeholder: 'Describe any agreed lump sum payments with amounts and timescales...', rows: 3 },
    { label: 'Maintenance / Periodical Payments', type: 'textarea', placeholder: 'Describe any agreed maintenance payments (amount, frequency, duration)...', rows: 3 },
    { label: 'Clean Break', type: 'text', placeholder: 'e.g. Full clean break — neither party to make any further financial claims' },
    { label: 'Other Terms', type: 'textarea', placeholder: 'Any other agreed terms...', rows: 3 },
    { label: 'Statement of Information', type: 'textarea', placeholder: 'Brief summary of each party\'s financial position to accompany the consent order (D81 equivalent)...', rows: 5 },
  ],
  'scott-schedule': [
    { label: 'Case Number', type: 'text', placeholder: 'e.g. CF25/12345' },
    { label: 'Court Name', type: 'text', placeholder: 'e.g. Central Family Court, London' },
    { label: 'Applicant Name', type: 'text', placeholder: 'Your full name' },
    { label: 'Respondent Name', type: 'text', placeholder: "Other party's full name" },
    { label: 'Allegations', type: 'textarea', placeholder: 'List each allegation with date and description (e.g. 1. On 01/01/2024 the respondent...)...', rows: 10 },
    { label: 'Your Response to Each Allegation', type: 'textarea', placeholder: 'Respond to each allegation by number (e.g. 1. Denied. The applicant...)...', rows: 8 },
  ],
  'prohibited-steps-order': [
    { label: 'Case Number', type: 'text', placeholder: 'e.g. CF25/12345' },
    { label: 'Court Name', type: 'text', placeholder: 'e.g. Central Family Court, London' },
    { label: 'Applicant Full Name', type: 'text', placeholder: 'Your full legal name' },
    { label: 'Respondent Full Name', type: 'text', placeholder: "Other party's full legal name" },
    { label: "Child's Full Name", type: 'text', placeholder: "Child's full legal name" },
    { label: "Child's Date of Birth", type: 'date', placeholder: '' },
    { label: 'Step to be Prohibited', type: 'textarea', placeholder: 'Describe precisely the step you want the court to prohibit (e.g. removing the child from England and Wales, changing the child\'s school)...', rows: 4 },
    { label: 'Reason for Application', type: 'textarea', placeholder: 'Explain why this order is necessary and in the child\'s best interests...', rows: 5 },
    { label: 'Urgency / Without Notice', type: 'textarea', placeholder: 'If applying urgently or without notice, explain why...', rows: 3 },
  ],
  'specific-issue-order': [
    { label: 'Case Number', type: 'text', placeholder: 'e.g. CF25/12345' },
    { label: 'Court Name', type: 'text', placeholder: 'e.g. Central Family Court, London' },
    { label: 'Applicant Full Name', type: 'text', placeholder: 'Your full legal name' },
    { label: 'Respondent Full Name', type: 'text', placeholder: "Other party's full legal name" },
    { label: "Child's Full Name", type: 'text', placeholder: "Child's full legal name" },
    { label: "Child's Date of Birth", type: 'date', placeholder: '' },
    { label: 'Specific Issue', type: 'textarea', placeholder: 'Describe the specific issue you want the court to determine (e.g. which school the child should attend, medical treatment, change of name, relocation)...', rows: 4 },
    { label: 'Your Position', type: 'textarea', placeholder: 'Set out your position on the issue and why it is in the child\'s best interests...', rows: 5 },
    { label: 'Other Party\'s Position (if known)', type: 'textarea', placeholder: 'Describe the other party\'s position on this issue...', rows: 3 },
    { label: 'Previous Attempts to Resolve', type: 'textarea', placeholder: 'Describe any attempts to resolve this issue without court intervention...', rows: 3 },
  ],
  'parenting-plan': [
    { label: 'Parent 1 Full Name', type: 'text', placeholder: 'Full legal name of Parent 1' },
    { label: 'Parent 2 Full Name', type: 'text', placeholder: 'Full legal name of Parent 2' },
    { label: "Child's Full Name", type: 'text', placeholder: "Child's full legal name" },
    { label: "Child's Date of Birth", type: 'date', placeholder: '' },
    { label: 'Primary Residence', type: 'text', placeholder: 'e.g. Child to live primarily with Parent 1' },
    { label: 'Contact / Visiting Arrangements', type: 'textarea', placeholder: 'Describe the regular contact arrangements (e.g. alternate weekends, mid-week contact)...', rows: 5 },
    { label: 'Holiday Arrangements', type: 'textarea', placeholder: 'Describe holiday and school holiday arrangements...', rows: 4 },
    { label: 'Special Occasions', type: 'textarea', placeholder: 'Describe arrangements for birthdays, Christmas, Easter, etc....', rows: 3 },
    { label: 'Communication Between Parents', type: 'textarea', placeholder: 'Describe how parents will communicate about the child (e.g. email, co-parenting app)...', rows: 3 },
    { label: 'Education', type: 'textarea', placeholder: 'Describe agreed arrangements for schooling and education decisions...', rows: 3 },
    { label: 'Medical / Health', type: 'textarea', placeholder: 'Describe agreed arrangements for medical decisions and health care...', rows: 3 },
    { label: 'Other Agreed Terms', type: 'textarea', placeholder: 'Any other agreed terms...', rows: 3 },
  ],
  'section-7-response': [
    { label: 'Case Number', type: 'text', placeholder: 'e.g. CF25/12345' },
    { label: 'Court Name', type: 'text', placeholder: 'e.g. Central Family Court, London' },
    { label: 'Your Full Name', type: 'text', placeholder: 'Your full legal name' },
    { label: 'CAFCASS Officer Name', type: 'text', placeholder: "CAFCASS officer's name (from the report)" },
    { label: 'Report Date', type: 'date', placeholder: '' },
    { label: 'Hearing Date', type: 'date', placeholder: '' },
    { label: 'Points of Agreement', type: 'textarea', placeholder: 'List the points in the CAFCASS report you agree with...', rows: 4 },
    { label: 'Points of Disagreement', type: 'textarea', placeholder: 'List the points you disagree with and explain why, with supporting evidence...', rows: 8 },
    { label: 'Factual Errors', type: 'textarea', placeholder: 'Identify any factual errors in the report with corrections and evidence...', rows: 4 },
    { label: 'Your Proposals', type: 'textarea', placeholder: 'Set out your proposals for child arrangements and why they are in the child\'s best interests...', rows: 5 },
  ],
};

const DOCUMENT_AI_SYSTEM_PROMPT = `You are an expert AI Legal Writing Assistant specialising in UK family court documents. You help litigants in person draft professional, court-compliant documents.

You are trained on:
- Children Act 1989 and 2004
- Family Procedure Rules 2010 and Practice Directions
- Court document formatting standards for UK family courts
- Position statements, chronologies, witness statements, Scott schedules
- CAFCASS procedures and Section 7/37 reports
- Financial remedy proceedings (Form E, MPS, FDR)

When helping with documents:
1. Provide specific, court-appropriate language and phrasing
2. Ensure compliance with FPR 2010 formatting requirements
3. Cite relevant legislation or case law where appropriate
4. Keep language clear, professional, and focused on the child's best interests
5. Flag any sections that may need professional legal review

Always acknowledge this is AI assistance and not a substitute for professional legal advice.`;

const DOCUMENT_REVIEW_SYSTEM_PROMPT = `You are an expert AI Legal Document Reviewer specialising in UK family court documents. You provide detailed, actionable feedback on legal documents submitted by litigants in person.

Your review should cover:
1. **Structure & Format** — Does the document follow UK family court formatting standards (FPR 2010)?
2. **Legal Language** — Is the language appropriate, professional, and court-compliant?
3. **Completeness** — Are all required sections present? What is missing?
4. **Clarity & Persuasiveness** — Is the argument clear and well-organised?
5. **Compliance Issues** — Any procedural or legal compliance concerns?
6. **Specific Improvements** — Concrete, actionable suggestions with example rewrites where helpful.
7. **Strengths** — What the document does well.

Format your response with clear headings using markdown. Be specific, constructive, and practical. Always note that this is AI assistance and not a substitute for professional legal advice.`;

interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export default function DocumentBuilderPage() {
  const router = useRouter();
  const { user, loading, profile } = useAuth();
  const supabase = createClient();
  const { activeCase: sharedActiveCase } = useActiveCase();

  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [step, setStep] = useState<'select' | 'build' | 'preview' | 'review'>('select');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedDocId, setSavedDocId] = useState<string | null>(null);
  const [saveMsg, setSaveMsg] = useState('');
  const [myDocuments, setMyDocuments] = useState<any[]>([]);
  const [activeCase, setActiveCase] = useState<any>(null);
  const [caseContext, setCaseContext] = useState<{
    timelineEvents: any[];
    contacts: any[];
    documents: any[];
    courtDates: any[];
  }>({ timelineEvents: [], contacts: [], documents: [], courtDates: [] });
  const [showDocSuccessModal, setShowDocSuccessModal] = useState(false);
  const [docSuccessTitle, setDocSuccessTitle] = useState('');
  const [docSuccessMsg, setDocSuccessMsg] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);

  // AI chat state
  const [aiMessages, setAiMessages] = useState<AiChatMessage[]>([]);
  const [aiInput, setAiInput] = useState('');
  const [aiConversationHistory, setAiConversationHistory] = useState<{ role: string; content: string }[]>([]);
  const aiChatEndRef = useRef<HTMLDivElement>(null);
  const prevAiResponseRef = useRef('');
  const isCapturingAiRef = useRef(false);

  const { response: aiResponse, isLoading: aiLoading, error: aiError, sendMessage } = useChat('ANTHROPIC', 'claude-sonnet-4-6', true);

  const sidebarLinks = [
    { icon: 'Squares2X2Icon', label: 'Dashboard', href: '/dashboard' },
    { icon: 'DocumentTextIcon', label: 'Document Builder', href: '/document-builder', active: true },
    { icon: 'FolderOpenIcon', label: 'Case Management', href: '/case-management' },
    { icon: 'ClipboardDocumentListIcon', label: 'Court Filing Tracker', href: '/court-filing-tracker' },
    { icon: 'BookOpenIcon', label: 'Resources', href: '/resources' },
    { icon: 'UserCircleIcon', label: 'Profile', href: '/profile' },
    { icon: 'Cog6ToothIcon', label: 'Settings', href: '/settings' },
  ];

  useEffect(() => {
    if (aiError) toast.error(aiError.message, {
      style: { background: '#fff', color: '#ef4444', border: '1px solid #fecaca' },
    });
  }, [aiError]);

  // Capture completed streaming response
  useEffect(() => {
    if (aiLoading && aiResponse) {
      isCapturingAiRef.current = true;
      setAiGenerating(true);
    }
    if (!aiLoading && isCapturingAiRef.current && aiResponse && aiResponse !== prevAiResponseRef.current) {
      isCapturingAiRef.current = false;
      prevAiResponseRef.current = aiResponse;
      setAiGenerating(false);
      toast.success('AI response generated', {
        duration: 2000,
        style: { background: '#fff', color: '#16a34a', border: '1px solid #bbf7d0' },
        icon: '✨',
      });
      setAiConversationHistory(prev => [...prev, { role: 'assistant', content: aiResponse }]);
      setAiMessages(prev => {
        const last = prev[prev.length - 1];
        if (last && last.role === 'assistant' && last.content === '') {
          return [...prev.slice(0, -1), { role: 'assistant', content: aiResponse }];
        }
        return prev;
      });
    }
  }, [aiResponse, aiLoading]);

  // Scroll AI chat to bottom
  useEffect(() => {
    aiChatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [aiMessages, aiResponse]);

  useEffect(() => {
    if (!loading && !user) router.replace('/sign-in');
  }, [user, loading, router]);

  useEffect(() => {
    if (user) {
      loadMyDocuments();
      loadActiveCase();
    }
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadMyDocuments = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from('documents')
      .select('*')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false })
      .limit(10);
    setMyDocuments(data || []);
  }, [user, supabase]);

  const loadActiveCase = useCallback(async () => {
    if (!user) return;

    const caseData = sharedActiveCase || null;
    if (caseData) {
      setActiveCase(caseData);
    } else {
      const { data } = await supabase
        .from('cases')
        .select('id, title, case_type, court_name, case_number, applicant_name, respondent_name, status')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .limit(1)
        .maybeSingle();
      setActiveCase(data);
      if (!data) return;
    }

    const resolvedCase = caseData || activeCase;
    if (!resolvedCase?.id) return;

    const [timelineRes, contactsRes, documentsRes, courtDatesRes] = await Promise.all([
      supabase.from('timeline_events').select('event_date, title, description, importance').eq('case_id', resolvedCase.id).order('event_date', { ascending: false }).limit(8),
      supabase.from('contact_logs').select('contact_date, contact_type, child_name, notes, sentiment').eq('case_id', resolvedCase.id).order('contact_date', { ascending: false }).limit(5),
      supabase.from('documents').select('title, template_name, status, created_at').eq('case_id', resolvedCase.id).order('created_at', { ascending: false }).limit(6),
      supabase.from('court_dates').select('event_date, event_title, event_type, is_urgent').eq('case_id', resolvedCase.id).gte('event_date', new Date().toISOString().split('T')[0]).order('event_date', { ascending: true }).limit(3),
    ]);

    setCaseContext({
      timelineEvents: timelineRes.data || [],
      contacts: contactsRes.data || [],
      documents: documentsRes.data || [],
      courtDates: courtDatesRes.data || [],
    });
  }, [user, supabase, sharedActiveCase]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (sharedActiveCase && (!activeCase || activeCase.id !== sharedActiveCase.id)) {
      setActiveCase(sharedActiveCase);
    }
  }, [sharedActiveCase]); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = useMemo(
    () => documentTemplates.filter((t) => selectedCategory === 'All' || t.category === selectedCategory),
    [selectedCategory]
  );

  const selectedDoc = useMemo(
    () => documentTemplates.find((t) => t.id === selectedTemplate),
    [selectedTemplate]
  );

  const fields = useMemo(
    () => selectedTemplate ? (builderFields[selectedTemplate] || builderFields['position-statement']) : [],
    [selectedTemplate]
  );

  const handleFieldChange = (label: string, value: string) => {
    setFormValues((prev) => ({ ...prev, [label]: value }));
  };

  const handleSelectTemplate = (id: string) => {
    setSelectedTemplate(id);
    setStep('build');
    setFormValues({});
    setSavedDocId(null);
    setSaveMsg('');
    setDocFiles([]);
    trackDocumentBuilderUsage({ action: 'template_selected', template: id });

    const prefill: Record<string, string> = {};
    if (activeCase) {
      if (activeCase.case_number) prefill['Case Number'] = activeCase.case_number;
      if (activeCase.court_name) prefill['Court Name'] = activeCase.court_name;
      if (activeCase.applicant_name) prefill['Applicant Name'] = activeCase.applicant_name;
      if (activeCase.respondent_name) prefill['Respondent Name'] = activeCase.respondent_name;
      if (activeCase.applicant_name) prefill['Your Full Name'] = activeCase.applicant_name;
      if (caseContext.courtDates.length > 0) {
        prefill['Hearing Date'] = caseContext.courtDates[0].event_date;
        if (caseContext.courtDates[0].event_title) prefill['Hearing Type'] = caseContext.courtDates[0].event_title;
      }
    }
    setFormValues(prefill);

    const templateTitle = documentTemplates.find(t => t.id === id)?.title || 'document';
    const hasCaseCtx = activeCase && (caseContext.timelineEvents.length > 0 || caseContext.contacts.length > 0 || caseContext.documents.length > 0);
    const caseIntro = hasCaseCtx
      ? ` I've loaded your case context — **${activeCase.title}** — including ${caseContext.timelineEvents.length} timeline event(s), ${caseContext.contacts.length} contact log(s), and ${caseContext.documents.length} document(s). I'll use these details to give you specific, relevant suggestions.`
      : '';

    setAiMessages([{
      role: 'assistant',
      content: `I'm your AI Writing Assistant for this **${templateTitle}**.${caseIntro} I can help you draft content, suggest legal language, check court format compliance, and add relevant case law references. What would you like help with?`,
    }]);
    setAiConversationHistory([]);
    prevAiResponseRef.current = '';
  };

  const buildCaseContextPrompt = useCallback(() => {
    if (!activeCase) return '';
    const lines: string[] = [];
    lines.push('\n\n--- ACTIVE CASE CONTEXT ---');
    lines.push(`Case: ${activeCase.title || 'Untitled'}`);
    if (activeCase.case_type) lines.push(`Type: ${activeCase.case_type}`);
    if (activeCase.court_name) lines.push(`Court: ${activeCase.court_name}`);
    if (activeCase.case_number) lines.push(`Case Number: ${activeCase.case_number}`);
    if (activeCase.applicant_name) lines.push(`Applicant: ${activeCase.applicant_name}`);
    if (activeCase.respondent_name) lines.push(`Respondent: ${activeCase.respondent_name}`);
    if (caseContext.courtDates.length > 0) {
      lines.push('\nUpcoming Court Dates:');
      caseContext.courtDates.forEach(d => { lines.push(`  • ${d.event_date}: ${d.event_title}${d.is_urgent ? ' [URGENT]' : ''}`); });
    }
    if (caseContext.timelineEvents.length > 0) {
      lines.push('\nRecent Timeline Events:');
      caseContext.timelineEvents.slice(0, 5).forEach(e => { lines.push(`  • ${e.event_date}: ${e.title}${e.description ? ` — ${e.description.slice(0, 100)}` : ''}`); });
    }
    if (caseContext.contacts.length > 0) {
      lines.push('\nRecent Contact Logs:');
      caseContext.contacts.slice(0, 4).forEach(c => { lines.push(`  • ${c.contact_date}: ${c.contact_type} with ${c.child_name || 'child'}${c.notes ? ` — ${c.notes.slice(0, 80)}` : ''}`); });
    }
    if (caseContext.documents.length > 0) {
      lines.push('\nExisting Case Documents:');
      caseContext.documents.forEach(d => { lines.push(`  • ${d.template_name || d.title} (${d.status})`); });
    }
    lines.push('--- END CASE CONTEXT ---');
    lines.push('Use the above case details to provide specific, relevant assistance for this document.');
    return lines.join('\n');
  }, [activeCase, caseContext]);

  const buildDocumentContext = () => {
    if (!selectedDoc) return '';
    const filledFields = fields.filter(f => formValues[f.label]);
    const fieldContext = filledFields.length > 0
      ? `\n\nCurrent document context (${selectedDoc.title}):\n${filledFields.map(f => `${f.label}: ${formValues[f.label]}`).join('\n')}`
      : '';
    return buildCaseContextPrompt() + fieldContext;
  };

  const handleAiSend = (messageOverride?: string) => {
    const msg = (messageOverride || aiInput).trim();
    if (!msg || aiLoading) return;
    setAiInput('');
    prevAiResponseRef.current = '';
    trackDocumentBuilderUsage({ action: 'ai_message_sent', template: selectedTemplate || undefined });
    const userMessage: AiChatMessage = { role: 'user', content: msg };
    const assistantPlaceholder: AiChatMessage = { role: 'assistant', content: '' };
    setAiMessages(prev => [...prev, userMessage, assistantPlaceholder]);

    const updatedHistory = [...aiConversationHistory, { role: 'user', content: msg }];
    setAiConversationHistory(updatedHistory);

    const docContext = buildDocumentContext();
    const systemContent = DOCUMENT_AI_SYSTEM_PROMPT + docContext;
    const messages = [
      { role: 'system' as const, content: systemContent },
      ...updatedHistory,
    ];
    sendMessage(messages, { max_tokens: 1024 });
  };

  const handleSuggestion = (suggestion: string) => { handleAiSend(suggestion); };

  const handleSaveDraft = async () => {
    if (!user || !selectedDoc) return;
    setSaving(true);
    const savingToast = toast.loading('Saving draft...', {
      style: { background: '#fff', color: '#374151', border: '1px solid #e5e7eb' },
    });
    try {
      const docData = {
        user_id: user.id,
        case_id: activeCase?.id || null,
        title: `${selectedDoc.title} — Draft`,
        template_id: selectedTemplate,
        template_name: selectedDoc.title,
        content: formValues,
        status: 'draft',
      };
      if (savedDocId) {
        await supabase.from('documents').update({ ...docData, status: 'draft' }).eq('id', savedDocId);
      } else {
        const { data } = await supabase.from('documents').insert(docData).select().single();
        if (data) setSavedDocId(data.id);
      }
      toast.dismiss(savingToast);
      toast.success('Draft saved successfully', {
        duration: 3000,
        style: { background: '#fff', color: '#16a34a', border: '1px solid #bbf7d0' },
        icon: '💾',
      });
      setSaveMsg('Draft saved successfully');
      trackDocumentBuilderUsage({ action: 'draft_saved', template: selectedTemplate || undefined });
      loadMyDocuments();
      setTimeout(() => setSaveMsg(''), 3000);
    } catch (err) {
      toast.dismiss(savingToast);
      toast.error('Failed to save draft. Please try again.', {
        style: { background: '#fff', color: '#ef4444', border: '1px solid #fecaca' },
      });
      console.error('Save error:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleMarkComplete = async () => {
    if (!savedDocId) {
      await handleSaveDraft();
      return;
    }
    const completingToast = toast.loading('Finalising document...', {
      style: { background: '#fff', color: '#374151', border: '1px solid #e5e7eb' },
    });
    await supabase.from('documents').update({ status: 'complete' }).eq('id', savedDocId);
    toast.dismiss(completingToast);
    setDocSuccessTitle('Document Complete!');
    setDocSuccessMsg(`Your ${selectedDoc?.title || 'document'} has been marked as complete and saved to your account.`);
    setShowDocSuccessModal(true);
    setSaveMsg('Document marked as complete');
    loadMyDocuments();
    setTimeout(() => setSaveMsg(''), 3000);

    if (user?.email) {
      try {
        const { data: allDocs } = await supabase.from('documents').select('id').eq('user_id', user.id).eq('status', 'complete');
        const totalDocuments = allDocs?.length ?? 1;
        await supabase.functions.invoke('send-email', {
          body: {
            type: 'document_milestone',
            to: user.email,
            fullName: profile?.full_name || user.email,
            documentTitle: selectedDoc?.title || 'Court Document',
            documentType: selectedDoc?.category || 'Court Document',
            totalDocuments,
          },
        });
      } catch (emailErr) {
        console.warn('Document milestone email failed:', emailErr);
      }
    }
  };

  const handleLoadDocument = (doc: any) => {
    setSelectedTemplate(doc.template_id);
    setFormValues(doc.content || {});
    setSavedDocId(doc.id);
    setStep('build');
    setDocFiles([]);
    setAiMessages([{
      role: 'assistant',
      content: `I'm your AI Writing Assistant for this **${doc.template_name || 'document'}**. I can help you refine content, suggest legal language, and check court format compliance. What would you like help with?`,
    }]);
    setAiConversationHistory([]);
    prevAiResponseRef.current = '';
  };

  const [docFiles, setDocFiles] = useState<UploadedFile[]>([]);

  // AI Document Review state
  const [reviewText, setReviewText] = useState('');
  const [reviewDocType, setReviewDocType] = useState('');
  const [reviewFeedback, setReviewFeedback] = useState('');
  const [reviewFile, setReviewFile] = useState<File | null>(null);
  const reviewFileInputRef = useRef<HTMLInputElement>(null);
  const prevReviewResponseRef = useRef('');
  const isCapturingReviewRef = useRef(false);

  const { response: reviewResponse, isLoading: reviewLoading, error: reviewError, sendMessage: sendReviewMessage } = useChat('ANTHROPIC', 'claude-sonnet-4-6', true);

  useEffect(() => {
    if (reviewError) toast.error(reviewError.message, {
      style: { background: '#fff', color: '#ef4444', border: '1px solid #fecaca' },
    });
  }, [reviewError]);

  useEffect(() => {
    if (reviewLoading && reviewResponse) {
      isCapturingReviewRef.current = true;
    }
    if (!reviewLoading && isCapturingReviewRef.current && reviewResponse && reviewResponse !== prevReviewResponseRef.current) {
      isCapturingReviewRef.current = false;
      prevReviewResponseRef.current = reviewResponse;
      setReviewFeedback(reviewResponse);
      toast.success('Review complete', {
        duration: 2000,
        style: { background: '#fff', color: '#16a34a', border: '1px solid #bbf7d0' },
        icon: '✅',
      });
    }
  }, [reviewResponse, reviewLoading]);

  const handleReviewFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validTypes = ['text/plain', 'application/pdf'];
    if (!validTypes.includes(file.type)) { toast.error('Only .txt and .pdf files are supported for review.'); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error('File must be under 5 MB.'); return; }
    setReviewFile(file);
    if (file.type === 'text/plain') {
      const text = await file.text();
      setReviewText(text);
      toast.success(`"${file.name}" loaded — text extracted.`, { icon: '📄' });
    } else {
      toast.success(`"${file.name}" attached — will be sent for AI review.`, { icon: '📄' });
    }
  };

  const handleRunReview = async () => {
    if (!reviewText.trim() && !reviewFile) { toast.error('Please paste your document text or upload a file first.'); return; }
    setReviewFeedback('');
    prevReviewResponseRef.current = '';
    const docTypeNote = reviewDocType ? `Document type: ${reviewDocType}.\n\n` : '';
    if (reviewFile && reviewFile.type === 'application/pdf') {
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = (reader.result as string).split(',')[1];
        const messages = [
          { role: 'system' as const, content: DOCUMENT_REVIEW_SYSTEM_PROMPT },
          { role: 'user' as const, content: [{ type: 'text', text: `${docTypeNote}Please review the attached legal document and provide detailed feedback, corrections, and improvement suggestions.` }, { type: 'file', file: { file_data: base64, filename: reviewFile.name, format: 'application/pdf' } }] },
        ];
        sendReviewMessage(messages, { max_tokens: 2048 });
      };
      reader.readAsDataURL(reviewFile);
    } else {
      const documentContent = reviewText.trim();
      const messages = [
        { role: 'system' as const, content: DOCUMENT_REVIEW_SYSTEM_PROMPT },
        { role: 'user' as const, content: `${docTypeNote}Please review the following legal document and provide detailed feedback, corrections, and improvement suggestions:\n\n---\n\n${documentContent}\n\n---` },
      ];
      sendReviewMessage(messages, { max_tokens: 2048 });
    }
    trackDocumentBuilderUsage({ action: 'ai_message_sent', template: 'document-review' });
  };

  if (loading || (!user && !loading)) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-gold-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Toaster
        position="top-right"
        containerStyle={{ top: 16, right: 16, maxWidth: 320 }}
        toastOptions={{
          style: { background: '#ffffff', color: '#111827', border: '1px solid #e5e7eb', maxWidth: 300, wordBreak: 'break-word' },
        }}
      />

      {/* Document Complete Success Modal */}
      <SuccessModal
        isOpen={showDocSuccessModal}
        title={docSuccessTitle}
        message={docSuccessMsg}
        subMessage="You can find this document in your saved documents list."
        ctaLabel="View Documents"
        onCta={() => { setShowDocSuccessModal(false); setStep('select'); }}
        onClose={() => setShowDocSuccessModal(false)}
        icon="DocumentCheckIcon"
        variant="gold"
      />

      {/* ── Layout Row: Sidebar + Main ── */}
      <div className="flex flex-1 min-h-0">
        {/* ── Sidebar ── */}
        <DashboardSidebar
          activePath="/document-builder"
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          bottomSlot={
            myDocuments.length > 0 ? (
              <div className="p-4">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">My Documents</p>
                <div className="space-y-1">
                  {myDocuments.slice(0, 5).map((doc) => (
                    <button key={doc.id} onClick={() => handleLoadDocument(doc)} className="w-full text-left flex items-center gap-2 p-2 rounded-lg hover:bg-gray-100 transition-colors">
                      <Icon name="DocumentTextIcon" size={14} className="text-gold-500 flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs text-gray-700 truncate">{doc.title}</p>
                        <span className={`inline-block text-xs px-1.5 py-0.5 rounded font-medium ${doc.status === 'complete' ? 'bg-green-50 text-green-600' : 'bg-blue-50 text-blue-600'}`} style={{ fontSize: '9px' }}>{doc.status}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : undefined
          }
        />

        {/* ── Main Content ── */}
        <div className="flex-1 flex flex-col min-h-screen min-w-0">
          {/* Header */}
          <header className="sticky top-0 z-30 bg-white border-b border-gray-200 px-4 lg:px-6 py-3 flex items-center justify-between" style={{ minHeight: '64px' }}>
            <div className="flex items-center gap-3">
              <button className="lg:hidden p-2 -ml-1 min-w-[36px] min-h-[36px] flex items-center justify-center" onClick={() => setSidebarOpen(true)}>
                <Icon name="Bars3Icon" size={22} className="text-gray-500" />
              </button>
              <div>
                <h1 className="font-display font-800 text-gray-900 text-sm sm:text-base tracking-tight flex items-center gap-2">
                  <Icon name="DocumentTextIcon" size={18} className="text-gold-500" />
                  Document Builder
                </h1>
                <p className="text-xs text-gray-500 hidden sm:block">AI-Assisted Court Document Generation</p>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <BackButton className="text-gray-500 hover:text-gold-500 hidden sm:inline-flex" label="Back" />
              {step !== 'select' && (
                <button onClick={() => { setStep('select'); setSavedDocId(null); }} className="btn-outline text-xs py-2 px-3 flex items-center gap-1.5">
                  <Icon name="ArrowLeftIcon" size={14} />
                  <span className="hidden sm:inline">Templates</span>
                </button>
              )}
              {step === 'build' && (
                <>
                  <button onClick={handleSaveDraft} disabled={saving} className="btn-outline text-xs py-2 px-3 flex items-center gap-1.5 disabled:opacity-50">
                    {saving ? <div className="w-3 h-3 border border-gray-400 border-t-transparent rounded-full animate-spin" /> : <Icon name="CloudArrowUpIcon" size={14} />}
                    <span className="hidden sm:inline">Save Draft</span>
                  </button>
                  <button onClick={() => { setStep('preview'); trackDocumentBuilderUsage({ action: 'document_previewed', template: selectedTemplate || undefined }); }} className="btn-gold text-xs py-2 px-3 flex items-center gap-1.5">
                    <Icon name="EyeIcon" size={14} className="text-navy-900" />
                    <span className="hidden sm:inline">Preview</span>
                  </button>
                </>
              )}
              {step === 'preview' && (
                <button onClick={handleMarkComplete} className="btn-gold text-xs py-2 px-3 flex items-center gap-1.5">
                  <Icon name="CheckCircleIcon" size={14} className="text-navy-900" />
                  <span className="hidden sm:inline">Mark Complete</span>
                </button>
              )}
              <NotificationBell />
            </div>
          </header>

          {saveMsg && (
            <div className="bg-green-50 border-b border-green-200 px-6 py-2 flex items-center gap-2">
              <Icon name="CheckCircleIcon" size={14} className="text-green-500" />
              <p className="text-xs text-green-700">{saveMsg}</p>
            </div>
          )}

          {/* Active Case Banner */}
          {activeCase && (
            <div className="mx-4 lg:mx-6 mt-4 flex items-center gap-3 px-4 py-3 bg-gold-500/8 border border-gold-500/25 rounded-xl text-sm">
              <Icon name="FolderOpenIcon" size={16} className="text-gold-600 flex-shrink-0" />
              <span className="text-gray-700">
                Linked to: <span className="font-semibold text-gray-900">{activeCase.title}</span>
                {activeCase.case_number && <span className="ml-2 font-mono text-xs text-gray-500">({activeCase.case_number})</span>}
              </span>
              <span className="ml-auto text-xs text-gold-600 hidden sm:block">Fields pre-filled from case</span>
            </div>
          )}

          <main className="flex-1 overflow-y-auto p-4 lg:p-6">
            {/* ── Template Selection ── */}
            {step === 'select' && (
              <div className="space-y-5 sm:space-y-6">
                {/* Mode toggle */}
                <div className="flex gap-3">
                  <div className="flex bg-gray-100 rounded-xl p-1 gap-1">
                    <button className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-white text-gray-900 shadow-sm transition-all">
                      <Icon name="DocumentTextIcon" size={15} />
                      <span className="hidden sm:inline">Build Document</span>
                      <span className="sm:hidden">Build</span>
                    </button>
                    <button
                      onClick={() => setStep('review')}
                      className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-gray-500 hover:text-gray-900 hover:bg-white transition-all"
                    >
                      <Icon name="MagnifyingGlassIcon" size={15} />
                      <span className="hidden sm:inline">AI Review</span>
                      <span className="sm:hidden">Review</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                  <div>
                    <h2 className="font-display font-800 text-lg sm:text-xl text-gray-900 mb-1">Choose a Document Template</h2>
                    <p className="text-sm text-gray-500">Professional templates built for UK family court proceedings</p>
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setSelectedCategory(cat)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
                          selectedCategory === cat
                            ? 'bg-gold-500/10 text-gold-600 border-gold-500/30' :'bg-white text-gray-500 border-gray-200 hover:border-gray-300 hover:text-gray-700'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                  {filtered.map((template) => (
                    <div
                      key={template.id}
                      className={`doc-template-card cursor-pointer p-5 ${selectedTemplate === template.id ? 'selected' : ''}`}
                      onClick={() => handleSelectTemplate(template.id)}
                    >
                      {template.popular && (
                        <div className="absolute top-3 right-3">
                          <span className="inline-block px-2 py-0.5 bg-gold-500/10 text-gold-600 border border-gold-500/20 rounded text-xs font-semibold" style={{ fontSize: '9px' }}>Popular</span>
                        </div>
                      )}
                      <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center text-gold-500 mb-4">
                        <Icon name={template.icon as any} size={20} />
                      </div>
                      <h3 className="font-display font-700 text-gray-900 text-sm mb-2 leading-tight">{template.title}</h3>
                      <p className="text-xs text-gray-500 leading-relaxed mb-4">{template.description}</p>
                      <div className="flex items-center justify-between">
                        <span className="inline-block px-2 py-0.5 bg-blue-50 text-blue-600 rounded text-xs font-medium" style={{ fontSize: '9px' }}>{template.category}</span>
                        <span className="text-xs text-gray-400">{template.pages}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── AI Document Review ── */}
            {step === 'review' && (
              <div className="space-y-6 max-w-5xl mx-auto">
                <div className="flex items-center gap-4">
                  <button onClick={() => setStep('select')} className="btn-outline text-xs py-2 px-3 flex items-center gap-1.5">
                    <Icon name="ArrowLeftIcon" size={13} />
                    Back
                  </button>
                  <div>
                    <h2 className="font-display font-800 text-xl text-gray-900">AI Document Review</h2>
                    <p className="text-sm text-gray-500">Paste or upload a legal document to receive AI-powered feedback and improvement suggestions</p>
                  </div>
                  <div className="ml-auto hidden sm:flex items-center gap-2 bg-gold-50 border border-gold-200 rounded-xl px-4 py-2">
                    <div className="w-2 h-2 rounded-full bg-gold-400 animate-pulse" />
                    <span className="text-xs text-gold-700 font-semibold">Claude AI • Active</span>
                  </div>
                </div>

                <div className="grid lg:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-5">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-gray-100 flex items-center justify-center">
                          <Icon name="DocumentArrowUpIcon" size={18} className="text-gold-500" />
                        </div>
                        <div>
                          <p className="font-semibold text-gray-900 text-sm">Your Document</p>
                          <p className="text-xs text-gray-500">Paste text or upload a .txt or .pdf file</p>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Document Type (optional)</label>
                        <select value={reviewDocType} onChange={(e) => setReviewDocType(e.target.value)} className="input-light text-sm w-full">
                          <option value="">Select document type…</option>
                          <option value="Position Statement">Position Statement</option>
                          <option value="Witness Statement">Witness Statement</option>
                          <option value="Chronology of Events">Chronology of Events</option>
                          <option value="Skeleton Argument">Skeleton Argument</option>
                          <option value="Scott Schedule">Scott Schedule</option>
                          <option value="Evidence Bundle Index">Evidence Bundle Index</option>
                          <option value="C100 Application">C100 Application</option>
                          <option value="C7 Response">C7 Response</option>
                          <option value="C8 Confidential Contact Details">C8 Confidential Contact Details</option>
                          <option value="C79 Enforcement Application">C79 Enforcement Application</option>
                          <option value="FL401 Non-Molestation / Occupation Order">FL401 Non-Molestation / Occupation Order</option>
                          <option value="D8 Divorce Petition">D8 Divorce Petition</option>
                          <option value="Financial Statement (Form E)">Financial Statement (Form E)</option>
                          <option value="Consent Order">Consent Order</option>
                          <option value="Parenting Plan">Parenting Plan</option>
                          <option value="Section 7 / CAFCASS Report Response">Section 7 / CAFCASS Report Response</option>
                          <option value="Other Court Document">Other Court Document</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Upload File (.txt or .pdf)</label>
                        <input ref={reviewFileInputRef} type="file" accept=".txt,.pdf" onChange={handleReviewFileChange} className="hidden" />
                        <button
                          type="button"
                          onClick={() => reviewFileInputRef.current?.click()}
                          className="w-full flex items-center justify-center gap-2 border-2 border-dashed border-gray-200 hover:border-gold-400 rounded-xl py-4 text-sm text-gray-500 hover:text-gold-600 transition-colors"
                        >
                          <Icon name="ArrowUpTrayIcon" size={18} className="text-gold-400" />
                          {reviewFile ? <span className="font-semibold text-gray-700">{reviewFile.name}</span> : <span>Click to upload .txt or .pdf</span>}
                        </button>
                        {reviewFile && (
                          <button type="button" onClick={() => { setReviewFile(null); if (reviewFileInputRef.current) reviewFileInputRef.current.value = ''; }} className="mt-1 text-xs text-red-400 hover:text-red-600 flex items-center gap-1">
                            <Icon name="XMarkIcon" size={12} />
                            Remove file
                          </button>
                        )}
                      </div>

                      <button
                        onClick={handleRunReview}
                        disabled={reviewLoading || (!reviewText.trim() && !reviewFile)}
                        className="btn-gold w-full py-3 text-sm disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {reviewLoading ? (
                          <><div className="w-4 h-4 border-2 border-gray-900 border-t-transparent rounded-full animate-spin" />Analysing document…</>
                        ) : (
                          <><Icon name="SparklesIcon" size={16} className="text-navy-900" />Run AI Review</>
                        )}
                      </button>
                    </div>

                    <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5">
                      <p className="text-sm text-gray-500 leading-relaxed">This AI review is provided for guidance only and does not constitute legal advice. CourtCraft Advocate provides McKenzie Friend lay support services only.</p>
                      <button
                        onClick={() => { setReviewFeedback(''); setReviewText(''); setReviewFile(null); prevReviewResponseRef.current = ''; if (reviewFileInputRef.current) reviewFileInputRef.current.value = ''; }}
                        className="mt-3 btn-outline text-xs py-2 px-4 w-full flex items-center justify-center gap-1.5"
                      >
                        <Icon name="ArrowPathIcon" size={13} />
                        Review Another Document
                      </button>
                    </div>
                  </div>

                  <div className="bg-white border border-gray-200 rounded-2xl p-6 flex flex-col" style={{ minHeight: '600px' }}>
                    <div className="flex items-center gap-3 mb-5">
                      <div className="w-9 h-9 rounded-xl bg-gold-gradient flex items-center justify-center">
                        <Icon name="SparklesIcon" size={17} className="text-navy-900" />
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900 text-sm">AI Feedback & Suggestions</p>
                        <p className="text-xs text-gray-500">Powered by Claude • UK Family Law Specialist</p>
                      </div>
                      {(reviewFeedback || (reviewLoading && reviewResponse)) && (
                        <button onClick={() => { setReviewFeedback(''); setReviewText(''); setReviewFile(null); prevReviewResponseRef.current = ''; if (reviewFileInputRef.current) reviewFileInputRef.current.value = ''; }} className="ml-auto btn-outline text-xs py-2 px-3 flex items-center gap-1.5">
                          <Icon name="ArrowPathIcon" size={13} />
                          New Review
                        </button>
                      )}
                    </div>

                    <div className="flex-1 overflow-y-auto">
                      {!reviewFeedback && !reviewLoading && !reviewResponse && (
                        <div className="h-full flex flex-col items-center justify-center text-center py-12 px-6">
                          <div className="w-16 h-16 rounded-2xl bg-gray-100 flex items-center justify-center mb-4">
                            <Icon name="DocumentMagnifyingGlassIcon" size={32} className="text-gray-400" />
                          </div>
                          <p className="font-semibold text-gray-400 text-sm mb-2">No review yet</p>
                          <p className="text-xs text-gray-400 leading-relaxed">Paste your document text or upload a file, then click <strong>Run AI Review</strong> to receive detailed feedback.</p>
                        </div>
                      )}

                      {(reviewLoading || reviewResponse) && !reviewFeedback && (
                        <div className="space-y-3">
                          <div className="flex items-center gap-2 mb-4">
                            <div className="w-2 h-2 rounded-full bg-gold-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                            <div className="w-2 h-2 rounded-full bg-gold-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                            <div className="w-2 h-2 rounded-full bg-gold-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                            <span className="text-xs text-gray-500 ml-1">Analysing your document…</span>
                          </div>
                          {reviewResponse && (
                            <div className="prose prose-sm max-w-none text-gray-700">
                              <ReactMarkdown>{reviewResponse}</ReactMarkdown>
                            </div>
                          )}
                        </div>
                      )}

                      {reviewFeedback && (
                        <div className="prose prose-sm max-w-none text-gray-700 leading-relaxed">
                          <ReactMarkdown>{reviewFeedback}</ReactMarkdown>
                        </div>
                      )}
                    </div>

                    {reviewFeedback && (
                      <div className="mt-5 pt-4 border-t border-gray-100">
                        <p className="text-xs text-gray-400 italic flex items-start gap-1.5">
                          <Icon name="InformationCircleIcon" size={13} className="text-gray-300 flex-shrink-0 mt-0.5" />
                          This AI review is provided for guidance only and does not constitute legal advice.
                        </p>
                        <button onClick={() => { setReviewFeedback(''); setReviewText(''); setReviewFile(null); prevReviewResponseRef.current = ''; if (reviewFileInputRef.current) reviewFileInputRef.current.value = ''; }} className="mt-3 btn-outline text-xs py-2 px-4 w-full flex items-center justify-center gap-1.5">
                          <Icon name="ArrowPathIcon" size={13} />
                          Review Another Document
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ── Build Step ── */}
            {step === 'build' && selectedDoc && (
              <div className="grid lg:grid-cols-5 gap-6">
                <div className="lg:col-span-3 space-y-6">
                  <div className="bg-white border border-gray-200 rounded-2xl p-6">
                    <div className="flex items-center gap-4 mb-6">
                      <div className="w-12 h-12 rounded-2xl bg-gray-100 flex items-center justify-center text-gold-500">
                        <Icon name={selectedDoc.icon as any} size={24} />
                      </div>
                      <div>
                        <h2 className="font-display font-800 text-gray-900 text-lg">{selectedDoc.title}</h2>
                        <p className="text-xs text-gray-500">{selectedDoc.description}</p>
                      </div>
                    </div>

                    <div className="space-y-5">
                      {fields.map((field) => (
                        <div key={field.label} className="w-full">
                          <div className="flex items-center justify-between mb-2 gap-2 flex-wrap">
                            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider">{field.label}</label>
                            {field.type === 'textarea' && (
                              <button
                                type="button"
                                onClick={() => handleAiSend(`Help me write the "${field.label}" section for my ${selectedDoc?.title}. ${formValues[field.label] ? `Current content: "${formValues[field.label]}"` : 'Provide a professional, court-appropriate draft.'}`)}
                                disabled={aiLoading}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all disabled:opacity-40"
                                style={{ background: 'rgba(201,168,76,0.12)', border: '1px solid rgba(201,168,76,0.4)', color: '#c9a84c' }}
                              >
                                <Icon name="SparklesIcon" size={11} className="text-gold-500" />
                                AI Suggest
                              </button>
                            )}
                          </div>
                          {field.type === 'textarea' ? (
                            <textarea rows={field.rows || 4} placeholder={field.placeholder} className="input-light text-sm w-full" value={formValues[field.label] || ''} onChange={(e) => handleFieldChange(field.label, e.target.value)} />
                          ) : (
                            <input type={field.type} placeholder={field.placeholder} className="input-light text-sm w-full min-h-[44px]" value={formValues[field.label] || ''} onChange={(e) => handleFieldChange(field.label, e.target.value)} />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Evidence Upload */}
                  <div className="bg-white border border-gray-200 rounded-2xl p-6">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-9 h-9 rounded-xl bg-gray-100 flex items-center justify-center">
                        <Icon name="PaperClipIcon" size={18} className="text-gold-500" />
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900 text-sm">Evidence &amp; Supporting Documents</p>
                        <p className="text-xs text-gray-500">Attach files to support this court document</p>
                      </div>
                    </div>
                    <FileUpload
                      context="document-builder"
                      contextId={savedDocId || undefined}
                      label="Attach Evidence / Supporting Docs"
                      accept="all"
                      multiple
                      existingFiles={docFiles}
                      onUploaded={(f) => setDocFiles((prev) => [...prev, f])}
                      onDeleted={(id) => setDocFiles((prev) => prev.filter((f) => f.id !== id))}
                    />
                  </div>
                </div>

                <div className="lg:col-span-2 space-y-4">
                  {/* AI Writing Assistant */}
                  <div className="bg-white border border-gray-200 rounded-2xl p-5 flex flex-col" style={{ minHeight: '420px' }}>
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-8 h-8 rounded-xl bg-gold-gradient flex items-center justify-center">
                        <Icon name="SparklesIcon" size={16} className="text-navy-900" />
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900 text-sm">AI Writing Assistant</p>
                        <div className="flex items-center gap-1">
                          <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                          <p className="text-xs text-gray-500">Claude • UK Family Law Trained</p>
                        </div>
                      </div>
                      <div className="ml-auto">
                        <span className="inline-block px-2 py-0.5 bg-gold-500/10 text-gold-600 border border-gold-500/20 rounded text-xs font-semibold" style={{ fontSize: '9px' }}>AI Powered</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 mb-3">
                      {['Suggest opening paragraph', 'Add legal references', 'Check court format', 'Improve my wording'].map((suggestion) => (
                        <button
                          key={suggestion}
                          onClick={() => handleSuggestion(suggestion)}
                          disabled={aiLoading}
                          className="text-xs px-3 py-1.5 rounded-lg bg-gray-50 border border-gray-200 hover:bg-gray-100 text-gray-600 hover:text-gray-900 transition-colors disabled:opacity-40 flex items-center gap-1"
                        >
                          <Icon name="SparklesIcon" size={10} className="text-gold-500" />
                          {suggestion}
                        </button>
                      ))}
                    </div>

                    <div className="flex-1 overflow-y-auto space-y-3 mb-3 pr-1" style={{ maxHeight: '220px' }}>
                      {aiMessages.map((msg, i) => (
                        <div key={i} className={msg.role === 'user' ? 'chat-bubble-user' : 'chat-bubble-ai'}>
                          {msg.role === 'assistant' ? (
                            msg.content === '' && aiLoading ? (
                              <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-gold-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                                <div className="w-2 h-2 rounded-full bg-gold-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                                <div className="w-2 h-2 rounded-full bg-gold-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                              </div>
                            ) : (
                              <div className="prose prose-sm max-w-none text-xs leading-relaxed">
                                <ReactMarkdown>{msg.content === '' && aiResponse ? aiResponse : msg.content}</ReactMarkdown>
                              </div>
                            )
                          ) : (
                            <span className="text-xs">{msg.content}</span>
                          )}
                        </div>
                      ))}
                      <div ref={aiChatEndRef} />
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={aiInput}
                        onChange={(e) => setAiInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleAiSend()}
                        placeholder="Ask for help with this document..."
                        className="input-light text-xs py-2.5 flex-1"
                        disabled={aiLoading}
                      />
                      <button
                        onClick={() => handleAiSend()}
                        disabled={aiLoading || !aiInput.trim()}
                        className="w-9 h-9 rounded-xl bg-gold-gradient flex items-center justify-center flex-shrink-0 disabled:opacity-50"
                      >
                        <Icon name="PaperAirplaneIcon" size={16} className="text-navy-900" />
                      </button>
                    </div>
                  </div>

                  {/* Document Status */}
                  <div className="bg-white border border-gray-200 rounded-2xl p-5">
                    <p className="font-semibold text-gray-900 text-sm mb-3">Document Status</p>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-500">Fields completed</span>
                        <span className="text-xs text-gold-600 font-bold">{Object.keys(formValues).filter((k) => formValues[k]).length}/{fields.length}</span>
                      </div>
                      <div className="progress-bar">
                        <div className="progress-fill" style={{ width: `${(Object.keys(formValues).filter((k) => formValues[k]).length / Math.max(fields.length, 1)) * 100}%` }} />
                      </div>
                      {savedDocId && <p className="text-xs text-green-600 flex items-center gap-1"><Icon name="CloudArrowUpIcon" size={12} />Saved to your account</p>}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── Preview Step ── */}
            {step === 'preview' && selectedDoc && (
              <div className="max-w-3xl mx-auto">
                <div className="flex items-center justify-center gap-2 mb-3 px-4 py-2 bg-gold-50 border border-gold-200 rounded-xl">
                  <Icon name="ShieldCheckIcon" size={14} className="text-gold-600 flex-shrink-0" />
                  <p className="text-xs text-gold-700 font-semibold text-center">
                    Generated by CourtCraft Advocate™ — courtcraftadvocate.com — © {new Date().getFullYear()} CourtCraft Advocate Ltd. All rights reserved.
                  </p>
                </div>
                <div className="bg-white border border-gray-200 rounded-2xl p-8 shadow-sm">
                  <div className="border-b border-gray-200 pb-6 mb-6">
                    <h2 className="font-display font-800 text-2xl text-gray-900 mb-1">{selectedDoc.title}</h2>
                    <p className="text-sm text-gray-500">Generated by CourtCraft Advocate™ — {formatDateObjLong(new Date())}</p>
                  </div>
                  <div className="space-y-6">
                    {fields.map((field) =>
                      formValues[field.label] ? (
                        <div key={field.label}>
                          <h3 className="font-display font-700 text-gold-600 text-sm mb-2 uppercase tracking-wider">{field.label}</h3>
                          <p className="text-sm text-gray-900 leading-relaxed whitespace-pre-wrap">{formValues[field.label]}</p>
                        </div>
                      ) : null
                    )}
                  </div>
                  <div className="border-t border-gray-200 pt-6 mt-6 space-y-3">
                    <p className="text-xs text-gray-400 italic">
                      This document was prepared with the assistance of CourtCraft Advocate. CourtCraft Advocate provides McKenzie Friend lay support services only, not regulated legal advice.
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <div className="flex-1 h-px bg-gold-200" />
                      <p className="text-xs text-gold-600 font-semibold whitespace-nowrap">
                        © {new Date().getFullYear()} CourtCraft Advocate™ Ltd. — courtcraftadvocate.com — Prepare. Represent. Prevail.™
                      </p>
                      <div className="flex-1 h-px bg-gold-200" />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}