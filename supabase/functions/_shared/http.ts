// Responses and errors shared by the Edge Functions. The app reads
// { error: code } and turns it into an AppError (src/services/accountsApi.ts).

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export type ErrorCode =
  | 'not_allowed'
  | 'validation'
  | 'username_taken'
  | 'not_found'
  | 'conflict'
  | 'rate_limited'
  // Payments (Razorpay) have no keys yet (unit M2b).
  | 'not_set_up'
  // R2 answered with an error (or could not be reached) when saving or
  // checking a file: the app says the file couldn't be saved.
  | 'storage_failed'
  | 'unknown';

const STATUS: Record<ErrorCode, number> = {
  not_allowed: 403,
  validation: 400,
  username_taken: 409,
  not_found: 404,
  conflict: 409,
  rate_limited: 429,
  not_set_up: 503,
  storage_failed: 502,
  unknown: 500,
};

export class FunctionError extends Error {
  constructor(readonly code: ErrorCode) {
    super(code);
  }
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

/** Postgres / PostgREST error codes from our SQL functions. */
export function fromDbError(error: { code?: string } | null | undefined): ErrorCode {
  switch (error?.code) {
    case '42501':
      return 'not_allowed';
    case 'P0002':
      return 'not_found';
    case '23505':
      return 'conflict';
    case '23514':
    case '23502':
    case '22P02':
    case '22007':
      return 'validation';
    case 'P0429':
      return 'rate_limited';
    default:
      return 'unknown';
  }
}

/** POST only; CORS preflight answered; errors become { error: code }. */
export function handle(
  work: (req: Request) => Promise<Response>,
): (req: Request) => Promise<Response> {
  return async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
    if (req.method !== 'POST') return json({ error: 'validation' }, 405);
    try {
      return await work(req);
    } catch (error) {
      if (error instanceof FunctionError) return json({ error: error.code }, STATUS[error.code]);
      console.error(error);
      return json({ error: 'unknown' }, 500);
    }
  };
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new FunctionError('validation');
  }
}
