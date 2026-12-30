import { z } from 'zod';

import { cleanString } from '@/lib/text';
import { isIsoDate } from '@/lib/dates';

const marks = cleanString()
  .regex(/^\d{1,3}$/, 'quizzes.errors.marks')
  .refine((text) => Number(text) >= 1 && Number(text) <= 100, 'quizzes.errors.marks');

export const questionSchema = z
  .object({
    kind: z.enum(['mcq', 'written']),
    prompt: cleanString().min(1, 'quizzes.errors.prompt').max(1000, 'quizzes.errors.prompt'),
    options: z.array(z.object({ text: cleanString().max(200, 'quizzes.errors.option') })),
    /** Index into options (0-based in the form). */
    correct: z.number().int().nullable(),
    marks,
  })
  .superRefine((value, ctx) => {
    if (value.kind !== 'mcq') return;
    const filled = value.options.filter((option) => option.text.length > 0);
    if (filled.length < 2 || filled.length !== value.options.length)
      ctx.addIssue({ code: 'custom', path: ['options'], message: 'quizzes.errors.options' });
    if (value.correct === null || value.correct < 0 || value.correct >= value.options.length)
      ctx.addIssue({ code: 'custom', path: ['correct'], message: 'quizzes.errors.correct' });
  });

export const quizSchema = z.object({
  title: cleanString().min(1, 'quizzes.errors.title').max(120, 'quizzes.errors.title'),
  instructions: cleanString().max(2000, 'quizzes.errors.instructions'),
  closesOn: z.string().refine(isIsoDate, 'quizzes.errors.closes'),
  closesTime: z.string().regex(/^\d{2}:\d{2}$/, 'quizzes.errors.closes'),
  questions: z.array(questionSchema).max(50, 'quizzes.errors.tooMany'),
});

export type QuizForm = z.input<typeof quizSchema>;
export type QuestionForm = z.input<typeof questionSchema>;

export const newQuestion = (kind: 'mcq' | 'written'): QuestionForm => ({
  kind,
  prompt: '',
  options: kind === 'mcq' ? [{ text: '' }, { text: '' }, { text: '' }, { text: '' }] : [],
  correct: null,
  marks: kind === 'mcq' ? '1' : '5',
});

/** Marks for a written answer: halves, at most the question's. */
export const writtenMarksOk = (text: string, max: number) =>
  /^\d{1,3}(\.[05])?$/.test(text.trim()) && Number(text) <= max;
