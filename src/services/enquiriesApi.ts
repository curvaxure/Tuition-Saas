// Enquiries (Unit 34). Everything goes through database functions that
// check who may (context/specs/34-enquiries.md). Every error leaves this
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

/** SQL null for an argument without a default. */
const SQL_NULL = null as unknown as string;

export const ENQUIRY_STATUSES = ['new', 'contacted', 'trial', 'joined', 'lost'] as const;
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const ENQUIRY_SOURCES = [
  'walk_in',
  'phone',
  'website',
  'referral',
  'social',
  'newspaper',
  'other',
] as const;
export type EnquirySource = (typeof ENQUIRY_SOURCES)[number];

export interface Enquiry {
  id: string;
  branchId: string;
  branchName: string;
  studentName: string;
  parentName: string | null;
  phone: string;
  email: string | null;
  classId: string | null;
  className: string | null;
  schoolName: string | null;
  source: EnquirySource;
  status: EnquiryStatus;
  followUpOn: string | null;
  notes: string | null;
  convertedStudentId: string | null;
  convertedStudentName: string | null;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Enquiries of a branch (null: every branch the caller may), or one by id. */
export async function listEnquiries(branchId: string | null, id?: string): Promise<Enquiry[]> {
  const { data, error } = await supabase.rpc('enquiry_list', {
    ...(branchId ? { p_branch: branchId } : {}),
    ...(id ? { p_id: id } : {}),
  });
  if (error) fail(error);
  return (data ?? []).map((row) => ({
    id: row.id,
    branchId: row.branch_id,
    branchName: row.branch_name,
    studentName: row.student_name,
    parentName: row.parent_name,
    phone: row.phone,
    email: row.email,
    classId: row.class_id,
    className: row.class_name,
    schoolName: row.school_name,
    source: row.source as EnquirySource,
    status: row.status as EnquiryStatus,
    followUpOn: row.follow_up_on,
    notes: row.notes,
    convertedStudentId: row.converted_student_id,
    convertedStudentName: row.converted_student_name,
    createdByName: row.created_by_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function getEnquiry(id: string): Promise<Enquiry | null> {
  return (await listEnquiries(null, id))[0] ?? null;
}

export interface EnquiryInput {
  id: string | null;
  branchId: string;
  studentName: string;
  parentName: string;
  phone: string;
  email: string;
  classId: string | null;
  schoolName: string;
  source: EnquirySource;
  status: EnquiryStatus;
  followUpOn: string | null;
  notes: string;
}

export async function saveEnquiry(input: EnquiryInput): Promise<string> {
  const { data, error } = await supabase.rpc('save_enquiry', {
    p_id: input.id ?? SQL_NULL,
    p_branch: input.branchId,
    p_student_name: input.studentName,
    p_parent_name: input.parentName,
    p_phone: input.phone,
    p_email: input.email,
    p_class: input.classId ?? SQL_NULL,
    p_school: input.schoolName,
    p_source: input.source,
    p_status: input.status,
    p_follow_up_on: input.followUpOn ?? SQL_NULL,
    p_notes: input.notes,
  });
  if (error) failChange(error, input.id);
  return data;
}

export async function deleteEnquiry(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_enquiry', { p_id: id });
  if (error) failChange(error);
}

/** After admitting the student from an enquiry. */
export async function linkEnquiryStudent(input: { id: string; studentId: string }): Promise<void> {
  const { error } = await supabase.rpc('link_enquiry_student', {
    p_id: input.id,
    p_student: input.studentId,
  });
  if (error) fail(error);
}

/** Open enquiries with a follow-up due today or earlier (0 without the right). */
export async function followUpsDue(branchId: string | null): Promise<number> {
  const { data, error } = await supabase.rpc('enquiry_followups_due', {
    ...(branchId ? { p_branch: branchId } : {}),
  });
  if (error) fail(error);
  return data ?? 0;
}
