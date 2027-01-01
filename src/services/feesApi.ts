// Fees (Unit 18). Money is integer paise everywhere. Reads go through
// database functions (student_fees, fee_dues, payments_between) that check
// the Fees switch; recording and reversing a payment go through Edge
// Functions so the receipt PDF and email happen in the same step. Every
// error leaves this file as an AppError.
import { toAppError } from '@/lib/errors';

import { invokeFunction } from './functions';
import { supabase } from './supabaseClient';

function fail(error: unknown): never {
  throw toAppError(error);
}

export type PaymentMode = 'cash' | 'upi' | 'bank' | 'cheque';
export type InstallmentStatus = 'paid' | 'part_paid' | 'overdue' | 'due' | 'upcoming';
export type AdjustmentKind = 'discount' | 'scholarship' | 'fine' | 'waiver' | 'carried_forward';

export interface FeeTotals {
  openingPaise: number;
  installmentsPaise: number;
  installmentsDuePaise: number;
  finesPaise: number;
  discountsPaise: number;
  scholarshipsPaise: number;
  waiversPaise: number;
  paidPaise: number;
  refundedPaise: number;
  /** Due to date; negative when paid ahead. */
  dueNowPaise: number;
  /** Left for the whole year. */
  outstandingPaise: number;
  /**
   * Moved to another plan (no longer due here): to next year's at promotion,
   * or to another branch's on a move. A move undone by the student coming
   * back is left out.
   */
  carriedPaise: number;
}

export interface Installment {
  id: string;
  seq: number;
  amountPaise: number;
  dueOn: string;
  coveredPaise: number;
  status: InstallmentStatus;
}

export interface Adjustment {
  id: string;
  kind: AdjustmentKind;
  amountPaise: number;
  reason: string;
  createdAt: string;
  /** Set on automatic late fees (one per installment). */
  lateFee: boolean;
  /** Set on a waiver that cancels a fine. */
  waivesId: string | null;
  /** Set on a fine that has been waived. */
  waived: boolean;
  createdBy: string | null;
  /**
   * On a 'carried_forward' made by a branch move (not a year-end carry):
   * the branch the student moved to.
   */
  movedTo: string | null;
  /** How much of that move was undone by the student coming back. */
  undonePaise: number;
  /** The day the student came back, when they did. */
  backOn: string | null;
}

export interface Refund {
  id: string;
  amountPaise: number;
  mode: PaymentMode;
  reference: string | null;
  reason: string;
  refundedOn: string;
  refundedBy: string | null;
  createdAt: string;
}

export interface Payment {
  id: string;
  amountPaise: number;
  mode: PaymentMode;
  reference: string | null;
  paidOn: string;
  /** Set on reversals. */
  reason: string | null;
  reversesPaymentId: string | null;
  reversed: boolean;
  receiptId: string | null;
  receiptNumber: string | null;
  receiptFileId: string | null;
  receivedBy: string | null;
  createdAt: string;
}

export interface Reminder {
  id: string;
  amountPaise: number;
  message: string;
  /** 'app_email' when the parent was emailed too. */
  channel: 'app' | 'app_email';
  sentBy: string | null;
  sentAt: string;
}

export interface StudentFees {
  planId: string;
  academicYearId: string;
  yearLabel: string;
  batchName: string;
  totals: FeeTotals;
  installments: Installment[];
  adjustments: Adjustment[];
  payments: Payment[];
  refunds: Refund[];
  reminders: Reminder[];
}

type Json = Record<string, unknown>;
const num = (value: unknown) => Number(value ?? 0);
const str = (value: unknown) => (value === null || value === undefined ? null : String(value));

