// Report exports (Unit 36): the input of export-report, the columns of
// each report, cell values for Excel and text for PDF, and the landscape
// A4 PDF table. Pure code: tested with Jest
// (src/services/__tests__/reportExport.test.ts). Who may run a report, and
// its rows, come from the SQL report_* functions, called as the user.
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'npm:pdf-lib@1.17.1';
import { z } from 'npm:zod@4';

import { formatDay, formatRupees, pdfSafe } from './receipt.ts';
import { cleanString } from './text.ts';

export const REPORTS = [
  'fee_collection',
  'dues',
  'attendance',
  'class_performance',
  'teacher_performance',
] as const;
export type ReportName = (typeof REPORTS)[number];

/** Reports for a period (the others are for an academic year). */
export const PERIOD_REPORTS: readonly ReportName[] = [
  'fee_collection',
  'attendance',
  'teacher_performance',
];

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const exportReportInput = z.object({
  report: z.enum(REPORTS),
  // Null: every branch (SuperAdmin only, checked in SQL).
  branch_id: z.uuid().nullable(),
  from: isoDay.optional(),
  to: isoDay.optional(),
  year_id: z.uuid().optional(),
  format: z.enum(['xlsx', 'pdf']),
  // The institute's name from the app's client config, for the PDF title.
  org_name: cleanString().min(1).max(120),
  // Shown under the title, for example "Pune Central · 1 Dec – 13 Dec 2026".
  subtitle: z.string().max(200).optional(),
});
export type ExportReportInput = z.infer<typeof exportReportInput>;

type Kind = 'text' | 'date' | 'rupees' | 'number' | 'percent';

export interface Column {
  key: string;
  label: string;
  kind: Kind;
  /** Share of the table's width in the PDF. */
  width: number;
}

const col = (key: string, label: string, kind: Kind, width = 1): Column => ({
  key,
  label,
  kind,
  width,
});

export const REPORT_TITLES: Record<ReportName, string> = {
  fee_collection: 'Fee collection',
  dues: 'Dues',
  attendance: 'Attendance',
  class_performance: 'Class performance',
  teacher_performance: 'Teacher performance',
};

export const REPORT_COLUMNS: Record<ReportName, Column[]> = {
  fee_collection: [
    col('paid_on', 'Date', 'date', 0.9),
    col('entry', 'Type', 'text', 0.8),
    col('branch_name', 'Branch', 'text'),
    col('receipt_number', 'Receipt', 'text', 1.1),
    col('full_name', 'Student', 'text', 1.4),
    col('admission_no', 'Adm. no', 'text', 0.9),
    col('batch_name', 'Batch', 'text', 1.2),
    col('mode', 'Mode', 'text', 0.6),
    col('reference', 'Reference', 'text', 0.9),
    col('amount_paise', 'Amount (Rs.)', 'rupees', 0.9),
    col('received_by', 'Received by', 'text', 1.1),
  ],
  dues: [
    col('branch_name', 'Branch', 'text'),
    col('full_name', 'Student', 'text', 1.4),
    col('admission_no', 'Adm. no', 'text', 0.9),
    col('batch_name', 'Batch', 'text', 1.2),
    col('parent_phone', 'Parent phone', 'text', 1),
    col('total_paise', 'Fee (Rs.)', 'rupees', 0.9),
    col('paid_paise', 'Paid (Rs.)', 'rupees', 0.9),
    col('due_now_paise', 'Due now (Rs.)', 'rupees', 0.9),
    col('outstanding_paise', 'Balance (Rs.)', 'rupees', 0.9),
    col('overdue_days', 'Days overdue', 'number', 0.7),
    col('carried_paise', 'Carried (Rs.)', 'rupees', 0.9),
  ],
  attendance: [
    col('branch_name', 'Branch', 'text'),
    col('batch_name', 'Batch', 'text', 1.2),
    col('full_name', 'Student', 'text', 1.5),
    col('admission_no', 'Adm. no', 'text', 0.9),
    col('lectures', 'Lectures', 'number', 0.7),
    col('present', 'Present', 'number', 0.7),
    col('late', 'Late', 'number', 0.6),
    col('absent', 'Absent', 'number', 0.7),
    col('percent', 'Attended %', 'percent', 0.8),
    col('on_leave', 'On leave', 'number', 0.7),
  ],
  class_performance: [
    col('branch_name', 'Branch', 'text'),
    col('batch_name', 'Batch', 'text', 1.2),
    col('exam_name', 'Exam', 'text', 1.2),
    col('starts_on', 'Date', 'date', 0.9),
    col('subject_name', 'Subject', 'text', 1.1),
    col('max_marks', 'Out of', 'number', 0.6),
    col('appeared', 'Sat', 'number', 0.5),
    col('absent', 'Absent', 'number', 0.6),
    col('average_percent', 'Average %', 'percent', 0.8),
    col('highest_percent', 'Highest %', 'percent', 0.8),
    col('lowest_percent', 'Lowest %', 'percent', 0.8),
    col('pass_percent', 'Pass %', 'percent', 0.7),
  ],
  teacher_performance: [
    col('branch_name', 'Branch', 'text'),
    col('teacher_name', 'Teacher', 'text', 1.5),
    col('lectures', 'Lectures', 'number', 0.7),
    col('marked_percent', 'Attendance marked %', 'percent', 1),
    col('on_time_percent', 'Marked same day %', 'percent', 1),
    col('papers', 'Exam papers', 'number', 0.8),
    col('average_percent', 'Average %', 'percent', 0.8),
    col('pass_percent', 'Pass %', 'percent', 0.7),
    col('assignments', 'Assignments', 'number', 0.8),
    col('completion_percent', 'Submitted %', 'percent', 0.8),
  ],
};

