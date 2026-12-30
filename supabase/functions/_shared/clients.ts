// Two clients per request: one acting as the signed-in caller (RLS and the
// SQL permission checks apply, the audit log names them) and one with the
// service role, used only for Supabase Auth admin calls.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { secret } from './env.ts';
import { FunctionError } from './http.ts';

// New projects expose JSON maps of keys; older ones the single legacy keys.
function firstKey(map: string | undefined): string | undefined {
  if (!map) return undefined;
  try {
    const values = Object.values(JSON.parse(map) as Record<string, string>);
    return typeof values[0] === 'string' ? values[0].trim() || undefined : undefined;
  } catch {
    return undefined;
  }
}

function env(name: string, fallbackMap?: string): string {
  const value = secret(name) ?? firstKey(fallbackMap && secret(fallbackMap));
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

const options = { auth: { persistSession: false, autoRefreshToken: false } };

export interface Clients {
  asCaller: SupabaseClient;
  admin: SupabaseClient;
  /** The caller's login address; its domain is the client's login domain. */
  callerEmail: string;
  callerId: string;
}

export async function clientsFor(req: Request): Promise<Clients> {
  const authorization = req.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) throw new FunctionError('not_allowed');
  const url = env('SUPABASE_URL');
  const asCaller = createClient(url, env('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEYS'), {
    ...options,
    global: { headers: { Authorization: authorization } },
  });
  // Verifies the token with Supabase Auth (the function is deployed with
  // --no-verify-jwt, as the newer signing keys need).
  const { data, error } = await asCaller.auth.getUser(authorization.slice('Bearer '.length));
  if (error || !data.user?.email) throw new FunctionError('not_allowed');
  const admin = createClient(
    url,
    env('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEYS'),
    options,
  );
  return { asCaller, admin, callerEmail: data.user.email, callerId: data.user.id };
}

/** The service-role client alone, for calls with no signed-in caller
 *  (the Razorpay webhook, unit M2b). */
export function adminClient(): SupabaseClient {
  return createClient(
    env('SUPABASE_URL'),
    env('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEYS'),
    options,
  );
}
