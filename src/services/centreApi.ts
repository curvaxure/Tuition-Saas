// Centre lookups before sign in and the centre sign up (SaaS, unit S03).
import { toAppError } from '@/lib/errors';
import type { CentreSummary } from '@/stores/centre';

import { invokeFunction } from './functions';
import { supabase } from './supabaseClient';

/** The centre with this code, or null when there is none (or it is closed). */
export async function lookupCentre(code: string): Promise<CentreSummary | null> {
  const { data, error } = await supabase.rpc('centre_public', { p_code: code.trim() });
  if (error) throw toAppError(error);
  const row = data?.[0];
  if (!row) return null;
  return {
    code: row.code,
    name: row.name,
    brandPrimary: row.brand_primary,
    brandAccent: row.brand_accent,
    status: row.status,
  };
}

/** True when the code is free as a new centre's web address. */
export async function isCentreCodeAvailable(code: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('centre_code_available', { p_code: code.trim() });
  if (error) throw toAppError(error);
  return data === true;
}

export type CreateCentreInput = {
  code: string;
  name: string;
  kind: 'solo' | 'institute';
  owner_name: string;
  city?: string;
  phone?: string;
  students?: 'up_to_50' | 'up_to_300' | 'up_to_1000' | 'more';
};

/** Step 3 of sign up: makes the centre for the signed-in (email-verified) owner. */
export async function createCentre(
  input: CreateCentreInput,
): Promise<{ centre_id: string; code: string }> {
  return invokeFunction<{ centre_id: string; code: string }>('create-centre', input);
}
