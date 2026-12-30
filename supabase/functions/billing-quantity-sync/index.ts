// billing-quantity-sync: price per student. Each night (cron
// billing-quantity-sync, via kick_billing_quantity_sync) it sets every paid
// subscription's next charge to today's active students, so a bill counts
// the students of the day before it. Only callers with the shared
// x-dispatch-secret header get in. A centre Razorpay refuses keeps its old
// count and is tried again the next night.
import { adminClient } from '../_shared/clients.ts';
import { corsHeaders, json } from '../_shared/http.ts';
import { sameSecret } from '../_shared/purge.ts';
import { keysFromEnv, type QuantityDrift, syncQuantity } from '../_shared/razorpay.ts';
import { secret } from '../_shared/env.ts';

const BATCH = 100;
const TIME_BUDGET_MS = 20_000;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const dispatchSecret = secret('DISPATCH_SECRET') ?? '';
  if (
    req.method !== 'POST' ||
    !sameSecret(req.headers.get('x-dispatch-secret') ?? '', dispatchSecret)
  ) {
    return json({ error: 'not_allowed' }, 403);
  }
  const keys = keysFromEnv(secret);
  if (!keys) return json({ synced: 0, failed: 0, skipped: 'not_set_up' });

  const admin = adminClient();
  const started = Date.now();
  let failed = 0;
  let synced = 0;
  let after: string | null = null;

  while (Date.now() - started < TIME_BUDGET_MS) {
    const drift = await admin.rpc('billing_quantity_drift', { p_after: after, p_limit: BATCH });
    if (drift.error) {
      console.error('billing_quantity_drift', drift.error.code);
      return json({ error: 'unknown' }, 500);
    }
    const rows = (drift.data ?? []) as QuantityDrift[];
    if (rows.length === 0) break;
    for (const row of rows) {
      after = row.centre_id;
      try {
        await syncQuantity(keys, row);
        const noted = await admin.rpc('billing_note_quantity', {
          p_centre: row.centre_id,
          p_quantity: row.quantity,
        });
        if (noted.error) throw new Error(`billing_note_quantity ${noted.error.code}`);
        synced += 1;
      } catch (error) {
        failed += 1;
        console.error('quantity', error instanceof Error ? error.message : 'unknown');
      }
    }
  }
  return json({ synced, failed });
});
