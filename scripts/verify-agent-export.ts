import { writeFileSync } from 'fs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  AlignmentType,
  PageNumber,
  Footer,
  convertMillimetersToTwip,
  Table,
  TableRow,
  TableCell,
  WidthType,
  VerticalAlign,
  BorderStyle,
} from 'docx';
import { parseAgentContent } from '../src/lib/agentExport';

async function main() {
const sample = `## INDEX TO THE APPLICANT'S EXHIBIT BUNDLE
Exhibits LPVL-1 to LPVL-44

Part A — Exhibits in the bundle

| Ref | Document | Date | Author |
|-----|----------|------|--------|
| LPVL-1 | Occupation Order, LU22F07289 | 25 Jul 2022 | Family Court at Luton (Recorder Newport) |
| LPVL-2 | Respondent's court bundle for the hearing of 14 Mar 2024 | Mar 2024 | Woolley & Co / the Court |
| LPVL-3 | Applicants statement filed for the hearing of 14 Mar 2024 | 14 Mar 2024 | Applicant |
| LPVL-4 | Position Statement of the Respondent Mother | 13 Mar 2024 | Penny Van Spall, Counsel |
| LPVL-5 | Final Child Arrangements Order, LU24P00063 | 14 Mar 2024 | HHJ Hildyard KC |

---

Part C — Statements filed with this bundle

1. First Witness Statement of Louis Petrus Vorster Lessing, paragraphs 1 to 405, verified by a statement of truth, exhibiting LPVL-1 to LPVL-44.
2. Position Statement of the Applicant for the appointment listed on 2 October 2026.

Note on numbering
Exhibit folders are named LPVL-01 to LPVL-44 so that they sort in order on a computer.
`;

const blocks = parseAgentContent(sample);
console.log(
  'Blocks:',
  blocks
    .map((b) => {
      if (b.type === 'table') return `table(${b.headers.length}x${b.rows.length})`;
      if (b.type === 'heading' || b.type === 'paragraph' || b.type === 'bullet')
        return `${b.type}:${b.text.slice(0, 40)}`;
      return b.type;
    })
    .join(' | ')
);

const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
const pageW = 210;
const pageH = 297;
const margin = 25;
const contentW = pageW - 50;
const bodyLineH = 6.5;
let y = margin;
let paraNum = 0;

doc.setFont('times', 'bold');
doc.setFontSize(12);
doc.text('IN THE FAMILY COURT', pageW / 2, y, { align: 'center' });
y += bodyLineH;
doc.setFont('times', 'normal');
doc.text('Case No. LU26P00039', pageW - margin, y, { align: 'right' });
y += bodyLineH + 3;
doc.text('LOUIS PETRUS VORSTER LESSING', pageW / 2, y, { align: 'center' });
y += bodyLineH;
doc.text('Applicant', pageW / 2, y, { align: 'center' });
y += bodyLineH;
doc.text('and', pageW / 2, y, { align: 'center' });
y += bodyLineH;
doc.text('MARIA CATHARINA LESSING', pageW / 2, y, { align: 'center' });
y += bodyLineH;
doc.text('Respondent', pageW / 2, y, { align: 'center' });
y += bodyLineH + 4;
doc.setFont('times', 'bold');
doc.setFontSize(14);
doc.text("INDEX TO THE APPLICANT'S EXHIBIT BUNDLE", pageW / 2, y, { align: 'center' });
y += 10;
doc.setFont('times', 'normal');
doc.setFontSize(12);
doc.text('03 September 2026', pageW / 2, y, { align: 'center' });
y += bodyLineH + 6;

for (const block of blocks) {
  if (block.type === 'spacer') {
    y += 2;
    continue;
  }
  if (block.type === 'heading') {
    y += 4;
    doc.setFont('times', 'bold');
    doc.setFontSize(12);
    const w = doc.splitTextToSize(block.text, contentW);
    doc.text(w, margin, y);
    y += w.length * bodyLineH + 2;
    continue;
  }
  if (block.type === 'table') {
    autoTable(doc, {
      startY: y,
      head: [block.headers],
      body: block.rows,
      margin: { left: margin, right: margin, bottom: 20 },
      styles: {
        font: 'times',
        fontSize: 10,
        textColor: [0, 0, 0],
        lineWidth: 0,
        cellPadding: { top: 1.2, right: 2, bottom: 1.2, left: 0 },
        valign: 'top',
        overflow: 'linebreak',
      },
      headStyles: {
        font: 'times',
        fontStyle: 'bold',
        fontSize: 10,
        fillColor: [255, 255, 255],
        textColor: [0, 0, 0],
        lineWidth: 0,
      },
      alternateRowStyles: { fillColor: [255, 255, 255] },
      theme: 'plain',
      tableWidth: contentW,
    });
    y = (doc as any).lastAutoTable.finalY + 6;
    continue;
  }
  if (block.type === 'bullet') {
    doc.setFont('times', 'normal');
    doc.setFontSize(12);
    const w = doc.splitTextToSize(block.text, contentW - 12);
    doc.text('\u2022', margin + 8, y);
    doc.text(w, margin + 13, y);
    y += w.length * bodyLineH + 1;
    continue;
  }
  paraNum++;
  doc.setFont('times', 'normal');
  doc.setFontSize(12);
  const w = doc.splitTextToSize(block.text, contentW - 8);
  doc.text(paraNum + '.', margin, y);
  doc.text(w, margin + 8, y);
  y += w.length * bodyLineH + 1.5;
}

const total = (doc as any).internal.getNumberOfPages();
for (let p = 1; p <= total; p++) {
  doc.setPage(p);
  doc.setFont('times', 'normal');
  doc.setFontSize(10);
  doc.text('Page ' + p + ' of ' + total, pageW / 2, pageH - 15, { align: 'center' });
}

const pdfBuf = Buffer.from(doc.output('arraybuffer'));
writeFileSync('Docs/FIXED-sample-exhibit-index.pdf', pdfBuf);
console.log('Wrote Docs/FIXED-sample-exhibit-index.pdf', pdfBuf.length, 'bytes');

const thin = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const borders = { top: thin, bottom: thin, left: thin, right: thin };
const colW = Math.floor(convertMillimetersToTwip(160) / 4);
const makeCell = (text: string, bold = false) =>
  new TableCell({
    borders,
    width: { size: colW, type: WidthType.DXA },
    verticalAlign: VerticalAlign.TOP,
    children: [
      new Paragraph({
        children: [
          new TextRun({ text, font: 'Times New Roman', size: 20, bold, color: '000000' }),
        ],
      }),
    ],
  });

const children: any[] = [
  new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [
      new TextRun({ text: 'IN THE FAMILY COURT', font: 'Times New Roman', size: 24, bold: true }),
    ],
  }),
  new Paragraph({
    alignment: AlignmentType.RIGHT,
    children: [
      new TextRun({ text: 'Case No. LU26P00039', font: 'Times New Roman', size: 24 }),
    ],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [
      new TextRun({
        text: 'LOUIS PETRUS VORSTER LESSING',
        font: 'Times New Roman',
        size: 24,
      }),
    ],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: 'Applicant', font: 'Times New Roman', size: 24 })],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: 'and', font: 'Times New Roman', size: 24 })],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [
      new TextRun({ text: 'MARIA CATHARINA LESSING', font: 'Times New Roman', size: 24 }),
    ],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 200 },
    children: [new TextRun({ text: 'Respondent', font: 'Times New Roman', size: 24 })],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [
      new TextRun({
        text: "INDEX TO THE APPLICANT'S EXHIBIT BUNDLE",
        font: 'Times New Roman',
        size: 28,
        bold: true,
      }),
    ],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 300 },
    children: [new TextRun({ text: '03 September 2026', font: 'Times New Roman', size: 24 })],
  }),
];

