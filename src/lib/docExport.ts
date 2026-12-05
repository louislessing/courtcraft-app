// ─────────────────────────────────────────────────────────────────────────────
// Shared document export helpers used by every tool that generates a document
// or report. Provides the three standard capabilities a generated document must
// support: Export as PDF, Save (download to a location of the user's choosing)
// and Copy to clipboard.
// ─────────────────────────────────────────────────────────────────────────────

import jsPDF from 'jspdf';

/** Strip the lightweight markdown the AI tools emit so copied/exported text reads cleanly. */
export function stripMarkdown(text: string): string {
  return (text || '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/(^|[^*])\*([^*]+)\*/g, '$1$2')
    .replace(/^\s*[-*]\s+/gm, '• ')
    .replace(/`{1,3}/g, '')
    .trim();
}

/** Copy plain text to the clipboard. Returns true on success. */
export async function copyToClipboard(text: string): Promise<boolean> {
  const value = text || '';
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // fall through to the legacy path
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = value;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function safeFileName(name: string): string {
  return (name || 'document').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'document';
}

export interface PdfExportOptions {
  /** Optional centred title rendered in bold at the top of the first page. */
  title?: string;
  /** Optional centred sub-heading lines (case number, court, prepared-by line, etc.). */
  subheadings?: string[];
}

/**
 * Render plain/markdown text to a paginated, court-formatted A4 PDF
 * (Times New Roman 12pt, 1 inch margins, sequential page numbering) and trigger
 * a download. The browser download gives the user the standard OS save dialog so
 * they can save it to any location.
 */
export function exportTextToPDF(text: string, fileName: string, opts: PdfExportOptions = {}): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 25.4; // 1 inch
  const contentWidth = pageWidth - margin * 2;
  const lineHeight = 6;
  let y = margin;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - margin - 8) {
      doc.addPage();
      y = margin;
    }
  };

  if (opts.title) {
    doc.setFont('times', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(0, 0, 0);
    const titleLines = doc.splitTextToSize(opts.title, contentWidth);
    doc.text(titleLines, pageWidth / 2, y, { align: 'center' });
    y += titleLines.length * 7 + 2;
  }

  if (opts.subheadings && opts.subheadings.length > 0) {
    doc.setFont('times', 'normal');
    doc.setFontSize(11);
    opts.subheadings.forEach((line) => {
      const subLines = doc.splitTextToSize(line, contentWidth);
      doc.text(subLines, pageWidth / 2, y, { align: 'center' });
      y += subLines.length * 5.5;
    });
    y += 3;
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.4);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;
  }

  const rawLines = (text || '').split('\n');
  for (const raw of rawLines) {
    const line = raw.replace(/\t/g, '    ');
    const trimmed = line.trim();

    if (!trimmed) {
      y += lineHeight * 0.6;
      continue;
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = headingMatch[2].replace(/\*\*/g, '');
      doc.setFont('times', 'bold');
      doc.setFontSize(level === 1 ? 13 : level === 2 ? 12 : 11);
      const wrapped = doc.splitTextToSize(content, contentWidth);
      ensureSpace(wrapped.length * lineHeight + 2);
      doc.setTextColor(0, 0, 0);
      doc.text(wrapped, margin, y);
      y += wrapped.length * lineHeight + 2;
      continue;
    }

    const isBold = /^\*\*(.+)\*\*$/.test(trimmed);
    const clean = stripMarkdown(trimmed);
    doc.setFont('times', isBold ? 'bold' : 'normal');
    doc.setFontSize(12);
    doc.setTextColor(0, 0, 0);
    const wrapped = doc.splitTextToSize(clean, contentWidth);
    ensureSpace(wrapped.length * lineHeight);
    doc.text(wrapped, margin, y);
    y += wrapped.length * lineHeight;
  }

  // Page numbers
  const totalPages = (doc as any).internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('times', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(80, 80, 80);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth / 2, pageHeight - 10, { align: 'center' });
  }

  const dateStr = new Date().toISOString().slice(0, 10);
  doc.save(`${safeFileName(fileName)}-${dateStr}.pdf`);
}

/** Download arbitrary text as a .txt file (gives the user the OS save dialog). */
export function downloadTextFile(text: string, fileName: string): void {
  const blob = new Blob([text || ''], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const dateStr = new Date().toISOString().slice(0, 10);
  a.download = `${safeFileName(fileName)}-${dateStr}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
