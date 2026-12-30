// Receipts (Unit 18): inputs of record-payment and reverse-payment, money
// in words, and the A4 receipt PDF. Pure code: tested with Jest
// (src/services/__tests__/feeFunctions.test.ts). The money rules live in
// SQL (record_payment, reverse_payment).
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'npm:pdf-lib@1.17.1';
import { z } from 'npm:zod@4';

import { fitText, pdfSafe, wrap } from './pdfText.ts';

const id = z.uuid();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const recordPaymentInput = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('record'),
    plan_id: id,
    amount_paise: z.number().int().min(1).max(100_000_000),
    mode: z.enum(['cash', 'upi', 'bank', 'cheque']),
    reference: z.string().trim().max(100).optional(),
    paid_on: isoDate.optional(),
    // One per payment being entered: a retry with it returns the first.
    request_key: id.optional(),
  }),
  // Makes (again) the PDF of a receipt that has none, e.g. after R2 failed.
  z.object({ action: z.literal('pdf'), receipt_id: id }),
]);

export type RecordPaymentInput = z.infer<typeof recordPaymentInput>;

export const reversePaymentInput = z.object({
  payment_id: id,
  reason: z.string().trim().min(1).max(300),
});

/** What receipt_for_pdf() returns. */
export interface ReceiptData {
  receipt_id: string;
  number: string;
  branch_id: string;
  academic_year_id: string;
  year_label: string;
  branch_name: string;
  branch_address: string | null;
  branch_phone: string | null;
  logo_key: string | null;
  logo_mime: string | null;
  footer: string | null;
  student_id: string;
  student_name: string;
  admission_no: string;
  parent_name: string | null;
  batch_name: string;
  amount_paise: number;
  mode: 'cash' | 'upi' | 'bank' | 'cheque';
  reference: string | null;
  paid_on: string;
  received_by: string | null;
  created_at: string;
  installments: {
    seq: number;
    amount_paise: number;
    due_on: string;
    covered_paise: number;
    status: string;
  }[];
  outstanding_paise: number;
}

const MODES: Record<ReceiptData['mode'], string> = {
  cash: 'Cash',
  upi: 'UPI',
  bank: 'Bank transfer',
  cheque: 'Cheque',
};

const STATUS: Record<string, string> = {
  paid: 'Paid',
  part_paid: 'Part paid',
  overdue: 'Overdue',
  due: 'Due today',
  upcoming: 'Upcoming',
};

/** 1250000 → "12,500"; 1250050 → "12,500.50" (Indian grouping, no symbol). */
export function formatRupees(paise: number): string {
  const sign = paise < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(paise));
  const rupees = String(Math.floor(abs / 100));
  const rest = abs % 100;
  const grouped =
    rupees.length > 3
      ? `${rupees.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${rupees.slice(-3)}`
      : rupees;
  return `${sign}${grouped}${rest > 0 ? `.${String(rest).padStart(2, '0')}` : ''}`;
}

/** "₹12,500" for emails and inbox text (the PDF uses "Rs."). */
export function formatInr(paise: number): string {
  const text = formatRupees(paise);
  return text.startsWith('-') ? `-₹${text.slice(1)}` : `₹${text}`;
}

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function belowHundred(n: number): string {
  if (n < 20) return ONES[n] ?? '';
  const tens = TENS[Math.floor(n / 10)] ?? '';
  return n % 10 ? `${tens} ${ONES[n % 10]}` : tens;
}

function belowThousand(n: number): string {
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  return [hundreds ? `${ONES[hundreds]} Hundred` : '', rest ? belowHundred(rest) : '']
    .filter(Boolean)
    .join(' ');
}

/** Indian system: 1,25,000 → "One Lakh Twenty Five Thousand". */
function numberInWords(n: number): string {
  if (n === 0) return 'Zero';
  const parts: string[] = [];
  const crore = Math.floor(n / 10_000_000);
  const lakh = Math.floor((n % 10_000_000) / 100_000);
  const thousand = Math.floor((n % 100_000) / 1000);
  const rest = n % 1000;
  if (crore) parts.push(`${numberInWords(crore)} Crore`);
  if (lakh) parts.push(`${belowHundred(lakh)} Lakh`);
  if (thousand) parts.push(`${belowHundred(thousand)} Thousand`);
  if (rest) parts.push(belowThousand(rest));
  return parts.join(' ');
}

/** 1250050 → "Rupees Twelve Thousand Five Hundred and Fifty Paise only". */
export function amountInWords(paise: number): string {
  const abs = Math.abs(Math.trunc(paise));
  const rupees = Math.floor(abs / 100);
  const rest = abs % 100;
  return `Rupees ${numberInWords(rupees)}${rest ? ` and ${belowHundred(rest)} Paise` : ''} only`;
}

/** "2026-12-11" → "11 Dec 2026". */
export function formatDay(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return `${d} ${months[(m ?? 1) - 1]} ${y}`;
}

// Text helpers live in pdfText.ts; re-exported for the other PDF builders.
export { fitText, pdfSafe, wrap } from './pdfText.ts';

export interface Logo {
  bytes: Uint8Array;
  mime: string;
}