let pNum = 0;
for (const block of blocks) {
  if (block.type === 'heading') {
    children.push(
      new Paragraph({
        spacing: { before: 240, after: 120 },
        children: [
          new TextRun({
            text: block.text,
            font: 'Times New Roman',
            size: 24,
            bold: true,
          }),
        ],
      })
    );
  } else if (block.type === 'table') {
    children.push(
      new Table({
        width: { size: convertMillimetersToTwip(160), type: WidthType.DXA },
        columnWidths: [colW, colW, colW, colW],
        rows: [
          new TableRow({ children: block.headers.map((h) => makeCell(h, true)) }),
          ...block.rows.map(
            (r) => new TableRow({ children: r.map((c) => makeCell(c)) })
          ),
        ],
      })
    );
    children.push(new Paragraph({ children: [] }));
  } else if (block.type === 'paragraph') {
    pNum++;
    children.push(
      new Paragraph({
        spacing: { after: 120, line: 360 },
        children: [
          new TextRun({ text: pNum + '.  ', font: 'Times New Roman', size: 24 }),
          new TextRun({ text: block.text, font: 'Times New Roman', size: 24 }),
        ],
      })
    );
  }
}

const wordDoc = new Document({
  sections: [
    {
      properties: {
        page: {
          margin: {
            top: convertMillimetersToTwip(25),
            right: convertMillimetersToTwip(25),
            bottom: convertMillimetersToTwip(25),
            left: convertMillimetersToTwip(25),
          },
        },
      },
      footers: {
        default: new Footer({
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({
                  children: ['Page ', PageNumber.CURRENT, ' of ', PageNumber.TOTAL_PAGES],
                  font: 'Times New Roman',
                  size: 20,
                }),
              ],
            }),
          ],
        }),
      },
      children,
    },
  ],
});

const buf = await Packer.toBuffer(wordDoc);
writeFileSync('Docs/FIXED-sample-exhibit-index.docx', buf);
console.log('Wrote Docs/FIXED-sample-exhibit-index.docx', buf.length, 'bytes');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});