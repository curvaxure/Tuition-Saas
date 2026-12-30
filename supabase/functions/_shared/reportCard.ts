// Report cards (Unit 32): input of make-report-card and the A4 report card
// PDF. Pure code: tested with Jest (src/services/__tests__/reportCard.test.ts).
// Who may make them and which students lives in SQL (report_card_targets).
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'npm:pdf-lib@1.17.1';
import { z } from 'npm:zod@4';

import { fitText, pdfSafe, wrap } from './pdfText.ts';
import { formatDay, type Logo } from './receipt.ts';

export const makeReportCardInput = z.object({
  exam_id: z.uuid(),
  // Leave out for every student of the exam.
  student_ids: z.array(z.uuid()).min(1).max(200).optional(),
});

export type MakeReportCardInput = z.infer<typeof makeReportCardInput>;

/** What report_card_for_pdf() returns. */
export interface ReportCardData {
  exam_id: string;
  exam_name: string;
  starts_on: string;
  ends_on: string;
  branch_id: string;
  academic_year_id: string;
  year_label: string;
  branch_name: string;
  branch_address: string | null;
  branch_phone: string | null;
  logo_key: string | null;
  logo_mime: string | null;
  student_id: string;
  student_name: string;
  admission_no: string;
  parent_name: string | null;
  batch_name: string;
  subjects: {
    subject_name: string;
    max_marks: number;
    pass_marks: number;
    marks: number | null;
    absent: boolean;
    entered: boolean;
    class_average: number | null;
  }[];
  attendance: { marked: number; present: number } | null;
}

