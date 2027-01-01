// request-reset (Unit 12): "Forgot password". Anyone may call it with a
// username; the answer is always the same, so it never shows who exists.
// If the account is active and has an email (staff contact email, parent
// email for students), a one-hour recovery link to the app is emailed.
// At most 3 requests per username an hour. The link's token is never
// stored by us.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { USERNAME } from '../_shared/accounts.ts';
import { mailerFromEnv, resetEmail } from '../_shared/email.ts';
import { FunctionError, handle, json, readJson } from '../_shared/http.ts';
import { requestResetInput, resetLink, RESETS_PER_HOUR } from '../_shared/reset.ts';
import { secret } from '../_shared/env.ts';

function firstKey(map: string | undefined): string | undefined {
  if (!map) return undefined;
  try {
    return Object.values(JSON.parse(map) as Record<string, string>)[0];
  } catch {
    return undefined;
  }
}

const SAME_ANSWER = { ok: true };

Deno.serve(
  handle(async (req) => {
    const parsed = requestResetInput.safeParse(await readJson(req));
    if (!parsed.success || !USERNAME.test(parsed.data.username)) {
      throw new FunctionError('validation');
    }
    const username = parsed.data.username.toLowerCase();
    const centreCode = parsed.data.centre;
    const admin = createClient(
      secret('SUPABASE_URL') ?? '',
      secret('SUPABASE_SERVICE_ROLE_KEY') ?? firstKey(secret('SUPABASE_SECRET_KEYS')) ?? '',
      { auth: { persistSession: false, autoRefreshToken: false } },
    );

    const centre = await admin.from('centres').select('id').eq('code', centreCode).maybeSingle();
    if (!centre.data) return json(SAME_ANSWER);

    // Counts and records in one step, so parallel requests share the limit.
    const reserved = await admin.rpc('reserve_reset', {
      p_centre: centre.data.id,
      p_username: username,
      p_limit: RESETS_PER_HOUR,
    });
    if (reserved.error) throw new FunctionError('unknown');
    if (reserved.data !== true) throw new FunctionError('rate_limited');
    const person = await admin
      .from('profiles')
      .select('id, full_name, username, is_active, deleted_at, anonymised_at')
      .eq('centre_id', centre.data.id)
      .ilike('username', username.replace(/[\\%_]/g, '\\$&'))
      .maybeSingle();
    const p = person.data;
    if (!p || !p.is_active || p.deleted_at || p.anonymised_at) return json(SAME_ANSWER);

    const email = await admin.rpc('email_of', { p_user: p.id });
    const to = typeof email.data === 'string' ? email.data : null;
    if (!to) return json(SAME_ANSWER);

    const user = await admin.auth.admin.getUserById(p.id);
    const loginEmail = user.data.user?.email;
    if (!loginEmail) return json(SAME_ANSWER);
    const link = await admin.auth.admin.generateLink({ type: 'recovery', email: loginEmail });
    const tokenHash = link.data?.properties?.hashed_token;
    if (link.error || !tokenHash) throw new FunctionError('unknown');

    const mailer = mailerFromEnv(secret);
    const sent = await mailer.send(
      resetEmail(mailer.appName, to, {
        fullName: p.full_name,
        username: p.username,
        link: resetLink(secret('APP_URL') ?? '', tokenHash),
      }),
    );
    if (!sent.ok) {
      console.error('request-reset: email not sent', sent.error.split(':')[0]);
      throw new FunctionError('unknown');
    }
    return json(SAME_ANSWER);
  }),
);
