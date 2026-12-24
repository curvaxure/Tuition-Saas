// Centre policies, office staff levels, lecture change requests, support
// access, contact support, close centre and delete my account (SaaS M5).
// Every rule is checked in SQL; this file only reads and calls.
import { AppError, toAppError } from '@/lib/errors';
import { parseLevels, type StaffLevels } from '@/lib/staffLevels';

import { invokeFunction } from './functions';
import { supabase } from './supabaseClient';

// ---------------------------------------------------------------------
// Office staff levels
// ---------------------------------------------------------------------

/** One person's levels (the caller's own when userId is omitted). */
export async function getStaffLevels(userId?: string): Promise<StaffLevels> {
  const { data, error } = await supabase.rpc('staff_levels', userId ? { p_user: userId } : {});
  if (error) throw toAppError(error);
  return parseLevels(data);
}

export async function setStaffLevels(userId: string, levels: StaffLevels): Promise<void> {
  const { error } = await supabase.rpc('set_staff_levels', { p_user: userId, p_levels: levels });
  if (error) throw toAppError(error);
}

// ---------------------------------------------------------------------
// Centre policies
// ---------------------------------------------------------------------

export type Answer3 = 'off' | 'approval' | 'allowed';
export type OnOff = 'off' | 'on';

export interface CentrePolicies {
  attendance_marking: 'office' | 'teacher_window' | 'teacher_any';
  attendance_window_hours: number;
  student_self_absence: 'off' | 'approval';
  teacher_lecture_changes: Answer3;
  teacher_announcements: Answer3;
  teacher_chat_groups: Answer3;
  student_chat_groups: 'off';
  students_message_students: OnOff;
  parents_message_parents: OnOff;
  parents_message_teachers: OnOff;
  doubts_without_names: OnOff;
  teacher_content_library: 'own_subjects' | 'all';
  student_fee_alerts: OnOff;
}

export const POLICY_DEFAULTS: CentrePolicies = {
  attendance_marking: 'office',
  attendance_window_hours: 24,
  student_self_absence: 'off',
  teacher_lecture_changes: 'approval',
  teacher_announcements: 'approval',
  teacher_chat_groups: 'approval',
  student_chat_groups: 'off',
  students_message_students: 'off',
  parents_message_parents: 'off',
  parents_message_teachers: 'on',
  doubts_without_names: 'on',
  teacher_content_library: 'all',
  student_fee_alerts: 'off',
};

function toPolicies(value: unknown): CentrePolicies {
  if (!value || typeof value !== 'object') return { ...POLICY_DEFAULTS };
  return { ...POLICY_DEFAULTS, ...(value as Partial<CentrePolicies>) };
}

export async function getCentrePolicies(): Promise<CentrePolicies> {
  const { data, error } = await supabase.rpc('centre_policies_get');
  if (error) throw toAppError(error);
  return toPolicies(data);
}

export async function setCentrePolicies(change: Partial<CentrePolicies>): Promise<CentrePolicies> {
  const { data, error } = await supabase.rpc('set_centre_policies', { p_policies: change });
  if (error) throw toAppError(error);
  return toPolicies(data);
}

// ---------------------------------------------------------------------
// Lecture change requests (policy "needs approval")
// ---------------------------------------------------------------------

export interface LectureChangeRequest {
  id: string;
  lectureId: string;
  branchId: string;
  teacherName: string;
  kind: 'cancel' | 'move';
  newStartsAt: string | null;
  newEndsAt: string | null;
  reason: string;
  status: 'pending' | 'approved' | 'declined' | 'withdrawn';
  decisionNote: string | null;
  createdAt: string;
  lectureStartsAt: string | null;
  subjectName: string;
  batchName: string;
}

interface RequestRow {
  id: string;
  lecture_id: string;
  branch_id: string;
  kind: 'cancel' | 'move';
  new_starts_at: string | null;
  new_ends_at: string | null;
  reason: string;
  status: LectureChangeRequest['status'];
  decision_note: string | null;
  created_at: string;
  teacher: { full_name: string } | null;
  lectures: {
    starts_at: string;
    subjects: { name: string } | null;
    batches: { name: string } | null;
  } | null;
}

