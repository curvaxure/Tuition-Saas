// GST tax invoice PDF for a plan payment (unit M2b), laid out like the
// canvas board W-Billing-Invoice. Pure code: tested with Jest
// (src/services/__tests__/billingFunctions.test.ts). The numbers come from
// the invoices row (record_billing_payment works the GST out).
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'npm:pdf-lib@1.17.1';
import { z } from 'npm:zod@4';

import { fitText, pdfSafe, wrap } from './pdfText.ts';
import { formatDay, formatInr } from './receipt.ts';

export const invoicePdfInput = z.object({ invoice_id: z.uuid() });

const party = z.object({
  name: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  gstin: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  sac: z.string().nullable().optional(),
});

/** What invoice_for_pdf() returns. */
export const invoiceData = z.object({
  id: z.uuid(),
  number: z.string(),
  issued_on: z.string(),
  period_start: z.string().nullable(),
  period_end: z.string().nullable(),
  description: z.string(),
  limits: z.object({ students: z.number().nullable(), branches: z.number().nullable() }).nullable(),
  taxable_paise: z.number().int(),
  cgst_paise: z.number().int(),
  sgst_paise: z.number().int(),
  igst_paise: z.number().int(),
  total_paise: z.number().int(),
  status: z.string(),
  paid_via: z.string().nullable(),
  billed_to: party,
  supplier: party,
  centre_id: z.uuid(),
});

export type InvoiceData = z.infer<typeof invoiceData>;

/** "Up to 300 students, 3 branches" under the item. */
export function limitsLine(limits: InvoiceData['limits']): string {
  if (!limits) return '';
  const students =
    limits.students === null
      ? 'Any number of students'
      : `Up to ${limits.students.toLocaleString('en-IN')} students`;
  const branches =
    limits.branches === null
      ? 'unlimited branches'
      : `${limits.branches} branch${limits.branches === 1 ? '' : 'es'}`;
  return `${students}, ${branches}`;
}

/** Where the R2 copy of the PDF lives. */
export function invoiceKey(data: Pick<InvoiceData, 'centre_id' | 'number'>): string {
  return `invoices/${data.centre_id}/${data.number}.pdf`;
}

export async function buildInvoicePdf(data: InvoiceData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Tax invoice ${data.number}`);
  pdf.setAuthor(pdfSafe(data.supplier.name ?? ''));
  const page: PDFPage = pdf.addPage([595, 842]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.11, 0.1, 0.09);
  const grey = rgb(0.42, 0.4, 0.36);
  const line = rgb(0.94, 0.93, 0.9);
  const left = 48;
  const right = 547;
  let y = 794;

  const text = (value: string, x: number, at: number, size = 10, font = regular, color = ink) =>
    page.drawText(pdfSafe(value), { x, y: at, size, font, color });
  const textRight = (
    value: string,
    x: number,
    at: number,
    size = 10,
    font = regular,
    color = ink,
  ) => text(value, x - font.widthOfTextAtSize(pdfSafe(value), size), at, size, font, color);
  const rule = (at: number, from = left) =>
    page.drawLine({
      start: { x: from, y: at },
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
      maxLines: options.maxLines ?? 2,
    });
    fitted.lines.forEach((part, index) =>
      text(part, x, at - index * (fitted.size + 2), fitted.size, font, options.color ?? ink),
    );
    return Math.max(fitted.lines.length - 1, 0) * (fitted.size + 2);
  };

  // Header: the company on the left, "Tax invoice" on the right.
  let leftY =
    y -
    16 -
    column(data.supplier.name ?? '', left, y, right - 180 - left, { size: 14, font: bold });
  for (const part of wrap(data.supplier.address ?? '', regular, 9, 280).slice(0, 3)) {
    text(part, left, leftY, 9, regular, grey);
    leftY -= 12;
  }
  if (data.supplier.gstin) {
    text(`GSTIN ${data.supplier.gstin}`, left, leftY, 9, regular, grey);
    leftY -= 12;
  }
  textRight('Tax invoice', right, y, 16, bold);
  textRight(data.number, right, y - 18, 10, regular, grey);
  textRight(formatDay(data.issued_on), right, y - 31, 10, regular, grey);
  if (data.status === 'paid') {
    textRight(data.paid_via ? `Paid by ${data.paid_via}` : 'Paid', right, y - 46, 10, bold);
  }
  y = Math.min(leftY, y - 56) - 14;

  // Billed to and period.
  text('Billed to', left, y, 9, regular, grey);
  text('Period', 320, y, 9, regular, grey);
  y -= 14;
  const billedExtra = column(data.billed_to.name ?? '', left, y, 320 - 12 - left, {
    size: 11,
    font: bold,
  });
  const period =
    data.period_start && data.period_end
      ? `${formatDay(data.period_start)} to ${formatDay(data.period_end)}`
      : '';
  text(period, 320, y, 11, bold);
  y -= 14;
  let billedY = y - billedExtra;
  for (const part of wrap(data.billed_to.address ?? '', regular, 9, 250).slice(0, 3)) {
    text(part, left, billedY, 9, regular, grey);
    billedY -= 12;
  }
  const gstLine = [
    data.billed_to.gstin ? `GSTIN ${data.billed_to.gstin}` : '',
    data.billed_to.state ?? '',
  ]
    .filter(Boolean)
    .join(' · ');
  if (gstLine) {
    text(gstLine, left, billedY, 9, regular, grey);
    billedY -= 12;
  }
  text(
    `Place of supply: ${data.billed_to.state ?? data.supplier.state ?? ''}`,
    320,
    y,
    9,
    regular,
    grey,
  );
  y = billedY - 18;

  // Item table.
  text('ITEM', left, y, 8, bold, grey);
  text('SAC', 360, y, 8, bold, grey);
  textRight('AMOUNT', right, y, 8, bold, grey);
  y -= 8;
  rule(y);
  y -= 18;
  text(data.supplier.sac ?? '', 360, y);
  textRight(formatInr(data.taxable_paise), right, y);
  y -= column(data.description, left, y, 360 - 12 - left, { font: bold });
  const limits = limitsLine(data.limits);
  if (limits) {
    y -= 13;
    text(limits, left, y, 9, regular, grey);
  }
  y -= 12;
  rule(y);
  y -= 22;

  // Totals on the right.
  const totalsLeft = right - 230;
  const row = (label: string, paise: number, strong = false) => {
    text(label, totalsLeft, y, 10, strong ? bold : regular);
    textRight(formatInr(paise), right, y, 10, strong ? bold : regular);
    y -= 16;
  };
  row('Taxable value', data.taxable_paise);
  if (data.igst_paise > 0) {
    row('IGST 18%', data.igst_paise);
  } else {
    row('CGST 9%', data.cgst_paise);
    row('SGST 9%', data.sgst_paise);
  }
  rule(y + 10, totalsLeft);
  y -= 4;
  row('Total', data.total_paise, true);

  y -= 18;
  text(
    'For customers outside the supplier\u2019s state, IGST 18% is shown instead of CGST and SGST.',
    left,
    y,
    8,
    regular,
    grey,
  );
  return pdf.save();
}
