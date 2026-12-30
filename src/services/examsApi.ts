// Exams and marks (Unit 31) and report cards (Unit 32). Everything goes
// through database functions or the make-report-card Edge Function that
// check who may (context/specs/31-exams-marks.md, 32-report-cards.md).
// Every error leaves this file as an AppError.
import { toAppError, toChangeError } from '@/lib/errors';
import type { Json as DbJson } from '@/types/database.types';

import { invokeFunction } from './functions';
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

export interface ExamRow {
  id: string;
  batchId: string;
  batchName: string;
  branchId: string;
  name: string;
  startsOn: string;
  endsOn: string;
  resultsPublishedAt: string | null;
  subjects: number;
  students: number;
  /** Staff only. */
  marksEntered: number | null;
  marksExpected: number | null;
  canManage: boolean;
}

export interface ExamSubject {
  id: string;
  subjectId: string;
  subjectName: string;
  maxMarks: number;
  passMarks: number;
  examDate: string | null;
  canEnter: boolean;
  /** False for a teacher who does not teach this subject in the batch. */
  canView: boolean;
  entered: number;
  average: number | null;
}

export interface ExamDetail {
  id: string;
  batchId: string;
  batchName: string;
  branchId: string;
  name: string;
  startsOn: string;
  endsOn: string;
  resultsPublishedAt: string | null;
  canManage: boolean;
  students: number;
  subjects: ExamSubject[];
}

export interface SheetRow {
  studentId: string;
  fullName: string;
  admissionNo: string;
  marks: number | null;
  absent: boolean;
  entered: boolean;
}

export interface ResultSubject {
  subjectName: string;
  maxMarks: number;
  passMarks: number;
  marks: number | null;
  absent: boolean;
  entered: boolean;
}

export interface ExamResult {
  examId: string;
  name: string;
  startsOn: string;
  endsOn: string;
  published: boolean;
  /** The report card PDF, once made (Unit 32). */
  reportCardFileId: string | null;
  /** A mark changed after the report card was made. */
  reportCardOutdated: boolean;
  subjects: ResultSubject[];
}

/** Exams of a branch (null: every branch the caller teaches in) and year (default current). */
export async function listExams(branchId: string | null, yearId?: string): Promise<ExamRow[]> {
  const { data, error } = await supabase.rpc('exam_list', {
    p_branch: branchId ?? undefined,
    p_year: yearId,
  });
  if (error) fail(error);
  return data.map((row) => ({
    id: row.id,
    batchId: row.batch_id,
    batchName: row.batch_name,
    branchId: row.branch_id,
    name: row.name,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    resultsPublishedAt: row.results_published_at,
    subjects: row.subjects,
    students: row.students,
    marksEntered: row.marks_entered,
    marksExpected: row.marks_expected,
    canManage: row.can_manage,
  }));
}

/** Parses exam_detail() (exported for tests). */
export function toExamDetail(raw: Json): ExamDetail {
  return {
    id: String(raw.id),
    batchId: String(raw.batch_id),
    batchName: String(raw.batch_name),
    branchId: String(raw.branch_id),
    name: String(raw.name),
    startsOn: String(raw.starts_on),
    endsOn: String(raw.ends_on),
    resultsPublishedAt: str(raw.results_published_at),
    canManage: raw.can_manage === true,
    students: num(raw.students),
    subjects: ((raw.subjects ?? []) as Json[]).map((row) => ({
      id: String(row.id),
      subjectId: String(row.subject_id),
      subjectName: String(row.subject_name),
      maxMarks: num(row.max_marks),
      passMarks: num(row.pass_marks),
      examDate: str(row.exam_date),
      canEnter: row.can_enter === true,
      canView: row.can_view !== false,
      entered: num(row.entered),
      average: numOrNull(row.average),
    })),
  };
}

export async function getExam(id: string): Promise<ExamDetail | null> {
  const { data, error } = await supabase.rpc('exam_detail', { p_id: id });
  if (error) fail(error);
  return data ? toExamDetail(data as Json) : null;
}

export async function getMarksSheet(examSubjectId: string): Promise<SheetRow[]> {
  const { data, error } = await supabase.rpc('exam_marks_sheet', { p_exam_subject: examSubjectId });
  if (error) fail(error);
  return data.map((row) => ({
    studentId: row.student_id,
    fullName: row.full_name,
    admissionNo: row.admission_no,
    marks: numOrNull(row.marks),
    absent: row.absent,
    entered: row.entered,
  }));
}

