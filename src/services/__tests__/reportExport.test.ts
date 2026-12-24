/**
 * @jest-environment node
 */
// The pure parts of export-report (supabase/functions/_shared/reportExport.ts).
import { PDFDocument } from 'pdf-lib';

import {
  REPORT_COLUMNS,
  buildReportPdf,
  cellText,
  excelRows,
  exportReportInput,
  reportCall,
  reportFileName,
  totalsRow,
} from '../../../supabase/functions/_shared/reportExport';

const BRANCH = '20000000-0000-4000-8000-00000000000a';

const payment = (n: number) => ({
  paid_on: '2026-12-01',
  branch_name: 'Pune Central',
  receipt_number: `PUN/2026-27/${String(n).padStart(4, '0')}`,
  full_name: `Student ${n}`,
  admission_no: `PUNE26${String(n).padStart(3, '0')}`,
  batch_name: '10 CBSE Morning',
  mode: 'upi',
  reference: null,
  amount_paise: 1250050,
  received_by: 'Priya Kulkarni',
});

describe('exportReportInput', () => {
  it('takes a report, a branch or all, and a format', () => {
    const base = { report: 'dues', branch_id: null, format: 'pdf', org_name: 'Demo Tuition' };
    expect(exportReportInput.safeParse(base).success).toBe(true);
    expect(exportReportInput.safeParse({ ...base, report: 'salaries' }).success).toBe(false);
    expect(exportReportInput.safeParse({ ...base, format: 'csv' }).success).toBe(false);
    expect(exportReportInput.safeParse({ ...base, from: '1/12/2026' }).success).toBe(false);
    expect(exportReportInput.safeParse({ ...base, org_name: ' ' }).success).toBe(false);
  });
});

describe('reportCall', () => {
  it('passes a period to the period reports and a year to the others', () => {
    const common = { branch_id: BRANCH, format: 'xlsx' as const, org_name: 'Demo' };
    expect(
      reportCall({ ...common, report: 'attendance', from: '2026-12-01', to: '2026-12-13' }),
    ).toEqual({
      fn: 'report_attendance',
      args: { p_branch: BRANCH, p_from: '2026-12-01', p_to: '2026-12-13' },
    });
    expect(
      reportCall({ ...common, report: 'teacher_performance', from: '2026-11-01', to: '2026-11-30' })
        .fn,
    ).toBe('report_teacher_performance');
    expect(reportCall({ ...common, report: 'class_performance' })).toEqual({
      fn: 'report_class_performance',
      args: { p_branch: BRANCH, p_year: null },
    });
  });
});

describe('cells', () => {
  it('keeps numbers as numbers for Excel, rupees in rupees', () => {
    const rows = excelRows('fee_collection', [payment(1)]);
    expect(rows[0]).toEqual(REPORT_COLUMNS.fee_collection.map((c) => c.label));
    expect(rows[1]).toContain(12500.5);
    expect(rows[1]).toContain(null); // no reference
  });

  it('formats text for the PDF', () => {
    const [date, , , , , , , , ref, amount] = REPORT_COLUMNS.fee_collection;
    expect(cellText(date!, '2026-12-01')).toBe('1 Dec 2026');
    expect(cellText(date!, 'Total (3)')).toBe('Total (3)');
    expect(cellText(ref!, null)).toBe('-');
    expect(cellText(amount!, 1250050)).toBe('12,500.50');
    const percent = REPORT_COLUMNS.attendance.find((c) => c.kind === 'percent')!;
    expect(cellText(percent, '87.5')).toBe('87.5%');
  });

  it('adds up the money columns', () => {
    expect(totalsRow('fee_collection', [payment(1), payment(2)])).toEqual({
      paid_on: 'Total (2)',
      amount_paise: 2500100,
    });
    expect(totalsRow('attendance', [{ lectures: 3 }])).toBeNull();
    expect(totalsRow('dues', [])).toBeNull();
  });

  it('names the file by report and day', () => {
    expect(reportFileName('class_performance', '2026-12-13', 'xlsx')).toBe(
      'class-performance-2026-12-13.xlsx',
    );
  });
});

describe('buildReportPdf', () => {
  it('makes a landscape table over as many pages as needed', async () => {
    const rows = Array.from({ length: 70 }, (_, i) => payment(i + 1));
    const bytes = await buildReportPdf({
      report: 'fee_collection',
      orgName: 'Demo Tuition',
      subtitle: 'Pune Central · 1 Dec – 13 Dec 2026',
      madeOn: '2026-12-13',
      rows,
    });
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(3);
    const { width, height } = doc.getPage(0).getSize();
    expect(width).toBeGreaterThan(height);
  });

  it('says so when there are no rows', async () => {
    const bytes = await buildReportPdf({
      report: 'dues',
      orgName: 'Demo Tuition',
      madeOn: '2026-12-13',
      rows: [],
    });
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  });
});
