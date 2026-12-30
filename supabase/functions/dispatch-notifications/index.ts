// dispatch-notifications (Unit 12): sends due outbox rows. Woken every
// minute by pg_cron (kick_dispatch) with the shared x-dispatch-secret
// header; nobody else can call it. Each row is claimed, sent (email via
// Resend, push via Expo) and finished: sent, or retried later.
// M4: also sends chat pushes (chat_push_outbox, push only), woken at once
// by a new chat push (kick_chat_push) and every minute for retries.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { mailerFromEnv, notificationEmail } from '../_shared/email.ts';
import { corsHeaders, json } from '../_shared/http.ts';
import { isExpoToken, pushTitle, sendExpoPush } from '../_shared/push.ts';
import { secret } from '../_shared/env.ts';

interface OutboxRow {
  id: string;
  channel: 'email' | 'push';
  user_id: string;
  first_name: string;
  kind: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  email: string | null;
  tokens: string[] | null;
}

/** Same length and every character equal, without stopping early. */
function sameSecret(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function firstKey(map: string | undefined): string | undefined {
  if (!map) return undefined;
  try {
    return Object.values(JSON.parse(map) as Record<string, string>)[0];
  } catch {
    return undefined;
  }
}

interface ChatPushRow {
  id: string;
  user_id: string;
  first_name: string;
  is_student: boolean;
  title: string;
  body: string;
  data: Record<string, unknown>;
  tokens: string[] | null;
}

const BATCH = 50;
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

  const serviceKey =
    secret('SUPABASE_SERVICE_ROLE_KEY') ?? firstKey(secret('SUPABASE_SECRET_KEYS'));
  const admin = createClient(secret('SUPABASE_URL') ?? '', serviceKey ?? '', {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const mailer = mailerFromEnv(secret);
  const started = Date.now();
  let sent = 0;
  let failed = 0;

  while (Date.now() - started < TIME_BUDGET_MS) {
    const claimed = await admin.rpc('claim_outbox', { p_limit: BATCH });
    if (claimed.error) {
      console.error('claim_outbox', claimed.error.code);
      return json({ error: 'unknown' }, 500);
    }
    const rows = (claimed.data ?? []) as OutboxRow[];
    if (rows.length === 0) break;

    const roles = await admin
      .from('profiles')
      .select('id, role')
      .in(
        'id',
        rows.map((r) => r.user_id),
      );
    const isStudent = new Set(
      (roles.data ?? []).filter((p) => p.role === 'student').map((p) => p.id as string),
    );

    for (const row of rows) {
      let ok = false;
      let error: string | null = null;
      const student = isStudent.has(row.user_id);
      if (row.channel === 'email') {
        if (!row.email) {
          error = 'no email address';
        } else {
          const result = await mailer.send(
            notificationEmail(mailer.appName, row.email, {
              firstName: row.first_name,
              title: row.title,
              body: row.body,
              isStudent: student,
            }),
          );
          ok = result.ok;
          if (!result.ok) error = result.error;
        }
      } else {
        const tokens = (row.tokens ?? []).filter(isExpoToken);
        // Only web subscriptions (Web Push comes later) or none left.
        if (tokens.length === 0) {
          await admin.rpc('finish_outbox', { p_id: row.id, p_ok: true });
          sent++;
          continue;
        }
        const result = await sendExpoPush(
          tokens.map((to) => ({
            to,
            title: pushTitle(row.title, row.first_name, student),
            body: row.body,
            data: { ...row.data, userId: row.user_id, kind: row.kind },
          })),
        );
        if (result.dead.length) await admin.rpc('drop_push_tokens', { p_tokens: result.dead });
        ok = result.delivered;
        error = result.error;
        // Every device gone: nothing to retry.
        if (!ok && result.dead.length === tokens.length) {
          ok = true;
        }
      }
      const finished = await admin.rpc('finish_outbox', {
        p_id: row.id,
        p_ok: ok,
        p_error: error ?? undefined,
      });
      if (finished.error) console.error('finish_outbox', finished.error.code);
      if (ok) sent++;
      else failed++;
    }
    if (rows.length < BATCH) break;
  }
  // Chat pushes (M4): one claim at a time, as above.
  while (Date.now() - started < TIME_BUDGET_MS) {
    const claimed = await admin.rpc('claim_chat_push', { p_limit: BATCH });
    if (claimed.error) {
      console.error('claim_chat_push', claimed.error.code);
      break;
    }
    const rows = (claimed.data ?? []) as ChatPushRow[];
    if (rows.length === 0) break;
    for (const row of rows) {
      const tokens = (row.tokens ?? []).filter(isExpoToken);
      let ok = true;
      let error: string | null = null;
      if (tokens.length > 0) {
        const result = await sendExpoPush(
          tokens.map((to) => ({
            to,
            title: pushTitle(row.title, row.first_name, row.is_student),
            body: row.body,
            data: { ...row.data, userId: row.user_id, kind: 'chat_message' },
          })),
        );
        if (result.dead.length) await admin.rpc('drop_push_tokens', { p_tokens: result.dead });
        ok = result.delivered || result.dead.length === tokens.length;
        error = result.error;
      }
      const finished = await admin.rpc('finish_chat_push', {
        p_id: row.id,
        p_ok: ok,
        p_error: error ?? undefined,
      });
      if (finished.error) console.error('finish_chat_push', finished.error.code);
      if (ok) sent++;
      else failed++;
    }
    if (rows.length < BATCH) break;
  }

  // Ids and counts only; no names, addresses or message text in logs.
  console.log(`dispatch: sent ${sent}, failed ${failed}`);
  return json({ sent, failed });
});