/** The A4 receipt (595 × 842 points). */
export async function buildReceiptPdf(data: ReceiptData, logo?: Logo): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Receipt ${data.number}`);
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
  /** Text kept inside a column: wrapped, shrunk if needed; returns the extra height used. */
  const column = (
    value: string,
    x: number,
    at: number,
    width: number,
    options: { size?: number; font?: PDFFont; color?: typeof ink; maxLines?: number } = {},
  ) => {
    const font = options.font ?? regular;
    const fitted = fitText(value, font, {
      size: options.size ?? 10,
      width,
      maxLines: options.maxLines ?? 3,
    });
    fitted.lines.forEach((part, index) =>
      text(part, x, at - index * (fitted.size + 2), fitted.size, font, options.color ?? ink),
    );
    return Math.max(fitted.lines.length - 1, 0) * (fitted.size + 2);
  };

  // Header: logo, branch name, address and phone; receipt number on the right.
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
      // A logo that cannot be read is left out; the receipt still prints.
    }
  }
  // The right-hand column (title, number, date) keeps its room.
  const rightColumn =
    Math.max(
      bold.widthOfTextAtSize('FEE RECEIPT', 14),
      bold.widthOfTextAtSize(pdfSafe(`No. ${data.number}`), 10),
      regular.widthOfTextAtSize(pdfSafe(`Date: ${formatDay(data.paid_on)}`), 10),
    ) + 16;
  const headerWidth = right - rightColumn - nameX;
  const nameExtra = column(data.branch_name, nameX, y, headerWidth, {
    size: 16,
    font: bold,
    maxLines: 2,
  });
  let headerY = y - 16 - nameExtra;
  for (const part of wrap(data.branch_address ?? '', regular, 9, Math.min(300, headerWidth)).slice(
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
  textRight('FEE RECEIPT', right, y, 14, bold);
  textRight(`No. ${data.number}`, right, y - 18, 10, bold);
  textRight(`Date: ${formatDay(data.paid_on)}`, right, y - 32);
  y = Math.min(headerY, y - 46) - 10;
  rule(y);
  y -= 24;

  // Who and what.
  const facts: [string, string][] = [
    ['Student', data.student_name],
    ['Admission no.', data.admission_no],
    ['Batch', data.batch_name],
    ['Academic year', data.year_label],
    ...(data.parent_name ? ([['Parent', data.parent_name]] as [string, string][]) : []),
  ];
  for (const [label, value] of facts) {
    text(label, left, y, 10, regular, grey);
    y -= 16 + column(value, left + 120, y, right - left - 120, { font: bold });
  }
  y -= 8;
  page.drawRectangle({
    x: left,
    y: y - 46,
    width: right - left,
    height: 58,
    color: rgb(0.96, 0.96, 0.95),
  });
  text('Amount received', left + 12, y - 4, 10, regular, grey);
  text(`Rs. ${formatRupees(data.amount_paise)}`, left + 120, y - 6, 16, bold);
  for (const [index, part] of wrap(amountInWords(data.amount_paise), regular, 9, 360)
    .slice(0, 2)
    .entries()) {
    text(part, left + 120, y - 22 - index * 11, 9, regular, grey);
  }
  y -= 70;
  const paidBy: [string, string][] = [
    ['Paid by', MODES[data.mode]],
    ...(data.reference ? ([['Reference', data.reference]] as [string, string][]) : []),
    ...(data.received_by ? ([['Received by', data.received_by]] as [string, string][]) : []),
  ];
  for (const [label, value] of paidBy) {
    text(label, left, y, 10, regular, grey);
    y -= 16 + column(value, left + 120, y, right - left - 120, { maxLines: 2 });
  }
  y -= 12;

  // Installments after this payment.
  text('Fee for the year', left, y, 11, bold);
  y -= 18;
  const cols = [left, left + 110, left + 230, left + 340, right];
  text('Installment', cols[0]!, y, 9, bold, grey);
  text('Due date', cols[1]!, y, 9, bold, grey);
  textRight('Amount (Rs.)', cols[3]! - 20, y, 9, bold);
  textRight('Paid (Rs.)', cols[4]! - 90, y, 9, bold);
  textRight('Status', cols[4]!, y, 9, bold);
  y -= 6;
  rule(y);
  y -= 14;
  for (const row of data.installments) {
    text(`Installment ${row.seq}`, cols[0]!, y);
    text(formatDay(row.due_on), cols[1]!, y);
    textRight(formatRupees(row.amount_paise), cols[3]! - 20, y);
    textRight(formatRupees(row.covered_paise), cols[4]! - 90, y);
    textRight(STATUS[row.status] ?? row.status, cols[4]!, y);
    y -= 16;
  }
  rule(y + 6);
  y -= 10;
  text('Balance for the year', left, y, 10, bold);
  textRight(`Rs. ${formatRupees(Math.max(data.outstanding_paise, 0))}`, right, y, 10, bold);
  y -= 40;

  // Footer.
  for (const part of wrap(data.footer ?? '', regular, 9, right - left).slice(0, 4)) {
    text(part, left, y, 9, regular, grey);
    y -= 12;
  }
  text('This is a computer-generated receipt and needs no signature.', left, 48, 8, regular, grey);
  textRight(data.number, right, 48, 8);

  return pdf.save();
}

/** Bytes to base64 (for the email attachment), without stack limits. */
export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

export const sendReminderInput = z.object({
  plan_ids: z.array(id).min(1).max(500),
});