function toTotals(raw: Json): FeeTotals {
  return {
    openingPaise: num(raw.opening_paise),
    installmentsPaise: num(raw.installments_paise),
    installmentsDuePaise: num(raw.installments_due_paise),
    finesPaise: num(raw.fines_paise),
    discountsPaise: num(raw.discounts_paise),
    scholarshipsPaise: num(raw.scholarships_paise),
    waiversPaise: num(raw.waivers_paise),
    paidPaise: num(raw.paid_paise),
    refundedPaise: num(raw.refunded_paise),
    dueNowPaise: num(raw.due_now_paise),
    outstandingPaise: num(raw.outstanding_paise),
    carriedPaise: num(raw.carried_paise),
  };
}

/** Parses student_fees() (exported for tests). */
export function toStudentFees(raw: Json): StudentFees {
  return {
    planId: String(raw.plan_id),
    academicYearId: String(raw.academic_year_id),
    yearLabel: String(raw.year_label),
    batchName: String(raw.batch_name),
    totals: toTotals((raw.totals ?? {}) as Json),
    installments: ((raw.installments ?? []) as Json[]).map((row) => ({
      id: String(row.installment_id),
      seq: num(row.seq),
      amountPaise: num(row.amount_paise),
      dueOn: String(row.due_on),
      coveredPaise: num(row.covered_paise),
      status: row.status as InstallmentStatus,
    })),
    adjustments: ((raw.adjustments ?? []) as Json[]).map((row) => ({
      id: String(row.id),
      kind: row.kind as AdjustmentKind,
      amountPaise: num(row.amount_paise),
      reason: String(row.reason),
      createdAt: String(row.created_at),
      lateFee: row.late_fee === true,
      waivesId: str(row.waives_id),
      waived: row.waived === true,
      createdBy: str(row.created_by),
      movedTo: str(row.moved_to),
      undonePaise: num(row.undone_paise),
      backOn: str(row.back_on),
    })),
    refunds: ((raw.refunds ?? []) as Json[]).map((row) => ({
      id: String(row.id),
      amountPaise: num(row.amount_paise),
      mode: row.mode as PaymentMode,
      reference: str(row.reference),
      reason: String(row.reason),
      refundedOn: String(row.refunded_on),
      refundedBy: str(row.refunded_by),
      createdAt: String(row.created_at),
    })),
    payments: ((raw.payments ?? []) as Json[]).map((row) => ({
      id: String(row.id),
      amountPaise: num(row.amount_paise),
      mode: row.mode as PaymentMode,
      reference: str(row.reference),
      paidOn: String(row.paid_on),
      reason: str(row.reason),
      reversesPaymentId: str(row.reverses_payment_id),
      reversed: row.reversed === true,
      receiptId: str(row.receipt_id),
      receiptNumber: str(row.receipt_number),
      receiptFileId: str(row.receipt_file_id),
      receivedBy: str(row.received_by),
      createdAt: String(row.created_at),
    })),
    reminders: ((raw.reminders ?? []) as Json[]).map((row) => ({
      id: String(row.id),
      amountPaise: num(row.amount_paise),
      message: String(row.message),
      channel: row.channel as Reminder['channel'],
      sentBy: str(row.sent_by),
      sentAt: String(row.sent_at),
    })),
  };
}

/** A student's fees for their current year (or `yearId`); null when no plan exists. */
export async function getStudentFees(
  studentId: string,
  yearId?: string,
): Promise<StudentFees | null> {
  const { data, error } = await supabase.rpc('student_fees', {
    p_student: studentId,
    p_year: yearId,
  });
  if (error) fail(error);
  return data ? toStudentFees(data as Json) : null;
}

/** The academic year of a fee plan. */
export async function getPlanYear(planId: string): Promise<string> {
  const { data, error } = await supabase
    .from('fee_plans')
    .select('academic_year_id')
    .eq('id', planId)
    .single();
  if (error) fail(error);
  return data.academic_year_id;
}

export interface DueRow {
  planId: string;
  studentId: string;
  fullName: string;
  admissionNo: string;
  batchName: string;
  branchId: string;
  totalPaise: number;
  dueNowPaise: number;
  outstandingPaise: number;
  installmentsDue: number;
  /** Null when nothing is overdue. */
  overdueDays: number | null;
  lastPaidOn: string | null;
}

