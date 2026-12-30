// purge-files: deletes the R2 objects of purged centres (the daily
// purge_due_centres job queues them in internal.purge_files and wakes this
// function, and kick_purge_files wakes it every hour while keys wait).
// Only callers with the shared x-dispatch-secret header get in. A key R2
// deletes, or no longer has, is finished; any other answer leaves it for
// the next run (up to 10 tries).
import { adminClient } from '../_shared/clients.ts';
import { corsHeaders, json } from '../_shared/http.ts';
import { bucketFromEnv } from '../_shared/r2.ts';
import { r2DeleteDone, sameSecret } from '../_shared/purge.ts';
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

  const admin = adminClient();
  const bucket = bucketFromEnv(secret);
  const started = Date.now();
  let deleted = 0;
  let left = 0;

  while (Date.now() - started < TIME_BUDGET_MS) {
    const claimed = await admin.rpc('claim_purge_files', { p_limit: BATCH });
    if (claimed.error) {
      console.error('claim_purge_files', claimed.error.code);
      return json({ error: 'unknown' }, 500);
    }
    const keys = (claimed.data ?? []) as string[];
    if (keys.length === 0) break;
    const done: string[] = [];
    for (const key of keys) {
      try {
        const res = await fetch(await bucket.sign('DELETE', key, 60), { method: 'DELETE' });
        if (r2DeleteDone(res.status)) done.push(key);
        else left += 1;
      } catch {
        left += 1;
      }
    }
    if (done.length > 0) {
      const finished = await admin.rpc('finish_purge_files', { p_keys: done });
      if (finished.error) {
        console.error('finish_purge_files', finished.error.code);
        return json({ error: 'unknown' }, 500);
      }
      deleted += done.length;
    }
    if (done.length === 0) break;
  }
  return json({ deleted, left });
});
