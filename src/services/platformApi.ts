// Platform owner console (SaaS unit M2d). Every call is a platform_*
// SQL function that checks the caller's company role; across centres they
// answer counts and the owner's contact, never student or staff names.
import { z } from 'zod';

import { toAppError } from '@/lib/errors';

import { CENTRE_STATES, type CentreState } from './billingApi';
import { invokeFunction } from './functions';
import { supabase } from './supabaseClient';
import type { PlatformRole } from './api';

const state = z.enum(CENTRE_STATES);
const n = z.number();
const nInt = z.number().int().nullable();

async function rpc(name: string, args?: Record<string, unknown>): Promise<unknown> {
  // The generated types know each function; the console reads their jsonb.
  const { data, error } = await (
    supabase.rpc as (f: string, a?: object) => ReturnType<typeof supabase.rpc>
  )(name, args);
  if (error) throw toAppError(error);
  return data;
}

// ---------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------

const overviewSchema = z.object({
  paying: n,
  paying_new_this_month: n,
  trials: n,
  trials_ending_week: n,
  monthly_revenue_paise: n.nullable(),
  prices_set: z.boolean(),
  open_tickets: n,
  tickets_over_day: n,
  oldest_ticket_centre: z.string().nullable(),
  paying_by_month: z.array(n),
  year: n,
  trials_ending: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      kind: z.string(),
      trial_ends_at: z.string().nullable(),
      students: n,
    }),
  ),
  signups: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      kind: z.string(),
      city: z.string().nullable(),
      created_at: z.string(),
    }),
  ),
  failed: z.object({ count: n, names: z.array(z.string()) }),
  near_limit: n,
});
export type Overview = z.infer<typeof overviewSchema>;

export async function getOverview(): Promise<Overview> {
  return overviewSchema.parse(await rpc('platform_overview'));
}

// ---------------------------------------------------------------------
// Centres
// ---------------------------------------------------------------------

const centreRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  code: z.string(),
  kind: z.string(),
  city: z.string().nullable(),
  plan: z.string(),
  plan_name: z.string(),
  students: n,
  state,
  trial_ends_at: z.string().nullable(),
  current_period_end: z.string().nullable(),
  paused_at: z.string().nullable(),
  cancel_at: z.string().nullable(),
  retry_requested_at: z.string().nullable(),
  created_at: z.string(),
});
export type CentreRow = z.infer<typeof centreRowSchema>;

export async function listCentres(): Promise<CentreRow[]> {
  return z
    .array(centreRowSchema)
    .parse(await rpc('platform_centres', { p_filter: null, p_q: null }));
}

const centreDetailSchema = z.object({
  id: z.string(),
  name: z.string(),
  code: z.string(),
  kind: z.string(),
  city: z.string().nullable(),
  created_at: z.string(),
  state,
  plan: z.string(),
  plan_name: z.string().nullable(),
  cycle: z.enum(['monthly', 'yearly']).nullable(),
  trial_ends_at: z.string().nullable(),
  current_period_end: z.string().nullable(),
  cancel_at: z.string().nullable(),
  payment_method: z.string().nullable(),
  delete_after: z.string().nullable(),
  brand_primary: z.string().nullable(),
  owner: z.object({
    name: z.string().nullable(),
    phone: z.string().nullable(),
    email: z.string().nullable(),
  }),
  limits: z.object({ students: nInt, branches: nInt, staff: nInt, storage_gb: nInt }),
  usage: z.object({ students: n, branches: n, staff: n, storage_bytes: n }),
  activity_stats: z.object({
    staff_active_7d: n,
    students_active_7d: n,
    attendance_marked_pct: n.nullable(),
    receipts_this_year: n,
  }),
  invoices: z.array(
    z.object({
      id: z.string(),
      number: z.string(),
      issued_on: z.string(),
      total_paise: n,
      status: z.string(),
    }),
  ),
  activity: z.array(
    z.object({
      kind: z.string(),
      at: z.string(),
      by: z.string().nullable(),
      detail: z.record(z.string(), z.unknown()).nullable(),
    }),
  ),
  note: z.string().nullable(),
  grant: z.object({ id: z.string(), ends_at: z.string() }).nullable(),
});
export type CentreDetail = z.infer<typeof centreDetailSchema>;

export async function getCentre(id: string): Promise<CentreDetail> {
  return centreDetailSchema.parse(await rpc('platform_centre', { p_id: id }));
}

export async function extendTrial(id: string, days = 7): Promise<string> {
  return z.string().parse(await rpc('platform_extend_trial', { p_id: id, p_days: days }));
}

export async function changeCentrePlan(
  id: string,
  plan: string,
  cycle: 'monthly' | 'yearly' | null,
) {
  await rpc('platform_change_plan', { p_id: id, p_plan: plan, p_cycle: cycle });
}