/** Dues of a branch (all the caller's branches when null), highest due first. */
export async function listDues(branchId: string | null): Promise<DueRow[]> {
  const { data, error } = await supabase.rpc('fee_dues', { p_branch: branchId ?? undefined });
  if (error) fail(error);
  return data.map((row) => ({
    planId: row.plan_id,
    studentId: row.student_id,
    fullName: row.full_name,
    admissionNo: row.admission_no,
    batchName: row.batch_name,
    branchId: row.branch_id,
    totalPaise: Number(row.total_paise),
    dueNowPaise: Number(row.due_now_paise),
    outstandingPaise: Number(row.outstanding_paise),
    installmentsDue: row.installments_due,
    overdueDays: row.overdue_days,
    lastPaidOn: row.last_paid_on,
  }));
}

export interface PaymentRow extends Payment {
  studentId: string;
  fullName: string;
  admissionNo: string;
}

/** Payments and reversals of a branch between two dates (at most a year), newest first. */
export async function listPayments(
  branchId: string,
  from: string,
  to: string,
): Promise<PaymentRow[]> {
  const { data, error } = await supabase.rpc('payments_between', {
    p_branch: branchId,
    p_from: from,
    p_to: to,
  });
  if (error) fail(error);
  return data.map((row) => ({
    id: row.payment_id,
    studentId: row.student_id,
    fullName: row.full_name,
    admissionNo: row.admission_no,
    amountPaise: Number(row.amount_paise),
    mode: row.mode as PaymentMode,
    reference: row.reference,
    paidOn: row.paid_on,
    reason: row.reason,
    reversesPaymentId: row.reverses_payment_id,
    reversed: row.reversed,
    receiptId: row.receipt_id,
    receiptNumber: row.receipt_number,
    receiptFileId: row.receipt_file_id,
    receivedBy: row.received_by,
    createdAt: row.created_at,
  }));
}

export interface PlanInput {
  studentId: string;
  discountPaise: number;
  scholarshipPaise: number;
  openingDuePaise: number;
  note?: string;
}

/** Creates the student's plan from their batch fee; returns the plan id. */
export async function createFeePlan(input: PlanInput): Promise<string> {
  const { data, error } = await supabase.rpc('create_fee_plan', {
    p_student: input.studentId,
    p_discount: input.discountPaise,
    p_scholarship: input.scholarshipPaise,
    p_opening_due: input.openingDuePaise,
    p_note: input.note,
  });
  if (error) fail(error);
  return data;
}

export interface AdjustmentInput {
  planId: string;
  kind: AdjustmentKind;
  amountPaise: number;
  reason: string;
}

export async function addAdjustment(input: AdjustmentInput): Promise<string> {
  const { data, error } = await supabase.rpc('add_fee_adjustment', {
    p_plan: input.planId,
    p_kind: input.kind,
    p_amount: input.amountPaise,
    p_reason: input.reason,
  });
  if (error) fail(error);
  return data;
}

export interface PaymentInput {
  planId: string;
  amountPaise: number;
  mode: PaymentMode;
  reference?: string;
  paidOn?: string;
  /** Names this payment, so a retry is not recorded twice. */
  requestKey?: string;
}

export interface RecordedPayment {
  paymentId: string;
  receiptId: string;
  receiptNumber: string;
  /** False when the PDF could not be made yet (remakeReceipt tries again). */
  pdf: boolean;
  emailed: boolean;
}

