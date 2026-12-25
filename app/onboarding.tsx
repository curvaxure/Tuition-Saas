import { Redirect } from 'expo-router';

import { useSession } from '@/features/auth/SessionProvider';
import { OnboardingScreen } from '@/features/onboarding/OnboardingScreen';

export { RouteErrorBoundary as ErrorBoundary } from '@/components/RouteErrorBoundary';

// Setup wizard (SaaS unit M1c): the Centre head only, after the first-login
// gates; anyone else goes home.
export default function OnboardingRoute() {
  const { state } = useSession();
  if (state.status === 'loading') return null;
  if (
    state.status !== 'signedIn' ||
    state.user.profile.role !== 'super_admin' ||
    state.user.profile.gate !== 'ok'
  ) {
    return <Redirect href="/" />;
  }
  return <OnboardingScreen />;
}
