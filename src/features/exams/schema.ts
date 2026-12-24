import type { ExamResult } from '@/services/examsApi';

/** Marks as typed: a number in halves (checked against the maximum separately). */
export const MARKS_TEXT = /^\d{1,4}(\.[05])?$/;

export const marksOk = (text: string, max: number) =>
  MARKS_TEXT.test(text.trim()) && Number(text) <= max;

/** Pass marks offered by default: 35% of the maximum, rounded up. */
export const defaultPass = (max: number) => Math.ceil(max * 0.35);

/** Whole number text from 1 to 1000. */
export const maxOk = (text: string) =>
  /^\d{1,4}$/.test(text.trim()) && Number(text) >= 1 && Number(text) <= 1000;

/**
 * Total and percentage of an exam over the subjects with marks (absent and
 * not-yet-entered subjects are left out). Null when none has marks.
 */
export function examTotal(exam: Pick<ExamResult, 'subjects'>) {
  const counted = exam.subjects.filter((s) => s.entered && !s.absent && s.marks !== null);
  if (counted.length === 0) return null;
  const marks = counted.reduce((sum, s) => sum + (s.marks ?? 0), 0);
  const max = counted.reduce((sum, s) => sum + s.maxMarks, 0);
  return { marks, max, percent: Math.round((marks / max) * 1000) / 10 };
}
