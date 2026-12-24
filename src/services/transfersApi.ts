// Branch transfers (Unit 39): the SuperAdmin moves a student to a batch
// in another branch; the unpaid fee moves with them.
import { toAppError } from '@/lib/errors';

import { supabase } from './supabaseClient';

export interface Transfer {
  id: string;
  studentName: string;
  admissionNo: string;
  fromBranch: string;
  toBranch: string;
  fromBatch: string;
  toBatch: string;
  /** "YYYY-MM-DD" */
  transferredOn: string;
  reason: string | null;
  carriedPaise: number;
  byName: string | null;
}

type Named = { name: string } | null;
interface TransferRow {
  id: string;
  transferred_on: string;
  reason: string | null;
  carried_paise: number;
  students: { admission_no: string; profiles: { full_name: string } | null } | null;
  from_branch: Named;
  to_branch: Named;
  from_batch: Named;
  to_batch: Named;
  creator: { full_name: string } | null;
}

/** Newest first; RLS shows the SuperAdmin every transfer. */
export async function listTransfers(): Promise<Transfer[]> {
  const { data, error } = await supabase
    .from('branch_transfers')
    .select(
      'id, transferred_on, reason, carried_paise, ' +
        'students (admission_no, profiles (full_name)), ' +
        'from_branch:branches!branch_transfers_from_branch_id_fkey (name), ' +
        'to_branch:branches!branch_transfers_to_branch_id_fkey (name), ' +
        'from_batch:batches!branch_transfers_from_batch_id_fkey (name), ' +
        'to_batch:batches!branch_transfers_to_batch_id_fkey (name), ' +
        'creator:profiles!branch_transfers_created_by_fkey (full_name)',
    )
    .order('transferred_on', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(200)
    .overrideTypes<TransferRow[], { merge: false }>();
  if (error) throw toAppError(error);
  return data.map((row) => ({
    id: row.id,
    studentName: row.students?.profiles?.full_name ?? '',
    admissionNo: row.students?.admission_no ?? '',
    fromBranch: row.from_branch?.name ?? '',
    toBranch: row.to_branch?.name ?? '',
    fromBatch: row.from_batch?.name ?? '',
    toBatch: row.to_batch?.name ?? '',
    transferredOn: row.transferred_on,
    reason: row.reason,
    carriedPaise: row.carried_paise,
    byName: row.creator?.full_name ?? null,
  }));
}

export interface TransferPreview {
  branchId: string;
  batchId: string;
  yearId: string;
  /** "YYYY-MM-DD": the earliest transfer date. */
  startsOn: string;
  hasPlan: boolean;
  /** Unpaid fee that moves to the new branch, and how much of it is due now. */
  carriedPaise: number;
  dueNowPaise: number;
}

export async function transferPreview(studentId: string): Promise<TransferPreview> {
  const { data, error } = await supabase.rpc('transfer_preview', { p_student: studentId });
  if (error) throw toAppError(error);
  const row = data as Record<string, unknown>;
  return {
    branchId: String(row.branch_id),
    batchId: String(row.batch_id),
    yearId: String(row.academic_year_id),
    startsOn: String(row.starts_on),
    hasPlan: row.has_plan === true,
    carriedPaise: Number(row.carried_paise ?? 0),
    dueNowPaise: Number(row.due_now_paise ?? 0),
  };
}

export async function transferStudent(input: {
  studentId: string;
  batchId: string;
  /** "YYYY-MM-DD" */
  on: string;
  reason: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc('transfer_student', {
    p_student: input.studentId,
    p_batch: input.batchId,
    p_on: input.on,
    p_reason: input.reason.trim() || undefined,
  });
  if (error) throw toAppError(error);
  return data;
}
