// billing-checkout (unit M2b): the Centre head picks, changes, cancels or
// keeps their plan. Web only in the app (no in-app purchase on phones).
//   subscribe: new subscription (trial, paused, first time) → its Razorpay
//              payment page; upgrade → changed now (Razorpay prorates);
//              downgrade → changed at the renewal (refused when the centre
//              is over the smaller plan's limits).
//   cancel:    cancelled at the cycle end; usable until then.
//   keep:      undo a cancel: a new subscription that starts at the period
//              end (Razorpay cannot undo a scheduled cancel).
//   status:    the subscription as Razorpay sees it (return screen).
// Without Razorpay keys it answers { error: 'not_set_up' }.
import { clientsFor } from '../_shared/clients.ts';
import { FunctionError, fromDbError, handle, json, readJson } from '../_shared/http.ts';
import {
  RazorpayError,
  cancelSubscription,
  changeSubscription,
  checkoutInput,
  createSubscription,
  getSubscription,
  keysFromEnv,
  totalCount,
  type RazorpayKeys,
} from '../_shared/razorpay.ts';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { secret } from '../_shared/env.ts';

interface Context {
  centre_id: string;
  code: string;
  state: string;
  subscription_id: string | null;
  current_plan: string;
  current_sort: number;
  current_internal: boolean;
  cycle: 'monthly' | 'yearly' | null;
  current_period_end: string | null;
  cancel_at: string | null;
  target_sort: number | null;
  target_custom: boolean | null;
  target_internal: boolean | null;
  razorpay_plan: string | null;
  /** Billed students: the subscription quantity (price per student). */
  quantity: number;
}

async function context(admin: SupabaseClient, centreId: string, plan: string, cycle: string) {
  const res = await admin.rpc('billing_checkout_context', {
    p_centre: centreId,
    p_plan: plan,
    p_cycle: cycle,
  });
  if (res.error) throw new FunctionError(fromDbError(res.error));
  return res.data as Context;
}

function seconds(iso: string): number {
  return Math.floor(new Date(iso).getTime() / 1000);
}

/** The count Razorpay now holds for the next charge (price per student). */
async function noteQuantity(admin: SupabaseClient, centreId: string, quantity: number) {
  const noted = await admin.rpc('billing_note_quantity', {
    p_centre: centreId,
    p_quantity: quantity,
  });
  // The subscription is saved; the nightly sync sends the count again.
  if (noted.error) console.error('billing_note_quantity', noted.error.code);
}

async function guard<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof RazorpayError) {
      console.error(`razorpay ${error.status}`);
      throw new FunctionError(error.status === 400 ? 'validation' : 'unknown');
    }
    throw error;
  }
}

async function subscribe(
  keys: RazorpayKeys,
  asCaller: SupabaseClient,
  admin: SupabaseClient,
  centreId: string,
  body: { plan: string; cycle: 'monthly' | 'yearly'; coupon?: string },
) {
  // As the caller: Centre head only, and whether the centre fits the plan.
  const quote = await asCaller.rpc('billing_quote', { p_plan: body.plan, p_cycle: body.cycle });
  if (quote.error) throw new FunctionError(fromDbError(quote.error));
  const q = quote.data as { kind: string; fits: boolean };
  if (q.kind === 'custom' || q.kind === 'same') throw new FunctionError('validation');
  if (!q.fits) throw new FunctionError('conflict');

  const ctx = await context(admin, centreId, body.plan, body.cycle);
  if (!ctx.razorpay_plan) throw new FunctionError('not_set_up');

  let offerId: string | undefined;
  let couponId: string | undefined;
  let startAt: number | undefined;
  if (body.coupon) {
    const coupon = await asCaller.rpc('coupon_quote', { p_code: body.coupon, p_plan: body.plan });
    if (coupon.error) throw new FunctionError(fromDbError(coupon.error));
    const c = coupon.data as {
      id: string;
      kind: string;
      value: number;
      razorpay_offer_id: string | null;
    };
    couponId = c.id;
    if (c.kind === 'free_months') {
      const start = new Date();
      start.setUTCMonth(start.getUTCMonth() + c.value);
      startAt = seconds(start.toISOString());
    } else if (c.razorpay_offer_id) {
      offerId = c.razorpay_offer_id;
    } else {
      // A discount needs its Razorpay offer before it can be used.
      throw new FunctionError('not_set_up');
    }
  }

  const notes = { centre_id: centreId, plan: body.plan, cycle: body.cycle, centre: ctx.code };
  const hasLive =
    ctx.subscription_id !== null &&
    (ctx.state === 'active' || ctx.state === 'past_due' || ctx.state === 'cancelled');

  if (q.kind === 'new' || !hasLive || ctx.subscription_id === null) {
    const made = await guard(() =>
      createSubscription(keys, {
        planId: ctx.razorpay_plan as string,
        quantity: ctx.quantity,
        totalCount: totalCount(body.cycle),
        startAt,
        offerId,
        notes,
      }),
    );
    const saved = await admin.rpc('billing_set_subscription', {
      p_centre: centreId,
      p_subscription: made.id,
    });
    if (saved.error) throw new FunctionError(fromDbError(saved.error));
    await noteQuantity(admin, centreId, ctx.quantity);
    if (couponId) {
      await admin.rpc('billing_redeem_coupon', {
        p_centre: centreId,
        p_coupon: couponId,
        p_plan: body.plan,
      });
    }
    return { kind: 'new', payment_url: made.short_url ?? null, subscription_id: made.id };
  }

  const upgrade = q.kind === 'upgrade' || q.kind === 'yearly';
  const changed = await guard(() =>
    changeSubscription(
      keys,
      ctx.subscription_id as string,
      ctx.razorpay_plan as string,
      upgrade ? 'now' : 'cycle_end',
      ctx.quantity,
    ),
  );
  const saved = await admin.rpc('billing_set_subscription', {
    p_centre: centreId,
    p_subscription: changed.id,
    p_pending_plan: upgrade ? null : body.plan,
    p_pending_cycle: upgrade ? null : body.cycle,
  });
  if (saved.error) throw new FunctionError(fromDbError(saved.error));
  await noteQuantity(admin, centreId, ctx.quantity);
  return {
    kind: upgrade ? 'upgrade' : 'downgrade',
    payment_url: null,
    subscription_id: changed.id,
  };
}

