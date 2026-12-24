// Teacher pay (Unit 28). A pay month per branch, worked out from the
// lectures each teacher actually took; adjustments, closing, payouts.
// Writes go through database functions, which check the Teacher pay
// switch and the client flag. Every Supabase error leaves as an AppError.
import { toAppError } from '@/lib/errors';

import { supabase } from './supabaseClient';

function fail(error: unknown): never {
  throw toAppError(error);
}

export type PayModel = 'fixed_monthly' | 'per_lecture' | 'per_hour';
export type PayStatus = 'open' | 'closed';
export type PayoutMode = 'cash' | 'upi' | 'bank' | 'cheque';

export interface PayPeriod {
  id: string;
  /** First day of the month, YYYY-MM-DD. */
  month: string;
  status: PayStatus;
  teachers: number;
  totalPaise: number;
  paidPaise: number;
}

export async function listPayPeriods(branchId: string): Promise<PayPeriod[]> {
  const { data, error } = await supabase.rpc('pay_period_list', { p_branch: branchId });
  if (error) fail(error);
  return data.map((row) => ({
    id: row.id,
    month: row.month,
    status: row.status as PayStatus,
    teachers: row.teachers,
    totalPaise: Number(row.total_paise),
    paidPaise: Number(row.paid_paise),
  }));
}

export async function openPayPeriod(branchId: string, month: string): Promise<string> {
  const { data, error } = await supabase.rpc('open_pay_period', {
    p_branch: branchId,
    p_month: month,
  });
  if (error) fail(error);
  return data;
}

export interface PayLine {
  id: string;
  teacherId: string;
  fullName: string;
  payModel: PayModel;
  ratePaise: number;
  lectures: number;
  minutes: number;
  unmarked: number;
  basePaise: number;
  adjustmentPaise: number;
  adjustmentNote: string | null;
  totalPaise: number;
  paidPaise: number;
}

export async function listPayLines(periodId: string): Promise<PayLine[]> {
  const { data, error } = await supabase.rpc('pay_period_lines', { p_period: periodId });
  if (error) fail(error);
  return data.map((row) => ({
    id: row.line_id,
    teacherId: row.teacher_id,
    fullName: row.full_name,
    payModel: row.pay_model as PayModel,
    ratePaise: Number(row.rate_paise),
    lectures: row.lectures,
    minutes: row.minutes,
    unmarked: row.unmarked,
    basePaise: Number(row.base_paise),
    adjustmentPaise: Number(row.adjustment_paise),
    adjustmentNote: row.adjustment_note,
    totalPaise: Number(row.total_paise),
    paidPaise: Number(row.paid_paise),
  }));
}

async function call(fn: () => PromiseLike<{ error: unknown }>): Promise<void> {
  const { error } = await fn();
  if (error) fail(error);
}

export const refreshPayPeriod = (periodId: string) =>
  call(() => supabase.rpc('refresh_pay_period', { p_period: periodId }));
export const closePayPeriod = (periodId: string) =>
  call(() => supabase.rpc('close_pay_period', { p_period: periodId }));
export const reopenPayPeriod = (periodId: string) =>
  call(() => supabase.rpc('reopen_pay_period', { p_period: periodId }));

export interface PayAdjustment {
  lineId: string;
  /** Signed: a bonus is positive, a deduction negative; 0 removes it. */
  amountPaise: number;
  note: string;
}

export const adjustPayLine = ({ lineId, amountPaise, note }: PayAdjustment) =>
  call(() =>
    supabase.rpc('adjust_pay_line', { p_line: lineId, p_amount: amountPaise, p_note: note }),
  );

export interface PayoutInput {
  lineId: string;
  amountPaise: number;
  mode: PayoutMode;
  reference?: string;
  paidOn: string;
  note?: string;
}

export async function recordPayout(input: PayoutInput): Promise<string> {
  const { data, error } = await supabase.rpc('record_payout', {
    p_line: input.lineId,
    p_amount: input.amountPaise,
    p_mode: input.mode,
    p_reference: input.reference,
    p_paid_on: input.paidOn,
    p_note: input.note,
  });
  if (error) fail(error);
  return data;
}

export const cancelPayout = ({ id, reason }: { id: string; reason: string }) =>
  call(() => supabase.rpc('cancel_payout', { p_payout: id, p_reason: reason }));

export interface PayLecture {
  lectureId: string;
  startsAt: string;
  batchName: string;
  subjectName: string;
  minutes: number;
  marked: boolean;
  substitute: boolean;
}

export async function listPayLectures(lineId: string): Promise<PayLecture[]> {
  const { data, error } = await supabase.rpc('pay_line_lectures', { p_line: lineId });
  if (error) fail(error);
  return data.map((row) => ({
    lectureId: row.lecture_id,
    startsAt: row.starts_at,
    batchName: row.batch_name,
    subjectName: row.subject_name,
    minutes: row.minutes,
    marked: row.marked,
    substitute: row.substitute,
  }));
}

export interface Payout {
  id: string;
  amountPaise: number;
  mode: PayoutMode;
  reference: string | null;
  paidOn: string;
  note: string | null;
  paidByName: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
}

export async function listPayouts(lineId: string): Promise<Payout[]> {
  const { data, error } = await supabase.rpc('pay_line_payouts', { p_line: lineId });
  if (error) fail(error);
  return data.map((row) => ({
    id: row.id,
    amountPaise: Number(row.amount_paise),
    mode: row.mode as PayoutMode,
    reference: row.reference,
    paidOn: row.paid_on,
    note: row.note,
    paidByName: row.paid_by_name,
    cancelledAt: row.cancelled_at,
    cancelReason: row.cancel_reason,
  }));
}

export interface MyPayLine {
  id: string;
  branchName: string;
  month: string;
  status: PayStatus;
  payModel: PayModel;
  ratePaise: number;
  lectures: number;
  minutes: number;
  adjustmentPaise: number;
  adjustmentNote: string | null;
  totalPaise: number;
  paidPaise: number;
}

export async function listMyPay(): Promise<MyPayLine[]> {
  const { data, error } = await supabase.rpc('my_pay');
  if (error) fail(error);
  return data.map((row) => ({
    id: row.line_id,
    branchName: row.branch_name,
    month: row.month,
    status: row.status as PayStatus,
    payModel: row.pay_model as PayModel,
    ratePaise: Number(row.rate_paise),
    lectures: row.lectures,
    minutes: row.minutes,
    adjustmentPaise: Number(row.adjustment_paise),
    adjustmentNote: row.adjustment_note,
    totalPaise: Number(row.total_paise),
    paidPaise: Number(row.paid_paise),
  }));
}
