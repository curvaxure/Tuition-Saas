import { router } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useSession } from '@/features/auth/SessionProvider';
import * as push from '@/services/pushService';

push.showWhileOpen();

/**
 * Registers the phone for push once a person is signed in and past the
 * first-login steps, and opens the screen a tapped notification points
 * at. A sibling's notification switches to that child first (06b).
 */
export function PushBridge() {
  const { state, otherAccounts, switchAccount } = useSession();
  const user = state.status === 'signedIn' ? state.user : null;
  const ready = user !== null && user.profile.gate === 'ok';
  const userId = user?.userId ?? null;

  useEffect(() => {
    if (!ready) return;
    push.registerForPush().catch(() => undefined);
  }, [ready, userId]);

  // The tap listener reads the latest session without resubscribing.
  const latest = useRef({ userId, otherAccounts, switchAccount, ready });
  useEffect(() => {
    latest.current = { userId, otherAccounts, switchAccount, ready };
  }, [userId, otherAccounts, switchAccount, ready]);

  const open = useRef(async (target: push.PushTarget) => {
    const now = latest.current;
    if (!now.ready) return;
    if (
      target.userId &&
      target.userId !== now.userId &&
      now.otherAccounts.some((a) => a.userId === target.userId)
    ) {
      await now.switchAccount(target.userId);
    }
    if (target.screen) router.push(target.screen as never);
  });

  useEffect(
    () => push.onPushTapped((target) => void open.current(target).catch(() => undefined)),
    [],
  );

  // Opened from a notification while the app was closed.
  const launched = useRef(false);
  useEffect(() => {
    if (!ready || launched.current) return;
    launched.current = true;
    void push
      .launchTarget()
      .then((target) => (target ? open.current(target) : undefined))
      .catch(() => undefined);
  }, [ready]);

  return null;
}