Deno.serve(
  handle(async (req) => {
    const parsed = checkoutInput.safeParse(await readJson(req));
    if (!parsed.success) throw new FunctionError('validation');
    const body = parsed.data;
    const { asCaller, admin } = await clientsFor(req);

    // The caller's centre; billing reads refuse anyone but its Centre head.
    const billing = await asCaller.rpc('my_billing');
    if (billing.error) throw new FunctionError(fromDbError(billing.error));
    const mine = await asCaller.rpc('my_centre_state');
    if (mine.error) throw new FunctionError(fromDbError(mine.error));
    const centreId = (mine.data as { centre_id: string }[] | null)?.[0]?.centre_id;
    if (!centreId) throw new FunctionError('not_allowed');

    const keys = keysFromEnv(secret);
    if (!keys) throw new FunctionError('not_set_up');

    switch (body.action) {
      case 'subscribe':
        return json(await subscribe(keys, asCaller, admin, centreId, body));

      case 'cancel': {
        const ctx = await context(admin, centreId, 'trial', 'monthly');
        if (!ctx.subscription_id || ctx.cancel_at) throw new FunctionError('conflict');
        const sub = await guard(() => cancelSubscription(keys, ctx.subscription_id as string));
        const end = sub.current_end
          ? new Date(sub.current_end * 1000).toISOString()
          : (ctx.current_period_end ?? new Date().toISOString());
        const saved = await admin.rpc('billing_set_cancel', {
          p_centre: centreId,
          p_cancel_at: end,
        });
        if (saved.error) throw new FunctionError(fromDbError(saved.error));
        return json({ cancel_at: end });
      }

      case 'keep': {
        const plan = (billing.data as { plan: { code: string }; cycle: string | null }).plan.code;
        const cycle = (billing.data as { cycle: 'monthly' | 'yearly' | null }).cycle ?? 'monthly';
        const ctx = await context(admin, centreId, plan, cycle);
        if (!ctx.cancel_at || new Date(ctx.cancel_at) <= new Date())
          throw new FunctionError('conflict');
        if (!ctx.razorpay_plan) throw new FunctionError('not_set_up');
        const made = await guard(() =>
          createSubscription(keys, {
            planId: ctx.razorpay_plan as string,
            quantity: ctx.quantity,
            totalCount: totalCount(cycle),
            startAt: seconds(ctx.cancel_at as string),
            notes: { centre_id: centreId, plan, cycle, centre: ctx.code },
          }),
        );
        const saved = await admin.rpc('billing_set_subscription', {
          p_centre: centreId,
          p_subscription: made.id,
        });
        if (saved.error) throw new FunctionError(fromDbError(saved.error));
        await noteQuantity(admin, centreId, ctx.quantity);
        const undone = await admin.rpc('billing_set_cancel', {
          p_centre: centreId,
          p_cancel_at: null,
        });
        if (undone.error) throw new FunctionError(fromDbError(undone.error));
        // The new mandate is set up on Razorpay's page.
        return json({ payment_url: made.short_url ?? null });
      }

      case 'status': {
        const ctx = await context(admin, centreId, 'trial', 'monthly');
        if (!ctx.subscription_id) return json({ status: 'none', state: ctx.state });
        const sub = await guard(() => getSubscription(keys, ctx.subscription_id as string));
        return json({ status: sub.status, state: ctx.state });
      }
    }
  }),
);
