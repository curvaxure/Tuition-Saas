// Edge Function secrets, read through one place. A secret pasted into the
// dashboard can carry a trailing space or line break (R2 then refused the
// access key: "has length 33, should be 32"), so every value is trimmed,
// and a value that is only whitespace counts as not set. Pure parts are
// tested with Jest (src/services/__tests__/envFunctions.test.ts).

export type EnvGetter = (name: string) => string | undefined;

/** The value without surrounding whitespace; empty becomes undefined. */
export function cleanSecret(value: string | undefined | null): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

/** Wraps a getter so every value it returns is trimmed. */
export function trimmedGetter(get: EnvGetter): EnvGetter {
  return (name) => cleanSecret(get(name));
}

// Deno's env through globalThis, so the app's TypeScript and Jest (no Deno)
// can load this file too.
const runtime = globalThis as unknown as {
  Deno?: { env: { get(name: string): string | undefined } };
};

/** One Edge Function secret (or platform variable), trimmed. */
export function secret(name: string): string | undefined {
  return cleanSecret(runtime.Deno?.env.get(name));
}
