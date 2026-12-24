// Accounts (Unit 10): the create-account, reset-password and change-username
// Edge Functions, and the database calls for usernames, deactivate, delete
// and restore. Screens come in Unit 11.
import { toAppError } from '@/lib/errors';

import type { AdminPermission } from './api';
import { invokeFunction as invoke } from './functions';
import { supabase } from './supabaseClient';

/**
 * Starting points for an Admin's switches (ui-context.md "Create admin");
 * the SuperAdmin fine-tunes them after picking one.
 */
export const PERMISSION_PRESETS = {
  branchManager: [
    'fees',
    'teacher_pay',
    'accounts',
    'academics',
    'enquiries',
    'reports',
    'announcements',
  ],
  frontDesk: ['enquiries', 'accounts', 'announcements'],
  academicCoordinator: ['academics', 'reports'],
} as const satisfies Record<string, readonly AdminPermission[]>;

export type PayModel = 'fixed_monthly' | 'per_lecture' | 'per_hour';

type StaffContact = {
  contact_email?: string;
  contact_phone?: string;
};

/** Body of create-account (validated again by the function). */
export type NewAccount =
  | ({
      role: 'admin';
      username: string;
      full_name: string;
      branch_id: string;
      permissions: AdminPermission[];
    } & StaffContact)
  | ({
      role: 'teacher';
      username: string;
      full_name: string;
      branch_ids: string[];
      pay_model: PayModel;
      rate_paise: number;
      subject_ids: string[];
    } & StaffContact)
  | {
      role: 'student';
      username: string;
      full_name: string;
      branch_id: string;
      batch_id: string;
      parent_name: string;
      parent_phone: string;
      parent_email?: string;
      student_phone?: string;
      /** "YYYY-MM-DD" */
      date_of_birth?: string;
      address?: string;
      school_name?: string;
      paper_consent?: {
        given_by_name: string;
        relation: 'mother' | 'father' | 'guardian';
        form_no: string;
      };
    };

export interface CreatedAccount {
  user_id: string;
  username: string;
  /** Students only. */
  admission_no: string | null;
  /** Shown once to the Admin; never stored by the app. */
  temporary_password: string;
  /** Where the login details were emailed (Unit 12), or null. */
  emailed_to: string | null;
}

export function createAccount(account: NewAccount): Promise<CreatedAccount> {
  return invoke<CreatedAccount>('create-account', account);
}

/** Returns the new temporary password, to show once. */
export async function resetPassword(userId: string): Promise<string> {
  const result = await invoke<{ temporary_password: string }>('reset-password', {
    user_id: userId,
  });
  return result.temporary_password;
}

export async function changeUsername(userId: string, username: string): Promise<void> {
  await invoke('change-username', { user_id: userId, username });
}

/** False when taken (ignoring case) or not in the username format. */
export async function usernameAvailable(username: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('username_available', { p_username: username });
  if (error) throw toAppError(error);
  return data;
}

export async function setPersonActive(userId: string, active: boolean): Promise<void> {
  const { error } = await supabase.rpc('set_person_active', { p_user: userId, p_active: active });
  if (error) throw toAppError(error);
}

/** Hidden at once; can be restored for 30 days, then anonymised. */
export async function deletePerson(userId: string): Promise<void> {
  const { error } = await supabase.rpc('delete_person', { p_user: userId });
  if (error) throw toAppError(error);
}

export async function restorePerson(userId: string): Promise<void> {
  const { error } = await supabase.rpc('restore_person', { p_user: userId });
  if (error) throw toAppError(error);
}

export async function updatePersonDetails(
  userId: string,
  details: { fullName: string; contactEmail?: string; contactPhone?: string },
): Promise<void> {
  const { error } = await supabase.rpc('update_person_details', {
    p_user: userId,
    p_full_name: details.fullName,
    p_contact_email: details.contactEmail ?? '',
    p_contact_phone: details.contactPhone ?? '',
  });
  if (error) throw toAppError(error);
}

