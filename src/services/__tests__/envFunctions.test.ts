/**
 * @jest-environment node
 */
// Edge Function secrets are trimmed before use (supabase/functions/_shared/env.ts):
// the owner's R2 key carried a line break and R2 refused it as 33 characters.
import { mailerFromEnv } from '../../../supabase/functions/_shared/email';
import { cleanSecret, secret, trimmedGetter } from '../../../supabase/functions/_shared/env';
import { bucketFromEnv } from '../../../supabase/functions/_shared/r2';
import { keysFromEnv } from '../../../supabase/functions/_shared/razorpay';

const KEY_ID = 'a'.repeat(32);

describe('cleanSecret', () => {
  it('trims spaces, tabs and line breaks around a value', () => {
    expect(cleanSecret(` ${KEY_ID}\n`)).toBe(KEY_ID);
    expect(cleanSecret(`\t${KEY_ID}\r\n`)).toBe(KEY_ID);
  });

  it('keeps the inside of a value as it is', () => {
    expect(cleanSecret('Demo Tuition <noreply@mail.example.com>')).toBe(
      'Demo Tuition <noreply@mail.example.com>',
    );
  });

  it('treats a missing or blank value as not set', () => {
    expect(cleanSecret(undefined)).toBeUndefined();
    expect(cleanSecret(null)).toBeUndefined();
    expect(cleanSecret('')).toBeUndefined();
    expect(cleanSecret(' \n ')).toBeUndefined();
  });

  it('trims through a wrapped getter', () => {
    const get = trimmedGetter((name) => (name === 'A' ? ' x \n' : undefined));
    expect(get('A')).toBe('x');
    expect(get('B')).toBeUndefined();
  });
});

describe('secret', () => {
  const g = globalThis as unknown as { Deno?: unknown };
  afterEach(() => {
    delete g.Deno;
  });

  it('reads Deno.env and trims the value', () => {
    g.Deno = {
      env: { get: (name: string) => (name === 'APP_DOMAIN' ? 'app.example.in\n' : undefined) },
    };
    expect(secret('APP_DOMAIN')).toBe('app.example.in');
    expect(secret('APP_URL')).toBeUndefined();
  });
});

describe('secrets read by the shared helpers', () => {
  it('signs R2 links with the trimmed access key (32 characters)', async () => {
    const env: Record<string, string> = {
      R2_ACCOUNT_ID: ' acc\n',
      R2_BUCKET: 'files \n',
      R2_ACCESS_KEY_ID: `${KEY_ID}\n`,
      R2_SECRET_ACCESS_KEY: ' secret ',
    };
    const url = new URL(await bucketFromEnv((name) => env[name]).sign('GET', 'b/x.pdf', 60));
    expect(url.host).toBe('acc.r2.cloudflarestorage.com');
    expect(url.pathname).toBe('/files/b/x.pdf');
    const credential = url.searchParams.get('X-Amz-Credential') ?? '';
    expect(credential.split('/')[0]).toBe(KEY_ID);
    expect(credential.split('/')[0]).toHaveLength(32);
  });

  it('signs the same link whether or not the secrets carry whitespace', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-30T10:00:00Z'));
    try {
      const clean: Record<string, string> = {
        R2_ACCOUNT_ID: 'acc',
        R2_BUCKET: 'files',
        R2_ACCESS_KEY_ID: KEY_ID,
        R2_SECRET_ACCESS_KEY: 'secret',
      };
      const padded = Object.fromEntries(
        Object.entries(clean).map(([name, value]) => [name, ` ${value}\r\n`]),
      );
      const a = await bucketFromEnv((name) => clean[name]).sign('PUT', 'k', 60);
      const b = await bucketFromEnv((name) => padded[name]).sign('PUT', 'k', 60);
      expect(b).toBe(a);
    } finally {
      jest.useRealTimers();
    }
  });

  it('refuses an R2 secret that is only whitespace as not set', () => {
    expect(() => bucketFromEnv((name) => (name === 'R2_BUCKET' ? '  ' : 'x'))).toThrow(
      'R2_BUCKET is not set',
    );
  });

  it('trims the Resend key and sender', () => {
    const env: Record<string, string> = {
      RESEND_API_KEY: 're_123\n',
      EMAIL_FROM: ' Demo Tuition <noreply@mail.example.com>\n',
    };
    expect(mailerFromEnv((name) => env[name]).appName).toBe('Demo Tuition');
    expect(() => mailerFromEnv((name) => (name === 'RESEND_API_KEY' ? ' ' : 'x'))).toThrow();
  });

  it('trims the Razorpay keys and the live switch', () => {
    const env: Record<string, string> = {
      RAZORPAY_KEY_ID: ' rzp_test_abc\n',
      RAZORPAY_KEY_SECRET: 'shh \n',
    };
    expect(keysFromEnv((name) => env[name])).toEqual({ keyId: 'rzp_test_abc', keySecret: 'shh' });
    const live: Record<string, string> = {
      RAZORPAY_KEY_ID: 'rzp_live_abc',
      RAZORPAY_KEY_SECRET: 'shh',
      RAZORPAY_ALLOW_LIVE: 'true\n',
    };
    expect(keysFromEnv((name) => live[name])?.keyId).toBe('rzp_live_abc');
    expect(
      keysFromEnv((name) => (name === 'RAZORPAY_KEY_SECRET' ? '\n' : 'rzp_test_x')),
    ).toBeNull();
  });
});
