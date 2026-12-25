import { Redirect } from 'expo-router';

import { sectionFor, type RoleSection } from './roleHome';
import { useSession } from './SessionProvider';

import type { ReactNode } from 'react';

/**
 * Lets only signed-in users of this role section who have passed the
 * first-login gates through; everyone else goes back to the start, which
 * sends them to sign-in, the next gate or their own home. RLS enforces
 * the same gates on data (my_gate_ok()).
 */
export function RequireSection({
  section,
  children,
}: {
  /** 'any' for screens every role uses (settings, notifications). */
  section: RoleSection | 'any';
  children: ReactNode;
}) {
  const { state } = useSession();
  if (state.status === 'loading') return null;
  if (
    state.status !== 'signedIn' ||
    state.user.profile.gate !== 'ok' ||
    (section !== 'any' &&
      sectionFor(state.user.profile.role) !== section &&
      // A Centre head who teaches may also open the Teacher view (SaaS M5).
      !(section === 'teacher' && state.user.profile.teaches))
  ) {
    return <Redirect href="/" />;
  }
  return children;
}