const REQUEST_COLUMNS =
  'id, lecture_id, branch_id, kind, new_starts_at, new_ends_at, reason, status, decision_note, created_at, ' +
  'teacher:profiles!lecture_change_requests_teacher_id_fkey (full_name), ' +
  'lectures (starts_at, subjects (name), batches (name))';

function toRequest(row: RequestRow): LectureChangeRequest {
  return {
    id: row.id,
    lectureId: row.lecture_id,
    branchId: row.branch_id,
    teacherName: row.teacher?.full_name ?? '',
    kind: row.kind,
    newStartsAt: row.new_starts_at,
    newEndsAt: row.new_ends_at,
    reason: row.reason,
    status: row.status,
    decisionNote: row.decision_note,
    createdAt: row.created_at,
    lectureStartsAt: row.lectures?.starts_at ?? null,
    subjectName: row.lectures?.subjects?.name ?? '',
    batchName: row.lectures?.batches?.name ?? '',
  };
}

/** Pending requests of a branch (office), or the caller's own (teacher). */
export async function listLectureRequests(options: {
  branchId?: string;
  status?: LectureChangeRequest['status'];
}): Promise<LectureChangeRequest[]> {
  let query = supabase
    .from('lecture_change_requests')
    .select(REQUEST_COLUMNS)
    .order('created_at', { ascending: false })
    .limit(100);
  if (options.branchId) query = query.eq('branch_id', options.branchId);
  if (options.status) query = query.eq('status', options.status);
  const { data, error } = await query;
  if (error) throw toAppError(error);
  return (data as unknown as RequestRow[]).map(toRequest);
}

export async function requestLectureChange(input: {
  lectureId: string;
  kind: 'cancel' | 'move';
  reason: string;
  startsAt?: string;
  endsAt?: string;
  roomId?: string | null;
}): Promise<void> {
  const { error } = await supabase.rpc('request_lecture_change', {
    p_lecture: input.lectureId,
    p_kind: input.kind,
    p_reason: input.reason,
    p_starts_at: input.startsAt,
    p_ends_at: input.endsAt,
    p_room: input.roomId ?? undefined,
  });
  if (error) throw toAppError(error);
}

export async function decideLectureChange(input: {
  id: string;
  approve: boolean;
  note?: string;
}): Promise<void> {
  const { error } = await supabase.rpc('decide_lecture_change', {
    p_id: input.id,
    p_approve: input.approve,
    p_note: input.note,
  });
  if (error) throw toAppError(error);
}

export async function withdrawLectureChange(id: string): Promise<void> {
  const { error } = await supabase.rpc('withdraw_lecture_change', { p_id: id });
  if (error) throw toAppError(error);
}

// ---------------------------------------------------------------------
// Support access (Centre head)
// ---------------------------------------------------------------------

export interface SupportGrant {
  id: string;
  startsAt: string;
  endsAt: string;
  note: string | null;
  grantedBy: string;
}

export interface SupportVisit {
  id: string;
  staffName: string;
  reason: string;
  startedAt: string;
  endedAt: string;
  isOpen: boolean;
}

export interface SupportAccess {
  grant: SupportGrant | null;
  visits: SupportVisit[];
}

interface AccessJson {
  grant: {
    id: string;
    starts_at: string;
    ends_at: string;
    note: string | null;
    granted_by: string;
  } | null;
  visits: {
    id: string;
    staff_name: string;
    reason: string;
    started_at: string;
    ended_at: string;
    is_open: boolean;
  }[];
}

