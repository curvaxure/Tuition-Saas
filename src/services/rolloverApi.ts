// Year rollover and promotion (Unit 35). Everything goes through database
// functions that check who may (context/specs/35-year-rollover.md). Every
// error leaves this file as an AppError.
import { toAppError } from '@/lib/errors';

import { supabase } from './supabaseClient';

function fail(error: unknown): never {
  throw toAppError(error);
}

export interface CopyResult {
  branchId: string;
  branchName: string;
  batchesCopied: number;
  batchesSkipped: number;
  subjectsCopied: number;
  feesCopied: number;
}

/** SuperAdmin: copies every branch's batches, subjects and fees into a later year. */
export async function copyYearSetup(input: {
  fromYearId: string;
  toYearId: string;
}): Promise<CopyResult[]> {
  const { data, error } = await supabase.rpc('copy_year_setup', {
    p_from: input.fromYearId,
    p_to: input.toYearId,
  });
  if (error) fail(error);
  return (data ?? []).map((row) => ({
    branchId: row.branch_id,
    branchName: row.branch_name,
    batchesCopied: row.batches_copied,
    batchesSkipped: row.batches_skipped,
    subjectsCopied: row.subjects_copied,
    feesCopied: row.fees_copied,
  }));
}

export interface PromotionBatch {
  batchId: string;
  name: string;
  className: string;
  active: number;
  moved: number;
}

export async function listPromotionBatches(
  branchId: string,
  yearId: string,
): Promise<PromotionBatch[]> {
  const { data, error } = await supabase.rpc('promotion_batches', {
    p_branch: branchId,
    p_year: yearId,
  });
  if (error) fail(error);
  return (data ?? []).map((row) => ({
    batchId: row.batch_id,
    name: row.name,
    className: row.class_name,
    active: row.active,
    moved: row.moved,
  }));
}

export interface Candidate {
  studentId: string;
  fullName: string;
  admissionNo: string;
  /** Last year's unpaid balance; null without the Fees switch or a plan. */
  outstandingPaise: number | null;
  nextBatchId: string | null;
  sameBatchId: string | null;
}

export async function listCandidates(batchId: string, toYearId: string): Promise<Candidate[]> {
  const { data, error } = await supabase.rpc('promotion_candidates', {
    p_batch: batchId,
    p_to_year: toYearId,
  });
  if (error) fail(error);
  return (data ?? []).map((row) => ({
    studentId: row.student_id,
    fullName: row.full_name,
    admissionNo: row.admission_no,
    outstandingPaise: row.outstanding_paise,
    nextBatchId: row.next_batch_id,
    sameBatchId: row.same_batch_id,
  }));
}

export type MoveAction = 'promote' | 'repeat' | 'leave';

export interface Move {
  studentId: string;
  action: MoveAction;
  batchId: string | null;
}

export interface PromotionResult {
  promoted: number;
  repeated: number;
  left: number;
  /** Moving later, on the new batch's start date. */
  scheduled: number;
  feePlans: number;
  feePlansMissing: number;
}

export async function promoteStudents(input: {
  fromBatchId: string;
  toYearId: string;
  moves: Move[];
}): Promise<PromotionResult> {
  const { data, error } = await supabase.rpc('promote_students', {
    p_from_batch: input.fromBatchId,
    p_to_year: input.toYearId,
    p_moves: input.moves.map((m) =>
      m.action === 'leave'
        ? { student_id: m.studentId, action: 'leave' }
        : { student_id: m.studentId, action: m.action, batch_id: m.batchId },
    ),
  });
  if (error) fail(error);
  const raw = (data ?? {}) as Record<string, unknown>;
  return {
    promoted: Number(raw.promoted ?? 0),
    scheduled: Number(raw.scheduled ?? 0),
    repeated: Number(raw.repeated ?? 0),
    left: Number(raw.left ?? 0),
    feePlans: Number(raw.fee_plans ?? 0),
    feePlansMissing: Number(raw.fee_plans_missing ?? 0),
  };
}
