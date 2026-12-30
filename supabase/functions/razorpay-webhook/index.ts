// razorpay-webhook (unit M2b): Razorpay tells us about subscriptions.
// Deployed with --no-verify-jwt: Razorpay sends no Supabase token; the
// X-Razorpay-Signature (HMAC of the raw body with RAZORPAY_WEBHOOK_SECRET)
// proves it came from Razorpay. Each event is handled once (event id).
//   subscription.activated / resumed → active
//   subscription.charged             → paid GST invoice, active, period end,
//                                      next cycle's quantity = billed students
//   subscription.pending / halted    → past due (Razorpay retries)
//   subscription.cancelled / completed → plan ends at the period end
//   payment.failed                   → noted on the centre (console)
import { adminClient } from '../_shared/clients.ts';
import { corsHeaders, json } from '../_shared/http.ts';
import {
  dayBefore,
  istDate,
  paidVia,
  keysFromEnv,
  readNotes,
  setSubscriptionQuantity,
  verifyWebhook,
  webhookEvent,
} from '../_shared/razorpay.ts';
import { secret } from '../_shared/env.ts';

function ok(): Response {
  return json({ ok: true });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'validation' }, 405);
  const webhookSecret = secret('RAZORPAY_WEBHOOK_SECRET');
  if (!webhookSecret) return json({ error: 'not_set_up' }, 503);

  const raw = await req.text();
  if (!(await verifyWebhook(raw, req.headers.get('x-razorpay-signature'), webhookSecret))) {
    return json({ error: 'not_allowed' }, 401);
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: 'validation' }, 400);
  }
  const parsed = webhookEvent.safeParse(body);
  // Events we don't read are acknowledged so Razorpay stops sending them.
  if (!parsed.success) return ok();
  const event = parsed.data;
  const sub = event.payload.subscription?.entity;
  const payment = event.payload.payment?.entity;
  const admin = adminClient();

  // Which centre: the centre whose current subscription this is. An old
  // subscription (replaced by "Keep my plan" or a new plan) is ignored.
  let centreId: string | null = null;
  if (sub) {
    const found = await admin.rpc('billing_centre_of', { p_subscription: sub.id });
    centreId = (found.data as string | null) ?? null;
  } else {
    centreId = readNotes(payment?.notes)?.centreId ?? null;
  }
  if (!centreId) return ok();

  const eventId =
    req.headers.get('x-razorpay-event-id') ?? `${event.event}:${sub?.id}:${payment?.id}`;
  const fresh = await admin.rpc('billing_log_event', {
    p_event_id: eventId,
    p_event: event.event,
    p_centre: centreId,
    p_payload: body,
  });
  if (fresh.error) throw new Error(`billing_log_event ${fresh.error.code}`);
  if (fresh.data !== true) return ok();

  const periodEnd = sub?.current_end ? new Date(sub.current_end * 1000).toISOString() : null;
  const call = async (name: string, args: Record<string, unknown>) => {
    const res = await admin.rpc(name, args);
    if (res.error) throw new Error(`${name} ${res.error.code}`);
    return res.data;
  };

  switch (event.event) {
    case 'subscription.activated':
    case 'subscription.resumed':
      await call('billing_subscription_event', {
        p_centre: centreId,
        p_event: event.event.split('.')[1],
        p_period_end: periodEnd,
      });
      break;
    case 'subscription.charged': {
      if (!sub || !payment) break;
      const plan = (await call('billing_plan_of', { p_razorpay_plan: sub.plan_id })) as
        { code: string; cycle: 'monthly' | 'yearly' }[] | null;
      const notes = readNotes(sub.notes);
      const code = plan?.[0]?.code ?? notes?.plan;
      const cycle = plan?.[0]?.cycle ?? notes?.cycle ?? 'monthly';
      if (!code) break;
      const start = sub.current_start ? istDate(sub.current_start) : null;
      const end = sub.current_end ? dayBefore(istDate(sub.current_end)) : null;
      await call('record_billing_payment', {
        p_centre: centreId,
        p_payment_id: payment.id,
        p_total_paise: payment.amount,
        p_plan: code,
        p_cycle: cycle,
        p_period_start: start,
        p_period_end: end,
        p_paid_via: paidVia(payment),
        p_razorpay_invoice: payment.invoice_id ?? null,
      });
      // Price per student: the next cycle bills today's students (the
      // nightly billing-quantity-sync keeps it up to date after this).
      const wanted = (await call('billing_quantity_of', { p_centre: centreId })) as number | null;
      const keys = keysFromEnv(secret);
      let holds = typeof sub.quantity === 'number' ? sub.quantity : null;
      if (keys && typeof wanted === 'number' && wanted !== sub.quantity) {
        try {
          await setSubscriptionQuantity(keys, sub.id, wanted);
          holds = wanted;
        } catch (error) {
          // The charge is recorded; the nightly sync tries again.
          console.error('quantity', error instanceof Error ? error.message : 'unknown');
        }
      }
      if (holds !== null) {
        await call('billing_note_quantity', { p_centre: centreId, p_quantity: holds });
      }
      break;
    }
    case 'subscription.pending':
    case 'subscription.halted':
      await call('billing_subscription_event', {
        p_centre: centreId,
        p_event: event.event.split('.')[1],
        p_reason: 'Renewal payment failed',
      });
      break;
    case 'payment.failed':
      await call('billing_subscription_event', {
        p_centre: centreId,
        p_event: 'payment_failed',
        p_reason: payment?.error_description ?? 'Payment failed',
      });
      break;
    case 'subscription.cancelled':
    case 'subscription.completed':
      await call('billing_subscription_event', {
        p_centre: centreId,
        p_event: event.event.split('.')[1],
        p_period_end: periodEnd,
      });
      break;
    default:
      break;
  }
  return ok();
});
