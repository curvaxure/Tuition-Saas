// Consent and data requests (Unit 40): a parent asks for a copy of the
// student's data, deletion, or consent withdrawal; the office (Accounts
// switch, or the SuperAdmin) handles it.
import { toAppError } from '@/lib/errors';

import { invokeFunction } from './functions';
import { supabase } from './supabaseClient';

export type DataRequestKind = 'export' | 'delete' | 'withdraw_consent';
export type DataRequestStatus = 'open' | 'done' | 'rejected';

export interface DataRequest {
  id: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  branchName: string;
  kind: DataRequestKind;
  status: DataRequestStatus;
  requestedBy: string;
  /** "YYYY-MM-DD" */
  receivedOn: string;
  note: string | null;
  handledAt: string | null;
  handledBy: string | null;
}

interface RequestRow {
  id: string;
  student_id: string;
  kind: DataRequestKind;
  status: DataRequestStatus;
  requested_by: string;
  received_on: string;
  note: string | null;
  handled_at: string | null;
  students: { admission_no: string; profiles: { full_name: string } | null } | null;
  branches: { name: string } | null;
  handler: { full_name: string } | null;
}

const COLUMNS =
  'id, student_id, kind, status, requested_by, received_on, note, handled_at, ' +
  'students (admission_no, profiles (full_name)), branches (name), ' +
  'handler:profiles!data_requests_handled_by_fkey (full_name)';

function toRequest(row: RequestRow): DataRequest {
  return {
    id: row.id,
    studentId: row.student_id,
    studentName: row.students?.profiles?.full_name ?? '',
    admissionNo: row.students?.admission_no ?? '',
    branchName: row.branches?.name ?? '',
    kind: row.kind,
    status: row.status,
    requestedBy: row.requested_by,
    receivedOn: row.received_on,
    note: row.note,
    handledAt: row.handled_at,
    handledBy: row.handler?.full_name ?? null,
  };
}

/** Open first, then newest. RLS: the office sees its branches; a student their own. */
export async function listDataRequests(): Promise<DataRequest[]> {
  const { data, error } = await supabase
    .from('data_requests')
    .select(COLUMNS)
    .order('status', { ascending: true })
    .order('received_on', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(300)
    .overrideTypes<RequestRow[], { merge: false }>();
  if (error) throw toAppError(error);
  return data.map(toRequest);
}

/** Student (parent acting): ask the office. */
export async function askDataRequest(input: {
  kind: DataRequestKind;
  requestedBy: string;
  note: string;
}): Promise<void> {
  const { error } = await supabase.rpc('ask_data_request', {
    p_kind: input.kind,
    p_requested_by: input.requestedBy.trim(),
    p_note: input.note.trim() || undefined,
  });
  if (error) throw toAppError(error);
}

/** Office: a request received on paper or by phone. */
export async function logDataRequest(input: {
  studentId: string;
  kind: DataRequestKind;
  requestedBy: string;
  note: string;
}): Promise<void> {
  const row = {
    student_id: input.studentId,
    kind: input.kind,
    requested_by: input.requestedBy.trim(),
    note: input.note.trim() || null,
  };
  // branch_id is copied from the student by a trigger (and not granted).
  const { error } = await supabase
    .from('data_requests')
    .insert(row as typeof row & { branch_id: string });
  if (error) throw toAppError(error);
}

/** Office: done (does what was asked) or rejected (needs a note). */
export async function handleDataRequest(input: {
  id: string;
  status: 'done' | 'rejected';
  note: string;
}): Promise<void> {
  const { error } = await supabase.rpc('handle_data_request', {
    p_request: input.id,
    p_status: input.status,
    p_note: input.note.trim() || undefined,
  });
  if (error) throw toAppError(error);
}

export interface ConsentRecord {
  id: string;
  method: 'app' | 'paper';
  givenBy: string;
  relation: 'mother' | 'father' | 'guardian';
  paperFormNo: string | null;
  givenAt: string;
  withdrawnAt: string | null;
  policyVersion: string;
}

export async function studentConsents(studentId: string): Promise<ConsentRecord[]> {
  const { data, error } = await supabase.rpc('student_consents', { p_student: studentId });
  if (error) throw toAppError(error);
  return data.map((row) => ({
    id: row.id,
    method: row.method as ConsentRecord['method'],
    givenBy: row.given_by_name,
    relation: row.relation as ConsentRecord['relation'],
    paperFormNo: row.paper_form_no,
    givenAt: row.given_at,
    withdrawnAt: row.withdrawn_at,
    policyVersion: row.policy_version,
  }));
}

/** Office: a download link (10 minutes) to the student's data as JSON. */
export async function exportStudentData(studentId: string): Promise<string> {
  const result = await invokeFunction<{ url: string }>('export-student-data', {
    student_id: studentId,
  });
  return result.url;
}
