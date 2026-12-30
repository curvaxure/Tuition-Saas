// Razorpay subscriptions (unit M2b). Plain fetch calls to the REST API
// with the key id and secret (Edge Function secrets), the webhook
// signature check, and the pure parts the webhook needs. Pure code is
// tested with Jest (src/services/__tests__/billingFunctions.test.ts).
// Test mode only: live keys (rzp_live_) are refused unless the owner
// sets RAZORPAY_ALLOW_LIVE=true, so no real charge happens by mistake.
import { z } from 'npm:zod@4';

import { type EnvGetter, trimmedGetter } from './env.ts';

const API = 'https://api.razorpay.com/v1';

export interface RazorpayKeys {
  keyId: string;
  keySecret: string;
}

/** The keys, or null when payments are not set up yet (no secrets, or
 * live keys without RAZORPAY_ALLOW_LIVE=true). */
export function keysFromEnv(rawGet: EnvGetter): RazorpayKeys | null {
  const get = trimmedGetter(rawGet);
  const keyId = get('RAZORPAY_KEY_ID');
  const keySecret = get('RAZORPAY_KEY_SECRET');
  if (!keyId || !keySecret) return null;
  if (keyId.startsWith('rzp_live_') && get('RAZORPAY_ALLOW_LIVE') !== 'true') return null;
  return { keyId, keySecret };
}

export class RazorpayError extends Error {
  constructor(
    readonly status: number,
    readonly description: string,
  ) {
    super(`Razorpay ${status}: ${description}`);
  }
}

async function call<T>(
  keys: RazorpayKeys,
  method: 'GET' | 'POST' | 'PATCH',
  path: string,
  body?: Record<string, unknown>,
): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Basic ${btoa(`${keys.keyId}:${keys.keySecret}`)}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const answer = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const error = (answer.error ?? {}) as { description?: string };
    throw new RazorpayError(response.status, error.description ?? 'unknown');
  }
  return answer as T;
}

export interface Subscription {
  id: string;
  status: string;
  short_url?: string;
  plan_id: string;
  quantity?: number;
  current_start?: number | null;
  current_end?: number | null;
}

export interface NewSubscription {
  planId: string;
  /** Billed students: the plan amount is the price per student. */
  quantity: number;
  /** Renewals before it ends: 120 months or 10 years. */
  totalCount: number;
  /** Unix seconds; later start for "Keep my plan" and free months. */
  startAt?: number;
  offerId?: string;
  notes: Record<string, string>;
}

export function createSubscription(keys: RazorpayKeys, input: NewSubscription) {
  return call<Subscription>(keys, 'POST', '/subscriptions', {
    plan_id: input.planId,
    quantity: Math.max(1, Math.floor(input.quantity)),
    total_count: input.totalCount,
    customer_notify: 1,
    ...(input.startAt ? { start_at: input.startAt } : {}),
    ...(input.offerId ? { offer_id: input.offerId } : {}),
    notes: input.notes,
  });
}

/** Upgrade now (Razorpay prorates) or downgrade at the cycle end. */
export function changeSubscription(
  keys: RazorpayKeys,
  id: string,
  planId: string,
  when: 'now' | 'cycle_end',
  quantity: number,
) {
  return call<Subscription>(keys, 'PATCH', `/subscriptions/${encodeURIComponent(id)}`, {
    plan_id: planId,
    quantity: Math.max(1, Math.floor(quantity)),
    schedule_change_at: when,
    customer_notify: 1,
  });
}

/** Bills the next cycle for this many students (price per student). */
export function setSubscriptionQuantity(keys: RazorpayKeys, id: string, quantity: number) {
  return call<Subscription>(keys, 'PATCH', `/subscriptions/${encodeURIComponent(id)}`, {
    quantity: Math.max(1, Math.floor(quantity)),
    schedule_change_at: 'cycle_end',
    customer_notify: 0,
  });
}

/** A paid centre whose next charge would bill another count than today's. */
export interface QuantityDrift {
  centre_id: string;
  subscription_id: string;
  quantity: number;
  /** The Razorpay plan of a downgrade waiting for renewal, kept with the change. */
  pending_plan_id: string | null;
}

/** Sets the next charge to today's students, keeping a waiting downgrade. */
export function syncQuantity(keys: RazorpayKeys, row: QuantityDrift) {
  return row.pending_plan_id
    ? changeSubscription(keys, row.subscription_id, row.pending_plan_id, 'cycle_end', row.quantity)
    : setSubscriptionQuantity(keys, row.subscription_id, row.quantity);
}

