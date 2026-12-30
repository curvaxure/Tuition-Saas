// Plans, billing and plan states (SaaS unit M2c). Reads go through the SQL
// functions (my_billing, my_plan, billing_quote…); plan changes and
// payments through the billing-checkout Edge Function (Razorpay).
import { z } from 'zod';

import { AppError, toAppError } from '@/lib/errors';

import { invokeFunction } from './functions';
import { supabase } from './supabaseClient';

export const PLAN_FEATURES = [
  'attendance',
  'fees',
  'content',
  'chat',
  'exams',
  'teacherPayLeave',
  'enquiries',
  'customDomain',
  'auditExport',
  'prioritySupport',
] as const;
export type PlanFeature = (typeof PLAN_FEATURES)[number];

export const CENTRE_STATES = [
  'trial',
  'active',
  'past_due',
  'cancelled',
  'paused',
  'closed',
] as const;
export type CentreState = (typeof CENTRE_STATES)[number];

export type Cycle = 'monthly' | 'yearly';

const state = z.enum(CENTRE_STATES);
const cycle = z.enum(['monthly', 'yearly']);
const nullableInt = z.number().int().nullable();

const myPlanSchema = z.object({
  plan: z.string(),
  plan_name: z.string(),
  state,
  features: z.array(z.string()),
  trial_ends_at: z.string().nullable(),
  limits: z.object({ students: nullableInt, branches: nullableInt, staff: nullableInt }),
  usage: z.object({
    students: z.number().int(),
    branches: z.number().int(),
    staff: z.number().int(),
  }),
  next_plan: z.object({ code: z.string(), name: z.string() }).nullable(),
  feature_plans: z.record(z.string(), z.string().nullable()).nullable(),
});

export type MyPlan = z.infer<typeof myPlanSchema>;

/** The caller's plan: name, state, features, and which plan unlocks what. */
export async function getMyPlan(): Promise<MyPlan | null> {
  const { data, error } = await supabase.rpc('my_plan');
  if (error) throw toAppError(error);
  if (data === null) return null;
  return myPlanSchema.parse(data);
}

const centreStateSchema = z.object({
  centre_id: z.string(),
  code: z.string(),
  name: z.string(),
  state,
  trial_ends_at: z.string().nullable(),
  cancel_at: z.string().nullable(),
  paused_reason: z.enum(['trial_ended', 'cancelled', 'unpaid', 'platform']).nullable(),
  data_kept_until: z.string().nullable(),
});

export type CentreStateInfo = z.infer<typeof centreStateSchema>;

/** The centre's name and state; works while paused (the paused page). */
export async function getMyCentreState(): Promise<CentreStateInfo | null> {
  const { data, error } = await supabase.rpc('my_centre_state');
  if (error) throw toAppError(error);
  const row = data?.[0];
  return row ? centreStateSchema.parse(row) : null;
}

const billingSchema = z.object({
  centre: z.object({ name: z.string(), code: z.string(), kind: z.string() }),
  plan: z.object({
    code: z.string(),
    name: z.string(),
    is_internal: z.boolean(),
    is_custom: z.boolean(),
    monthly_price_paise: nullableInt,
    yearly_price_paise: nullableInt,
  }),
  state,
  cycle: cycle.nullable(),
  trial_ends_at: z.string().nullable(),
  current_period_end: z.string().nullable(),
  cancel_at: z.string().nullable(),
  pending_plan: z.string().nullable(),
  pending_cycle: cycle.nullable(),
  payment_method: z.string().nullable(),
  has_subscription: z.boolean(),
  billing: z.object({
    name: z.string().nullable(),
    address: z.string().nullable(),
    state: z.string().nullable(),
    gstin: z.string().nullable(),
  }),
  limits: z.object({
    students: nullableInt,
    branches: nullableInt,
    staff: nullableInt,
    storage_gb: nullableInt,
  }),
  usage: z.object({
    students: z.number().int(),
    branches: z.number().int(),
    staff: z.number().int(),
    storage_bytes: z.number(),
  }),
  yearly_saving_pct: z.number().nullable(),
  paused_data_days: z.number().nullable(),
  /** Price per student: active students, at least 1. */
  billed_students: z.number().int().optional(),
  /** The next bill for them, before GST; null until the owner sets a price. */
  next_amount_paise: nullableInt.optional(),
});

export type Billing = z.infer<typeof billingSchema>;

export async function getBilling(): Promise<Billing> {
  const { data, error } = await supabase.rpc('my_billing');
  if (error) throw toAppError(error);
  return billingSchema.parse(data);
}

const planSchema = z.object({
  code: z.string(),
  name: z.string(),
  audience: z.string(),
  sort: z.number().int(),
  monthly_price_paise: nullableInt,
  yearly_price_paise: nullableInt,
  student_limit: nullableInt,
  branch_limit: nullableInt,
  staff_limit: nullableInt,
  storage_gb: nullableInt,
  features: z.array(z.string()),
  is_custom: z.boolean(),
});

export type Plan = z.infer<typeof planSchema>;

