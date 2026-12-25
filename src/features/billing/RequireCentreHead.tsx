import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';

import { useSession } from '@/features/auth/SessionProvider';

/** Billing pages outside /staff (the paused centre's plan picker). */
export function RequireCentreHead({ children }: { children: ReactNode }) {
  const { state } = useSession();
  if (state.status === 'loading') return null;
  if (state.status !== 'signedIn' || state.user.profile.role !== 'super_admin') {
    return <Redirect href="/" />;
  }
  return children;
}
