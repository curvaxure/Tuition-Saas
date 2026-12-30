/**
 * @jest-environment node
 */
// The pure parts of record-payment and reverse-payment
// (supabase/functions/_shared/receipt.ts).
import { PDFDocument } from 'pdf-lib';

import {
  amountInWords,
  buildReceiptPdf,
  formatInr,
  formatRupees,
  pdfSafe,
  recordPaymentInput,
  reversePaymentInput,
  toBase64,
  type ReceiptData,
} from '../../../supabase/functions/_shared/receipt';

const data: ReceiptData = {
  receipt_id: '11111111-1111-4111-8111-111111111111',
  number: 'PUNE/2026-27/0001',
  branch_id: 'b',
  academic_year_id: 'y',
  year_label: '2026-27',
  branch_name: 'Demo Tuition, Kothrud',
  branch_address: 'Plot 4, Karve Road\nKothrud, Pune 411038',
  branch_phone: '+91 20 1234 5678',
  logo_key: null,
  logo_mime: null,
  footer: 'Fees once paid are not refundable except as per the centre’s policy.',
  student_id: 's',
  student_name: 'Aarav Shah',
  admission_no: 'PUNE26001',
  parent_name: 'Meera Shah',
  batch_name: '10 CBSE Morning',
  amount_paise: 1250000,
  mode: 'upi',
  reference: 'UPI 4411',
  paid_on: '2026-12-11',
  received_by: 'Priya Kulkarni',
  created_at: '2026-12-11T05:00:00Z',
  installments: [
    { seq: 1, amount_paise: 3000000, due_on: '2026-06-15', covered_paise: 3000000, status: 'paid' },
    {
      seq: 2,
      amount_paise: 2000000,
      due_on: '2026-10-15',
      covered_paise: 1250000,
      status: 'overdue',
    },
  ],
  outstanding_paise: 750000,
};

describe('money text', () => {
  it('groups rupees the Indian way', () => {
    expect(formatRupees(1250000)).toBe('12,500');
    expect(formatRupees(12500000)).toBe('1,25,000');
    expect(formatRupees(1234567890)).toBe('1,23,45,678.90');
    expect(formatRupees(5050)).toBe('50.50');
    expect(formatInr(-1250000)).toBe('-₹12,500');
  });

  it('writes amounts in words', () => {
    expect(amountInWords(1250000)).toBe('Rupees Twelve Thousand Five Hundred only');
    expect(amountInWords(12500050)).toBe(
      'Rupees One Lakh Twenty Five Thousand and Fifty Paise only',
    );
    expect(amountInWords(100000000)).toBe('Rupees Ten Lakh only');
    expect(amountInWords(1000000000)).toBe('Rupees One Crore only');
  });

  it('keeps PDF text to characters the standard font has', () => {
    expect(pdfSafe('centre’s — ₹10 आरव')).toBe("centre's - Rs.10 Aarav");
  });
});

describe('inputs', () => {
  it('accepts a payment and a PDF retry, refuses bad amounts', () => {
    const plan = '22222222-2222-4222-8222-222222222222';
    expect(
      recordPaymentInput.safeParse({
        action: 'record',
        plan_id: plan,
        amount_paise: 500000,
        mode: 'cash',
      }).success,
    ).toBe(true);
    expect(
      recordPaymentInput.safeParse({
        action: 'record',
        plan_id: plan,
        amount_paise: 0,
        mode: 'cash',
      }).success,
    ).toBe(false);
    expect(
      recordPaymentInput.safeParse({
        action: 'record',
        plan_id: plan,
        amount_paise: 10.5,
        mode: 'cash',
      }).success,
    ).toBe(false);
    expect(
      recordPaymentInput.safeParse({
        action: 'record',
        plan_id: plan,
        amount_paise: 100,
        mode: 'card',
      }).success,
    ).toBe(false);
    expect(recordPaymentInput.safeParse({ action: 'pdf', receipt_id: plan }).success).toBe(true);
    expect(reversePaymentInput.safeParse({ payment_id: plan, reason: ' ' }).success).toBe(false);
  });
});

describe('buildReceiptPdf', () => {
  it('makes a one-page A4 PDF', async () => {
    const bytes = await buildReceiptPdf(data);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(1);
    const { width, height } = pdf.getPage(0).getSize();
    expect([Math.round(width), Math.round(height)]).toEqual([595, 842]);
    expect(pdf.getTitle()).toBe('Receipt PUNE/2026-27/0001');
    expect(Buffer.from(toBase64(bytes), 'base64').subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('still prints when the logo cannot be read', async () => {
    const bytes = await buildReceiptPdf(data, {
      bytes: new Uint8Array([1, 2, 3]),
      mime: 'image/png',
    });
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  });
});