export interface PersonInfo {
  /** "YYYY-MM-DD", or '' to clear it. */
  dateOfBirth: string;
  address: string;
}

/** A staff member's date of birth and address. */
export async function setPersonInfo(userId: string, info: PersonInfo): Promise<void> {
  const { error } = await supabase.rpc('set_person_info', {
    p_user: userId,
    p_date_of_birth: info.dateOfBirth || undefined,
    p_address: info.address,
  });
  if (error) throw toAppError(error);
}

/** Active, deactivated or deleted (can be restored for 30 days). */
export type PersonStatus = 'active' | 'inactive' | 'deleted';

export interface AdminAccount {
  id: string;
  username: string;
  fullName: string;
  contactEmail: string | null;
  contactPhone: string | null;
  dateOfBirth: string | null;
  address: string | null;
  status: PersonStatus;
  branchId: string | null;
  permissions: AdminPermission[];
}

function personStatus(row: { is_active: boolean; deleted_at: string | null }): PersonStatus {
  if (row.deleted_at) return 'deleted';
  return row.is_active ? 'active' : 'inactive';
}

/** SuperAdmin: every Admin, by name. Anonymised people are left out. */
export async function listAdmins(): Promise<AdminAccount[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select(
      'id, username, full_name, contact_email, contact_phone, date_of_birth, address, is_active, deleted_at, staff_branches(branch_id), admin_permissions(permission)',
    )
    .eq('role', 'admin')
    .is('anonymised_at', null)
    .order('full_name');
  if (error) throw toAppError(error);
  return data.map((row) => ({
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    dateOfBirth: row.date_of_birth,
    address: row.address,
    status: personStatus(row),
    branchId: row.staff_branches[0]?.branch_id ?? null,
    permissions: row.admin_permissions.map((p) => p.permission as AdminPermission),
  }));
}

/** SuperAdmin: sets an Admin's switches to exactly this list (one transaction). */
export async function setAdminPermissions(
  userId: string,
  current: readonly AdminPermission[],
  next: readonly AdminPermission[],
): Promise<void> {
  const same = current.length === next.length && current.every((p) => next.includes(p));
  if (same) return;
  const { error } = await supabase.rpc('set_admin_permissions', {
    p_user: userId,
    p_permissions: [...next],
  });
  if (error) throw toAppError(error);
}

export interface TeacherAccount {
  id: string;
  username: string;
  fullName: string;
  contactEmail: string | null;
  contactPhone: string | null;
  dateOfBirth: string | null;
  address: string | null;
  status: PersonStatus;
  /** Null when the caller may not see pay (no Accounts or Teacher pay switch). */
  payModel: PayModel | null;
  ratePaise: number | null;
  /** Branches the caller can see: all for the SuperAdmin, their own for an Admin. */
  branchIds: string[];
  /** Subjects in those branches. */
  subjects: TeacherSubject[];
}

