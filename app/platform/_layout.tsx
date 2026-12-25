import { Redirect } from 'expo-router';

import { useSession } from '@/features/auth/SessionProvider';
import { PlatformShell } from '@/features/platform/PlatformShell';

export { RouteErrorBoundary as ErrorBoundary } from '@/components/RouteErrorBoundary';

// The platform owner console: the company's own team only (SaaS M2).
export default function PlatformLayout() {
  const { state } = useSession();
  if (state.status === 'loading') return null;
  const profile = state.status === 'signedIn' ? state.user.profile : null;
  if (!profile || profile.role !== 'platform' || !profile.platformRole)
    return <Redirect href="/" />;
  return <PlatformShell role={profile.platformRole} />;
}
