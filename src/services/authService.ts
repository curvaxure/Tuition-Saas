// Sign-in, sign-out, password change, session events, the sibling
// account switch (Unit 06b) and "Forgot password" (Unit 12).
import { getClientConfig } from '@/lib/clientConfig';
import { AppError, toAppError } from '@/lib/errors';
import { isEmailLogin, loginEmail } from '@/lib/username';
import { useCentre } from '@/stores/centre';

import * as vault from './accountVault';
import { getMyProfile, type MyProfile } from './api';
import { invokeFunction } from './functions';
import * as parentPin from './parentPin';
import { supabase } from './supabaseClient';

import type { Session } from '@supabase/supabase-js';

export { MAX_CHILDREN, MAX_PARENTS } from './accountVault';

export interface SignedInUser {
  userId: string;
  profile: MyProfile;
}

/**
 * Signs in with username + password and loads the profile. A deactivated
 * or deleted account is signed straight out again (AppError
 * 'account_inactive').
 */
/**
 * The login address for what was typed: an email as it is, a username at
 * the centre picked on this device (SaaS). AppError centre_required when a
 * username is typed before a centre is picked.
 */
export function loginAddress(username: string): string {
  if (isEmailLogin(username)) return loginEmail(username, '', getClientConfig().appDomain);
  const centre = useCentre.getState().centre;
  if (!centre) throw new AppError('centre_required');
  return loginEmail(username, centre.code, getClientConfig().appDomain);
}

export async function signIn(username: string, password: string): Promise<SignedInUser> {
  const email = loginAddress(username);
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw toAppError(error);

  try {
    const profile = await getMyProfile(data.user.id);
    return { userId: data.user.id, profile };
  } catch (profileError) {
    await supabase.auth.signOut({ scope: 'local' });
    throw toAppError(profileError);
  }
}

/**
 * Sets a new password for the signed-in user. The database clears
 * must_change_password when the stored password changes (trigger on
 * auth.users), so the caller reloads the profile afterwards.
 */
export async function changePassword(newPassword: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw toAppError(error);
}

/**
 * Asks for a reset link. The answer never says whether the username
 * exists; AppError rate_limited after 3 requests an hour.
 */
export async function requestPasswordReset(username: string): Promise<void> {
  // A Centre head (or platform staff) signs in with their own email: Supabase
  // Auth sends the reset link itself.
  if (isEmailLogin(username)) {
    const { error } = await supabase.auth.resetPasswordForEmail(username.trim().toLowerCase(), {
      redirectTo: resetRedirect(),
    });
    if (error) throw toAppError(error);
    return;
  }
  const centre = useCentre.getState().centre;
  if (!centre) throw new AppError('centre_required');
  await invokeFunction('request-reset', { username: username.trim(), centre: centre.code });
}

