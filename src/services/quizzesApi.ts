// Quizzes (Unit 30): build, publish, attempt, mark. Everything goes
// through database functions that check who may and hide the right
// option from students until the quiz closes
// (context/specs/30-quizzes.md). Every error leaves this file as an
// AppError.
import { toAppError, toChangeError } from '@/lib/errors';
import type { Json as DbJson } from '@/types/database.types';

import { supabase } from './supabaseClient';

function fail(error: unknown): never {
  throw toAppError(error);
}

/** An edit or delete of an item the person had open (isChange): a missing
 *  or refused row says it may have been deleted (lib/errors.ts). */
function failChange(error: unknown, isChange: unknown = true): never {
  throw isChange ? toChangeError(error) : toAppError(error);
}

/** SQL null for an argument without a default (see contentApi). */
const SQL_NULL = null as unknown as string;

type Json = Record<string, unknown>;
const num = (value: unknown) => Number(value ?? 0);
const numOrNull = (value: unknown) =>
  value === null || value === undefined ? null : Number(value);
const str = (value: unknown) => (value === null || value === undefined ? null : String(value));

export type QuestionKind = 'mcq' | 'written';
export type QuizStatus = 'draft' | 'published';

export interface QuizRow {
  id: string;
  title: string;
  instructions: string | null;
  closesAt: string;
  status: QuizStatus;
  publishedAt: string | null;
  questions: number;
  totalMarks: number;
  authorName: string;
  createdAt: string;
  canEdit: boolean;
  /** Staff only. */
  students: number | null;
  attempted: number | null;
  toMark: number | null;
  /** Student only. */
  mySubmittedAt: string | null;
  myMarks: number | null;
}

export interface QuizQuestion {
  id: string;
  position: number;
  kind: QuestionKind;
  prompt: string;
  /** Multiple choice only. */
  options: string[];
  marks: number;
  /** 1-based; staff always, students only after the close. */
  correct: number | null;
}

export interface QuizDetail {
  id: string;
  batchId: string;
  batchName: string;
  subjectId: string;
  subjectName: string;
  branchId: string;
  title: string;
  instructions: string | null;
  closesAt: string;
  status: QuizStatus;
  publishedAt: string | null;
  authorName: string;
  createdAt: string;
  closed: boolean;
  canEdit: boolean;
  canGrade: boolean;
  /** Staff: every attempt; a student: 1 once they have submitted. */
  attempted: number;
  questions: QuizQuestion[];
}

export interface AttemptRow {
  studentId: string;
  fullName: string;
  admissionNo: string;
  attemptId: string | null;
  submittedAt: string | null;
  /** Total once graded. */
  marks: number | null;
  marksSoFar: number | null;
  /** Written answers waiting for marks. */
  waiting: number;
  gradedAt: string | null;
}

export interface AttemptAnswer {
  questionId: string;
  position: number;
  kind: QuestionKind;
  prompt: string;
  options: string[];
  maxMarks: number;
  correct: number | null;
  choice: number | null;
  text: string | null;
  /** Null: a written answer waiting for marks. */
  marks: number | null;
}

export interface AttemptView {
  attemptId: string;
  studentId: string;
  fullName: string;
  submittedAt: string;
  marks: number | null;
  reply: string | null;
  gradedAt: string | null;
  answers: AttemptAnswer[];
}

export async function listQuizzes(batchId: string, subjectId: string): Promise<QuizRow[]> {
  const { data, error } = await supabase.rpc('quiz_list', {
    p_batch: batchId,
    p_subject: subjectId,
  });
  if (error) fail(error);
  return data.map((row) => ({
    id: row.id,
    title: row.title,
    instructions: row.instructions,
    closesAt: row.closes_at,
    status: row.status as QuizStatus,
    publishedAt: row.published_at,
    questions: row.questions,
    totalMarks: row.total_marks,
    authorName: row.author_name,
    createdAt: row.created_at,
    canEdit: row.can_edit,
    students: row.students,
    attempted: row.attempted,
    toMark: row.to_mark,
    mySubmittedAt: row.my_submitted_at,
    myMarks: numOrNull(row.my_marks),
  }));
}

function toQuestion(row: Json): QuizQuestion {
  return {
    id: String(row.id),
    position: num(row.position),
    kind: row.kind as QuestionKind,
    prompt: String(row.prompt),
    options: ((row.options ?? []) as unknown[]).map(String),
    marks: num(row.marks),
    correct: numOrNull(row.correct),
  };
}