/** The SQL function and its arguments for a report. */
export function reportCall(input: ExportReportInput): {
  fn: string;
  args: Record<string, unknown>;
} {
  const byPeriod = PERIOD_REPORTS.includes(input.report);
  return {
    fn: `report_${input.report}`,
    args: byPeriod
      ? { p_branch: input.branch_id, p_from: input.from ?? null, p_to: input.to ?? null }
      : { p_branch: input.branch_id, p_year: input.year_id ?? null },
  };
}

type Row = Record<string, unknown>;

const num = (value: unknown): number | null =>
  value === null || value === undefined || value === '' ? null : Number(value);

/** A cell for Excel: rupees and numbers stay numbers, dates stay ISO. */
export function excelCell(column: Column, value: unknown): string | number | null {
  if (value === null || value === undefined) return null;
  switch (column.kind) {
    case 'rupees':
      return Number(value) / 100;
    case 'number':
    case 'percent':
      return num(value);
    default:
      return String(value);
  }
}

/** A cell as text, for the PDF. */
export function cellText(column: Column, value: unknown): string {
  if (value === null || value === undefined || value === '') return '-';
  switch (column.kind) {
    case 'date':
      return /^\d{4}-\d{2}-\d{2}/.test(String(value)) ? formatDay(String(value)) : String(value);
    case 'rupees':
      return formatRupees(Number(value));
    case 'percent':
      return `${Number(value).toFixed(1)}%`;
    case 'number':
      return String(Number(value));
    default:
      return String(value);
  }
}

/** Header plus rows, ready for SheetJS (aoa_to_sheet). */
export function excelRows(report: ReportName, rows: Row[]): (string | number | null)[][] {
  const columns = REPORT_COLUMNS[report];
  return [
    columns.map((c) => c.label),
    ...rows.map((row) => columns.map((c) => excelCell(c, row[c.key]))),
  ];
}

/** A line of totals under the money reports (sums of the rupee columns). */
export function totalsRow(report: ReportName, rows: Row[]): Row | null {
  const columns = REPORT_COLUMNS[report].filter((c) => c.kind === 'rupees');
  if (columns.length === 0 || rows.length === 0) return null;
  const total: Row = { [REPORT_COLUMNS[report][0]!.key]: `Total (${rows.length})` };
  for (const c of columns) total[c.key] = rows.reduce((sum, r) => sum + (num(r[c.key]) ?? 0), 0);
  return total;
}

