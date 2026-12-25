// Parent role (M3, spec context/specs/M3-parent-role.md). A parent reads
// and acts for their own children only: the database functions check the
// link (is_parent_of) on every call. The office's side (parent logins and
// links on the student's profile) is at the end. Every Supabase error
// leaves this file as an AppError.
import { toAppError } from '@/lib/errors';

import type { DataRequestKind, DataRequestStatus } from './dataRequestsApi';
import { invokeFunction } from './functions';
import type { LeaveLecture, LeaveStatus } from './leaveApi';
import { supabase } from './supabaseClient';

function fail(error: unknown): never {
  throw toAppError(error);
}

export type Relation = 'mother' | 'father' | 'guardian';
export const RELATIONS: readonly Relation[] = ['mother', 'father', 'guardian'];

export interface Child {
  studentId: string;
  fullName: string;
  admissionNo: string;
  relation: Relation;
  branchName: string;
  className: string | null;
  batchName: string | null;
}

/** The signed-in parent's children, oldest link first. */
export async function listMyChildren(): Promise<Child[]> {
  const { data, error } = await supabase.rpc('my_children');
  if (error) fail(error);
  return data.map((row) => ({
    studentId: row.student_id,
    fullName: row.full_name,
    admissionNo: row.admission_no,
    relation: row.relation as Relation,
    branchName: row.branch_name,
    className: row.class_name,
    batchName: row.batch_name,
  }));
}

export type LectureStatus = 'scheduled' | 'cancelled';

export interface ChildLecture {
  lectureId: string;
  startsAt: string;
  endsAt: string;
  subjectName: string;
  teacherName: string | null;
  roomName: string | null;
  isOnline: boolean;
  status: LectureStatus;
  /** The child's mark: present, late, absent, on_leave; null when not marked. */
  attendance: string | null;
}

/** A child's lectures between two IST days ("YYYY-MM-DD"), cancelled ones included. */
export async function listChildLectures(
  studentId: string,
  from: string,
  to: string,
): Promise<ChildLecture[]> {
  const { data, error } = await supabase.rpc('child_lectures', {
    p_student: studentId,
    p_from: from,
    p_to: to,
  });
  if (error) fail(error);
  return data.map((row) => ({
    lectureId: row.lecture_id,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    subjectName: row.subject_name,
    teacherName: row.teacher_name,
    roomName: row.room_name,
    isOnline: row.is_online,
    status: row.status === 'cancelled' ? 'cancelled' : 'scheduled',
    attendance: row.attendance,
  }));
}

export interface ChildUpdate {
  id: string;
  title: string;
  body: string;
  publishedAt: string | null;
  /** The author's role: 'teacher' shows their name, anyone else "the centre". */
  authorRole: string | null;
  authorName: string | null;
}

/** Published announcements that reach this child, newest first. */
export async function listChildUpdates(studentId: string, limit = 20): Promise<ChildUpdate[]> {
  const { data, error } = await supabase.rpc('child_updates', {
    p_student: studentId,
    p_limit: limit,
  });
  if (error) fail(error);
  return data.map((row) => ({
    id: row.id,
    title: row.title,
    body: row.body,
    publishedAt: row.published_at,
    authorRole: row.author_role,
    authorName: row.author_name,
  }));
}

export interface ChildReceipt {
  receiptId: string;
  number: string;
  fileId: string | null;
  centreName: string;
  branchName: string;
  branchPhone: string | null;
  studentName: string;
  admissionNo: string;
  amountPaise: number;
  mode: string;
  reference: string | null;
  /** "YYYY-MM-DD" */
  paidOn: string;
  receivedBy: string | null;
  yearLabel: string;
  parentEmail: string | null;
}

interface ReceiptJson {
  receipt_id: string;
  number: string;
  file_id: string | null;
  centre_name: string;
  branch_name: string;
  branch_phone: string | null;
  student_name: string;
  admission_no: string;
  amount_paise: number;
  mode: string;
  reference: string | null;
  paid_on: string;
  received_by: string | null;
  year_label: string;
  parent_email: string | null;
}

export async function getChildReceipt(receiptId: string): Promise<ChildReceipt> {
  const { data, error } = await supabase.rpc('child_receipt', { p_receipt: receiptId });
  if (error) fail(error);
  const r = data as unknown as ReceiptJson;
  return {
    receiptId: r.receipt_id,
    number: r.number,
    fileId: r.file_id,
    centreName: r.centre_name,
    branchName: r.branch_name,
    branchPhone: r.branch_phone,
    studentName: r.student_name,
    admissionNo: r.admission_no,
    amountPaise: Number(r.amount_paise),
    mode: r.mode,
    reference: r.reference,
    paidOn: r.paid_on,
    receivedBy: r.received_by,
    yearLabel: r.year_label,
    parentEmail: r.parent_email,
  };
}

export interface ChildLeave {
  id: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: LeaveStatus;
  decidedAt: string | null;
  createdAt: string;
}

