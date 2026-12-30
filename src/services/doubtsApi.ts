// Doubt forum (Unit 33). Everything goes through database functions that
// check who may (context/specs/33-doubt-forum.md). Every error leaves this
// file as an AppError.
import { toAppError, toChangeError } from '@/lib/errors';

import { supabase } from './supabaseClient';

function fail(error: unknown): never {
  throw toAppError(error);
}

/** An edit or delete of an item the person had open (isChange): a missing
 *  or refused row says it may have been deleted (lib/errors.ts). */
function failChange(error: unknown, isChange: unknown = true): never {
  throw isChange ? toChangeError(error) : toAppError(error);
}

type Json = Record<string, unknown>;
const str = (value: unknown) => (value === null || value === undefined ? null : String(value));

export interface DoubtRow {
  id: string;
  body: string;
  studentName: string;
  hasFile: boolean;
  replies: number;
  answeredAt: string | null;
  hidden: boolean;
  mine: boolean;
  createdAt: string;
  lastActivityAt: string;
}

export interface DoubtReply {
  id: string;
  body: string;
  fileId: string | null;
  authorId: string;
  authorName: string;
  authorRole: 'student' | 'teacher' | 'admin' | 'super_admin';
  createdAt: string;
  /** Set when an Admin hid it (staff only see hidden replies). */
  hiddenReason: string | null;
}

export interface DoubtDetail {
  id: string;
  batchId: string;
  subjectId: string;
  branchId: string;
  batchName: string;
  subjectName: string;
  body: string;
  fileId: string | null;
  studentId: string;
  studentName: string;
  createdAt: string;
  answeredAt: string | null;
  hiddenReason: string | null;
  mine: boolean;
  canReply: boolean;
  canModerate: boolean;
  canDelete: boolean;
  replies: DoubtReply[];
}

/** The doubts of a batch and subject the caller can see, latest activity first. */
export async function listDoubts(batchId: string, subjectId: string): Promise<DoubtRow[]> {
  const { data, error } = await supabase.rpc('doubt_list', {
    p_batch: batchId,
    p_subject: subjectId,
  });
  if (error) fail(error);
  return (data ?? []).map((row) => ({
    id: row.id,
    body: row.body,
    studentName: row.student_name ?? '',
    hasFile: row.has_file,
    replies: row.replies,
    answeredAt: row.answered_at,
    hidden: row.hidden,
    mine: row.mine,
    createdAt: row.created_at,
    lastActivityAt: row.last_activity_at,
  }));
}

/** Parses doubt_detail() (exported for tests). */
export function toDoubtDetail(raw: Json): DoubtDetail {
  return {
    id: String(raw.id),
    batchId: String(raw.batch_id),
    subjectId: String(raw.subject_id),
    branchId: String(raw.branch_id),
    batchName: String(raw.batch_name),
    subjectName: String(raw.subject_name),
    body: String(raw.body),
    fileId: str(raw.file_id),
    studentId: String(raw.student_id),
    studentName: String(raw.student_name ?? ''),
    createdAt: String(raw.created_at),
    answeredAt: str(raw.answered_at),
    hiddenReason: str(raw.hidden_reason),
    mine: raw.mine === true,
    canReply: raw.can_reply === true,
    canModerate: raw.can_moderate === true,
    canDelete: raw.can_delete === true,
    replies: ((raw.replies ?? []) as Json[]).map((r) => ({
      id: String(r.id),
      body: String(r.body),
      fileId: str(r.file_id),
      authorId: String(r.author_id),
      authorName: String(r.author_name ?? ''),
      authorRole: String(r.author_role) as DoubtReply['authorRole'],
      createdAt: String(r.created_at),
      hiddenReason: str(r.hidden_reason),
    })),
  };
}

export async function getDoubt(id: string): Promise<DoubtDetail | null> {
  const { data, error } = await supabase.rpc('doubt_detail', { p_doubt: id });
  if (error) fail(error);
  return data ? toDoubtDetail(data as Json) : null;
}

export async function askDoubt(input: {
  batchId: string;
  subjectId: string;
  body: string;
  fileId: string | null;
}): Promise<string> {
  const { data, error } = await supabase.rpc('ask_doubt', {
    p_batch: input.batchId,
    p_subject: input.subjectId,
    p_body: input.body,
    ...(input.fileId ? { p_file: input.fileId } : {}),
  });
  if (error) fail(error);
  return data;
}

export async function replyDoubt(input: {
  doubtId: string;
  body: string;
  fileId: string | null;
}): Promise<string> {
  const { data, error } = await supabase.rpc('reply_doubt', {
    p_doubt: input.doubtId,
    p_body: input.body,
    ...(input.fileId ? { p_file: input.fileId } : {}),
  });
  if (error) fail(error);
  return data;
}

export async function deleteDoubt(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_doubt', { p_doubt: id });
  if (error) failChange(error);
}

/** Hides with a reason, or shows again (reason null). */
export async function hideDoubt(input: { id: string; reason: string | null }): Promise<void> {
  const { error } = await supabase.rpc('hide_doubt', {
    p_doubt: input.id,
    p_reason: input.reason ?? (null as unknown as string),
  });
  if (error) fail(error);
}

export async function hideReply(input: { id: string; reason: string | null }): Promise<void> {
  const { error } = await supabase.rpc('hide_doubt_reply', {
    p_reply: input.id,
    p_reason: input.reason ?? (null as unknown as string),
  });
  if (error) fail(error);
}