/** Where an email reset link opens: this web app's reset page, or the app's scheme. */
function resetRedirect(): string | undefined {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/reset-password`;
  }
  return undefined;
}

/**
 * Opens the link from the reset email: signs in as that person for this
 * session so they can choose a new password. AppError session_expired
 * when the link is too old or was used already.
 */
export async function openResetLink(tokenHash: string): Promise<void> {
  const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' });
  if (!error) return;
  const status = (error as { status?: number }).status;
  throw status === 403 || status === 401 || error.code === 'otp_expired'
    ? new AppError('session_expired', { cause: error })
    : toAppError(error);
}

// While accounts are swapped, Supabase reports SIGNED_OUT / SIGNED_IN for
// the session it lets go of; those are not real sign-outs.
let swapping = 0;

async function whileSwapping<T>(work: () => Promise<T>): Promise<T> {
  swapping += 1;
  try {
    return await work();
  } finally {
    swapping -= 1;
  }
}

/** A login saved on this device, not shown now: a child, (M3) a parent, or (M5) a staff login at another centre. */
export interface OtherAccount {
  userId: string;
  username: string;
  fullName: string;
  role: vault.SavedRole;
  /** Staff and teachers: the centre of that login. */
  centre?: vault.SavedCentre;
}

export async function listOtherAccounts(): Promise<OtherAccount[]> {
  return (await vault.listSaved()).map((account) => ({
    userId: account.userId,
    username: account.username,
    fullName: account.fullName,
    role: vault.roleOf(account),
    ...(account.centre ? { centre: account.centre } : {}),
  }));
}

/** The signed-in parent's children (ids), read with the active session. */
async function myChildIds(): Promise<string[]> {
  const { data, error } = await supabase.rpc('my_children');
  if (error) throw toAppError(error);
  return data.map((row) => row.student_id);
}

async function activeSession(): Promise<Session> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw toAppError(error);
  if (!data.session) throw new AppError('session_expired');
  return data.session;
}

function toSaved(user: SignedInUser, session: Session): vault.SavedAccount {
  // Children and parents are saved within one centre; staff logins remember
  // theirs (Choose centre).
  const { role } = user.profile;
  // Platform staff sign in with their email and never share a device login.
  if (role === 'platform') throw new AppError('unknown');
  const centre = role === 'student' || role === 'parent' ? null : useCentre.getState().centre;
  return {
    userId: user.userId,
    username: user.profile.username,
    fullName: user.profile.fullName,
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    ...(centre ? { centre } : {}),
    role,
  };
}

/**
 * Makes a saved account the active one and takes it out of the vault.
 * Offline, it stays saved for another try; an expired or deactivated
 * account is dropped.
 */
async function activate(account: vault.SavedAccount): Promise<SignedInUser> {
  const { data, error } = await supabase.auth.setSession({
    access_token: account.accessToken,
    refresh_token: account.refreshToken,
  });
  if (error || !data.session) {
    const appError = error ? toAppError(error) : new AppError('session_expired');
    if (appError.code !== 'network') await vault.removeSaved(account.userId);
    throw appError;
  }
  const session = data.session;
  await vault.removeSaved(account.userId);
  // A staff login from another centre brings its centre back on this device.
  if (account.centre) useCentre.getState().setCentre(account.centre);
  try {
    return { userId: session.user.id, profile: await getMyProfile(session.user.id) };
  } catch (profileError) {
    const appError = toAppError(profileError);
    if (appError.code === 'network') {
      await vault.putSaved({
        ...account,
        accessToken: session.access_token,
        refreshToken: session.refresh_token,
      });
    } else {
      await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    }
    throw appError;
  }
}

/** Activates the first saved account that still works, or returns null. */
async function activateNext(): Promise<SignedInUser | null> {
  for (const account of await vault.listSaved()) {
    try {
      return await activate(account);
    } catch (error) {
      if (toAppError(error).code === 'network') throw error;
    }
  }
  return null;
}

/** Puts a parked account back after a swap failed. */
async function restore(userId: string): Promise<void> {
  const parked = (await vault.listSaved()).find((a) => a.userId === userId);
  if (parked) await activate(parked);
}

/**
 * Shows another login saved on this device. The current one is saved
 * first, so a failed switch puts them back. From a child to the parent
 * (M3) the parent's PIN is needed: a wrong one counts a try, the fifth
 * signs the parent out of this phone (AppError pin_locked); a parent with
 * no PIN on this phone must sign in again (pin_required).
 */
export async function switchAccount(
  current: SignedInUser,
  targetUserId: string,
  pin?: string,
): Promise<SignedInUser> {
  const target = (await vault.listSaved()).find((a) => a.userId === targetUserId);
  if (!target) throw new AppError('not_found');
  if (vault.roleOf(target) === 'parent' && current.profile.role !== 'parent') {
    const check = await parentPin.checkPin(target.userId, pin ?? '');
    if (check === 'none') {
      await vault.removeSaved(target.userId);
      throw new AppError('pin_required');
    }
    if (check === 'locked') {
      await vault.removeSaved(target.userId);
      throw new AppError('pin_locked');
    }
    if (check === 'wrong') throw new AppError('wrong_pin');
  }
  return whileSwapping(async () => {
    await vault.putSaved(toSaved(current, await activeSession()));
    try {
      return await activate(target);
    } catch (error) {
      await restore(current.userId);
      throw error;
    }
  });
}

/**
 * "Add another child" (Unit 06b) and, with the parent role (M3), the
 * parent's login on a child's phone or a child's login on the parent's:
 * signs in another login while the current one stays saved on this
 * device. A parent may add only their own children, and a child only
 * their own parent. At most MAX_CHILDREN children and MAX_PARENTS parent
 * per device. Staff accounts sign in alone.
 */
export async function addAccount(
  current: SignedInUser,
  username: string,
  password: string,
  expect: vault.SavedRole = 'student',
): Promise<SignedInUser> {
  const currentRole = current.profile.role;
  if (currentRole !== 'student' && currentRole !== 'parent') throw new AppError('students_only');
  if (currentRole === 'parent' && expect === 'parent') throw new AppError('students_only');
  const saved = await vault.listSaved();
  const children =
    saved.filter((a) => vault.roleOf(a) === 'student').length + (currentRole === 'student' ? 1 : 0);
  const parents =
    saved.filter((a) => vault.roleOf(a) === 'parent').length + (currentRole === 'parent' ? 1 : 0);
  if (expect === 'student' && children >= vault.MAX_CHILDREN) {
    throw new AppError('too_many_accounts');
  }
  if (expect === 'parent' && parents >= vault.MAX_PARENTS) throw new AppError('too_many_accounts');
  // A parent may add only a linked child: read the links while still signed in as the parent.
  const allowed = currentRole === 'parent' ? await myChildIds() : null;
  const email = loginAddress(username);
  return whileSwapping(async () => {
    // A sign-in replaces the stored session, so the current login is saved first.
    await vault.putSaved(toSaved(current, await activeSession()));
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      // A failed sign-in leaves the current session in place.
      await vault.removeSaved(current.userId);
      throw toAppError(error);
    }
    const userId = data.user.id;
    if (userId === current.userId) {
      await vault.removeSaved(userId);
      return { userId, profile: await getMyProfile(userId) };
    }
    let profile: MyProfile;
    try {
      profile = await getMyProfile(userId);
      if (profile.role !== expect) throw new AppError('students_only');
      if (allowed && !allowed.includes(userId)) throw new AppError('not_your_child');
      // A child adds only their own parent: read the parent's links as the parent.
      if (expect === 'parent' && !(await myChildIds()).includes(current.userId)) {
        throw new AppError('not_your_child');
      }
    } catch (profileError) {
      await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
      await restore(current.userId);
      throw toAppError(profileError);
    }
    // An older saved session of the same person is replaced by this one.
    await vault.removeSaved(userId);
    return { userId, profile };
  });
}

/**
 * "Add another centre" (SaaS M5): a teacher or staff member who works at
 * several centres signs in to another centre while the current login stays
 * saved on this device; the account menu's Switch centre moves between them.
 */
export async function addCentreAccount(
  current: SignedInUser,
  centre: vault.SavedCentre,
  username: string,
  password: string,
): Promise<SignedInUser> {
  if (current.profile.role === 'student') throw new AppError('not_allowed');
  const previous = useCentre.getState().centre;
  const email = isEmailLogin(username)
    ? loginEmail(username, '', getClientConfig().appDomain)
    : loginEmail(username, centre.code, getClientConfig().appDomain);
  return whileSwapping(async () => {
    await vault.putSaved(toSaved(current, await activeSession()));
    useCentre.getState().setCentre(centre);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      await vault.removeSaved(current.userId);
      if (previous) useCentre.getState().setCentre(previous);
      throw toAppError(error);
    }
    const userId = data.user.id;
    if (userId === current.userId) {
      await vault.removeSaved(userId);
      if (previous) useCentre.getState().setCentre(previous);
      return { userId, profile: await getMyProfile(userId) };
    }
    let profile: MyProfile;
    try {
      profile = await getMyProfile(userId);
      if (profile.role === 'student') throw new AppError('not_allowed');
    } catch (profileError) {
      await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
      if (previous) useCentre.getState().setCentre(previous);
      await restore(current.userId);
      throw toAppError(profileError);
    }
    await vault.removeSaved(userId);
    return { userId, profile };
  });
}

/**
 * Signs the shown child out on this device only (other devices stay
 * signed in). Another child saved on the device becomes active; null
 * when none is left.
 */
export async function signOut(): Promise<SignedInUser | null> {
  return whileSwapping(async () => {
    // A parent leaving this phone takes their PIN with them (M3).
    const { data: before } = await supabase.auth.getSession();
    const leaving = before.session?.user.id;
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (!error && leaving) await parentPin.clearPin(leaving).catch(() => undefined);
    if (error) throw toAppError(error);
    return activateNext();
  });
}

/**
 * Drops a saved login from this device without showing it (M3: a parent
 * who forgot their PIN signs in again with their password). Its PIN goes too.
 */
export async function forgetAccount(userId: string): Promise<void> {
  await vault.removeSaved(userId);
  await parentPin.clearPin(userId);
}

/** The user restored from storage, or null when signed out. */
export async function getSignedInUser(): Promise<SignedInUser | null> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw toAppError(error);
  const userId = data.session?.user.id;
  if (userId) return { userId, profile: await getMyProfile(userId) };
  // A switch cut short (app closed, offline) can leave saved children but none active.
  return whileSwapping(activateNext);
}

/** Calls back with the user id on sign-in and null on sign-out. Returns an unsubscribe function. */
export function onAuthChange(callback: (userId: string | null) => void): () => void {
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    if (swapping > 0) return;
    if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'INITIAL_SESSION') {
      callback(session?.user.id ?? null);
    }
  });
  return () => data.subscription.unsubscribe();
}
