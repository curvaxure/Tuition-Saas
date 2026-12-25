import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';

import { useSession } from '@/features/auth/SessionProvider';
import type { PlatformRole } from '@/services/api';

/** A console page for some company roles; the owner may open every page. */
export function RequirePlatformRole({
  roles,
  children,
}: {
  roles: PlatformRole[];
  children: ReactNode;
}) {
  const { state } = useSession();
  const role = state.status === 'signedIn' ? state.user.profile.platformRole : undefined;
  if (!role) return null;
  if (role !== 'owner' && !roles.includes(role)) return <Redirect href="/platform" />;
  return children;
}

export function usePlatformRole(): PlatformRole | null {
  const { state } = useSession();
  return (state.status === 'signedIn' ? state.user.profile.platformRole : undefined) ?? null;
}
