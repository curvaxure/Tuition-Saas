import { Redirect } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ErrorState } from '@/components/ui';
import { startsInWizard } from '@/features/onboarding/progress';
import { useCentreSetup } from '@/features/onboarding/queries';
import { startFor } from '@/features/auth/roleHome';
import { useSession } from '@/features/auth/SessionProvider';
import { LandingScreen } from '@/features/site/LandingScreen';
import { showsWebsite } from '@/features/site/showLanding';

// Start: signed out → the website (web, product address) or sign-in; signed
// in → the next gate or the role's home.
export default function Index() {
  const { t } = useTranslation();
  const { state, retry } = useSession();
  switch (state.status) {
    case 'loading':
      return null;
    case 'signedOut':
      return showsWebsite() ? <LandingScreen /> : <Redirect href="/sign-in" />;
    case 'signedIn':
      return state.user.profile.role === 'super_admin' && state.user.profile.gate === 'ok' ? (
        <CentreHeadStart home={startFor(state.user.profile)} />
      ) : (
        <Redirect href={startFor(state.user.profile)} />
      );
    case 'error':
      return (
        <ErrorState
          className="flex-1 justify-center bg-base"
          message={t(state.error.messageKey)}
          onRetry={retry}
        />
      );
  }
}

// A Centre head on the trial whose setup wizard is still pending starts
// there (SaaS M1c); a paying centre goes home.
function CentreHeadStart({ home }: { home: ReturnType<typeof startFor> }) {
  const setup = useCentreSetup();
  if (setup.isPending) return null;
  return <Redirect href={startsInWizard(setup.data) ? '/onboarding' : home} />;
}