/** Plans a centre can pick (also the website's pricing page). */
export async function listPlans(): Promise<Plan[]> {
  const { data, error } = await supabase.rpc('public_plans');
  if (error) throw toAppError(error);
  return z.array(planSchema).parse(data ?? []);
}

const quoteSchema = z.object({
  kind: z.enum(['same', 'new', 'upgrade', 'downgrade', 'yearly', 'custom']),
  fits: z.boolean(),
  students: z.number().int(),
  branches: z.number().int(),
  staff: z.number().int(),
  plan: z.object({
    code: z.string(),
    name: z.string(),
    student_limit: nullableInt,
    branch_limit: nullableInt,
    staff_limit: nullableInt,
  }),
  /** The total for the billed students (price per student times students). */
  price_paise: nullableInt,
  price_per_student_paise: nullableInt.optional(),
  billed_students: z.number().int().optional(),
  renews_on: z.string().nullable(),
  can_buy: z.boolean(),
});

export type Quote = z.infer<typeof quoteSchema>;

export async function getQuote(plan: string, period: Cycle): Promise<Quote> {
  const { data, error } = await supabase.rpc('billing_quote', { p_plan: plan, p_cycle: period });
  if (error) throw toAppError(error);
  return quoteSchema.parse(data);
}

export interface BillingDetails {
  name: string;
  address: string;
  state: string;
  gstin: string;
}

export async function saveBillingDetails(input: BillingDetails): Promise<void> {
  const { error } = await supabase.rpc('save_billing_details', {
    p_name: input.name,
    p_address: input.address,
    p_state: input.state,
    p_gstin: input.gstin,
  });
  if (error) throw toAppError(error);
}

const invoiceRowSchema = z.object({
  id: z.string(),
  number: z.string(),
  issued_on: z.string(),
  period_start: z.string().nullable(),
  period_end: z.string().nullable(),
  plan_code: z.string().nullable(),
  cycle: cycle.nullable(),
  description: z.string(),
  taxable_paise: z.number().int(),
  cgst_paise: z.number().int(),
  sgst_paise: z.number().int(),
  igst_paise: z.number().int(),
  total_paise: z.number().int(),
  status: z.enum(['paid', 'due', 'failed', 'refunded', 'void']),
  paid_via: z.string().nullable(),
  billed_to: z.record(z.string(), z.string().nullable()),
  supplier: z.record(z.string(), z.string().nullable()),
});

export type Invoice = z.infer<typeof invoiceRowSchema>;

const INVOICE_COLUMNS =
  'id, number, issued_on, period_start, period_end, plan_code, cycle, description, taxable_paise, cgst_paise, sgst_paise, igst_paise, total_paise, status, paid_via, billed_to, supplier';

export async function listInvoices(): Promise<Invoice[]> {
  const { data, error } = await supabase
    .from('invoices')
    .select(INVOICE_COLUMNS)
    .order('issued_on', { ascending: false })
    .order('number', { ascending: false });
  if (error) throw toAppError(error);
  return z.array(invoiceRowSchema).parse(data ?? []);
}

export async function getInvoice(id: string): Promise<Invoice> {
  const { data, error } = await supabase
    .from('invoices')
    .select(INVOICE_COLUMNS)
    .eq('id', id)
    .maybeSingle();
  if (error) throw toAppError(error);
  if (!data) throw new AppError('not_found');
  return invoiceRowSchema.parse(data);
}

/** A short-lived link to the invoice PDF. */
export async function getInvoicePdfLink(id: string): Promise<string> {
  const answer = await invokeFunction<{ url: string }>('invoice-pdf', { invoice_id: id });
  return answer.url;
}

export interface CheckoutResult {
  kind: 'new' | 'upgrade' | 'downgrade';
  payment_url: string | null;
}

/** Picks or changes the plan. A new subscription answers Razorpay's page. */
export async function checkout(
  plan: string,
  period: Cycle,
  coupon?: string,
): Promise<CheckoutResult> {
  return invokeFunction<CheckoutResult>('billing-checkout', {
    action: 'subscribe',
    plan,
    cycle: period,
    ...(coupon ? { coupon } : {}),
  });
}

export async function cancelPlan(): Promise<{ cancel_at: string }> {
  return invokeFunction<{ cancel_at: string }>('billing-checkout', { action: 'cancel' });
}

export async function keepPlan(): Promise<{ payment_url: string | null }> {
  return invokeFunction<{ payment_url: string | null }>('billing-checkout', { action: 'keep' });
}

/** Ask the company for help (tickets; the centre's Help screen). */
export async function raiseTicket(subject: string, body: string): Promise<string> {
  const { data, error } = await supabase.rpc('raise_ticket', { p_subject: subject, p_body: body });
  if (error) throw toAppError(error);
  return data;
}

export interface CheckoutStatus {
  /** Razorpay's subscription status, or 'none'. */
  status: string;
  state: CentreState;
}

/** The subscription as Razorpay sees it (payment result screen). */
export async function checkoutStatus(): Promise<CheckoutStatus> {
  return invokeFunction<CheckoutStatus>('billing-checkout', { action: 'status' });
}
