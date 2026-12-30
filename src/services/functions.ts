// Calls to our Edge Functions (supabase/functions). Each answers
// { error: code } on failure; this turns it into an AppError.
import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';

import { AppError, codeForHint, toAppError, type AppErrorCode } from '@/lib/errors';

import { supabase } from './supabaseClient';

// The codes in supabase/functions/_shared/http.ts.
const FUNCTION_ERRORS: Record<string, AppErrorCode> = {
  not_allowed: 'not_allowed',
  validation: 'validation',
  username_taken: 'username_taken',
  not_found: 'not_found',
  conflict: 'conflict',
  rate_limited: 'rate_limited',
  not_set_up: 'payments_not_set_up',
  storage_failed: 'storage_failed',
};

/** The function's { error: code } as an AppError. */
export async function functionError(error: unknown): Promise<AppError> {
  if (error instanceof FunctionsHttpError) {
    const body: unknown = await (error.context as Response).json().catch(() => null);
    const answer =
      typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
    const name = typeof answer.error === 'string' ? answer.error : '';
    // A database hint names the exact problem (record-payment passes it on).
    const byHint = typeof answer.hint === 'string' ? codeForHint(answer.hint) : undefined;
    const code = Object.hasOwn(FUNCTION_ERRORS, name) ? FUNCTION_ERRORS[name] : undefined;
    return new AppError(byHint ?? code ?? 'unknown', { cause: error });
  }
  if (error instanceof FunctionsFetchError) return new AppError('network', { cause: error });
  return toAppError(error);
}

export async function invokeFunction<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>(name, { body });
  if (error) throw await functionError(error);
  if (data === null) throw new AppError('unknown');
  return data;
}
