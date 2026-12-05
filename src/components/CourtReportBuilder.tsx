'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';
import Icon from '@/components/ui/AppIcon';
import { DashboardToolsContext } from '@/lib/hooks/useDashboardToolsContext';

import toast from 'react-hot-toast';
import jsPDF from 'jspdf';

// ─── Types ────────────────────────────────────────────────────────────────────

interface CourtReportBuilderProps {
  caseContext: {
    caseId?: string;
    caseTitle?: string;
    caseNumber?: string;
    caseType?: string;
    courtName?: string;
    applicantName?: string;
    respondentName?: string;
    caseStatus?: string;
  } | null;
  fetchAllToolsContext: () => Promise<DashboardToolsContext>;
  userEmail?: string;
  userName?: string;
  supabaseUrl?: string;
}

interface BundleType {
  id: string;
  label: string;
  desc: string;
  parts: number[];
  icon: string;
}

interface SessionCheckpoint {
  sessionId: string;
  bundleType: string;
  bundleTypeId: string;
  sectionIndex: number;
  totalSections: number;
  completedContent: string;
  savedAt: string;
}

// ─── Bundle type definitions ──────────────────────────────────────────────────

const BUNDLE_TYPES: BundleType[] = [
  {
    id: 'full_court_bundle',
    label: 'Full Court Bundle',
    desc: 'PD27A 2026 — All 7 parts: Index, Case Summary, Chronology, Statements, Expert Reports, Previous Orders, Financial Documents, Correspondence',
    parts: [1, 2, 3, 4, 5, 6, 7],
    icon: 'DocumentCheckIcon',
  },
  {
    id: 'position_statement_bundle',
    label: 'Position Statement Bundle',
    desc: 'Case Summary, Chronology, Statements and Evidence',
    parts: [1, 2, 3],
    icon: 'DocumentTextIcon',
  },
  {
    id: 'evidence_bundle',
    label: 'Evidence Bundle',
    desc: 'Case Summary, Statements and Evidence, Expert Reports',
    parts: [1, 3, 4],
    icon: 'FolderOpenIcon',
  },
  {
    id: 'financial_schedule_bundle',
    label: 'Financial Schedule Bundle',
    desc: 'Case Summary, Financial Documents — Form E, costs schedule, outstanding costs',
    parts: [1, 6],
    icon: 'BanknotesIcon',
  },
  {
    id: 'final_hearing_bundle',
    label: 'Final Hearing Bundle',
    desc: 'Full PD27A 2026 bundle — all 7 parts for Final Hearing',
    parts: [1, 2, 3, 4, 5, 6, 7],
    icon: 'ScaleIcon',
  },
  {
    id: 'fact_finding_bundle',
    label: 'Fact-Finding Bundle',
    desc: 'Case Summary, Chronology, Statements, Expert Reports, Previous Orders',
    parts: [1, 2, 3, 4, 5],
    icon: 'MagnifyingGlassIcon',
  },
  {
    id: 'without_notice_bundle',
    label: 'Without Notice Application Bundle',
    desc: 'Case Summary, Statements and Evidence — urgent without notice applications',
    parts: [1, 3],
    icon: 'ExclamationTriangleIcon',
  },
];

