// Centre sign up (SaaS unit M1b). Step 1: signup-start makes the login for a
// new email, then Supabase Auth emails a one-time code (no new users there:
// public sign-ups stay off). Step 2: the code signs the owner in. Step 3:
// create-centre (centreApi.ts) makes the centre on the trial.
import { toAppError } from '@/lib/errors';

import { invokeFunction } from './functions';
import { supabase } from './supabaseClient';

/** Makes (or finds) the login for this email and emails it a 6-digit code. */
export async function startSignup(email: string): Promise<void> {
  await invokeFunction<{ ok: true }>('signup-start', { email });
  await sendSignupCode(email);
}

/** Emails another code ("Resend"). */
export async function sendSignupCode(email: string): Promise<void> {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false },
  });
  if (error) throw toAppError(error);
}

/** Checks the code; on success the owner is signed in (no centre yet). */
export async function verifySignupCode(email: string, code: string): Promise<void> {
  const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
  if (error) throw toAppError(error);
}

/** The first free web address made from the centre's name. */
export async function suggestCentreCode(name: string): Promise<string> {
  const { data, error } = await supabase.rpc('suggest_centre_code', { p_name: name });
  if (error) throw toAppError(error);
  return data;
}

/** "Skip for now" on the done screen: the wizard is not opened by itself. */
export async function skipOnboarding(): Promise<void> {
  const { error } = await supabase.rpc('skip_onboarding');
  if (error) throw toAppError(error);
}