/** "dues-2026-12-13.xlsx" */
export function reportFileName(report: ReportName, today: string, format: 'xlsx' | 'pdf'): string {
  return `${report.replace(/_/g, '-')}-${today}.${format}`;
}

/** Cuts text with "..." so it fits `width` points. */
export function fit(text: string, font: PDFFont, size: number, width: number): string {
  const safe = pdfSafe(text);
  if (font.widthOfTextAtSize(safe, size) <= width) return safe;
  let cut = safe;
  while (cut.length > 1 && font.widthOfTextAtSize(`${cut}...`, size) > width)
    cut = cut.slice(0, -1);
  return `${cut}...`;
}

const PAGE: [number, number] = [841.89, 595.28]; // A4 landscape
const MARGIN = 32;
const ROW = 16;
const SIZE = 8;

export interface ReportPdfInput {
  report: ReportName;
  orgName: string;
  subtitle?: string;
  madeOn: string;
  rows: Row[];
}

/** A landscape A4 table, header repeated on each page, numbered pages. */
export async function buildReportPdf(input: ReportPdfInput): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${REPORT_TITLES[input.report]} - ${input.orgName}`);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const columns = REPORT_COLUMNS[input.report];
  const usable = PAGE[0] - MARGIN * 2;
  const share = columns.reduce((sum, c) => sum + c.width, 0);
  const widths = columns.map((c) => (usable * c.width) / share);
  const grey = rgb(0.4, 0.4, 0.4);
  const line = rgb(0.85, 0.85, 0.85);

  const totals = totalsRow(input.report, input.rows);
  const body = totals ? [...input.rows, totals] : input.rows;

  const pages: PDFPage[] = [];
  let page!: PDFPage;
  let y = 0;

  const drawRow = (cells: string[], f: PDFFont, shade: boolean) => {
    if (shade) {
      page.drawRectangle({
        x: MARGIN,
        y: y - 4,
        width: usable,
        height: ROW,
        color: rgb(0.95, 0.95, 0.95),
      });
    }
    let x = MARGIN;
    cells.forEach((text, i) => {
      const width = widths[i]!;
      const kind = columns[i]!.kind;
      const shown = fit(text, f, SIZE, width - 6);
      const right = kind === 'rupees' || kind === 'number' || kind === 'percent';
      const tx = right ? x + width - 3 - f.widthOfTextAtSize(shown, SIZE) : x + 3;
      page.drawText(shown, { x: tx, y, size: SIZE, font: f });
      x += width;
    });
    page.drawLine({
      start: { x: MARGIN, y: y - 5 },
      end: { x: MARGIN + usable, y: y - 5 },
      thickness: 0.5,
      color: line,
    });
    y -= ROW;
  };

  const newPage = () => {
    page = pdf.addPage(PAGE);
    pages.push(page);
    y = PAGE[1] - MARGIN - 10;
    page.drawText(fit(`${REPORT_TITLES[input.report]} - ${input.orgName}`, bold, 14, usable), {
      x: MARGIN,
      y,
      size: 14,
      font: bold,
    });
    y -= 16;
    const sub = [input.subtitle, `Made on ${formatDay(input.madeOn)}`]
      .filter(Boolean)
      .join('  |  ');
    page.drawText(fit(sub, font, 9, usable), { x: MARGIN, y, size: 9, font, color: grey });
    y -= 22;
    drawRow(
      columns.map((c) => c.label),
      bold,
      true,
    );
  };

  newPage();
  if (body.length === 0) {
    page.drawText('No rows for this choice.', { x: MARGIN, y, size: 10, font, color: grey });
  }
  body.forEach((row, index) => {
    if (y < MARGIN + ROW) newPage();
    const isTotal = totals !== null && index === body.length - 1;
    drawRow(
      columns.map((c) => cellText(c, row[c.key])),
      isTotal ? bold : font,
      false,
    );
  });

  pages.forEach((p, i) => {
    const text = `Page ${i + 1} of ${pages.length}`;
    p.drawText(text, {
      x: PAGE[0] - MARGIN - font.widthOfTextAtSize(text, 8),
      y: MARGIN / 2,
      size: 8,
      font,
      color: grey,
    });
  });
  return pdf.save();
}
