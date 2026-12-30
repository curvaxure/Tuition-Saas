/**
 * @jest-environment node
 */
// R2 failures on the server (supabase/functions/_shared/r2.ts, http.ts) are
// storage_failed (502), logged with R2's status and error code only, and
// the app turns that answer into its own "file couldn't be saved" message.
import { FunctionsHttpError } from '@supabase/supabase-js';

import { FunctionError, handle } from '../../../supabase/functions/_shared/http';
import {
  putObject,
  r2ErrorCode,
  storageFailed,
  type Bucket,
} from '../../../supabase/functions/_shared/r2';
import { functionError } from '../functions';

jest.mock('../supabaseClient', () => ({ supabase: {} }));

const ACCESS_KEY = 'AKIAEXAMPLEKEY000000000000000000';
const bucket: Bucket = {
  sign: async (method, key) =>
    `https://acc.r2.cloudflarestorage.com/files/${key}?X-Amz-Credential=${ACCESS_KEY}&m=${method}`,
};

const r2Error = (code: string, message: string) =>
  `<?xml version="1.0" encoding="UTF-8"?><Error><Code>${code}</Code><Message>${message}</Message></Error>`;

let fetchMock: jest.Mock;
let logged: jest.SpyInstance;

beforeEach(() => {
  fetchMock = jest.fn();
  global.fetch = fetchMock as unknown as typeof fetch;
  logged = jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => logged.mockRestore());

describe('r2ErrorCode', () => {
  it('reads the code from an R2 error answer', () => {
    expect(r2ErrorCode(r2Error('InvalidArgument', 'Credential access key has length 33'))).toBe(
      'InvalidArgument',
    );
    expect(r2ErrorCode('not xml')).toBe('');
  });
});

describe('putObject', () => {
  it('PUTs the bytes with the signed content type', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
    await putObject(bucket, 'b/y/receipt/r.pdf', 'application/pdf', new Uint8Array([1, 2]));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/files/b/y/receipt/r.pdf');
    expect(init).toMatchObject({ method: 'PUT', headers: { 'Content-Type': 'application/pdf' } });
  });

  it('throws storage_failed when R2 refuses, logging status and code but not the key', async () => {
    fetchMock.mockResolvedValue(
      new Response(r2Error('InvalidArgument', 'Credential access key has length 33'), {
        status: 400,
      }),
    );
    const thrown = await putObject(bucket, 'k', 'application/pdf', 'x').catch((e: unknown) => e);
    expect(thrown).toBeInstanceOf(FunctionError);
    expect((thrown as FunctionError).code).toBe('storage_failed');
    const line = logged.mock.calls.map((call) => call.join(' ')).join('\n');
    expect(line).toContain('R2 PUT failed: 400 InvalidArgument');
    expect(line).not.toContain(ACCESS_KEY);
  });

  it('throws storage_failed when R2 cannot be reached, without quoting the link', async () => {
    fetchMock.mockRejectedValue(
      new TypeError(
        `error sending request for url (https://acc.r2.cloudflarestorage.com/files/k?X-Amz-Credential=${ACCESS_KEY})`,
      ),
    );
    const thrown = await putObject(bucket, 'k', 'application/pdf', 'x').catch((e: unknown) => e);
    expect((thrown as FunctionError).code).toBe('storage_failed');
    const line = logged.mock.calls.map((call) => call.join(' ')).join('\n');
    expect(line).toContain('R2 PUT unreachable');
    expect(line).not.toContain(ACCESS_KEY);
  });
});

describe('handle', () => {
  it('answers storage_failed with 502', async () => {
    const run = handle(async () => {
      throw await storageFailed('HEAD', new Response('', { status: 403 }));
    });
    const response = await run(new Request('https://x/fn', { method: 'POST' }));
    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toEqual({ error: 'storage_failed' });
  });
});

describe('functionError', () => {
  it('turns storage_failed into its own message, not "no access"', async () => {
    const error = await functionError(
      new FunctionsHttpError(
        new Response(JSON.stringify({ error: 'storage_failed' }), { status: 502 }),
      ),
    );
    expect(error.code).toBe('storage_failed');
    expect(error.messageKey).toBe('errors.storageFailed');
  });
});
