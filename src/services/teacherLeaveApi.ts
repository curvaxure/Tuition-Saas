// Teacher leave and substitutes (Unit 27). A teacher asks for days off;
// an Academics Admin approves or rejects and picks a substitute for each
// lecture. Writes go through database functions, which check who may do
// what. Every Supabase error leaves this file as an AppError.
import { toAppError } from '@/lib/errors';

import type { LeaveStatus } from './leaveApi';
import { supabase } from './supabaseClient';

function fail(error: unknown): never {
  throw toAppError(error);
}

export interface TeacherLeave {
  id: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: LeaveStatus;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
}

/** The signed-in teacher's leaves, latest days first. */
export async function listMyTeacherLeave(): Promise<TeacherLeave[]> {
  const { data, error } = await supabase
    .from('teacher_leaves')
    .select('id, from_date, to_date, reason, status, decision_note, decided_at, created_at')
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
    decisionNote: row.decision_note,
    decidedAt: row.decided_at,
    createdAt: row.created_at,
  }));
}

export interface TeacherLeavePreview {
  lectureId: string;
  startsAt: string;
  subjectName: string;
  batchName: string;
  branchName: string;
}

/** The teacher's lectures on those days that have not started. */
export async function previewTeacherLeave(
  from: string,
  to: string,
): Promise<TeacherLeavePreview[]> {
  const { data, error } = await supabase.rpc('teacher_leave_preview', { p_from: from, p_to: to });
  if (error) fail(error);
  return data.map((row) => ({
    lectureId: row.lecture_id,
    startsAt: row.starts_at,
    subjectName: row.subject_name,
    batchName: row.batch_name,
    branchName: row.branch_name,
  }));
}

export interface TeacherLeaveInput {
  fromDate: string;
  toDate: string;
  reason: string;
}

export async function requestTeacherLeave(input: TeacherLeaveInput): Promise<string> {
  const { data, error } = await supabase.rpc('request_teacher_leave', {
    p_from: input.fromDate,
    p_to: input.toDate,
    p_reason: input.reason,
  });
  if (error) fail(error);
  return data;
}

export async function withdrawTeacherLeave(id: string): Promise<void> {
  const { error } = await supabase.rpc('withdraw_teacher_leave', { p_id: id });
  if (error) fail(error);
}

export interface StaffTeacherLeave extends TeacherLeave {
  teacherId: string;
  fullName: string;
  username: string;
  decidedByName: string | null;
  /** Lectures the leave covers in the branch (or all visible branches). */
  lectures: number;
  /** Of those, not started and still with the teacher on leave. */
  needsSubstitute: number;
}

/** Waiting leaves (oldest first), or those decided in the last 90 days. */
export async function listTeacherLeaves(
  branchId: string | null,
  open: boolean,
): Promise<StaffTeacherLeave[]> {
  const { data, error } = await supabase.rpc('teacher_leave_list', {
    p_branch: branchId ?? undefined,
    p_open: open,
  });
  if (error) fail(error);
  return data.map((row) => ({
    id: row.id,
    teacherId: row.teacher_id,
    fullName: row.full_name,
    username: row.username,
    fromDate: row.from_date,
    toDate: row.to_date,
    reason: row.reason,
    status: row.status as LeaveStatus,
    decisionNote: row.decision_note,
    decidedByName: row.decided_by_name,
    decidedAt: row.decided_at,
    createdAt: row.created_at,
    lectures: row.lectures,
    needsSubstitute: row.needs_substitute,
  }));
}

export interface TeacherLeaveDecision {
  id: string;
  approve: boolean;
  note: string;
}

export async function decideTeacherLeave(decision: TeacherLeaveDecision): Promise<void> {
  const { error } = await supabase.rpc('decide_teacher_leave', {
    p_id: decision.id,
    p_approve: decision.approve,
    p_note: decision.note,
  });
  if (error) fail(error);
}

export interface LeaveLectureRow {
  lectureId: string;
  branchId: string;
  startsAt: string;
  endsAt: string;
  subjectName: string;
  batchName: string;
  roomName: string | null;
  status: 'scheduled' | 'cancelled';
  /** Who teaches it now (the substitute once one is set). */
  teacherId: string;
  teacherName: string;
  started: boolean;
}

/** The lectures a leave covers in a branch, with who teaches each now. */
export async function listLeaveLectures(
  leaveId: string,
  branchId: string | null,
): Promise<LeaveLectureRow[]> {
  const { data, error } = await supabase.rpc('teacher_leave_lectures', {
    p_leave: leaveId,
    p_branch: branchId ?? undefined,
  });
  if (error) fail(error);
  return data.map((row) => ({
    lectureId: row.lecture_id,
    branchId: row.branch_id,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    subjectName: row.subject_name,
    batchName: row.batch_name,
    roomName: row.room_name,
    status: row.status as 'scheduled' | 'cancelled',
    teacherId: row.teacher_id,
    teacherName: row.teacher_name,
    started: row.started,
  }));
}

export interface SubstituteOption {
  teacherId: string;
  fullName: string;
  teachesSubject: boolean;
  busy: boolean;
  onLeave: boolean;
}

/** Teachers of the lecture's branch who could take it; free subject teachers first. */
export async function listSubstituteOptions(lectureId: string): Promise<SubstituteOption[]> {
  const { data, error } = await supabase.rpc('substitute_options', { p_lecture: lectureId });
  if (error) fail(error);
  return data.map((row) => ({
    teacherId: row.teacher_id,
    fullName: row.full_name,
    teachesSubject: row.teaches_subject,
    busy: row.busy,
    onLeave: row.on_leave,
  }));
}

export async function setSubstitute(lectureId: string, teacherId: string): Promise<void> {
  const { error } = await supabase.rpc('set_substitute', {
    p_lecture: lectureId,
    p_teacher: teacherId,
  });
  if (error) fail(error);
}

export async function removeSubstitute(lectureId: string): Promise<void> {
  const { error } = await supabase.rpc('remove_substitute', { p_lecture: lectureId });
  if (error) fail(error);
}
