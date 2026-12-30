// Assignments (Unit 21): set, submit, grade. Everything goes through
// database functions that check who may (context/specs/21-assignments.md).
// Every error leaves this file as an AppError.
import { toAppError, toChangeError } from '@/lib/errors';
import type { FileMimeType } from '@/lib/files';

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

export interface AssignmentRow {
  id: string;
  title: string;
  instructions: string | null;
  dueAt: string;
  /** No turn-ins after this; null = late turn-ins any time. */
  closesAt: string | null;
  maxMarks: number;
  fileId: string | null;
  fileName: string | null;
  fileMime: FileMimeType | null;
  fileSize: number | null;
  authorName: string;
  createdAt: string;
  canEdit: boolean;
  /** Staff only: active students of the batch, answers, graded answers. */
  students: number | null;
  submitted: number | null;
  graded: number | null;
  /** Student only: their answer. */
  mySubmittedAt: string | null;
  myMarks: number | null;
}

export interface AssignmentDetail {
  id: string;
  batchId: string;
  batchName: string;
  subjectId: string;
  subjectName: string;
  branchId: string;
  title: string;
  instructions: string | null;
  dueAt: string;
  closesAt: string | null;
  maxMarks: number;
  fileId: string | null;
  authorName: string;
  createdAt: string;
  canEdit: boolean;
  canGrade: boolean;
}

export interface AnswerFile {
  id: string;
  name: string;
  mime: FileMimeType;
  size: number;
}

export interface QueueRow {
  studentId: string;
  fullName: string;
  admissionNo: string;
  submissionId: string | null;
  submittedAt: string | null;
  late: boolean;
  note: string | null;
  marks: number | null;
  reply: string | null;
  gradedAt: string | null;
  files: AnswerFile[];
}

export interface MySubmission {
  submissionId: string;
  submittedAt: string;
  late: boolean;
  note: string | null;
  marks: number | null;
  reply: string | null;
  gradedAt: string | null;
  files: AnswerFile[];
}

export interface ToGradeRow {
  assignmentId: string;
  title: string;
  batchName: string;
  subjectName: string;
  waiting: number;
}

const num = (value: number | string | null): number | null =>
  value === null ? null : Number(value);

const filesOf = (value: unknown): AnswerFile[] =>
  Array.isArray(value) ? (value as AnswerFile[]) : [];

export async function listAssignments(
  batchId: string,
  subjectId: string,
): Promise<AssignmentRow[]> {
  const { data, error } = await supabase.rpc('assignment_list', {
    p_batch: batchId,
    p_subject: subjectId,
  });
  if (error) fail(error);
  return (data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    instructions: row.instructions,
    dueAt: row.due_at,
    closesAt: row.closes_at,
    maxMarks: row.max_marks,
    fileId: row.file_id,
    fileName: row.file_name,
    fileMime: row.file_mime as FileMimeType | null,
    fileSize: row.file_size,
    authorName: row.author_name,
    createdAt: row.created_at,
    canEdit: row.can_edit,
    students: row.students,
    submitted: row.submitted,
    graded: row.graded,
    mySubmittedAt: row.my_submitted_at,
    myMarks: num(row.my_marks),
  }));
}

export async function getAssignment(id: string): Promise<AssignmentDetail> {
  const { data, error } = await supabase.rpc('assignment_detail', { p_id: id });
  if (error) fail(error);
  const row = data?.[0];
  if (!row) throw toAppError({ code: 'P0002' });
  return {
    id: row.id,
    batchId: row.batch_id,
    batchName: row.batch_name,
    subjectId: row.subject_id,
    subjectName: row.subject_name,
    branchId: row.branch_id,
    title: row.title,
    instructions: row.instructions,
    dueAt: row.due_at,
    closesAt: row.closes_at,
    maxMarks: row.max_marks,
    fileId: row.file_id,
    authorName: row.author_name,
    createdAt: row.created_at,
    canEdit: row.can_edit,
    canGrade: row.can_grade,
  };
}

export interface AssignmentInput {
  /** Null sets a new assignment (its students are told). */
  id: string | null;
  batchId: string;
  subjectId: string;
  title: string;
  instructions: string;
  /** ISO time with offset. */
  dueAt: string;
  /** Null: late turn-ins any time; equal to dueAt: none. */
  closesAt: string | null;
  maxMarks: number;
  fileId: string | null;
}

