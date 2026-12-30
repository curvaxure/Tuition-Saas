/**
 * @jest-environment node
 */
// PDF text (supabase/functions/_shared/pdfText.ts): what the standard fonts
// can draw, Indian scripts in Latin letters, and long text kept inside its
// column on receipts, report cards and invoices.
import { PDFDocument, PDFPage, StandardFonts, type PDFFont } from 'pdf-lib';

import { buildInvoicePdf, type InvoiceData } from '../../../supabase/functions/_shared/invoice';
import {
  fitText,
  pdfSafe,
  transliterateIndic,
  wrap,
} from '../../../supabase/functions/_shared/pdfText';
import { buildReceiptPdf, type ReceiptData } from '../../../supabase/functions/_shared/receipt';
import {
  buildReportCardPdf,
  type ReportCardData,
} from '../../../supabase/functions/_shared/reportCard';

let regular: PDFFont;
let bold: PDFFont;

beforeAll(async () => {
  const pdf = await PDFDocument.create();
  regular = await pdf.embedFont(StandardFonts.Helvetica);
  bold = await pdf.embedFont(StandardFonts.HelveticaBold);
});

describe('pdfSafe', () => {
  it('keeps Latin-1 text exactly as it is', () => {
    expect(pdfSafe('Aarav Shah, Kothrud (Pune) - 411038 & Co.')).toBe(
      'Aarav Shah, Kothrud (Pune) - 411038 & Co.',
    );
    expect(pdfSafe('José Müller, Ça va')).toBe('José Müller, Ça va');
  });

  it('writes Indian-script names in Latin letters', () => {
    expect(pdfSafe('आरव शर्मा')).toBe('Aarav Sharma');
    expect(pdfSafe('अमित')).toBe('Amit');
    expect(pdfSafe('सुनील कुमार')).toBe('Sunil Kumar');
    expect(pdfSafe('प्रिया')).toBe('Priya');
    expect(pdfSafe('संजय')).toBe('Sanjay');
    expect(pdfSafe('ज़ोया')).toBe('Zoya');
    expect(pdfSafe('क')).toBe('Ka');
    expect(pdfSafe('नरेन्द्र कृष्ण')).toBe('Narendra Krishna');
    expect(pdfSafe('कमला बलराम')).toBe('Kamla Balram');
    expect(pdfSafe('विक्रमादित्य कुलकर्णी')).toBe('Vikramaditya Kulkarni');
    expect(pdfSafe('मनोज नमस्ते')).toBe('Manoj Namaste');
  });

  it('handles the other Indian scripts and mixed text', () => {
    expect(pdfSafe('দেব')).toBe('Deb'); // Bengali
    expect(pdfSafe('ਸਿੰਘ ਕੌਰ')).toBe('Singh Kaur'); // Gurmukhi
    expect(pdfSafe('પટેલ')).toBe('Patel'); // Gujarati
    expect(pdfSafe('முருகன்')).toBe('Murugan'); // Tamil
    expect(pdfSafe('రామ')).toBe('Rama'); // Telugu keeps the final a
    expect(pdfSafe('Diya (दिया) - 10 CBSE')).toBe('Diya (Diya) - 10 CBSE');
    expect(pdfSafe('नमस्ते। ठीक')).toBe('Namaste. Thik');
  });

  it('drops accents outside Latin-1 and marks other scripts with ?', () => {
    expect(pdfSafe('Śrī Łukasz')).toBe('Sri ?ukasz'); // Ł has no accent to drop
    expect(pdfSafe('李 😀')).toBe('? ?');
    expect(pdfSafe('“quoted” — ₹5…')).toBe('"quoted" - Rs.5...');
  });

  it('never throws on odd input', () => {
    expect(() => pdfSafe('\uD800 broken \u0301 mark \u200D')).not.toThrow();
    expect(pdfSafe(null as unknown as string)).toBe('');
    expect(pdfSafe('a\u0301')).toBe('a');
  });

  it('only changes the Indian-script parts', () => {
    expect(transliterateIndic('Room 4, मुंबई')).toBe('Room 4, Munbai');
  });
});

