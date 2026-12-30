// Announcements (Unit 22). Admins post to a branch, class or batch now
// or at a set time; teachers write for their batches and an Admin
// approves first. Writes go through database functions, which check who
// may do what. Every Supabase error leaves this file as an AppError.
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

/** Generated RPC types are non-null; SQL arguments without a default still take null. */
const SQL_NULL = null as unknown as string;

export type AnnouncementStatus = 'draft' | 'pending' | 'scheduled' | 'published' | 'rejected';
export type AudienceRole = 'everyone' | 'students' | 'teachers';
export type AnnouncementAction = 'draft' | 'submit' | 'publish' | 'schedule';

export interface Announcement {
  id: string;
  /** Null: all branches. */
  branchId: string | null;
  branchName: string | null;
  classId: string | null;
  className: string | null;
  batchId: string | null;
  batchName: string | null;
  audienceRole: AudienceRole;
  title: string;
  body: string;
  fileId: string | null;
  fileName: string | null;
  fileSize: number | null;
  status: AnnouncementStatus;
  publishAt: string | null;
  publishedAt: string | null;
  rejectReason: string | null;
  authorId: string;
  authorName: string;
  createdAt: string;
  canEdit: boolean;
  canDecide: boolean;
}

/**
 * Posts the caller can read, newest first. Students and teachers get
 * published posts (teachers also their own); Admins every post of the
 * branch. status null = all; branch null = every branch they see.
 */
export async function listAnnouncements(
  status: AnnouncementStatus | null,
  branchId: string | null,
): Promise<Announcement[]> {
  const { data, error } = await supabase.rpc('announcement_list', {
    p_status: status ?? undefined,
    p_branch: branchId ?? undefined,
  });
  if (error) fail(error);
  return (data ?? []).map((row) => ({
    id: row.id,
    branchId: row.branch_id,
    branchName: row.branch_name,
    classId: row.class_id,
    className: row.class_name,
    batchId: row.batch_id,
    batchName: row.batch_name,
    audienceRole: row.audience_role as AudienceRole,
    title: row.title,
    body: row.body,
    fileId: row.file_id,
    fileName: row.file_name,
    fileSize: row.file_size,
    status: row.status as AnnouncementStatus,
    publishAt: row.publish_at,
    publishedAt: row.published_at,
    rejectReason: row.reject_reason,
    authorId: row.author_id,
    authorName: row.author_name,
    createdAt: row.created_at,
    canEdit: row.can_edit,
    canDecide: row.can_decide,
  }));
}

export interface Audience {
  /** Null: all branches (SuperAdmin). */
  branchId: string | null;
  classId: string | null;
  batchId: string | null;
  role: AudienceRole;
}

/** How many people an audience reaches now. */
export async function audienceCount(audience: Audience): Promise<number> {
  const { data, error } = await supabase.rpc('audience_count', {
    p_branch: audience.branchId ?? SQL_NULL,
    p_class: audience.classId ?? SQL_NULL,
    p_batch: audience.batchId ?? SQL_NULL,
    p_role: audience.role,
  });
  if (error) fail(error);
  return data ?? 0;
}

export interface AnnouncementInput extends Audience {
  /** Null makes a new post. */
  id: string | null;
  title: string;
  body: string;
  fileId: string | null;
  action: AnnouncementAction;
  /** For 'schedule' only. */
  publishAt: string | null;
}

/** Saves a post and does the action (draft, submit, publish now, schedule). Returns its id. */
export async function saveAnnouncement(input: AnnouncementInput): Promise<string> {
  const { data, error } = await supabase.rpc('save_announcement', {
    p_id: input.id ?? SQL_NULL,
    p_branch: input.branchId ?? SQL_NULL,
    p_class: input.classId ?? SQL_NULL,
    p_batch: input.batchId ?? SQL_NULL,
    p_role: input.role,
    p_title: input.title,
    p_body: input.body,
    p_file: input.fileId ?? SQL_NULL,
    p_action: input.action,
    p_publish_at: input.publishAt ?? SQL_NULL,
  });
  if (error) failChange(error, input.id);
  return data;
}

export interface AnnouncementDecision {
  id: string;
  approve: boolean;
  reason: string;
}

/** An Admin approves a waiting post (it goes out now) or rejects it with a reason. */
export async function decideAnnouncement(decision: AnnouncementDecision): Promise<void> {
  const { error } = await supabase.rpc('decide_announcement', {
    p_id: decision.id,
    p_approve: decision.approve,
    p_reason: decision.approve ? SQL_NULL : decision.reason,
  });
  if (error) failChange(error);
}

export async function deleteAnnouncement(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_announcement', { p_id: id });
  if (error) failChange(error);
}
