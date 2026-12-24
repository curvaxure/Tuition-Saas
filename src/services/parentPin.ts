// The 4-digit PIN that guards the switch from a child's login to the
// parent's on a shared phone (M3, saas-plan decision 10). Kept per parent
// on this device in the same storage as the saved logins (encrypted on
// native, like the session). It is a guard for the shared phone, not a
// secret against someone who can read the device's storage: that person
// already holds the saved logins. Five wrong tries sign the parent out of
// this phone; they then sign in again with their password.
import { vaultStorage } from './sessionStorage';

export const PIN_LENGTH = 4;
export const MAX_PIN_TRIES = 5;

const key = (parentId: string) => `tuition.parentPin.${parentId}`;

interface Stored {
  pin: string;
  fails: number;
}

function isStored(value: unknown): value is Stored {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.pin === 'string' && isPin(v.pin) && typeof v.fails === 'number';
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
  await vaultStorage.setItem(key(parentId), JSON.stringify({ pin, fails: 0 }));
}

export async function clearPin(parentId: string): Promise<void> {
  await vaultStorage.removeItem(key(parentId));
}

export type PinCheck = 'ok' | 'wrong' | 'locked' | 'none';

/** Checks a PIN; counts wrong tries and locks (clears) at the limit. */
export async function checkPin(parentId: string, pin: string): Promise<PinCheck> {
  const stored = await read(parentId);
  if (!stored) return 'none';
  if (stored.pin === pin) {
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