describe('wrap and fitText', () => {
  const longName = 'Venkata Satya Narayana Subrahmanya Lakshmi Narasimha Swamy Ramachandran';
  const noSpaces = 'A'.repeat(120);

  it('breaks a word wider than the column', () => {
    const lines = wrap(noSpaces, bold, 10, 100);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(bold.widthOfTextAtSize(line, 10)).toBeLessThanOrEqual(100);
    expect(lines.join('')).toBe(noSpaces);
  });

  it('shrinks text to fit the lines it may use', () => {
    const fitted = fitText(longName, bold, { size: 10, width: 200, maxLines: 2 });
    expect(fitted.lines.length).toBeLessThanOrEqual(2);
    expect(fitted.size).toBeLessThan(10);
    for (const line of fitted.lines) {
      expect(bold.widthOfTextAtSize(line, fitted.size)).toBeLessThanOrEqual(200);
    }
  });

  it('ends with ... when even the smallest size does not fit', () => {
    const fitted = fitText(`${longName} ${longName} ${longName}`, regular, {
      size: 10,
      width: 80,
      maxLines: 2,
    });
    expect(fitted.lines).toHaveLength(2);
    expect(fitted.lines[1]).toMatch(/\.\.\.$/);
    for (const line of fitted.lines) {
      expect(regular.widthOfTextAtSize(line, fitted.size)).toBeLessThanOrEqual(80);
    }
  });

  it('keeps short text at its size on one line', () => {
    expect(fitText('Aarav Shah', bold, { size: 10, width: 300, maxLines: 3 })).toEqual({
      lines: ['Aarav Shah'],
      size: 10,
    });
  });
});

// Every text drawn on the page must end inside the right margin (547 pt).
interface Drawn {
  text: string;
  x: number;
  width: number;
}

async function drawnText(build: () => Promise<Uint8Array>): Promise<Drawn[]> {
  const drawn: Drawn[] = [];
  const original = PDFPage.prototype.drawText;
  const spy = jest.spyOn(PDFPage.prototype, 'drawText').mockImplementation(function (
    this: PDFPage,
    text,
    options = {},
  ) {
    const font = options.font as PDFFont;
    drawn.push({
      text,
      x: options.x ?? 0,
      width: font.widthOfTextAtSize(text, options.size ?? 12),
    });
    return original.call(this, text, options);
  });
  try {
    const bytes = await build();
    await expect(PDFDocument.load(bytes)).resolves.toBeTruthy();
  } finally {
    spy.mockRestore();
  }
  return drawn;
}

function expectInsidePage(drawn: Drawn[]) {
  const outside = drawn.filter((item) => item.x < 47 || item.x + item.width > 547.5);
  expect(outside).toEqual([]);
}

const LONG_NAME =
  'Venkata Satya Narayana Subrahmanya Lakshmi Narasimha Swamy Ramachandran Iyer Krishnamurthy';
const HINDI_NAME = 'आरव विक्रमादित्य सिंह राठौड़ चौहान प्रतापगढ़वाले';

const receipt: ReceiptData = {
  receipt_id: '11111111-1111-4111-8111-111111111111',
  number: 'PUNE/2026-27/0001',
  branch_id: 'b',
  academic_year_id: 'y',
  year_label: '2026-27',
  branch_name: 'Shree Ganesh Coaching Classes and Competitive Exam Academy, Kothrud Branch',
  branch_address: 'Plot 4, Karve Road\nKothrud, Pune 411038',
  branch_phone: '+91 20 1234 5678',
  logo_key: null,
  logo_mime: null,
  footer: 'Fees once paid are not refundable.',
  student_id: 's',
  student_name: LONG_NAME,
  admission_no: 'PUNE26001',
  parent_name: HINDI_NAME,
  batch_name: '10 CBSE Morning',
  amount_paise: 1250000,
  mode: 'upi',
  reference: 'UPI-REF-' + 'X'.repeat(90),
  paid_on: '2026-12-11',
  received_by: 'प्रिया कुलकर्णी',
  created_at: '2026-12-11T05:00:00Z',
  installments: [
    { seq: 1, amount_paise: 3000000, due_on: '2026-06-15', covered_paise: 3000000, status: 'paid' },
  ],
  outstanding_paise: 0,
};

