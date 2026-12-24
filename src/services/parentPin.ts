// The 4-digit PIN that guards the switch from a child's login to the
// parent's on a shared phone (M3, saas-plan decision 10). Kept per parent
// on this device in the same storage as the saved logins (encrypted on
// native, like the session). Only a salted, stretched SHA-256 of the PIN is
// kept, never the PIN itself. It is a guard for the shared phone, not a
// secret against someone who can read the device's storage: that person
// already holds the saved logins. Five wrong tries sign the parent out of
// this phone; they then sign in again with their password.
import { sha256 } from '@/lib/sha256';

import { vaultStorage } from './sessionStorage';

export const PIN_LENGTH = 4;
export const MAX_PIN_TRIES = 5;

const key = (parentId: string) => `tuition.parentPin.${parentId}`;

/** Rounds of SHA-256 over the salted PIN: slows a guess, stays quick on a phone. */
const HASH_ROUNDS = 2000;

interface Stored {
  salt: string;
  hash: string;
  fails: number;
}

function isStored(value: unknown): value is Stored {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.salt === 'string' &&
    typeof v.hash === 'string' &&
    /^[0-9a-f]{64}$/.test(v.hash) &&
    typeof v.fails === 'number'
  );
}

function newSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Exported for tests. */
export function hashPin(parentId: string, salt: string, pin: string): string {
  let out = `${salt}:${parentId}:${pin}`;
  for (let i = 0; i < HASH_ROUNDS; i += 1) out = sha256(`${salt}${out}`);
  return out;
}

export function isPin(value: string): boolean {
  return new RegExp(`^\\d{${PIN_LENGTH}}$`).test(value);
}

async function read(parentId: string): Promise<Stored | null> {
  try {
    const raw = await vaultStorage.getItem(key(parentId));
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return isStored(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function hasPin(parentId: string): Promise<boolean> {
  return (await read(parentId)) !== null;
}

export async function setPin(parentId: string, pin: string): Promise<void> {
  if (!isPin(pin)) throw new Error('A PIN is 4 digits');
  const salt = newSalt();
  const stored: Stored = { salt, hash: hashPin(parentId, salt, pin), fails: 0 };
  await vaultStorage.setItem(key(parentId), JSON.stringify(stored));
}

export async function clearPin(parentId: string): Promise<void> {
  await vaultStorage.removeItem(key(parentId));
}

export type PinCheck = 'ok' | 'wrong' | 'locked' | 'none';

/** Checks a PIN; counts wrong tries and locks (clears) at the limit. */
export async function checkPin(parentId: string, pin: string): Promise<PinCheck> {
  const stored = await read(parentId);
  if (!stored) return 'none';
  if (isPin(pin) && hashPin(parentId, stored.salt, pin) === stored.hash) {
    if (stored.fails > 0)
      await vaultStorage.setItem(key(parentId), JSON.stringify({ ...stored, fails: 0 }));
    return 'ok';
  }
  const fails = stored.fails + 1;
  if (fails >= MAX_PIN_TRIES) {
    await clearPin(parentId);
    return 'locked';
  }
  await vaultStorage.setItem(key(parentId), JSON.stringify({ ...stored, fails }));
  return 'wrong';
}
