import { z } from 'zod';

import { isIsoDate } from '@/lib/dates';

/** Due times offered, every half hour from 6 am to 11:30 pm (IST). */
export const DUE_TIMES: readonly string[] = Array.from({ length: 36 }, (_, index) => {
  const minutes = 6 * 60 + index * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${minutes % 60 === 0 ? '00' : '30'}`;
});

/** Late turn-ins: any time, until a close date, or none (closes at the due time). */
export const LATE_RULES = ['allowed', 'until', 'none'] as const;
export type LateRule = (typeof LATE_RULES)[number];

export const assignmentSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'assignments.errors.title')
      .max(120, 'assignments.errors.title'),
    instructions: z.string().trim().max(4000, 'assignments.errors.instructions'),
    dueOn: z.string().refine(isIsoDate, 'assignments.errors.due'),
    dueTime: z.string().regex(/^\d{2}:\d{2}$/, 'assignments.errors.due'),
    maxMarks: z
      .string()
      .trim()
      .regex(/^\d{1,4}$/, 'assignments.errors.maxMarks')
      .refine((text) => Number(text) >= 1 && Number(text) <= 1000, 'assignments.errors.maxMarks'),
    late: z.enum(LATE_RULES),
    closesOn: z.string(),
  })
  .superRefine((values, ctx) => {
    if (values.late !== 'until') return;
    if (!isIsoDate(values.closesOn) || values.closesOn < values.dueOn)
      ctx.addIssue({ code: 'custom', path: ['closesOn'], message: 'assignments.errors.closes' });
  });

export type AssignmentForm = z.input<typeof assignmentSchema>;

/** Marks: a number with at most one decimal, in halves (checked against the maximum by the form). */
export const MARKS_PATTERN = /^\d{1,4}(\.[05])?$/;

export const gradeSchema = (maxMarks: number) =>
  z.object({
    marks: z
      .string()
      .trim()
      .regex(MARKS_PATTERN, 'assignments.errors.marks')
      .refine((text) => Number(text) <= maxMarks, 'assignments.errors.marks'),
    reply: z.string().trim().max(1000, 'assignments.errors.reply'),
  });

export type GradeForm = z.input<ReturnType<typeof gradeSchema>>;

export const answerSchema = z.object({
  note: z.string().trim().max(500, 'assignments.errors.note'),
});

export type AnswerForm = z.input<typeof answerSchema>;

/** "18.5" or "18" — marks as people write them. */
export function formatMarks(marks: number): string {
  return Number.isInteger(marks) ? String(marks) : marks.toFixed(1);
}