export async function getSupportAccess(): Promise<SupportAccess> {
  const { data, error } = await supabase.rpc('support_access');
  if (error) throw toAppError(error);
  const value = data as AccessJson | null;
  if (!value) throw new AppError('not_allowed');
  return {
    grant: value.grant
      ? {
          id: value.grant.id,
          startsAt: value.grant.starts_at,
          endsAt: value.grant.ends_at,
          note: value.grant.note,
          grantedBy: value.grant.granted_by,
        }
      : null,
    visits: value.visits.map((v) => ({
      id: v.id,
      staffName: v.staff_name,
      reason: v.reason,
      startedAt: v.started_at,
      endedAt: v.ended_at,
      isOpen: v.is_open,
    })),
  };
}

export async function grantSupportAccess(input: { hours: number; note: string }): Promise<void> {
  const { error } = await supabase.rpc('grant_support_access', {
    p_hours: input.hours,
    p_note: input.note,
  });
  if (error) throw toAppError(error);
}

export async function endSupportAccess(): Promise<void> {
  const { error } = await supabase.rpc('end_support_access');
  if (error) throw toAppError(error);
}

// ---------------------------------------------------------------------
// Contact support (Centre head and office staff)
// ---------------------------------------------------------------------

export type TicketCategory = 'question' | 'problem' | 'billing' | 'feature';
export type TicketStatus = 'open' | 'answered' | 'closed';

export interface TicketMessage {
  id: string;
  authorName: string;
  fromPlatform: boolean;
  body: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  subject: string;
  category: TicketCategory;
  status: TicketStatus;
  createdAt: string;
  updatedAt: string;
  messages: TicketMessage[];
}

interface TicketRow {
  id: string;
  subject: string;
  category: TicketCategory;
  status: TicketStatus;
  created_at: string;
  updated_at: string;
  support_ticket_messages: {
    id: string;
    author_name: string;
    from_platform: boolean;
    body: string;
    created_at: string;
  }[];
}

export async function listTickets(): Promise<SupportTicket[]> {
  const { data, error } = await supabase
    .from('support_tickets')
    .select(
      'id, subject, category, status, created_at, updated_at, support_ticket_messages (id, author_name, from_platform, body, created_at)',
    )
    .order('updated_at', { ascending: false })
    .limit(100);
  if (error) throw toAppError(error);
  return (data as TicketRow[]).map((row) => ({
    id: row.id,
    subject: row.subject,
    category: row.category,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    messages: [...row.support_ticket_messages]
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((m) => ({
        id: m.id,
        authorName: m.author_name,
        fromPlatform: m.from_platform,
        body: m.body,
        createdAt: m.created_at,
      })),
  }));
}

export async function openTicket(input: {
  subject: string;
  body: string;
  category: TicketCategory;
}): Promise<void> {
  const { error } = await supabase.rpc('open_support_ticket', {
    p_subject: input.subject,
    p_body: input.body,
    p_category: input.category,
  });
  if (error) throw toAppError(error);
}

export async function replyTicket(input: { id: string; body: string }): Promise<void> {
  const { error } = await supabase.rpc('reply_support_ticket', {
    p_ticket: input.id,
    p_body: input.body,
  });
  if (error) throw toAppError(error);
}

export async function closeTicket(id: string): Promise<void> {
  const { error } = await supabase.rpc('close_support_ticket', { p_ticket: id });
  if (error) throw toAppError(error);
}

// ---------------------------------------------------------------------
// Close centre, export, delete my account (Edge Functions)
// ---------------------------------------------------------------------

export async function exportCentreData(): Promise<string> {
  const result = await invokeFunction<{ url: string }>('export-centre-data', {});
  return result.url;
}

export async function closeCentre(input: { code: string; reason: string }): Promise<void> {
  await invokeFunction<{ closed: boolean }>('close-centre', input);
}

export async function deleteMyAccount(reason: string): Promise<'requested' | 'deleted'> {
  const result = await invokeFunction<{ outcome: 'requested' | 'deleted' }>('delete-my-account', {
    reason,
  });
  return result.outcome;
}

/** The caller's centre code (for the close confirmation). */
export async function getMyCentreCode(): Promise<string> {
  const { data, error } = await supabase.rpc('my_centre_code');
  if (error) throw toAppError(error);
  if (typeof data !== 'string') throw new AppError('unknown');
  return data;
}
