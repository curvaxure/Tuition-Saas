// signup-start (SaaS unit M1b): step 1 of a new centre's sign up. Anyone may
// call it. Public sign-ups stay off in Supabase Auth, so this makes the
// login for a new email (no password; the email is proven by the one-time
// code the app asks Supabase Auth to send next). An email that already has a
// centre, or belongs to the platform team, is refused (email_in_use). At most
// 5 starts per email an hour and 300 a day in all (signup_limit).
import { createClient } from 'npm:@supabase/supabase-js@2';

import { FunctionError, handle, json, readJson } from '../_shared/http.ts';
import { isSignupEmailState, signupStartInput } from '../_shared/signup.ts';
import { secret } from '../_shared/env.ts';

function firstKey(map: string | undefined): string | undefined {
  if (!map) return undefined;
  try {
    return Object.values(JSON.parse(map) as Record<string, string>)[0];
  } catch {
    return undefined;
  }
}

Deno.serve(
  handle(async (req) => {
    const parsed = signupStartInput.safeParse(await readJson(req));
    if (!parsed.success) throw new FunctionError('validation');
    const { email } = parsed.data;
    const admin = createClient(
      secret('SUPABASE_URL') ?? '',
      secret('SUPABASE_SERVICE_ROLE_KEY') ?? firstKey(secret('SUPABASE_SECRET_KEYS')) ?? '',
      { auth: { persistSession: false, autoRefreshToken: false } },
    );

    const state = await admin.rpc('signup_email_state', { p_email: email });
    if (state.error || !isSignupEmailState(state.data)) throw new FunctionError('unknown');
    if (state.data === 'in_use') return json({ error: 'conflict', hint: 'email_in_use' }, 409);

    const reserved = await admin.rpc('reserve_signup', { p_email: email });
    if (reserved.error) throw new FunctionError('unknown');
    if (reserved.data !== true) return json({ error: 'rate_limited', hint: 'signup_limit' }, 429);

    if (state.data === 'new') {
      const made = await admin.auth.admin.createUser({ email, email_confirm: true });
      if (made.error && made.error.code !== 'email_exists') throw new FunctionError('unknown');
    }
    return json({ ok: true });
  }),
);