export async function setPaused(id: string, paused: boolean): Promise<CentreState> {
  return state.parse(await rpc('platform_set_paused', { p_id: id, p_paused: paused }));
}

export async function scheduleDelete(id: string, confirm: string): Promise<string> {
  return z.string().parse(await rpc('platform_schedule_delete', { p_id: id, p_confirm: confirm }));
}

export async function cancelDelete(id: string): Promise<void> {
  await rpc('platform_cancel_delete', { p_id: id });
}

export async function saveNote(id: string, body: string): Promise<void> {
  await rpc('platform_save_note', { p_id: id, p_body: body });
}

// ---------------------------------------------------------------------
// Plans
// ---------------------------------------------------------------------

const platformPlanSchema = z.object({
  code: z.string(),
  name: z.string(),
  audience: z.string(),
  sort: n,
  monthly_price_paise: nInt,
  yearly_price_paise: nInt,
  student_limit: nInt,
  branch_limit: nInt,
  staff_limit: nInt,
  storage_gb: nInt,
  features: z.array(z.string()),
  show_on_website: z.boolean(),
  is_custom: z.boolean(),
  razorpay_plan_monthly: z.string().nullable(),
  razorpay_plan_yearly: z.string().nullable(),
  centres: n,
});
export type PlatformPlan = z.infer<typeof platformPlanSchema>;

export async function listPlatformPlans(): Promise<PlatformPlan[]> {
  return z.array(platformPlanSchema).parse(await rpc('platform_plans'));
}

export interface PlanInput {
  code: string | null;
  name: string;
  audience: string;
  monthly_price_paise: number | null;
  yearly_price_paise: number | null;
  student_limit: number | null;
  branch_limit: number | null;
  staff_limit: number | null;
  storage_gb: number | null;
  features: string[];
  show_on_website: boolean;
  razorpay_plan_monthly: string | null;
  razorpay_plan_yearly: string | null;
}

export async function savePlan(input: PlanInput): Promise<string> {
  return z.string().parse(
    await rpc('platform_save_plan', {
      p_code: input.code,
      p_name: input.name,
      p_audience: input.audience,
      p_monthly_price_paise: input.monthly_price_paise,
      p_yearly_price_paise: input.yearly_price_paise,
      p_student_limit: input.student_limit,
      p_branch_limit: input.branch_limit,
      p_staff_limit: input.staff_limit,
      p_storage_gb: input.storage_gb,
      p_features: input.features,
      p_show_on_website: input.show_on_website,
      p_razorpay_plan_monthly: input.razorpay_plan_monthly,
      p_razorpay_plan_yearly: input.razorpay_plan_yearly,
    }),
  );
}

export async function deletePlan(code: string): Promise<void> {
  await rpc('platform_delete_plan', { p_code: code });
}

// ---------------------------------------------------------------------
// Revenue
// ---------------------------------------------------------------------

const revenueSchema = z.object({
  monthly_revenue_paise: n.nullable(),
  prices_set: z.boolean(),
  renewals_30d: n,
  renewals_30d_paise: n.nullable(),
  cancelled_this_month: n,
  paying: n,
  renewals: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      plan_name: z.string().nullable(),
      cycle: z.string().nullable(),
      renews_at: z.string().nullable(),
      pays_by: z.string().nullable(),
    }),
  ),
  failed: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      plan_name: z.string().nullable(),
      cycle: z.string().nullable(),
      since: z.string().nullable(),
      retry_requested_at: z.string().nullable(),
      reason: z.string().nullable(),
    }),
  ),
  by_plan: z.array(z.object({ code: z.string(), name: z.string(), centres: n })),
});
export type Revenue = z.infer<typeof revenueSchema>;

export async function getRevenue(): Promise<Revenue> {
  return revenueSchema.parse(await rpc('platform_revenue'));
}

export async function retryPayment(id: string): Promise<void> {
  await rpc('platform_retry_payment', { p_id: id });
}

// ---------------------------------------------------------------------
// Coupons
// ---------------------------------------------------------------------

const couponSchema = z.object({
  id: z.string(),
  code: z.string(),
  kind: z.enum(['percent', 'amount', 'free_months']),
  value: n,
  plans: z.array(z.string()),
  valid_until: z.string().nullable(),
  max_uses: nInt,
  uses: n,
  is_live: z.boolean(),
  razorpay_offer_id: z.string().nullable(),
});
export type Coupon = z.infer<typeof couponSchema>;

export async function listCoupons(): Promise<Coupon[]> {
  return z.array(couponSchema).parse(await rpc('platform_coupons'));
}

export interface CouponInput {
  id: string | null;
  code: string;
  kind: Coupon['kind'];
  value: number;
  plans: string[];
  valid_until: string | null;
  max_uses: number | null;
  razorpay_offer_id: string | null;
}

