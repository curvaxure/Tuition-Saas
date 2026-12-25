// Recently deleted (canvas A-Deleted): people deleted in the last 30 days,
// who can still be restored (restore_person). After 30 days a daily job
// anonymises them. Row access follows RLS, so each person sees only the
// people of the branches they manage. Every error leaves as an AppError.
import { toAppError } from '@/lib/errors';

import { supabase } from './supabaseClient';

export type DeletedRole = 'student' | 'teacher' | 'admin';

export interface DeletedPerson {
  id: string;
  name: string;
  role: DeletedRole;
  deletedAt: string;
  branchIds: string[];
  /** Admission number for students. */
  detail: string | null;
}

const DAY = 24 * 60 * 60 * 1000;

/** Whole days left before the 30 days run out (0 on the last day). */
export function daysLeft(deletedAt: string, now = Date.now()): number {
  return Math.max(0, 30 - Math.floor((now - Date.parse(deletedAt)) / DAY));
}

export async function listDeletedPeople(): Promise<DeletedPerson[]> {
  const since = new Date(Date.now() - 30 * DAY).toISOString();
  const [staff, students] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, role, full_name, deleted_at, staff_branches(branch_id)')
      .in('role', ['teacher', 'admin'])
      .gt('deleted_at', since)
      .is('anonymised_at', null),
    supabase
      .from('students')
      .select('id, admission_no, branch_id, profiles!inner (full_name, deleted_at, anonymised_at)')
      .gt('profiles.deleted_at', since)
      .is('profiles.anonymised_at', null),
  ]);
  if (staff.error) throw toAppError(staff.error);
  if (students.error) throw toAppError(students.error);
  const people: DeletedPerson[] = [
    ...staff.data.map((row) => ({
      id: row.id,
      name: row.full_name,
      role: row.role as DeletedRole,
      deletedAt: row.deleted_at ?? '',
      branchIds: row.staff_branches.map((b) => b.branch_id),
      detail: null,
    })),
    ...students.data.map((row) => ({
      id: row.id,
      name: row.profiles.full_name,
      role: 'student' as const,
      deletedAt: row.profiles.deleted_at ?? '',
      branchIds: [row.branch_id],
      detail: row.admission_no,
    })),
  ];
  return people.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
}