/** A child's leave requests, latest days first (RLS: own children only). */
export async function listChildLeave(studentId: string): Promise<ChildLeave[]> {
  const { data, error } = await supabase
    .from('leave_requests')
    .select('id, from_date, to_date, reason, status, decided_at, created_at')
    .eq('student_id', studentId)
    .order('from_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) fail(error);
  return data.map((row) => ({
    id: row.id,
    fromDate: row.from_date,
    toDate: row.to_date,
    reason: row.reason,
    status: row.status as LeaveStatus,
    decidedAt: row.decided_at,
    createdAt: row.created_at,
  }));
}

/** The child's lectures on those days that have not started. */
export async function previewChildLeave(
  studentId: string,
  from: string,
  to: string,
): Promise<LeaveLecture[]> {
  const { data, error } = await supabase.rpc('child_leave_preview', {
    p_student: studentId,
    p_from: from,
    p_to: to,
  });
  if (error) fail(error);
  return data.map((row) => ({
    lectureId: row.lecture_id,
    startsAt: row.starts_at,
    subjectName: row.subject_name,
  }));
}

export interface ChildLeaveInput {
  studentId: string;
  fromDate: string;
  toDate: string;
  reason: string;
}

export async function requestChildLeave(input: ChildLeaveInput): Promise<string> {
  const { data, error } = await supabase.rpc('request_child_leave', {
    p_student: input.studentId,
    p_from: input.fromDate,
    p_to: input.toDate,
    p_reason: input.reason,
  });
  if (error) fail(error);
  return data;
}

export async function withdrawChildLeave(id: string): Promise<void> {
  const { error } = await supabase.rpc('withdraw_child_leave', { p_id: id });
  if (error) fail(error);
}

export interface ChildDataRequest {
  id: string;
  kind: DataRequestKind;
  status: DataRequestStatus;
  /** "YYYY-MM-DD" */
  receivedOn: string;
}

export async function listChildDataRequests(studentId: string): Promise<ChildDataRequest[]> {
  const { data, error } = await supabase
    .from('data_requests')
    .select('id, kind, status, received_on')
    .eq('student_id', studentId)
    .order('received_on', { ascending: false })
    .limit(50);
  if (error) fail(error);
  return data.map((row) => ({
    id: row.id,
    kind: row.kind as DataRequestKind,
    status: row.status as DataRequestStatus,
    receivedOn: row.received_on,
  }));
}

export async function askChildDataRequest(input: {
  studentId: string;
  kind: DataRequestKind;
  note: string;
}): Promise<void> {
  const { error } = await supabase.rpc('ask_child_data_request', {
    p_student: input.studentId,
    p_kind: input.kind,
    p_note: input.note.trim() || undefined,
  });
  if (error) fail(error);
}

// ---------------------------------------------------------------------
// Office: parent logins and links, on the student's profile
// ---------------------------------------------------------------------

export interface LinkedParent {
  parentId: string;
  fullName: string;
  username: string;
  contactPhone: string | null;
  contactEmail: string | null;
  relation: Relation;
  isActive: boolean;
  mustChangePassword: boolean;
  /** How many students this login is linked to. */
  children: number;
}

export async function listStudentParents(studentId: string): Promise<LinkedParent[]> {
  const { data, error } = await supabase.rpc('student_parents', { p_student: studentId });
  if (error) fail(error);
  return data.map((row) => ({
    parentId: row.parent_id,
    fullName: row.full_name,
    username: row.username,
    contactPhone: row.contact_phone,
    contactEmail: row.contact_email,
    relation: row.relation as Relation,
    isActive: row.is_active,
    mustChangePassword: row.must_change_password,
    children: row.children,
  }));
}

export interface FoundParent {
  parentId: string;
  fullName: string;
  username: string;
  contactPhone: string | null;
  children: string | null;
}

/** An existing parent login, by exact username or phone number. */
export async function findParents(query: string): Promise<FoundParent[]> {
  const { data, error } = await supabase.rpc('find_parents', { p_query: query.trim() });
  if (error) fail(error);
  return data.map((row) => ({
    parentId: row.parent_id,
    fullName: row.full_name,
    username: row.username,
    contactPhone: row.contact_phone,
    children: row.children,
  }));
}

export async function linkParent(parentId: string, studentId: string, relation: Relation) {
  const { error } = await supabase.rpc('link_parent', {
    p_parent: parentId,
    p_student: studentId,
    p_relation: relation,
  });
  if (error) fail(error);
}

export async function unlinkParent(parentId: string, studentId: string) {
  const { error } = await supabase.rpc('unlink_parent', {
    p_parent: parentId,
    p_student: studentId,
  });
  if (error) fail(error);
}

export interface NewParentLogin {
  studentId: string;
  username: string;
  fullName: string;
  relation: Relation;
  contactPhone: string;
  contactEmail: string;
}

export interface CreatedParentLogin {
  userId: string;
  username: string;
  temporaryPassword: string;
  emailedTo: string | null;
}

/** Makes the parent's login (create-parent-login function) and links it. */
export async function createParentLogin(input: NewParentLogin): Promise<CreatedParentLogin> {
  const data = await invokeFunction<{
    user_id: string;
    username: string;
    temporary_password: string;
    emailed_to: string | null;
  }>('create-parent-login', {
    student_id: input.studentId,
    username: input.username.trim(),
    full_name: input.fullName.trim(),
    relation: input.relation,
    contact_phone: input.contactPhone,
    contact_email: input.contactEmail,
  });
  return {
    userId: data.user_id,
    username: data.username,
    temporaryPassword: data.temporary_password,
    emailedTo: data.emailed_to,
  };
}