/** 42.5 → "42.5"; 42 → "42". */
export function formatMarks(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/**
 * Total over the subjects with marks (absent and not-entered ones are left
 * out, as on the app's results screen). Null when none has marks.
 */
export function reportTotal(subjects: ReportCardData['subjects']) {
  const counted = subjects.filter((s) => s.entered && !s.absent && s.marks !== null);
  if (counted.length === 0) return null;
  const marks = counted.reduce((sum, s) => sum + (s.marks ?? 0), 0);
  const max = counted.reduce((sum, s) => sum + s.max_marks, 0);
  return { marks, max, percent: Math.round((marks / max) * 1000) / 10 };
}

/** "42 of 48 classes (87.5%)", or null when no attendance was marked. */
export function attendanceText(attendance: ReportCardData['attendance']): string | null {
  if (!attendance || attendance.marked === 0) return null;
  const percent = Math.round((attendance.present / attendance.marked) * 1000) / 10;
  return `${attendance.present} of ${attendance.marked} classes (${percent}%)`;
}

function resultOf(subject: ReportCardData['subjects'][number]): string {
  if (!subject.entered) return 'Not entered';
  if (subject.absent) return 'Absent';
  return (subject.marks ?? 0) >= subject.pass_marks ? 'Pass' : 'Below pass';
}

/** The A4 report card (595 × 842 points). */
export async function buildReportCardPdf(data: ReportCardData, logo?: Logo): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(pdfSafe(`Report card: ${data.exam_name}, ${data.student_name}`));
  pdf.setAuthor(pdfSafe(data.branch_name));
  const page: PDFPage = pdf.addPage([595, 842]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.11, 0.1, 0.09);
  const grey = rgb(0.34, 0.33, 0.31);
  const line = rgb(0.84, 0.83, 0.82);
  const left = 48;
  const right = 547;
  let y = 794;

  const text = (value: string, x: number, at: number, size = 10, font = regular, color = ink) =>
    page.drawText(pdfSafe(value), { x, y: at, size, font, color });
  const textRight = (value: string, x: number, at: number, size = 10, font = regular) =>
    text(value, x - font.widthOfTextAtSize(pdfSafe(value), size), at, size, font);
  const rule = (at: number) =>
    page.drawLine({
      start: { x: left, y: at },
      end: { x: right, y: at },
      thickness: 0.75,
      color: line,
    });
  /** Text kept inside a column: wrapped, shrunk if needed; returns the lines drawn. */
  const column = (
    value: string,
    x: number,
    at: number,
    width: number,
    options: {
      size?: number;
      font?: PDFFont;
      color?: typeof ink;
      maxLines?: number;
      alignRight?: boolean;
    } = {},
  ) => {
    const font = options.font ?? regular;
    const fitted = fitText(value, font, {
      size: options.size ?? 10,
      width,
      maxLines: options.maxLines ?? 3,
    });
    const step = fitted.size + 2;
    fitted.lines.forEach((part, index) =>
      options.alignRight
        ? textRight(part, x, at - index * step, fitted.size, font)
        : text(part, x, at - index * step, fitted.size, font, options.color ?? ink),
    );
    return { count: fitted.lines.length, step, extra: Math.max(fitted.lines.length - 1, 0) * step };
  };

  // Header: logo, branch name, address and phone; the exam on the right.
  let nameX = left;
  if (logo && (logo.mime === 'image/png' || logo.mime === 'image/jpeg')) {
    try {
      const image =
        logo.mime === 'image/png' ? await pdf.embedPng(logo.bytes) : await pdf.embedJpg(logo.bytes);
      const scale = Math.min(56 / image.width, 56 / image.height);
      page.drawImage(image, {
        x: left,
        y: y - 56 + 14,
        width: image.width * scale,
        height: image.height * scale,
      });
      nameX = left + 68;
    } catch {
      // A logo that cannot be read is left out; the report card still prints.
    }
  }
  // The exam column on the right is 180 points wide.
  const headerWidth = right - 196 - nameX;
  let headerY =
    y -
    16 -
    column(data.branch_name, nameX, y, headerWidth, {
      size: 16,
      font: bold,
      maxLines: 2,
    }).extra;
  for (const part of wrap(data.branch_address ?? '', regular, 9, Math.min(260, headerWidth)).slice(
    0,
    3,
  )) {
    text(part, nameX, headerY, 9, regular, grey);
    headerY -= 12;
  }
  if (data.branch_phone) {
    text(`Phone: ${data.branch_phone}`, nameX, headerY, 9, regular, grey);
    headerY -= 12;
  }
  textRight('REPORT CARD', right, y, 14, bold);
  const exam = column(data.exam_name, right, y - 18, 180, {
    font: bold,
    maxLines: 2,
    alignRight: true,
  });
  const examHeight = exam.count * exam.step + 1;
  textRight(
    `${formatDay(data.starts_on)} - ${formatDay(data.ends_on)}`,
    right,
    y - 18 - examHeight,
  );
  y = Math.min(headerY, y - 32 - examHeight) - 10;
  rule(y);
  y -= 24;

  // The student.
  const facts: [string, string][] = [
    ['Student', data.student_name],
    ['Admission no.', data.admission_no],
    ['Batch', data.batch_name],
    ['Academic year', data.year_label],
    ...(data.parent_name ? ([['Parent', data.parent_name]] as [string, string][]) : []),
  ];
  for (const [label, value] of facts) {
    text(label, left, y, 10, regular, grey);
    y -= 16 + column(value, left + 120, y, right - left - 120, { font: bold }).extra;
  }
  y -= 14;

  // Marks per subject.
  text('Marks', left, y, 11, bold);
  y -= 18;
  const subjectWidth = 170;
  const cols = { max: left + 230, pass: left + 290, marks: left + 360, result: left + 375 };
  text('Subject', left, y, 9, bold, grey);
  textRight('Out of', cols.max, y, 9, bold);
  textRight('Pass', cols.pass, y, 9, bold);
  textRight('Marks', cols.marks, y, 9, bold);
  text('Result', cols.result, y, 9, bold, grey);
  textRight('Class average', right, y, 9, bold);
  y -= 6;
  rule(y);
  y -= 14;
  for (const subject of data.subjects) {
    const names = column(subject.subject_name, left, y, subjectWidth, { maxLines: 2 });
    textRight(String(subject.max_marks), cols.max, y);
    textRight(String(subject.pass_marks), cols.pass, y);
    textRight(
      subject.entered && !subject.absent && subject.marks !== null
        ? formatMarks(subject.marks)
        : '-',
      cols.marks,
      y,
      10,
      bold,
    );
    text(resultOf(subject), cols.result, y);
    textRight(subject.class_average === null ? '-' : formatMarks(subject.class_average), right, y);
    y -= 4 + names.count * Math.max(names.step, 12);
  }
  rule(y + 6);
  y -= 10;
  const total = reportTotal(data.subjects);
  text('Total', left, y, 10, bold);
  if (total) {
    textRight(`${formatMarks(total.marks)} / ${total.max}`, cols.marks, y, 10, bold);
    text(`${total.percent}%`, cols.result, y, 10, bold);
  } else {
    text('No marks yet', cols.result, y, 10, regular, grey);
  }
  y -= 16;
  if (total && data.subjects.some((s) => !s.entered || s.absent)) {
    text('The total leaves out subjects marked Absent or not entered.', left, y, 8, regular, grey);
    y -= 14;
  }
  y -= 14;

  // Attendance.
  text('Attendance', left, y, 11, bold);
  y -= 16;
  text(
    attendanceText(data.attendance) ?? 'No attendance marked up to the end of the exam.',
    left,
    y,
    10,
  );
  y -= 13;
  column(`In ${data.batch_name}, up to ${formatDay(data.ends_on)}.`, left, y, right - left, {
    size: 8,
    color: grey,
    maxLines: 2,
  });

  // Signatures and footer.
  const signY = 120;
  for (const [x, label] of [
    [left, 'Teacher'],
    [right - 160, 'Branch head'],
  ] as [number, string][]) {
    page.drawLine({
      start: { x, y: signY },
      end: { x: x + 160, y: signY },
      thickness: 0.75,
      color: line,
    });
    text(label, x, signY - 12, 9, regular, grey);
  }
  text(
    'This is a computer-generated report card. Marks only, no grades.',
    left,
    48,
    8,
    regular,
    grey,
  );
  textRight(data.admission_no, right, 48, 8);

  return pdf.save();
}
