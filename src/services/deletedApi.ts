// Recently deleted (canvas A-Deleted, W-A-Deleted): people deleted in the
// last 30 days, who can still be restored before their details are
// removed, enquiries and notes deleted in the last 30 days, and rooms made
// inactive. Row-level security limits people and rooms to the caller's
// branches (deleted people need the Accounts switch); deleted_items()
// returns only the enquiries and notes the caller may restore. Every
// Supabase error leaves this file as an AppError.
import { toAppError } from '@/lib/errors';

import { supabase } from './supabaseClient';

/** Days a deleted person can be restored (matches restore_person()). */
export const RESTORE_DAYS = 30;

export type DeletedKind = 'student' | 'teacher' | 'admin' | 'enquiry' | 'note' | 'room';

export interface DeletedItem {
  /** Unique across kinds ("person:<id>", "enquiry:<id>", "note:<id>", "room:<id>"). */
  key: string;
  kind: DeletedKind;
  id: string;
  name: string;
  /** Batch of a student, parent of an enquiry, subject of a note, branch
   * for staff and rooms; '' when unknown. */
  where: string;
  /** When it was deleted; null for a room (made inactive, no date kept). */
  deletedAt: string | null;
}

function cutoff(now: Date): string {
  return new Date(now.getTime() - RESTORE_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

interface StudentRow {
  id: string;
  profiles: { full_name: string; deleted_at: string | null };
  enrolments: { status: string; batches: { name: string } | null }[];
}

interface StaffRow {
  id: string;
  role: string;
  full_name: string;
  deleted_at: string | null;
}

/** Restorable items of a branch, newest first (rooms last). */
export async function listDeleted(
  branchId: string,
  branchName: string,
  now: Date = new Date(),
): Promise<DeletedItem[]> {
  const since = cutoff(now);
  const [students, staff, records, rooms] = await Promise.all([
    supabase
      .from('students')
      .select(
        'id, profiles!inner (full_name, deleted_at, anonymised_at), enrolments (status, batches (name))',
      )
      .eq('branch_id', branchId)
      .gt('profiles.deleted_at', since)
      .is('profiles.anonymised_at', null)
      .overrideTypes<StudentRow[], { merge: false }>(),
    supabase
      .from('profiles')
      .select('id, role, full_name, deleted_at, staff_branches!inner (branch_id)')
      .in('role', ['teacher', 'admin'])
      .eq('staff_branches.branch_id', branchId)
      .gt('deleted_at', since)
      .is('anonymised_at', null)
      .overrideTypes<StaffRow[], { merge: false }>(),
    supabase.rpc('deleted_items', { p_branch: branchId }),
    supabase
      .from('rooms')
      .select('id, name')
      .eq('branch_id', branchId)
      .eq('is_active', false)
      .order('name'),
  ]);
  if (students.error) throw toAppError(students.error);
  if (staff.error) throw toAppError(staff.error);
  if (records.error) throw toAppError(records.error);
  if (rooms.error) throw toAppError(rooms.error);

  const people: DeletedItem[] = [
    ...students.data.map((row) => ({
      key: `person:${row.id}`,
      kind: 'student' as const,
      id: row.id,
      name: row.profiles.full_name,
      where:
        (row.enrolments.find((e) => e.status === 'active') ?? row.enrolments[0])?.batches?.name ??
        '',
      deletedAt: row.profiles.deleted_at,
    })),
    ...staff.data.map((row) => ({
      key: `person:${row.id}`,
      kind: row.role === 'admin' ? ('admin' as const) : ('teacher' as const),
      id: row.id,
      name: row.full_name,
      where: branchName,
      deletedAt: row.deleted_at,
    })),
    ...records.data
      .filter((row) => row.kind === 'enquiry' || row.kind === 'note')
      .map((row) => ({
        key: `${row.kind}:${row.id}`,
        kind: row.kind as 'enquiry' | 'note',
        id: row.id,
        name: row.title,
        where: row.detail ?? '',
        deletedAt: row.deleted_at,
      })),
  ].sort((a, b) => (b.deletedAt ?? '').localeCompare(a.deletedAt ?? ''));

  return [
    ...people,
    ...rooms.data.map((row) => ({
      key: `room:${row.id}`,
      kind: 'room' as const,
      id: row.id,
      name: row.name,
      where: branchName,
      deletedAt: null,
    })),
  ];
}

/** Days left to restore a person deleted at `deletedAt` (0 on the last day). */
export function daysLeft(deletedAt: string, now: Date = new Date()): number {
  const gone = Math.floor((now.getTime() - new Date(deletedAt).getTime()) / (24 * 60 * 60 * 1000));
  return Math.max(0, RESTORE_DAYS - gone);
}

/** Brings a person, enquiry, note or room back. */
export async function restoreItem(item: Pick<DeletedItem, 'kind' | 'id'>): Promise<void> {
  if (item.kind === 'room') {
    const { error } = await supabase.from('rooms').update({ is_active: true }).eq('id', item.id);
    if (error) throw toAppError(error);
    return;
  }
  if (item.kind === 'enquiry' || item.kind === 'note') {
    const { error } = await supabase.rpc('restore_item', { p_kind: item.kind, p_id: item.id });
    if (error) throw toAppError(error);
    return;
  }
  const { error } = await supabase.rpc('restore_person', { p_user: item.id });
  if (error) throw toAppError(error);
}