export async function saveCoupon(input: CouponInput): Promise<string> {
  return z.string().parse(
    await rpc('platform_save_coupon', {
      p_id: input.id,
      p_code: input.code,
      p_kind: input.kind,
      p_value: input.value,
      p_plans: input.plans,
      p_valid_until: input.valid_until,
      p_max_uses: input.max_uses,
      p_razorpay_offer_id: input.razorpay_offer_id,
    }),
  );
}

export async function setCouponLive(id: string, live: boolean): Promise<void> {
  await rpc('platform_set_coupon_live', { p_id: id, p_live: live });
}

export async function deleteCoupon(id: string): Promise<void> {
  await rpc('platform_delete_coupon', { p_id: id });
}

// ---------------------------------------------------------------------
// Tickets
// ---------------------------------------------------------------------

export const TICKET_STATUSES = ['open', 'waiting', 'solved'] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

const ticketRowSchema = z.object({
  id: z.string(),
  subject: z.string(),
  centre_id: z.string(),
  centre_name: z.string(),
  status: z.enum(TICKET_STATUSES),
  priority: z.enum(['normal', 'high']),
  waiting_since: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type TicketRow = z.infer<typeof ticketRowSchema>;

export async function listTickets(): Promise<TicketRow[]> {
  return z.array(ticketRowSchema).parse(await rpc('platform_tickets', { p_status: null }));
}

const ticketSchema = z.object({
  id: z.string(),
  subject: z.string(),
  status: z.enum(TICKET_STATUSES),
  priority: z.enum(['normal', 'high']),
  centre_id: z.string(),
  centre_name: z.string(),
  created_at: z.string(),
  messages: z.array(
    z.object({
      id: z.string(),
      from_centre: z.boolean(),
      author_name: z.string(),
      author_role: z.string().nullable(),
      body: z.string(),
      is_private: z.boolean(),
      created_at: z.string(),
    }),
  ),
});
export type Ticket = z.infer<typeof ticketSchema>;

export async function getTicket(id: string): Promise<Ticket> {
  return ticketSchema.parse(await rpc('platform_ticket', { p_id: id }));
}

export async function replyTicket(id: string, body: string, isPrivate: boolean): Promise<void> {
  await rpc('platform_reply_ticket', { p_id: id, p_body: body, p_private: isPrivate });
}

export async function setTicket(
  id: string,
  status: TicketStatus,
  priority?: 'normal' | 'high',
): Promise<void> {
  await rpc('platform_set_ticket', { p_id: id, p_status: status, p_priority: priority ?? null });
}

// ---------------------------------------------------------------------
// Support sign-in
// ---------------------------------------------------------------------

export async function startSupport(
  centreId: string,
  reason: string,
  minutes: 15 | 30 | 60,
): Promise<{ id: string; ends_at: string }> {
  return z
    .object({ id: z.string(), ends_at: z.string() })
    .parse(
      await rpc('platform_start_support', {
        p_centre: centreId,
        p_reason: reason,
        p_minutes: minutes,
      }),
    );
}

export async function endSupport(sessionId: string): Promise<void> {
  await rpc('platform_end_support', { p_session: sessionId });
}

const supportViewSchema = z.object({
  session: z.object({ id: z.string(), reason: z.string(), ends_at: z.string() }),
  centre: z.object({
    id: z.string(),
    name: z.string(),
    code: z.string(),
    owner: z.string().nullable(),
  }),
  students: n,
  branches: n,
  staff: n,
  present_today_pct: n.nullable(),
  lectures_today: n,
  fees_this_month_paise: n,
});
export type SupportView = z.infer<typeof supportViewSchema>;

export async function getSupportView(sessionId: string): Promise<SupportView> {
  return supportViewSchema.parse(await rpc('platform_support_view', { p_session: sessionId }));
}

// ---------------------------------------------------------------------
// Team
// ---------------------------------------------------------------------

const staffSchema = z.object({
  user_id: z.string(),
  full_name: z.string(),
  email: z.string().nullable(),
  role: z.enum(['owner', 'support', 'sales', 'billing']),
  is_active: z.boolean(),
  last_sign_in_at: z.string().nullable(),
  created_at: z.string(),
});
export type StaffMember = z.infer<typeof staffSchema>;

export async function listTeam(): Promise<StaffMember[]> {
  return z.array(staffSchema).parse(await rpc('platform_team'));
}

export async function addStaff(input: { email: string; full_name: string; role: PlatformRole }) {
  return invokeFunction<{ user_id: string }>('platform-team', input);
}

export async function saveStaff(input: {
  user_id: string;
  full_name: string;
  role: PlatformRole;
  is_active: boolean;
}): Promise<void> {
  await rpc('platform_save_staff', {
    p_user: input.user_id,
    p_name: input.full_name,
    p_role: input.role,
    p_active: input.is_active,
  });
}
