// My profile: the signed-in person's own details (read-only) and their
// photo. Changes to details go through an Admin (profile spec).
import { toAppError } from '@/lib/errors';

import type { AdminPermission, Role } from './api';
import { supabase } from './supabaseClient';

function fail(error: unknown): never {
  throw toAppError(error);
}

export interface MyStudentDetails {
  admissionNo: string;
  admittedOn: string;
  dateOfBirth: string | null;
  schoolName: string | null;
  studentPhone: string | null;
  parentName: string | null;
  parentPhone: string | null;
  parentEmail: string | null;
  address: string | null;
  /** "Class 9 · 9 State Evening"; null when not in a batch. */
  batch: string | null;
}

export interface MyDetails {
  id: string;
  role: Role;
  username: string;
  fullName: string;
  contactPhone: string | null;
  contactEmail: string | null;
  /** Null shows the default picture (initials). */
  avatarFileId: string | null;
  /** Staff; students have theirs under `student`. */
  dateOfBirth: string | null;
  address: string | null;
  joinedOn: string | null;
  branches: string[];
  student: MyStudentDetails | null;
  /** Teachers only. */
  subjects: string[] | null;
  /** Admins only. */
  permissions: AdminPermission[] | null;
  /**
   * Parents: the phone and email the centre keeps on their parent link
   * (the student record), when my_profile returns them; null otherwise.
   */
  parentPhone: string | null;
  parentEmail: string | null;
}

type Raw = Record<string, unknown>;
const str = (value: unknown): string | null => (typeof value === 'string' ? value : null);
const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

export async function getMyDetails(): Promise<MyDetails> {
  const { data, error } = await supabase.rpc('my_profile');
  if (error) fail(error);
  if (!data || typeof data !== 'object') throw toAppError({ code: 'P0002' });
  const row = data as Raw;
  const student = row.student && typeof row.student === 'object' ? (row.student as Raw) : null;
  return {
    id: str(row.id) ?? '',
    role: str(row.role) as Role,
    username: str(row.username) ?? '',
    fullName: str(row.full_name) ?? '',
    contactPhone: str(row.contact_phone),
    contactEmail: str(row.contact_email),
    avatarFileId: str(row.avatar_file_id),
    dateOfBirth: str(row.date_of_birth),
    address: str(row.address),
    joinedOn: str(row.joined_on),
    branches: strings(row.branches),
    parentPhone: str(row.parent_phone),
    parentEmail: str(row.parent_email),
    student: student
      ? {
          admissionNo: str(student.admission_no) ?? '',
          admittedOn: str(student.admitted_on) ?? '',
          dateOfBirth: str(student.date_of_birth),
          schoolName: str(student.school_name),
          studentPhone: str(student.student_phone),
          parentName: str(student.parent_name),
          parentPhone: str(student.parent_phone),
          parentEmail: str(student.parent_email),
          address: str(student.address),
          batch: str(student.batch),
        }
      : null,
    subjects: Array.isArray(row.subjects) ? strings(row.subjects) : null,
    permissions: Array.isArray(row.permissions)
      ? (strings(row.permissions) as AdminPermission[])
      : null,
  };
}

/** Sets the caller's photo (an uploaded 'avatar' image), or with null removes it. */
export async function setMyAvatar(fileId: string | null): Promise<void> {
  const { error } = await supabase.rpc('set_my_avatar', {
    p_file: fileId as unknown as string,
  });
  if (error) fail(error);
}
