// Sibling accounts saved on this device (Unit 06b, architecture.md
// "Sibling account switch"). Only the children who are NOT active are kept
// here; the active child's session lives in the Supabase client's own
// storage. A saved session is therefore never refreshed while it waits, so
// its refresh token cannot go stale through rotation.
import { vaultStorage } from './sessionStorage';

/** Children's accounts per device, the active one included (owner, 2026-12-10). */
export const MAX_CHILDREN = 4;

const KEY = 'tuition.savedAccounts';

/**
 * Who a saved login is: a child, (M3) a parent sharing the phone, or (M5) a
 * staff login at another centre.
 */
export type SavedRole = 'student' | 'parent' | 'teacher' | 'admin' | 'super_admin';

const SAVED_ROLES: readonly string[] = ['student', 'parent', 'teacher', 'admin', 'super_admin'];

export interface SavedAccount {
  userId: string;
  username: string;
  fullName: string;
  accessToken: string;
  refreshToken: string;
  /** Missing on logins saved before the parent role: a student. */
  role?: SavedRole;
  /** Staff and teachers (SaaS M5): the centre this login belongs to. */
  centre?: SavedCentre;
}

/** The centre summary saved with a staff login (same shape as the centre store). */
export interface SavedCentre {
  code: string;
  name: string;
  brandPrimary: string | null;
  brandAccent: string | null;
  status: string;
}

/** Parent logins per device (M3): one parent shares the phone with the children. */
export const MAX_PARENTS = 1;

export function roleOf(account: Pick<SavedAccount, 'role'>): SavedRole {
  return account.role ?? 'student';
}

function isSavedAccount(value: unknown): value is SavedAccount {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    ['userId', 'username', 'fullName', 'accessToken', 'refreshToken'].every(
      (field) => typeof v[field] === 'string' && v[field] !== '',
    ) &&
    (v.role === undefined || (typeof v.role === 'string' && SAVED_ROLES.includes(v.role))) &&
    (v.centre === undefined || (typeof v.centre === 'object' && v.centre !== null))
  );
}

/** Saved (inactive) accounts, oldest first. Unreadable data counts as none. */
export async function listSaved(): Promise<SavedAccount[]> {
  try {
    const raw = await vaultStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(isSavedAccount) : [];
  } catch {
    return [];
  }
}

async function write(accounts: SavedAccount[]): Promise<void> {
  if (accounts.length === 0) {
    await vaultStorage.removeItem(KEY);
  } else {
    await vaultStorage.setItem(KEY, JSON.stringify(accounts));
  }
}

/** Adds an account, replacing an older entry for the same person. */
export async function putSaved(account: SavedAccount): Promise<void> {
  const others = (await listSaved()).filter((a) => a.userId !== account.userId);
  await write([...others, account]);
}

export async function removeSaved(userId: string): Promise<void> {
  const accounts = await listSaved();
  const kept = accounts.filter((a) => a.userId !== userId);
  if (kept.length !== accounts.length) await write(kept);
}