/** Teachers who work in the branch, by name. Anonymised people are left out. */
export async function listTeachers(branchId: string): Promise<TeacherAccount[]> {
  const people = await supabase
    .from('profiles')
    .select(
      'id, username, full_name, contact_email, contact_phone, date_of_birth, address, is_active, deleted_at, staff_branches!inner(branch_id)',
    )
    .eq('role', 'teacher')
    .eq('staff_branches.branch_id', branchId)
    .is('anonymised_at', null)
    .order('full_name');
  if (people.error) throw toAppError(people.error);
  const ids = people.data.map((row) => row.id);
  // RLS limits both to the branches the caller may see; pay terms are this
  // branch's (none come back without the Accounts or Teacher pay switch).
  const [branches, subjects, terms] = await Promise.all([
    supabase.from('staff_branches').select('user_id, branch_id').in('user_id', ids),
    supabase
      .from('teacher_subjects')
      .select('teacher_id, subject_id, branch_id')
      .in('teacher_id', ids),
    supabase.rpc('branch_pay_terms', { p_branch: branchId }),
  ]);
  if (branches.error) throw toAppError(branches.error);
  if (terms.error) throw toAppError(terms.error);
  if (subjects.error) throw toAppError(subjects.error);
  return people.data.map((row) => ({
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    dateOfBirth: row.date_of_birth,
    address: row.address,
    status: personStatus(row),
    payModel:
      (terms.data.find((term) => term.teacher_id === row.id)?.pay_model as PayModel | undefined) ??
      null,
    ratePaise: terms.data.find((term) => term.teacher_id === row.id)?.rate_paise ?? null,
    branchIds: branches.data.filter((b) => b.user_id === row.id).map((b) => b.branch_id),
    subjects: subjects.data
      .filter((s) => s.teacher_id === row.id)
      .map((s) => ({ id: s.subject_id, branchId: s.branch_id })),
  }));
}

/** A teacher by exact username (any case), for adding them to a branch. */
export async function findTeacher(
  username: string,
): Promise<{ id: string; fullName: string } | null> {
  const { data, error } = await supabase.rpc('find_teacher', { p_username: username });
  if (error) throw toAppError(error);
  const row = data[0];
  return row ? { id: row.id, fullName: row.full_name } : null;
}

export async function addTeacherBranch(userId: string, branchId: string): Promise<void> {
  const { error } = await supabase.rpc('add_teacher_branch', {
    p_user: userId,
    p_branch: branchId,
  });
  if (error) throw toAppError(error);
}

/** Also drops their subjects of that branch. Refused for the last branch. */
export async function removeTeacherBranch(userId: string, branchId: string): Promise<void> {
  const { error } = await supabase.rpc('remove_teacher_branch', {
    p_user: userId,
    p_branch: branchId,
  });
  if (error) throw toAppError(error);
}

/** A teacher's pay in one branch from a month on (its first day is used). */
export async function setPayTerms(input: {
  userId: string;
  branchId: string;
  month: string;
  payModel: PayModel;
  ratePaise: number;
}): Promise<void> {
  const { error } = await supabase.rpc('set_pay_terms', {
    p_teacher: input.userId,
    p_branch: input.branchId,
    p_month: input.month,
    p_model: input.payModel,
    p_rate: input.ratePaise,
  });
  if (error) throw toAppError(error);
}

export interface TeacherSubject {
  id: string;
  branchId: string;
}

/** Sets the teacher's subjects to `next` (one transaction). */
export async function setTeacherSubjects(
  userId: string,
  current: readonly TeacherSubject[],
  next: readonly TeacherSubject[],
): Promise<void> {
  const same =
    current.length === next.length && current.every((s) => next.some((n) => n.id === s.id));
  if (same) return;
  const { error } = await supabase.rpc('set_teacher_subjects', {
    p_user: userId,
    p_subjects: next.map((s) => s.id),
  });
  if (error) throw toAppError(error);
}

/** Whether the caller may do this to the person (same rule the database applies). */
export async function canManagePerson(
  userId: string,
  action: 'edit' | 'delete' = 'edit',
): Promise<boolean> {
  const { data, error } = await supabase.rpc('can_manage_person', {
    p_user: userId,
    p_action: action,
  });
  if (error) throw toAppError(error);
  return data;
}

export interface StudentDetails {
  parentName: string;
  parentPhone: string;
  parentEmail: string;
  studentPhone: string;
  /** "YYYY-MM-DD" or "". */
  dateOfBirth: string;
  address: string;
  schoolName: string;
}

export interface StudentAccount extends StudentDetails {
  id: string;
  username: string;
  fullName: string;
  status: PersonStatus;
  admissionNo: string;
  admittedOn: string;
  /** The active enrolment's batch; null when none (left, or not placed). */
  batch: { id: string; name: string } | null;
  /** Their profile photo; null shows initials. */
  avatarFileId: string | null;
}