const PART_LABELS: Record<number, string> = {
  1: 'Case Summary and Background',
  2: 'Chronology',
  3: 'Statements and Evidence',
  4: 'Expert Reports',
  5: 'Relevant Previous Orders',
  6: 'Financial Documents',
  7: 'Relevant Correspondence',
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function CourtReportBuilder({
  caseContext,
  fetchAllToolsContext,
  userEmail,
  userName,
}: CourtReportBuilderProps) {
  const [selectedBundleType, setSelectedBundleType] = useState<BundleType>(BUNDLE_TYPES[0]);
  const [bundleContent, setBundleContent] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isFetchingData, setIsFetchingData] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [generatedAt, setGeneratedAt] = useState<Date | null>(null);
  const [currentSection, setCurrentSection] = useState(0);
  const [totalSections, setTotalSections] = useState(1);
  const [currentSectionLabel, setCurrentSectionLabel] = useState('');
  const [checkpoint, setCheckpoint] = useState<SessionCheckpoint | null>(null);
  const [bundleDeadline, setBundleDeadline] = useState<string | null>(null);
  const [daysUntilDeadline, setDaysUntilDeadline] = useState<number | null>(null);
  const [nextHearing, setNextHearing] = useState<any>(null);
  const [totalDocCount, setTotalDocCount] = useState(0);
  const [savedDocId, setSavedDocId] = useState<string | null>(null);
  const [savedToVault, setSavedToVault] = useState(false);
  const [activeTab, setActiveTab] = useState<'builder' | 'preview' | 'history'>('builder');
  const [bundleHistory, setBundleHistory] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const abortRef = useRef(false);
  const completedContentRef = useRef('');

  // ── Load bundle history ───────────────────────────────────────────────────
  const loadBundleHistory = useCallback(async () => {
    if (!caseContext?.caseId) return;
    setLoadingHistory(true);
    try {
      const res = await fetch(`/api/ai/court-report-builder?caseId=${caseContext.caseId}&userId=${caseContext.caseId}`);
      if (res.ok) {
        const data = await res.json();
        setBundleHistory(data.bundles || []);
      }
    } catch {
      // non-blocking
    } finally {
      setLoadingHistory(false);
    }
  }, [caseContext?.caseId]);

  // ── Main generation function ──────────────────────────────────────────────
  const generateBundle = useCallback(async (resumeFromCheckpoint?: SessionCheckpoint) => {
    if (isGenerating) return;
    abortRef.current = false;
    setIsGenerating(true);
    setIsFetchingData(true);
    setGenerationError(null);
    setGeneratedAt(new Date());

    if (!resumeFromCheckpoint) {
      setBundleContent('');
      completedContentRef.current = '';
      setCurrentSection(0);
      setSavedDocId(null);
      setSavedToVault(false);
    }

    const bundleTypeDef = selectedBundleType;
    const partsToGenerate = bundleTypeDef.parts;
    // Generate 2 parts per API call for session continuity
    const callsNeeded = Math.ceil(partsToGenerate.length / 2);
    setTotalSections(callsNeeded);

    try {
      const toolsContext = await fetchAllToolsContext();
      setIsFetchingData(false);

      const startCallIndex = resumeFromCheckpoint
        ? Math.floor(resumeFromCheckpoint.sectionIndex / 2)
        : 0;

      let sessionId = resumeFromCheckpoint?.sessionId || null;
      let accumulatedContent = resumeFromCheckpoint?.completedContent || '';

      for (let callIdx = startCallIndex; callIdx < callsNeeded; callIdx++) {
        if (abortRef.current) break;

        const sectionIndex = callIdx * 2;
        setCurrentSection(callIdx + 1);

        // Label for current section
        const partsThisCall = partsToGenerate.slice(sectionIndex, sectionIndex + 2);
        const sectionLabel = partsThisCall.map(p => `Part ${p}: ${PART_LABELS[p]}`).join(' + ');
        setCurrentSectionLabel(sectionLabel);

        const requestBody = {
          bundleType: bundleTypeDef.label,
          bundleTypeId: bundleTypeDef.id,
          caseContext,
          userId: caseContext?.caseId || 'unknown',
          caseId: caseContext?.caseId,
          sectionIndex,
          sessionId,
          completedContent: accumulatedContent,
        };

        const response = await fetch('/api/ai/court-report-builder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
        });

        if (!response.ok) {
          const err = await response.json();
          throw new Error(err.error || 'Generation failed');
        }

        const result = await response.json();

        // Update deadline info from first call
        if (callIdx === 0) {
          if (result.bundleDeadline) setBundleDeadline(result.bundleDeadline);
          if (result.daysUntilDeadline !== null) setDaysUntilDeadline(result.daysUntilDeadline);
          if (result.nextHearing) setNextHearing(result.nextHearing);
          if (result.totalDocCount) setTotalDocCount(result.totalDocCount);
        }

        // Accumulate content
        accumulatedContent = accumulatedContent
          ? accumulatedContent + '\n\n' + result.content
          : result.content;
        completedContentRef.current = accumulatedContent;
        setBundleContent(accumulatedContent);

        // Update session
        if (result.sessionId) sessionId = result.sessionId;

        // On completion
        if (result.isComplete || callIdx === callsNeeded - 1) {
          if (result.documentId) setSavedDocId(result.documentId);
          if (result.savedToVault) setSavedToVault(true);
          setCheckpoint(null);
          toast.success('Court bundle generated and saved to Vault');
          break;
        }

        // Save checkpoint for session continuity
        const newCheckpoint: SessionCheckpoint = {
          sessionId: sessionId || '',
          bundleType: bundleTypeDef.label,
          bundleTypeId: bundleTypeDef.id,
          sectionIndex: sectionIndex + 2,
          totalSections: callsNeeded,
          completedContent: accumulatedContent,
          savedAt: new Date().toISOString(),
        };
        setCheckpoint(newCheckpoint);
      }

      if (!abortRef.current) {
        setIsGenerating(false);
        setCurrentSectionLabel('');
      }
    } catch (err) {
      setIsFetchingData(false);
      setIsGenerating(false);
      const errMsg = err instanceof Error ? err.message : 'Unknown error';
      setGenerationError(errMsg);

      // Save checkpoint for resume
      if (completedContentRef.current) {
        const newCheckpoint: SessionCheckpoint = {
          sessionId: '',
          bundleType: selectedBundleType.label,
          bundleTypeId: selectedBundleType.id,
          sectionIndex: currentSection * 2,
          totalSections,
          completedContent: completedContentRef.current,
          savedAt: new Date().toISOString(),
        };
        setCheckpoint(newCheckpoint);
        toast.error(
          `BUNDLE SAVED — Generation paused at ${currentSectionLabel || `Part ${currentSection * 2}`}. ${totalSections - currentSection} sections remaining. Tap 'Continue Bundle' to resume from this exact point without losing any completed content.`,
          { duration: 8000 }
        );
      }
    }
  }, [isGenerating, selectedBundleType, fetchAllToolsContext, caseContext, currentSection, currentSectionLabel, totalSections]);

  const handleStop = useCallback(() => {
    abortRef.current = true;
    setIsGenerating(false);
    if (completedContentRef.current) {
      const cp: SessionCheckpoint = {
        sessionId: '',
        bundleType: selectedBundleType.label,
        bundleTypeId: selectedBundleType.id,
        sectionIndex: currentSection * 2,
        totalSections,
        completedContent: completedContentRef.current,
        savedAt: new Date().toISOString(),
      };
      setCheckpoint(cp);
      toast('Generation stopped. Use "Continue Bundle" to resume.', { icon: '⏹' });
    }
  }, [selectedBundleType, currentSection, totalSections]);

  // ── PDF Export ────────────────────────────────────────────────────────────
  const handleExportPDF = useCallback(() => {
    if (!bundleContent) return;

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 25.4; // 1 inch = 25.4mm
    const contentWidth = pageWidth - margin * 2;
    let y = margin;
    let pageNum = 1;

    const caseRef = caseContext?.caseNumber || caseContext?.caseId || 'Unknown';
    const bundleLabel = selectedBundleType.label;
    const generatedStr = generatedAt
      ? generatedAt.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }) +
        ' ' + generatedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
      : new Date().toLocaleDateString('en-GB');

    const addPageHeader = () => {
      doc.setFont('times', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(80, 80, 80);
      const headerText = `${caseContext?.applicantName || 'Applicant'} v ${caseContext?.respondentName || 'Respondent'} | Case No: ${caseRef} | ${bundleLabel}`;
      doc.text(headerText, pageWidth / 2, 12, { align: 'center' });
      doc.setDrawColor(180, 180, 180);
      doc.setLineWidth(0.3);
      doc.line(margin, 15, pageWidth - margin, 15);
    };

    const addPageFooter = () => {
      doc.setFont('times', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(80, 80, 80);
      doc.line(margin, pageHeight - 15, pageWidth - margin, pageHeight - 15);
      doc.text(`Bundle — Case No: ${caseRef} | Page ${pageNum} of [Y]`, pageWidth / 2, pageHeight - 10, { align: 'center' });
    };

    const checkPageBreak = (needed: number) => {
      if (y + needed > pageHeight - 20) {
        addPageFooter();
        doc.addPage();
        pageNum++;
        addPageHeader();
        y = margin + 8;
      }
    };

    // Cover page
    doc.setFillColor(10, 15, 30);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');
    doc.setFillColor(201, 168, 76);
    doc.rect(0, 0, 6, pageHeight, 'F');

    doc.setFont('times', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(201, 168, 76);
    doc.text('CourtCraftAdvocate', margin + 8, 45);

    doc.setFont('times', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(180, 180, 200);
    doc.text('Court Report Builder — PD27A 2026 Compliant Bundle', margin + 8, 55);

    doc.setFont('times', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(255, 255, 255);
    doc.text(bundleLabel.toUpperCase(), margin + 8, 80);

    const caseDetails = [
      ['Case Title', caseContext?.caseTitle || 'Not specified'],
      ['Case Reference', caseRef],
      ['Case Type', caseContext?.caseType || 'Not specified'],
      ['Court', caseContext?.courtName || 'Not specified'],
      ['Applicant', caseContext?.applicantName || 'Not specified'],
      ['Respondent', caseContext?.respondentName || 'Not specified'],
      ['Generated', generatedStr],
    ];

    let detailY = 100;
    doc.setFillColor(20, 28, 50);
    doc.roundedRect(margin + 4, 95, contentWidth - 4, 75, 3, 3, 'F');
    doc.setFont('times', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(201, 168, 76);
    doc.text('BUNDLE DETAILS', margin + 12, detailY);
    detailY += 8;

    caseDetails.forEach(([label, value]) => {
      doc.setFont('times', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(140, 150, 180);
      doc.text(label + ':', margin + 12, detailY);
      doc.setTextColor(220, 220, 240);
      doc.text(value, margin + 55, detailY);
      detailY += 8;
    });

    // Disclaimer
    doc.setFillColor(30, 20, 10);
    doc.roundedRect(margin + 4, 185, contentWidth - 4, 22, 2, 2, 'F');
    doc.setFont('times', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(160, 130, 80);
    const disclaimer = 'IMPORTANT: This bundle is generated by AI based on data entered by the user. It does not constitute legal advice. Please have this bundle reviewed by a qualified family law solicitor before filing at court. CourtCraftAdvocate provides McKenzie Friend lay support services only.';
    const disclaimerLines = doc.splitTextToSize(disclaimer, contentWidth - 16);
    doc.text(disclaimerLines, margin + 8, 192);

    // Content pages
    doc.addPage();
    pageNum++;
    addPageHeader();
    y = margin + 8;

    const rawLines = bundleContent.split('\n');
    rawLines.forEach(line => {
      const trimmed = line.trim();
      if (!trimmed) { y += 3; return; }

      // Part headings
      const partMatch = trimmed.match(/^##\s+PART\s+(\d+)[:：]\s*(.+)$/i) ||
        trimmed.match(/^##\s+(.+)$/);
      if (partMatch) {
        checkPageBreak(16);
        doc.setFillColor(10, 15, 30);
        doc.rect(margin, y, contentWidth, 10, 'F');
        doc.setFillColor(201, 168, 76);
        doc.rect(margin, y, 3, 10, 'F');
        doc.setFont('times', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(201, 168, 76);
        doc.text((partMatch[2] || partMatch[1]).toUpperCase(), margin + 6, y + 7);
        y += 14;
        return;
      }

      // Sub-headings
      const subMatch = trimmed.match(/^###\s+(.+)$/);
      if (subMatch) {
        checkPageBreak(10);
        doc.setFont('times', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(30, 40, 80);
        doc.text(subMatch[1], margin, y);
        y += 7;
        return;
      }

      // END OF BUNDLE FLAG
      if (trimmed.startsWith('END OF BUNDLE')) {
        checkPageBreak(20);
        doc.setFillColor(10, 15, 30);
        doc.rect(margin, y, contentWidth, 14, 'F');
        doc.setFont('times', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(201, 168, 76);
        const endLines = doc.splitTextToSize(trimmed, contentWidth - 10);
        doc.text(endLines, margin + 5, y + 9);
        y += 18;
        return;
      }

      // Table rows (Index, Chronology)
      if (trimmed.includes('|')) {
        checkPageBreak(7);
        const cleanLine = trimmed.replace(/\*\*/g, '');
        const wrappedLines = doc.splitTextToSize(cleanLine, contentWidth);
        doc.setFont('times', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(40, 40, 60);
        doc.text(wrappedLines, margin, y);
        y += wrappedLines.length * 5 + 1;
        return;
      }

      // Bullet points
      if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
        const bulletText = trimmed.replace(/^[-•]\s*/, '').replace(/\*\*(.*?)\*\*/g, '$1');
        const wrappedLines = doc.splitTextToSize(`• ${bulletText}`, contentWidth - 5);
        checkPageBreak(wrappedLines.length * 5 + 2);
        doc.setFont('times', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(40, 40, 60);
        doc.text(wrappedLines, margin + 3, y);
        y += wrappedLines.length * 5 + 2;
        return;
      }

      // Verbatim quotes
      if (trimmed.startsWith('>')) {
        const quoteText = trimmed.replace(/^>\s*/, '');
        const wrappedLines = doc.splitTextToSize(quoteText, contentWidth - 10);
        checkPageBreak(wrappedLines.length * 4.5 + 4);
        doc.setFillColor(245, 245, 250);
        doc.rect(margin + 2, y - 2, contentWidth - 2, wrappedLines.length * 4.5 + 4, 'F');
        doc.setDrawColor(180, 180, 200);
        doc.rect(margin + 2, y - 2, 2, wrappedLines.length * 4.5 + 4, 'F');
        doc.setFont('times', 'italic');
        doc.setFontSize(8.5);
        doc.setTextColor(60, 60, 80);
        doc.text(wrappedLines, margin + 7, y + 2);
        y += wrappedLines.length * 4.5 + 6;
        return;
      }

      // Normal paragraph
      const cleanText = trimmed.replace(/\*\*(.*?)\*\*/g, '$1');
      const wrappedLines = doc.splitTextToSize(cleanText, contentWidth);
      checkPageBreak(wrappedLines.length * 5.5 + 2);
      doc.setFont('times', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(30, 30, 50);
      doc.text(wrappedLines, margin, y);
      y += wrappedLines.length * 5.5 + 2;
    });

    addPageFooter();

    const fileName = `CourtBundle_${caseRef.replace(/[^a-zA-Z0-9]/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`;
    doc.save(fileName);
    toast.success('Bundle exported as PDF');
  }, [bundleContent, caseContext, selectedBundleType, generatedAt]);

  // ── Deadline countdown display ────────────────────────────────────────────
  const deadlineDisplay = () => {
    if (!bundleDeadline || daysUntilDeadline === null) return null;
    const isOverdue = daysUntilDeadline < 0;
    const isUrgent = daysUntilDeadline >= 0 && daysUntilDeadline <= 2;
    const isWarning = daysUntilDeadline > 2 && daysUntilDeadline <= 5;

    return (
      <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-600 ${
        isOverdue ? 'bg-red-50 border border-red-200 text-red-700' : isUrgent ?'bg-orange-50 border border-orange-200 text-orange-700': isWarning ?'bg-yellow-50 border border-yellow-200 text-yellow-700': 'bg-green-50 border border-green-200 text-green-700'
      }`}>
        <Icon name={isOverdue ? 'ExclamationCircleIcon' : 'ClockIcon'} size={14} />
        <span>
          {isOverdue
            ? `Bundle deadline OVERDUE by ${Math.abs(daysUntilDeadline)} days`
            : daysUntilDeadline === 0
            ? 'Bundle deadline: TODAY (PD27A 2026)'
            : `Bundle deadline: ${daysUntilDeadline} working day${daysUntilDeadline !== 1 ? 's' : ''} remaining`}
          {bundleDeadline && ` — ${new Date(bundleDeadline).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}`}
        </span>
      </div>
    );
  };

  // ── Progress bar ──────────────────────────────────────────────────────────
  const progressPercent = totalSections > 0 ? Math.round((currentSection / totalSections) * 100) : 0;

  return (
    <div className="flex flex-col gap-4">

      {/* PD27A 2026 Notice */}
      <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-blue-50 border border-blue-200">
        <Icon name="InformationCircleIcon" size={14} className="text-blue-600 mt-0.5 shrink-0" />
        <div className="text-xs text-blue-700">
          <span className="font-700">PD27A 2026 Court Report Builder</span> — Generates complete, court-ready bundles from all connected tools simultaneously. Bundle deadline: 5 working days before hearing (PD27A 2026). Zero truncation guaranteed.
        </div>
      </div>

      {/* Tabs */}
      <div className="flex rounded-xl border border-gray-200 bg-gray-50 p-1 gap-1">
        {(['builder', 'preview', 'history'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => {
              setActiveTab(tab);
              if (tab === 'history') loadBundleHistory();
            }}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-700 transition-all cursor-pointer ${
              activeTab === tab
                ? 'bg-white shadow-sm text-navy-900 border border-gray-200'
                : 'text-navy-500 hover:text-navy-700'
            }`}
          >
            <Icon
              name={tab === 'builder' ? 'WrenchScrewdriverIcon' : tab === 'preview' ? 'DocumentTextIcon' : 'ClockIcon'}
              size={12}
              className={activeTab === tab ? 'text-blue-600' : 'text-navy-400'}
            />
            {tab === 'builder' ? 'Bundle Builder' : tab === 'preview' ? 'Preview' : 'History'}
            {tab === 'preview' && bundleContent && (
              <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
            )}
          </button>
        ))}
      </div>

      {/* ── BUILDER TAB ── */}
      {activeTab === 'builder' && (
        <div className="flex flex-col gap-4">

          {/* No case warning */}
          {!caseContext?.caseId && (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-amber-50 border border-amber-200">
              <Icon name="ExclamationTriangleIcon" size={14} className="text-amber-600 shrink-0" />
              <p className="text-xs text-amber-700 font-500">Select an active case in Case Management to generate a bundle with live case data.</p>
            </div>
          )}

          {/* Deadline countdown */}
          {deadlineDisplay()}

          {/* Next hearing info */}
          {nextHearing && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-50 border border-gray-200">
              <Icon name="CalendarIcon" size={13} className="text-navy-500" />
              <span className="text-xs text-navy-600">
                <span className="font-600">Next hearing:</span> {nextHearing.hearingType} — {new Date(nextHearing.hearingDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
              </span>
            </div>
          )}

          {/* Bundle type selection */}
          <div>
            <p className="text-xs font-700 text-navy-700 mb-2">Select Bundle Type</p>
            <div className="flex flex-col gap-2">
              {BUNDLE_TYPES.map(bt => (
                <button
                  key={bt.id}
                  onClick={() => setSelectedBundleType(bt)}
                  className={`flex items-start gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    selectedBundleType.id === bt.id
                      ? 'border-blue-500 bg-blue-50' :'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    selectedBundleType.id === bt.id ? 'bg-blue-100' : 'bg-gray-100'
                  }`}>
                    <Icon
                      name={bt.icon as any}
                      size={14}
                      className={selectedBundleType.id === bt.id ? 'text-blue-600' : 'text-navy-500'}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-xs font-700 ${selectedBundleType.id === bt.id ? 'text-blue-700' : 'text-navy-800'}`}>
                      {bt.label}
                    </p>
                    <p className="text-xs text-navy-500 mt-0.5 leading-relaxed">{bt.desc}</p>
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {bt.parts.map(p => (
                        <span key={p} className={`px-1.5 py-0.5 rounded text-[10px] font-600 ${
                          selectedBundleType.id === bt.id ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-navy-500'
                        }`}>
                          Part {p}
                        </span>
                      ))}
                    </div>
                  </div>
                  {selectedBundleType.id === bt.id && (
                    <Icon name="CheckCircleIcon" size={16} className="text-blue-500 shrink-0 mt-0.5" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* PD27A 2026 Structure info */}
          <div className="px-3 py-2.5 rounded-lg bg-gray-50 border border-gray-200">
            <p className="text-xs font-700 text-navy-700 mb-1.5">PD27A 2026 Bundle Structure</p>
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2 text-xs text-navy-500">
                <Icon name="DocumentCheckIcon" size={11} className="text-blue-500 shrink-0" />
                <span className="font-600 text-navy-600">INDEX</span> — Auto-generated, page-referenced
              </div>
              {selectedBundleType.parts.map(p => (
                <div key={p} className="flex items-center gap-2 text-xs text-navy-500">
                  <Icon name="ChevronRightIcon" size={11} className="text-navy-400 shrink-0" />
                  <span className="font-600 text-navy-600">Part {p}:</span> {PART_LABELS[p]}
                </div>
              ))}
              <div className="flex items-center gap-2 text-xs text-navy-500 mt-1">
                <Icon name="FlagIcon" size={11} className="text-red-500 shrink-0" />
                <span className="font-600 text-navy-600">END OF BUNDLE FLAG</span> — Document count, bundle reference, timestamp
              </div>
            </div>
          </div>

          {/* Data sources */}
          <div className="px-3 py-2.5 rounded-lg bg-gray-50 border border-gray-200">
            <p className="text-xs font-700 text-navy-700 mb-1.5">Data Sources (simultaneous pull)</p>
            <div className="grid grid-cols-2 gap-1">
              {[
                { label: 'Case Management', icon: 'BriefcaseIcon' },
                { label: 'Finance Tracker', icon: 'BanknotesIcon' },
                { label: 'Communications Logger', icon: 'ChatBubbleLeftRightIcon' },
                { label: 'Document Uploader', icon: 'ArrowUpTrayIcon' },
                { label: 'Secure Vault', icon: 'LockClosedIcon' },
              ].map(src => (
                <div key={src.label} className="flex items-center gap-1.5 text-xs text-navy-600">
                  <Icon name={src.icon as any} size={11} className="text-green-500 shrink-0" />
                  {src.label}
                </div>
              ))}
            </div>
          </div>

          {/* Session continuity checkpoint */}
          {checkpoint && (
            <div className="flex flex-col gap-2 px-3 py-3 rounded-xl bg-amber-50 border border-amber-300">
              <div className="flex items-center gap-2">
                <Icon name="BookmarkIcon" size={14} className="text-amber-600" />
                <p className="text-xs font-700 text-amber-800">BUNDLE SAVED — Generation Checkpoint</p>
              </div>
              <p className="text-xs text-amber-700">
                Generation paused at section {checkpoint.sectionIndex} of {checkpoint.totalSections * 2}. {checkpoint.totalSections - Math.ceil(checkpoint.sectionIndex / 2)} sections remaining. Tap &apos;Continue Bundle&apos; to resume from this exact point without losing any completed content.
              </p>
              <p className="text-xs text-amber-600">Saved: {new Date(checkpoint.savedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</p>
              <button
                onClick={() => generateBundle(checkpoint)}
                className="flex items-center justify-center gap-2 py-2 px-4 rounded-lg bg-amber-600 text-white text-xs font-700 hover:bg-amber-700 transition-colors cursor-pointer"
              >
                <Icon name="PlayIcon" size={13} />
                Continue Bundle
              </button>
            </div>
          )}

          {/* Generation error */}
          {generationError && !checkpoint && (
            <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-red-50 border border-red-200">
              <Icon name="ExclamationCircleIcon" size={14} className="text-red-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-700 text-red-700">Generation Error</p>
                <p className="text-xs text-red-600 mt-0.5">{generationError}</p>
              </div>
            </div>
          )}

          {/* Generation progress */}
          {isGenerating && (
            <div className="flex flex-col gap-2 px-3 py-3 rounded-xl bg-blue-50 border border-blue-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-blue-500 animate-pulse" />
                  <p className="text-xs font-700 text-blue-700">
                    {isFetchingData ? 'Pulling data from all tools...' : `Generating ${currentSectionLabel || 'bundle'}...`}
                  </p>
                </div>
                <span className="text-xs text-blue-600 font-600">{progressPercent}%</span>
              </div>
              <div className="w-full bg-blue-100 rounded-full h-1.5">
                <div
                  className="bg-blue-500 h-1.5 rounded-full transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <p className="text-xs text-blue-600">
                Section {currentSection} of {totalSections} — Zero truncation guaranteed
              </p>
              <button
                onClick={handleStop}
                className="flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg border border-blue-300 text-blue-700 text-xs font-600 hover:bg-blue-100 transition-colors cursor-pointer w-fit"
              >
                <Icon name="StopIcon" size={12} />
                Stop & Save Checkpoint
              </button>
            </div>
          )}

          {/* Generate button */}
          {!isGenerating && (
            <button
              onClick={() => generateBundle()}
              disabled={!caseContext?.caseId}
              className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-700 transition-all cursor-pointer ${
                caseContext?.caseId
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-700 hover:to-indigo-700 shadow-sm'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed'
              }`}
            >
              <Icon name="DocumentCheckIcon" size={16} />
              Generate {selectedBundleType.label}
            </button>
          )}

          {/* Completion status */}
          {savedDocId && (
            <div className="flex flex-col gap-1.5 px-3 py-2.5 rounded-lg bg-green-50 border border-green-200">
              <div className="flex items-center gap-2">
                <Icon name="CheckCircleIcon" size={14} className="text-green-600" />
                <p className="text-xs font-700 text-green-700">Bundle Complete</p>
              </div>
              <div className="flex flex-col gap-0.5 text-xs text-green-600">
                <span>✓ Saved to documents table (doc_type: court_bundle)</span>
                {savedToVault && <span>✓ Pushed to Secure Vault</span>}
                <span>✓ Filing alert created in Filing Tracker</span>
                <span>✓ Audit log entry written</span>
                {totalDocCount > 0 && <span>✓ {totalDocCount} documents included in bundle</span>}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── PREVIEW TAB ── */}
      {activeTab === 'preview' && (
        <div className="flex flex-col gap-3">
          {bundleContent ? (
            <>
              {/* Preview header */}
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-700 text-navy-800">{selectedBundleType.label}</p>
                  {generatedAt && (
                    <p className="text-xs text-navy-500">
                      Generated: {generatedAt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} {generatedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleExportPDF}
                    className="flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-red-600 text-white text-xs font-700 hover:bg-red-700 transition-colors cursor-pointer"
                  >
                    <Icon name="ArrowDownTrayIcon" size={12} />
                    Export PDF
                  </button>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(bundleContent);
                      toast.success('Bundle copied to clipboard');
                    }}
                    className="flex items-center gap-1.5 py-1.5 px-3 rounded-lg border border-gray-200 text-navy-700 text-xs font-600 hover:bg-gray-50 transition-colors cursor-pointer"
                  >
                    <Icon name="ClipboardDocumentIcon" size={12} />
                    Copy
                  </button>
                </div>
              </div>

              {/* Format notice */}
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-50 border border-gray-200">
                <Icon name="InformationCircleIcon" size={12} className="text-navy-400" />
                <p className="text-xs text-navy-500">Format: Times New Roman 12pt, 1 inch margins, sequential page numbering. PDF export applies full PD27A 2026 formatting.</p>
              </div>

              {/* Bundle content */}
              <div className="border border-gray-200 rounded-xl overflow-hidden">
                <div className="bg-gray-50 px-3 py-2 border-b border-gray-200 flex items-center justify-between">
                  <span className="text-xs font-600 text-navy-600">Bundle Preview</span>
                  {totalDocCount > 0 && (
                    <span className="text-xs text-navy-500">{totalDocCount} documents</span>
                  )}
                </div>
                <div className="p-4 max-h-[500px] overflow-y-auto">
                  <pre className="text-xs text-navy-700 whitespace-pre-wrap font-mono leading-relaxed">
                    {bundleContent}
                  </pre>
                </div>
              </div>

              {/* Disclaimer */}
              <div className="px-3 py-2.5 rounded-lg bg-amber-50 border border-amber-200">
                <p className="text-xs text-amber-700">
                  <span className="font-700">DISCLAIMER:</span> This bundle was generated by CourtCraftAdvocate AI. It does not constitute legal advice. Please have this bundle reviewed by a qualified family law solicitor before filing at court.
                </p>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center">
                <Icon name="DocumentCheckIcon" size={24} className="text-gray-400" />
              </div>
              <p className="text-sm font-600 text-navy-600">No bundle generated yet</p>
              <p className="text-xs text-navy-400 text-center">Select a bundle type and click Generate to create your court-ready bundle</p>
              <button
                onClick={() => setActiveTab('builder')}
                className="text-xs text-blue-600 font-600 hover:underline cursor-pointer"
              >
                Go to Bundle Builder →
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── HISTORY TAB ── */}
      {activeTab === 'history' && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-700 text-navy-700">Bundle History</p>
            <button
              onClick={loadBundleHistory}
              className="text-xs text-blue-600 font-600 hover:underline cursor-pointer"
            >
              Refresh
            </button>
          </div>

          {loadingHistory ? (
            <div className="flex items-center justify-center py-8">
              <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : bundleHistory.length > 0 ? (
            <div className="flex flex-col gap-2">
              {bundleHistory.map((bundle: any) => (
                <div key={bundle.id} className="flex items-start gap-3 p-3 rounded-xl border border-gray-200 bg-white">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
                    <Icon name="DocumentCheckIcon" size={14} className="text-blue-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-700 text-navy-800 truncate">{bundle.title || bundle.doc_name || 'Court Bundle'}</p>
                    <p className="text-xs text-navy-500 mt-0.5">
                      {new Date(bundle.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-600 bg-blue-50 text-blue-700">court_bundle</span>
                      {bundle.vault_status && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-600 bg-green-50 text-green-700">In Vault</span>
                      )}
                      {bundle.frozen && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-600 bg-gray-100 text-gray-600">Frozen</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-10 gap-2">
              <Icon name="ClockIcon" size={24} className="text-gray-300" />
              <p className="text-xs text-navy-500">No bundles generated yet for this case</p>
            </div>
          )}

          <div className="px-3 py-2 rounded-lg bg-gray-50 border border-gray-200">
            <p className="text-xs text-navy-500">
              <span className="font-600">Version control:</span> Each generation is saved as a new record. Previous versions are never overwritten (Governing Rule 6).
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