/** Records a payment: receipt number, PDF, email to the parent. */
export async function recordPayment(input: PaymentInput): Promise<RecordedPayment> {
  const answer = await invokeFunction<{
    payment_id: string;
    receipt_id: string;
    receipt_number: string;
    pdf: boolean;
    emailed: boolean;
  }>('record-payment', {
    action: 'record',
    plan_id: input.planId,
    amount_paise: input.amountPaise,
    mode: input.mode,
    ...(input.reference ? { reference: input.reference } : {}),
    ...(input.paidOn ? { paid_on: input.paidOn } : {}),
    ...(input.requestKey ? { request_key: input.requestKey } : {}),
  });
  return {
    paymentId: answer.payment_id,
    receiptId: answer.receipt_id,
    receiptNumber: answer.receipt_number,
    pdf: answer.pdf,
    emailed: answer.emailed,
  };
}

/** Makes the receipt PDF again (when it failed the first time). */
export async function remakeReceipt(receiptId: string): Promise<boolean> {
  const answer = await invokeFunction<{ pdf: boolean }>('record-payment', {
    action: 'pdf',
    receipt_id: receiptId,
  });
  return answer.pdf;
}

/** Cancels a payment with a negative entry; the student is told. */
export async function reversePayment(paymentId: string, reason: string): Promise<string> {
  const answer = await invokeFunction<{ reversal_id: string }>('reverse-payment', {
    payment_id: paymentId,
    reason,
  });
  return answer.reversal_id;
}

export interface ReminderPreview {
  planId: string;
  fullName: string;
  amountPaise: number;
  message: string;
  sentToday: boolean;
}

/** The text each chosen student would get; students with nothing due are left out. */
export async function previewReminders(planIds: string[]): Promise<ReminderPreview[]> {
  const { data, error } = await supabase.rpc('fee_reminder_preview', { p_plans: planIds });
  if (error) fail(error);
  return data.map((row) => ({
    planId: row.plan_id,
    fullName: row.full_name,
    amountPaise: Number(row.amount_paise),
    message: row.message,
    sentToday: row.sent_today,
  }));
}

export interface ReminderResult {
  sent: number;
  skipped: { planId: string; reason: 'nothing_due' | 'sent_today' | 'inactive' }[];
}

/** Sends fee reminders (inbox, push, parent email) to the chosen plans' students. */
export async function sendReminders(planIds: string[]): Promise<ReminderResult> {
  const answer = await invokeFunction<{
    sent: number;
    skipped: { plan_id: string; reason: ReminderResult['skipped'][number]['reason'] }[];
  }>('send-fee-reminder', { plan_ids: planIds });
  return {
    sent: answer.sent,
    skipped: answer.skipped.map((row) => ({ planId: row.plan_id, reason: row.reason })),
  };
}

export interface BatchFee {
  batchId: string;
  batchName: string;
  className: string;
  /** Null when the batch has no fee yet. */
  installment1Paise: number | null;
  installment1DueOn: string | null;
  installment2Paise: number | null;
  installment2DueOn: string | null;
}

/** The branch's batches of a year with their fee (two installments). */
export async function listBatchFees(branchId: string, yearId: string): Promise<BatchFee[]> {
  const { data, error } = await supabase
    .from('batches')
    .select(
      'id, name, classes (name, sort_order), batch_fees (installment_1_paise, installment_1_due_on, installment_2_paise, installment_2_due_on)',
    )
    .eq('branch_id', branchId)
    .eq('academic_year_id', yearId)
    .eq('is_active', true)
    .overrideTypes<
      {
        id: string;
        name: string;
        classes: { name: string; sort_order: number } | null;
        batch_fees: {
          installment_1_paise: number;
          installment_1_due_on: string;
          installment_2_paise: number;
          installment_2_due_on: string;
        } | null;
      }[],
      { merge: false }
    >();
  if (error) fail(error);
  return data
    .sort(
      (a, b) =>
        (a.classes?.sort_order ?? 0) - (b.classes?.sort_order ?? 0) || a.name.localeCompare(b.name),
    )
    .map((row) => ({
      batchId: row.id,
      batchName: row.name,
      className: row.classes?.name ?? '',
      installment1Paise: row.batch_fees ? Number(row.batch_fees.installment_1_paise) : null,
      installment1DueOn: row.batch_fees?.installment_1_due_on ?? null,
      installment2Paise: row.batch_fees ? Number(row.batch_fees.installment_2_paise) : null,
      installment2DueOn: row.batch_fees?.installment_2_due_on ?? null,
    }));
}