const STUDENT_COLUMNS =
  'id, admission_no, admitted_on, parent_name, parent_phone, parent_email, student_phone, ' +
  'date_of_birth, address, school_name, ' +
  'profiles!inner (username, full_name, is_active, deleted_at, anonymised_at, avatar_file_id), ' +
  'enrolments (status, batch_id, batches (name))';

interface StudentRow {
  id: string;
  admission_no: string;
  admitted_on: string;
  parent_name: string | null;
  parent_phone: string | null;
  parent_email: string | null;
  student_phone: string | null;
  date_of_birth: string | null;
  address: string | null;
  school_name: string | null;
  profiles: {
    username: string;
    full_name: string;
    is_active: boolean;
    deleted_at: string | null;
    avatar_file_id: string | null;
  };
  enrolments: { status: string; batch_id: string; batches: { name: string } | null }[];
}

function toStudent(row: StudentRow): StudentAccount {
  const active = row.enrolments.find((e) => e.status === 'active');
  return {
    id: row.id,
    username: row.profiles.username,
    fullName: row.profiles.full_name,
    status: personStatus(row.profiles),
    admissionNo: row.admission_no,
    admittedOn: row.admitted_on,
    avatarFileId: row.profiles.avatar_file_id,
    parentName: row.parent_name ?? '',
    parentPhone: row.parent_phone ?? '',
    parentEmail: row.parent_email ?? '',
    studentPhone: row.student_phone ?? '',
    dateOfBirth: row.date_of_birth ?? '',
    address: row.address ?? '',
    schoolName: row.school_name ?? '',
    batch: active ? { id: active.batch_id, name: active.batches?.name ?? '' } : null,
  };
}

/** Students of the branch, by name. Anonymised people are left out. */
export async function listStudents(branchId: string): Promise<StudentAccount[]> {
  const { data, error } = await supabase
    .from('students')
    .select(STUDENT_COLUMNS)
    .eq('branch_id', branchId)
    .is('profiles.anonymised_at', null)
    .overrideTypes<StudentRow[], { merge: false }>();
  if (error) throw toAppError(error);
  return data.map(toStudent).sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export async function getStudent(id: string): Promise<StudentAccount | null> {
  const { data, error } = await supabase
    .from('students')
    .select(STUDENT_COLUMNS)
    .eq('id', id)
    .is('profiles.anonymised_at', null)
    .maybeSingle()
    .overrideTypes<StudentRow | null, { merge: false }>();
  if (error) throw toAppError(error);
  return data ? toStudent(data) : null;
}

const blankToNull = (value: string) => (value.trim() === '' ? null : value.trim());

/** Name (profiles) and the student and parent details (students). */
export async function updateStudent(
  id: string,
  fullName: string,
  details: StudentDetails,
): Promise<void> {
  await updatePersonDetails(id, { fullName });
  const { error } = await supabase
    .from('students')
    .update({
      parent_name: blankToNull(details.parentName),
      parent_phone: blankToNull(details.parentPhone),
      parent_email: blankToNull(details.parentEmail)?.toLowerCase() ?? null,
      student_phone: blankToNull(details.studentPhone),
      date_of_birth: blankToNull(details.dateOfBirth),
      address: blankToNull(details.address),
      school_name: blankToNull(details.schoolName),
    })
    .eq('id', id);
  if (error) throw toAppError(error);
}

/** Active students per batch of the branch (batch id → count). */
export async function batchHeadcounts(branchId: string): Promise<Record<string, number>> {
  const { data, error } = await supabase
    .from('enrolments')
    .select('batch_id')
    .eq('branch_id', branchId)
    .eq('status', 'active');
  if (error) throw toAppError(error);
  const counts: Record<string, number> = {};
  for (const row of data) counts[row.batch_id] = (counts[row.batch_id] ?? 0) + 1;
  return counts;
}
