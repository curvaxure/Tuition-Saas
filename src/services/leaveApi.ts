// Student self absence (Unit 17). A student asks for days off; an
// Admin with the Academics switch calls the parent and approves or
// rejects with a call note. Writes go through database functions, which
// check who may do what. Every Supabase error leaves this file as an
// AppError.
import { toAppError } from '@/lib/errors';

import { supabase } from './supabaseClient';

function fail(error: unknown): never {
  throw toAppError(error);
}

export type LeaveStatus = 'pending' | 'approved' | 'rejected' | 'withdrawn';

export interface MyLeave {
  id: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: LeaveStatus;
  decidedAt: string | null;
  createdAt: string;
}

/** The signed-in student's requests, latest days first. */
export async function listMyLeave(): Promise<MyLeave[]> {
  const { data, error } = await supabase
    .from('leave_requests')
    .select('id, from_date, to_date, reason, status, decided_at, created_at')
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

export interface LeaveLecture {
  lectureId: string;
  startsAt: string;
  subjectName: string;
}

/** The student's lectures on those days that have not started (what the leave would cover). */
export async function previewLeave(from: string, to: string): Promise<LeaveLecture[]> {
  const { data, error } = await supabase.rpc('leave_preview', { p_from: from, p_to: to });
  if (error) fail(error);
  return data.map((row) => ({
    lectureId: row.lecture_id,
    startsAt: row.starts_at,
    subjectName: row.subject_name,
  }));
}

export interface LeaveInput {
  fromDate: string;
  toDate: string;
  reason: string;
}

/** Sends a request to the branch; returns its id. */
export async function requestLeave(input: LeaveInput): Promise<string> {
  const { data, error } = await supabase.rpc('request_leave', {
    p_from: input.fromDate,
    p_to: input.toDate,
    p_reason: input.reason,
  });
  if (error) fail(error);
  return data;
}

/** Takes back a request that is still waiting. */
export async function withdrawLeave(id: string): Promise<void> {
  const { error } = await supabase.rpc('withdraw_leave', { p_id: id });
  if (error) fail(error);
}

export interface LeaveRequest {
  id: string;
  studentId: string;
  fullName: string;
  admissionNo: string;
  batchName: string;
  branchId: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: LeaveStatus;
  callNote: string | null;
  decidedByName: string | null;
  decidedAt: string | null;
  createdAt: string;
  parentName: string | null;
  parentPhone: string | null;
  studentPhone: string | null;
  /** Scheduled lectures of the batch on those days. */
  lectures: number;
}

/**
 * Requests for the Admin: `open` lists the waiting ones (oldest first),
 * otherwise those decided or withdrawn in the last 90 days.
 */
export async function listLeaveRequests(
  branchId: string | null,
  open: boolean,
): Promise<LeaveRequest[]> {
  const { data, error } = await supabase.rpc('leave_request_list', {
    p_branch: branchId ?? undefined,
    p_open: open,
  });
  if (error) fail(error);
  return data.map((row) => ({
    id: row.id,
    studentId: row.student_id,
    fullName: row.full_name,
    admissionNo: row.admission_no,
    batchName: row.batch_name,
    branchId: row.branch_id,
    fromDate: row.from_date,
    toDate: row.to_date,
    reason: row.reason,
    status: row.status as LeaveStatus,
    callNote: row.call_note,
    decidedByName: row.decided_by_name,
    decidedAt: row.decided_at,
    createdAt: row.created_at,
    parentName: row.parent_name,
    parentPhone: row.parent_phone,
    studentPhone: row.student_phone,
    lectures: row.lectures,
  }));
}

export interface Decision {
  id: string;
  approve: boolean;
  callNote: string;
}

/** Approves or rejects after the call. Final. */
export async function decideLeave(decision: Decision): Promise<void> {
  const { error } = await supabase.rpc('decide_leave', {
    p_id: decision.id,
    p_approve: decision.approve,
    p_call_note: decision.callNote,
  });
  if (error) fail(error);
}