export interface BatchFeeInput {
  batchId: string;
  branchId: string;
  yearId: string;
  installment1Paise: number;
  installment1DueOn: string;
  installment2Paise: number;
  installment2DueOn: string;
}

/** Sets a batch's fee. Plans made earlier keep the fee they copied. */
export async function saveBatchFee(input: BatchFeeInput): Promise<void> {
  const { error } = await supabase.from('batch_fees').upsert({
    batch_id: input.batchId,
    branch_id: input.branchId,
    academic_year_id: input.yearId,
    installment_1_paise: input.installment1Paise,
    installment_1_due_on: input.installment1DueOn,
    installment_2_paise: input.installment2Paise,
    installment_2_due_on: input.installment2DueOn,
  });
  if (error) fail(error);
}

// ---- Late fees and refunds (Unit 29) ----

export interface FineSettings {
  enabled: boolean;
  graceDays: number;
  amountPaise: number;
  updatedAt: string | null;
}

/** The branch's late-fee rule (defaults when never saved). */
export async function getFineSettings(branchId: string): Promise<FineSettings> {
  const { data, error } = await supabase.rpc('fine_settings', { p_branch: branchId });
  if (error) fail(error);
  const row = data[0];
  return {
    enabled: row?.enabled ?? false,
    graceDays: row?.grace_days ?? 7,
    amountPaise: Number(row?.amount_paise ?? 10000),
    updatedAt: row?.updated_at ?? null,
  };
}

export interface FineSettingsInput {
  branchId: string;
  enabled: boolean;
  graceDays: number;
  amountPaise: number;
}

export async function saveFineSettings(input: FineSettingsInput): Promise<void> {
  const { error } = await supabase.rpc('save_fine_settings', {
    p_branch: input.branchId,
    p_enabled: input.enabled,
    p_grace_days: input.graceDays,
    p_amount: input.amountPaise,
  });
  if (error) fail(error);
}

/** Cancels a fine with a waiver of the same amount; returns the waiver id. */
export async function waiveFine(fineId: string, reason: string): Promise<string> {
  const { data, error } = await supabase.rpc('waive_fine', { p_fine: fineId, p_reason: reason });
  if (error) fail(error);
  return data;
}

export interface RefundInput {
  planId: string;
  amountPaise: number;
  mode: PaymentMode;
  reason: string;
  reference?: string;
  refundedOn?: string;
}

export async function recordRefund(input: RefundInput): Promise<string> {
  const { data, error } = await supabase.rpc('record_refund', {
    p_plan: input.planId,
    p_amount: input.amountPaise,
    p_mode: input.mode,
    p_reason: input.reason,
    p_reference: input.reference,
    p_refunded_on: input.refundedOn,
  });
  if (error) fail(error);
  return data;
}

export interface RefundRow extends Refund {
  studentId: string;
  fullName: string;
  admissionNo: string;
}

/** Refunds of a branch between two dates, newest first. */
export async function listRefunds(
  branchId: string,
  from: string,
  to: string,
): Promise<RefundRow[]> {
  const { data, error } = await supabase.rpc('refunds_between', {
    p_branch: branchId,
    p_from: from,
    p_to: to,
  });
  if (error) fail(error);
  return data.map((row) => ({
    id: row.refund_id,
    studentId: row.student_id,
    fullName: row.full_name,
    admissionNo: row.admission_no,
    amountPaise: Number(row.amount_paise),
    mode: row.mode as PaymentMode,
    reference: row.reference,
    reason: row.reason,
    refundedOn: row.refunded_on,
    refundedBy: row.refunded_by,
    createdAt: row.created_at,
  }));
}