export function cancelSubscription(keys: RazorpayKeys, id: string) {
  return call<Subscription>(keys, 'POST', `/subscriptions/${encodeURIComponent(id)}/cancel`, {
    cancel_at_cycle_end: 1,
  });
}

export function getSubscription(keys: RazorpayKeys, id: string) {
  return call<Subscription>(keys, 'GET', `/subscriptions/${encodeURIComponent(id)}`);
}

// ---------------------------------------------------------------------
// Webhook
// ---------------------------------------------------------------------

function hex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Constant-time compare of two hex strings. */
function sameHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** X-Razorpay-Signature = HMAC-SHA256(raw body, webhook secret), hex. */
export async function verifyWebhook(
  rawBody: string,
  signature: string | null,
  secret: string,
): Promise<boolean> {
  if (!signature) return false;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(rawBody));
  return sameHex(hex(mac), signature.trim().toLowerCase());
}

const entity = <T extends z.ZodType>(shape: T) => z.object({ entity: shape }).optional();

const subscriptionEntity = z.object({
  id: z.string(),
  status: z.string(),
  plan_id: z.string(),
  quantity: z.number().int().optional(),
  current_start: z.number().nullable().optional(),
  current_end: z.number().nullable().optional(),
  notes: z.union([z.record(z.string(), z.unknown()), z.array(z.unknown())]).optional(),
});

const paymentEntity = z.object({
  id: z.string(),
  amount: z.number().int(),
  method: z.string().optional(),
  vpa: z.string().nullable().optional(),
  card: z
    .object({ network: z.string().nullable().optional(), last4: z.string().nullable().optional() })
    .nullable()
    .optional(),
  error_description: z.string().nullable().optional(),
  invoice_id: z.string().nullable().optional(),
  notes: z.union([z.record(z.string(), z.unknown()), z.array(z.unknown())]).optional(),
});

export const webhookEvent = z.object({
  event: z.string(),
  payload: z.object({
    subscription: entity(subscriptionEntity),
    payment: entity(paymentEntity),
  }),
});

export type WebhookEvent = z.infer<typeof webhookEvent>;
export type PaymentEntity = z.infer<typeof paymentEntity>;

/** How the payment was made, for the invoice and Plan and billing. */
export function paidVia(payment: PaymentEntity | undefined): string | null {
  if (!payment?.method) return null;
  switch (payment.method) {
    case 'upi':
      return payment.vpa ? `UPI autopay · ${payment.vpa}` : 'UPI autopay';
    case 'card': {
      const network = payment.card?.network ?? 'Card';
      return payment.card?.last4 ? `${network} ending ${payment.card.last4}` : network;
    }
    case 'emandate':
    case 'nach':
      return 'Bank mandate';
    default:
      return payment.method;
  }
}

/** Our notes on the subscription: which centre, plan and period. */
export function readNotes(
  notes: unknown,
): { centreId: string; plan: string; cycle: 'monthly' | 'yearly' } | null {
  const parsed = z
    .object({
      centre_id: z.uuid(),
      plan: z.string().min(1),
      cycle: z.enum(['monthly', 'yearly']),
    })
    .safeParse(notes);
  if (!parsed.success) return null;
  return { centreId: parsed.data.centre_id, plan: parsed.data.plan, cycle: parsed.data.cycle };
}

/** Unix seconds to a calendar date in India ("YYYY-MM-DD"). */
export function istDate(seconds: number): string {
  const ist = new Date((seconds + 5.5 * 3600) * 1000);
  return ist.toISOString().slice(0, 10);
}

/** The day before (period end shown on the invoice). */
export function dayBefore(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------
// Checkout input
// ---------------------------------------------------------------------

export const checkoutInput = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('subscribe'),
    plan: z.string().min(1).max(30),
    cycle: z.enum(['monthly', 'yearly']),
    coupon: z.string().trim().max(24).optional(),
  }),
  z.object({ action: z.literal('cancel') }),
  z.object({ action: z.literal('keep') }),
  // After coming back from Razorpay's page: the state as Razorpay sees it.
  z.object({ action: z.literal('status') }),
]);

export type CheckoutInput = z.infer<typeof checkoutInput>;

/** Renewals a subscription allows before it ends. */
export function totalCount(cycle: 'monthly' | 'yearly'): number {
  return cycle === 'yearly' ? 10 : 120;
}
