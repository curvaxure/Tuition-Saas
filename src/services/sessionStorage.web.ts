// Web: Supabase's default storage (localStorage) and its own refresh timer.
import type { SupabaseClient } from '@supabase/supabase-js';

export const sessionStorage = undefined;

/** Saved sibling accounts (Unit 06b): the browser's localStorage, like the session itself. */
export const vaultStorage = {
  getItem: (key: string): Promise<string | null> =>
    Promise.resolve(globalThis.localStorage?.getItem(key) ?? null),
  setItem: (key: string, value: string): Promise<void> => {
    globalThis.localStorage?.setItem(key, value);
    return Promise.resolve();
  },
  removeItem: (key: string): Promise<void> => {
    globalThis.localStorage?.removeItem(key);
    return Promise.resolve();
  },
};

export function refreshWhileActive(_client: SupabaseClient): void {}