/** Parses student_exam_results() (exported for tests). */
export function toResults(raw: unknown): ExamResult[] {
  return ((raw ?? []) as Json[]).map((exam) => ({
    examId: String(exam.exam_id),
    name: String(exam.name),
    startsOn: String(exam.starts_on),
    endsOn: String(exam.ends_on),
    published: exam.published === true,
    reportCardFileId: str(exam.report_card_file_id),
    reportCardOutdated: exam.report_card_outdated === true,
    subjects: ((exam.subjects ?? []) as Json[]).map((row) => ({
      subjectName: String(row.subject_name),
      maxMarks: num(row.max_marks),
      passMarks: num(row.pass_marks),
      marks: numOrNull(row.marks),
      absent: row.absent === true,
      entered: row.entered === true,
    })),
  }));
}

/** A student's results for the year: their own (studentId omitted) or, for staff, a student's. */
export async function getResults(studentId?: string, yearId?: string): Promise<ExamResult[]> {
  const { data, error } = await supabase.rpc('student_exam_results', {
    p_student: studentId,
    p_year: yearId,
  });
  if (error) fail(error);
  return toResults(data);
}

export interface ExamSubjectInput {
  subjectId: string;
  maxMarks: number;
  passMarks: number;
  examDate: string | null;
}

export interface ExamInput {
  id: string | null;
  batchId: string;
  name: string;
  startsOn: string;
  endsOn: string;
  subjects: ExamSubjectInput[];
}

export async function saveExam(input: ExamInput): Promise<string> {
  const { data, error } = await supabase.rpc('save_exam', {
    p_id: input.id ?? SQL_NULL,
    p_batch: input.batchId,
    p_name: input.name,
    p_starts_on: input.startsOn,
    p_ends_on: input.endsOn,
    p_subjects: input.subjects.map((s) => ({
      subject_id: s.subjectId,
      max_marks: s.maxMarks,
      pass_marks: s.passMarks,
      exam_date: s.examDate,
    })) as unknown as DbJson,
  });
  if (error) failChange(error, input.id);
  return data;
}

export async function deleteExam(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_exam', { p_id: id });
  if (error) failChange(error);
}

export async function publishResults(id: string): Promise<void> {
  const { error } = await supabase.rpc('publish_exam_results', { p_id: id });
  if (error) fail(error);
}

export interface MarkInput {
  studentId: string;
  /** Null with absent false clears the entry. */
  marks: number | null;
  absent: boolean;
}

export async function saveMarks({
  examSubjectId,
  rows,
}: {
  examSubjectId: string;
  rows: MarkInput[];
}): Promise<number> {
  const { data, error } = await supabase.rpc('save_exam_marks', {
    p_exam_subject: examSubjectId,
    p_rows: rows.map((r) =>
      r.absent
        ? { student_id: r.studentId, absent: true }
        : { student_id: r.studentId, marks: r.marks },
    ),
  });
  if (error) fail(error);
  return data;
}

// ---------------------------------------------------------------------
// Report cards (Unit 32)
// ---------------------------------------------------------------------

export interface ReportCardRow {
  studentId: string;
  fullName: string;
  admissionNo: string;
  fileId: string | null;
  madeAt: string | null;
  /** Made before a mark or subject changed: make it again. */
  outdated: boolean;
}

/** Every student of an exam with their report card (Academics staff). */
export async function listReportCards(examId: string): Promise<ReportCardRow[]> {
  const { data, error } = await supabase.rpc('report_card_list', { p_exam: examId });
  if (error) fail(error);
  return (data ?? []).map((row) => ({
    studentId: row.student_id,
    fullName: row.full_name,
    admissionNo: row.admission_no,
    fileId: row.file_id,
    madeAt: row.made_at,
    outdated: row.outdated === true,
  }));
}

/** Makes (or makes again) report cards: every student of the exam, or those given. */
export async function makeReportCards({
  examId,
  studentIds,
}: {
  examId: string;
  studentIds?: string[];
}): Promise<{ made: number; failed: string[] }> {
  return invokeFunction<{ made: number; failed: string[] }>('make-report-card', {
    exam_id: examId,
    ...(studentIds ? { student_ids: studentIds } : {}),
  });
}