/** Parses quiz_detail() (exported for tests). */
export function toQuizDetail(raw: Json): QuizDetail {
  return {
    id: String(raw.id),
    batchId: String(raw.batch_id),
    batchName: String(raw.batch_name),
    subjectId: String(raw.subject_id),
    subjectName: String(raw.subject_name),
    branchId: String(raw.branch_id),
    title: String(raw.title),
    instructions: str(raw.instructions),
    closesAt: String(raw.closes_at),
    status: raw.status as QuizStatus,
    publishedAt: str(raw.published_at),
    authorName: String(raw.author_name),
    createdAt: String(raw.created_at),
    closed: raw.closed === true,
    canEdit: raw.can_edit === true,
    canGrade: raw.can_grade === true,
    attempted: num(raw.attempted),
    questions: ((raw.questions ?? []) as Json[]).map(toQuestion),
  };
}

export async function getQuiz(id: string): Promise<QuizDetail | null> {
  const { data, error } = await supabase.rpc('quiz_detail', { p_id: id });
  if (error) fail(error);
  return data ? toQuizDetail(data as Json) : null;
}

export async function listAttempts(quizId: string): Promise<AttemptRow[]> {
  const { data, error } = await supabase.rpc('quiz_attempt_list', { p_quiz: quizId });
  if (error) fail(error);
  return data.map((row) => ({
    studentId: row.student_id,
    fullName: row.full_name,
    admissionNo: row.admission_no,
    attemptId: row.attempt_id,
    submittedAt: row.submitted_at,
    marks: numOrNull(row.marks),
    marksSoFar: numOrNull(row.marks_so_far),
    waiting: row.waiting ?? 0,
    gradedAt: row.graded_at,
  }));
}

/** Parses quiz_attempt_view() (exported for tests). */
export function toAttemptView(raw: Json): AttemptView {
  return {
    attemptId: String(raw.attempt_id),
    studentId: String(raw.student_id),
    fullName: String(raw.full_name),
    submittedAt: String(raw.submitted_at),
    marks: numOrNull(raw.marks),
    reply: str(raw.reply),
    gradedAt: str(raw.graded_at),
    answers: ((raw.answers ?? []) as Json[]).map((row) => ({
      questionId: String(row.question_id),
      position: num(row.position),
      kind: row.kind as QuestionKind,
      prompt: String(row.prompt),
      options: ((row.options ?? []) as unknown[]).map(String),
      maxMarks: num(row.max_marks),
      correct: numOrNull(row.correct),
      choice: numOrNull(row.choice),
      text: str(row.text),
      marks: numOrNull(row.marks),
    })),
  };
}

/** A student's own attempt (attemptId omitted) or, for staff, one attempt. */
export async function getAttempt(quizId: string, attemptId?: string): Promise<AttemptView | null> {
  const { data, error } = await supabase.rpc('quiz_attempt_view', {
    p_quiz: quizId,
    p_attempt: attemptId,
  });
  if (error) fail(error);
  return data ? toAttemptView(data as Json) : null;
}

export interface QuestionInput {
  kind: QuestionKind;
  prompt: string;
  options?: string[];
  /** 1-based. */
  correct?: number;
  marks: number;
}

export interface QuizInput {
  id: string | null;
  batchId: string;
  subjectId: string;
  title: string;
  instructions: string;
  closesAt: string;
  /** Null keeps the questions (they are locked once someone submitted). */
  questions: QuestionInput[] | null;
}

export async function saveQuiz(input: QuizInput): Promise<string> {
  const { data, error } = await supabase.rpc('save_quiz', {
    p_id: input.id ?? SQL_NULL,
    p_batch: input.batchId,
    p_subject: input.subjectId,
    p_title: input.title,
    p_instructions: input.instructions,
    p_closes_at: input.closesAt,
    p_questions: (input.questions as unknown as DbJson) ?? (SQL_NULL as unknown as DbJson),
  });
  if (error) failChange(error, input.id);
  return data;
}

export async function publishQuiz(id: string): Promise<void> {
  const { error } = await supabase.rpc('publish_quiz', { p_id: id });
  if (error) fail(error);
}

export async function deleteQuiz(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_quiz', { p_id: id });
  if (error) failChange(error);
}

export interface AnswerInput {
  questionId: string;
  choice?: number | null;
  text?: string;
}

export async function submitQuiz({
  quizId,
  answers,
}: {
  quizId: string;
  answers: AnswerInput[];
}): Promise<string> {
  const { data, error } = await supabase.rpc('submit_quiz', {
    p_quiz: quizId,
    p_answers: answers.map((a) =>
      a.text === undefined
        ? { question_id: a.questionId, choice: a.choice ?? null }
        : { question_id: a.questionId, text: a.text },
    ),
  });
  if (error) fail(error);
  return data;
}

export async function gradeAttempt({
  attemptId,
  marks,
  reply,
}: {
  attemptId: string;
  marks: { questionId: string; marks: number }[];
  reply: string;
}): Promise<void> {
  const { error } = await supabase.rpc('grade_quiz_attempt', {
    p_attempt: attemptId,
    p_marks: marks.map((m) => ({ question_id: m.questionId, marks: m.marks })),
    p_reply: reply,
  });
  if (error) fail(error);
}
