/**
 * @jest-environment node
 */
// The pure parts of make-report-card (supabase/functions/_shared/reportCard.ts).
import { PDFDocument } from 'pdf-lib';

import {
  attendanceText,
  buildReportCardPdf,
  formatMarks,
  makeReportCardInput,
  reportTotal,
  type ReportCardData,
} from '../../../supabase/functions/_shared/reportCard';

const subjects: ReportCardData['subjects'] = [
  {
    subject_name: 'Mathematics',
    max_marks: 80,
    pass_marks: 28,
    marks: 72,
    absent: false,
    entered: true,
    class_average: 58.6,
  },
  {
    subject_name: 'Science',
    max_marks: 80,
    pass_marks: 28,
    marks: 20.5,
    absent: false,
    entered: true,
    class_average: 59.3,
  },
  {
    subject_name: 'English',
    max_marks: 80,
    pass_marks: 28,
    marks: null,
    absent: true,
    entered: true,
    class_average: 60.4,
  },
];

const data: ReportCardData = {
  exam_id: 'e',
  exam_name: 'Mid-term exam',
  starts_on: '2026-09-21',
  ends_on: '2026-09-26',
  branch_id: 'b',
  academic_year_id: 'y',
  year_label: '2026-27',
  branch_name: 'Demo Tuition, Pune Central',
  branch_address: '2nd floor, Shivaji Nagar\nPune 411005',
  branch_phone: '+91 20 1234 5678',
  logo_key: null,
  logo_mime: null,
  student_id: 's',
  student_name: 'Diya Shah',
  admission_no: 'PUNE26002',
  parent_name: 'Kiran Shah',
  batch_name: '10 CBSE Morning',
  subjects,
  attendance: { marked: 48, present: 42 },
};

describe('report card helpers', () => {
  it('totals only the subjects with marks', () => {
    expect(reportTotal(subjects)).toEqual({ marks: 92.5, max: 160, percent: 57.8 });
    expect(reportTotal([subjects[2]!])).toBeNull();
  });

  it('writes marks and attendance plainly', () => {
    expect(formatMarks(42)).toBe('42');
    expect(formatMarks(42.5)).toBe('42.5');
    expect(attendanceText({ marked: 48, present: 42 })).toBe('42 of 48 classes (87.5%)');
    expect(attendanceText({ marked: 0, present: 0 })).toBeNull();
    expect(attendanceText(null)).toBeNull();
  });

  it('checks the input', () => {
    const exam = '11111111-1111-4111-8111-111111111111';
    expect(makeReportCardInput.safeParse({ exam_id: exam }).success).toBe(true);
    expect(makeReportCardInput.safeParse({ exam_id: exam, student_ids: [] }).success).toBe(false);
    expect(makeReportCardInput.safeParse({ exam_id: 'x' }).success).toBe(false);
  });
});

describe('buildReportCardPdf', () => {
  it('makes a one-page A4 PDF titled with the exam and student', async () => {
    const pdf = await PDFDocument.load(await buildReportCardPdf(data));
    expect(pdf.getPageCount()).toBe(1);
    const page = pdf.getPage(0);
    expect([page.getWidth(), page.getHeight()]).toEqual([595, 842]);
    expect(pdf.getTitle()).toBe('Report card: Mid-term exam, Diya Shah');
  });

  it('prints with no attendance, odd characters and a logo it cannot read', async () => {
    const bytes = await buildReportCardPdf(
      { ...data, attendance: null, exam_name: 'Unit test – “Triangles” ₹', branch_address: null },
      { bytes: new Uint8Array([1, 2, 3]), mime: 'image/png' },
    );
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  });
});