describe('long and Indian-script text on the PDFs', () => {
  it('keeps a receipt with a long name and a Hindi parent name on the page', async () => {
    const drawn = await drawnText(() => buildReceiptPdf(receipt));
    expectInsidePage(drawn);
    const all = drawn.map((d) => d.text).join(' ');
    expect(all).not.toContain('?');
    expect(all).toContain('Venkata');
    expect(all).toContain('Aarav');
  });

  it('keeps a report card with long names on the page', async () => {
    const card: ReportCardData = {
      exam_id: 'e',
      exam_name: 'Second Preliminary Board Pattern Examination for Science Stream Students',
      starts_on: '2026-09-21',
      ends_on: '2026-09-26',
      branch_id: 'b',
      academic_year_id: 'y',
      year_label: '2026-27',
      branch_name: receipt.branch_name,
      branch_address: null,
      branch_phone: null,
      logo_key: null,
      logo_mime: null,
      student_id: 's',
      student_name: HINDI_NAME,
      admission_no: 'PUNE26002',
      parent_name: LONG_NAME,
      batch_name:
        'Class 10 CBSE Morning Weekend Intensive Foundation Batch for Olympiad Preparation',
      subjects: [
        {
          subject_name: 'Mathematics and Applied Quantitative Reasoning (Advanced)',
          max_marks: 80,
          pass_marks: 28,
          marks: 61.5,
          absent: false,
          entered: true,
          class_average: 52,
        },
        {
          subject_name: 'हिंदी',
          max_marks: 80,
          pass_marks: 28,
          marks: 40,
          absent: false,
          entered: true,
          class_average: 45.5,
        },
      ],
      attendance: { marked: 48, present: 42 },
    };
    const drawn = await drawnText(() => buildReportCardPdf(card));
    expectInsidePage(drawn);
    expect(drawn.map((d) => d.text).join(' ')).not.toContain('?');
  });

  it('keeps an invoice with long names on the page', async () => {
    const invoice: InvoiceData = {
      id: '0d000000-0000-4000-8000-000000000001',
      number: 'INV-2026-0012',
      issued_on: '2026-12-19',
      period_start: '2026-12-19',
      period_end: '2027-01-18',
      description: 'Institute plan, monthly, per student billing for all branches and staff seats',
      limits: { students: 300, branches: 3 },
      taxable_paise: 100000,
      cgst_paise: 9000,
      sgst_paise: 9000,
      igst_paise: 0,
      total_paise: 118000,
      status: 'paid',
      paid_via: 'UPI autopay',
      billed_to: {
        name: 'श्री गणेश कोचिंग क्लासेस एंड कॉम्पिटिटिव एग्जाम एकेडमी प्राइवेट लिमिटेड',
        address: 'Link Road, Mumbai',
        gstin: '27AAAAA0000A1Z5',
        state: 'Maharashtra',
      },
      supplier: {
        name: 'A Very Long Software Company Name Private Limited of India',
        address: 'Somewhere',
        gstin: 'X',
        state: 'Maharashtra',
        sac: '998314',
      },
      centre_id: '0c000000-0000-4000-8000-000000000001',
    };
    const drawn = await drawnText(() => buildInvoicePdf(invoice));
    expectInsidePage(drawn);
    expect(drawn.map((d) => d.text).join(' ')).not.toContain('?');
  });
});