export async function saveAssignment(input: AssignmentInput): Promise<string> {
  const { data, error } = await supabase.rpc('save_assignment', {
    p_id: input.id ?? SQL_NULL,
    p_batch: input.batchId,
    p_subject: input.subjectId,
    p_title: input.title,
    p_instructions: input.instructions,
    p_due_at: input.dueAt,
    p_max_marks: input.maxMarks,
    p_file: input.fileId ?? SQL_NULL,
    p_closes_at: input.closesAt ?? SQL_NULL,
  });
  if (error) failChange(error, input.id);
  return data;
}

export async function deleteAssignment(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_assignment', { p_id: id });
  if (error) failChange(error);
}

export async function listQueue(assignmentId: string): Promise<QueueRow[]> {
  const { data, error } = await supabase.rpc('grading_queue', { p_assignment: assignmentId });
  if (error) fail(error);
  return (data ?? []).map((row) => ({
    studentId: row.student_id,
    fullName: row.full_name,
    admissionNo: row.admission_no,
    submissionId: row.submission_id,
    submittedAt: row.submitted_at,
    late: row.late === true,
    note: row.note,
    marks: num(row.marks),
    reply: row.reply,
    gradedAt: row.graded_at,
    files: filesOf(row.files),
  }));
}

export async function gradeSubmission(input: {
  submissionId: string;
  marks: number;
  reply: string;
}): Promise<void> {
  const { error } = await supabase.rpc('grade_submission', {
    p_submission: input.submissionId,
    p_marks: input.marks,
    p_reply: input.reply,
  });
  if (error) fail(error);
}

export async function getMySubmission(assignmentId: string): Promise<MySubmission | null> {
  const { data, error } = await supabase.rpc('my_submission', { p_assignment: assignmentId });
  if (error) fail(error);
  const row = data?.[0];
  if (!row) return null;
  return {
    submissionId: row.submission_id,
    submittedAt: row.submitted_at,
    late: row.late === true,
    note: row.note,
    marks: num(row.marks),
    reply: row.reply,
    gradedAt: row.graded_at,
    files: filesOf(row.files),
  };
}

export async function submitAssignment(input: {
  assignmentId: string;
  fileIds: string[];
  note: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc('submit_assignment', {
    p_assignment: input.assignmentId,
    p_files: input.fileIds,
    p_note: input.note,
  });
  if (error) fail(error);
  return data;
}

/** An answer taken back with Undo turn in: the note and files, kept for the next turn-in. */
export interface AnswerDraft {
  note: string | null;
  files: AnswerFile[];
}

const draftOf = (value: unknown): AnswerDraft | null => {
  if (value === null || typeof value !== 'object') return null;
  const raw = value as { note?: unknown; files?: unknown };
  return { note: typeof raw.note === 'string' ? raw.note : null, files: filesOf(raw.files) };
};

/** Undo turn in (until graded): the answer goes back to the student as a draft. */
export async function undoTurnIn(assignmentId: string): Promise<AnswerDraft | null> {
  const { data, error } = await supabase.rpc('undo_turn_in', { p_assignment: assignmentId });
  if (error) fail(error);
  return draftOf(data);
}

/** After the due time: turns in the assignment's left drafts now. Returns how many. */
export async function settleAssignment(assignmentId: string): Promise<number> {
  const { data, error } = await supabase.rpc('settle_assignment', { p_assignment: assignmentId });
  if (error) fail(error);
  return data ?? 0;
}

/** Removes an answer file that is not turned in; it is deleted at once. */
export async function removeAnswerFile(input: {
  assignmentId: string;
  fileId: string;
}): Promise<void> {
  const { error } = await supabase.rpc('remove_answer_file', {
    p_assignment: input.assignmentId,
    p_file: input.fileId,
  });
  if (error) fail(error);
}

/** The student's draft of an assignment after Undo turn in, if any. */
export async function getAnswerDraft(assignmentId: string): Promise<AnswerDraft | null> {
  const { data, error } = await supabase.rpc('my_answer_draft', { p_assignment: assignmentId });
  if (error) fail(error);
  return draftOf(data);
}

export interface DueWork {
  id: string;
  title: string;
  subjectName: string;
  dueAt: string;
  closesAt: string | null;
}

/** A student's assignments not yet turned in (and still open), soonest first. */
export async function listDueWork(): Promise<DueWork[]> {
  const { data, error } = await supabase.rpc('my_due_work');
  if (error) fail(error);
  return (data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    subjectName: row.subject_name,
    dueAt: row.due_at,
    closesAt: row.closes_at,
  }));
}

export async function listToGrade(): Promise<ToGradeRow[]> {
  const { data, error } = await supabase.rpc('to_grade');
  if (error) fail(error);
  return (data ?? []).map((row) => ({
    assignmentId: row.assignment_id,
    title: row.title,
    batchName: row.batch_name,
    subjectName: row.subject_name,
    waiting: row.waiting,
  }));
}
