import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { AppError, toAppError } from '@/lib/errors';
import { queryClient } from '@/lib/queryClient';
import { useParentChild } from '@/stores/parentChild';
import { useScope } from '@/stores/scope';
import type { CentreSummary } from '@/stores/centre';
import * as authService from '@/services/authService';
import * as pushService from '@/services/pushService';

import type { ReactNode } from 'react';

export type SessionState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; user: authService.SignedInUser }
  /** A stored session exists but the profile could not be loaded (e.g. offline). */
  | { status: 'error'; error: AppError };

interface SessionContextValue {
  state: SessionState;
  /** Other children signed in on this device (students only; Unit 06b). */
  otherAccounts: authService.OtherAccount[];
  signIn: (username: string, password: string) => Promise<void>;
  /** Signs out the shown child; another saved child becomes active, if any. */
  signOut: () => Promise<void>;
  /** "Add another child": the current child stays signed in. */
  addAccount: (
    username: string,
    password: string,
    expect?: 'student' | 'parent',
  ) => Promise<authService.SignedInUser>;
  switchAccount: (userId: string, pin?: string) => Promise<authService.SignedInUser>;
  addCentreAccount: (
    centre: CentreSummary,
    username: string,
    password: string,
  ) => Promise<authService.SignedInUser>;
  /** Reloads the profile and gate, e.g. after a password change or consent. */
  refresh: () => Promise<void>;
  /** Signs a saved (not shown) login out of this device, e.g. a parent who forgot their PIN. */
  forgetAccount: (userId: string) => Promise<void>;
  retry: () => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [otherAccounts, setOtherAccounts] = useState<authService.OtherAccount[]>([]);

  // Everything cached belongs to the person shown; a new person starts clean.
  const show = useCallback(async (user: authService.SignedInUser | null) => {
    queryClient.clear();
    useScope.getState().reset();
    useParentChild.getState().reset();
    setOtherAccounts(user ? await authService.listOtherAccounts() : []);
    setState(user ? { status: 'signedIn', user } : { status: 'signedOut' });
  }, []);

  useEffect(() => {
    let active = true;
    authService
      .getSignedInUser()
      .then(async (user) => {
        if (active) await show(user);
      })
      .catch(async (error: unknown) => {
        const appError = toAppError(error);
        if (appError.code === 'account_inactive') {
          const next = await authService.signOut().catch(() => null);
          if (active) await show(next);
        } else if (active) {
          setState({ status: 'error', error: appError });
        }
      });
    return () => {
      active = false;
    };
  }, [attempt, show]);

  // Sign-out from anywhere (expired refresh token, another tab) ends the session here too.
  useEffect(
    () =>
      authService.onAuthChange((userId) => {
        if (userId === null) void show(null);
      }),
    [show],
  );

  const signIn = useCallback(
    async (username: string, password: string) => {
      await show(await authService.signIn(username, password));
    },
    [show],
  );

  // After a failed swap, show whoever the device holds now.
  const resync = useCallback(async () => {
    await show(await authService.getSignedInUser().catch(() => null));
  }, [show]);

  const signOut = useCallback(async () => {
    try {
      // While still signed in: stop push for this person on this device.
      await pushService.unregisterPush().catch(() => undefined);
      await show(await authService.signOut());
    } catch (error) {
      await resync();
      throw error;
    }
  }, [show, resync]);

  const current = state.status === 'signedIn' ? state.user : null;

  const addAccount = useCallback(
    async (username: string, password: string, expect: 'student' | 'parent' = 'student') => {
      if (!current) throw new AppError('session_expired');
      try {
        const user = await authService.addAccount(current, username, password, expect);
        await show(user);
        return user;
      } catch (error) {
        // Wrong password and similar leave the current child as is.
        if (toAppError(error).code !== 'invalid_credentials') await resync();
        throw error;
      }
    },
    [current, show, resync],
  );

  const addCentreAccount = useCallback(
    async (centre: CentreSummary, username: string, password: string) => {
      if (!current) throw new AppError('session_expired');
      try {
        const user = await authService.addCentreAccount(current, centre, username, password);
        await show(user);
        return user;
      } catch (error) {
        if (toAppError(error).code !== 'invalid_credentials') await resync();
        throw error;
      }
    },
    [current, show, resync],
  );

  const switchAccount = useCallback(
    async (userId: string, pin?: string) => {
      if (!current) throw new AppError('session_expired');
      try {
        const user = await authService.switchAccount(current, userId, pin);
        await show(user);
        return user;
      } catch (error) {
        // A wrong PIN changes nothing; a locked or missing one dropped the parent.
        const code = toAppError(error).code;
        if (code === 'wrong_pin') throw error;
        await resync();
        throw error;
      }
    },
    [current, show, resync],
  );

  const forgetAccount = useCallback(async (userId: string) => {
    await authService.forgetAccount(userId);
    setOtherAccounts(await authService.listOtherAccounts());
  }, []);

  // Same person, newer profile: the cache stays.
  const refresh = useCallback(async () => {
    const user = await authService.getSignedInUser();
    setState(user ? { status: 'signedIn', user } : { status: 'signedOut' });
  }, []);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  const value = useMemo(
    () => ({
      state,
      otherAccounts,
      signIn,
      signOut,
      addAccount,
      switchAccount,
      addCentreAccount,
      refresh,
      forgetAccount,
      retry,
    }),
    [
      state,
      otherAccounts,
      signIn,
      signOut,
      addAccount,
      switchAccount,
      addCentreAccount,
      refresh,
      forgetAccount,
      retry,
    ],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside SessionProvider.');
  return value;
}
