import { Redirect } from 'expo-router';

import type { Gate } from '@/services/api';

import { useSession } from './SessionProvider';

import type { ReactNode } from 'react';

/** Shows a gate screen only to a signed-in person who is at that gate. */
export function RequireGate({
  gate,
  children,
}: {
  gate: Exclude<Gate, 'ok'>;
  children: ReactNode;
}) {
  const { state } = useSession();
  if (state.status === 'loading') return null;
  if (state.status !== 'signedIn' || state.user.profile.gate !== gate) {
    return <Redirect href="/" />;
  }
  return children;
}
