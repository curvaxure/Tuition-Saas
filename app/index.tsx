import { Redirect } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ErrorState } from '@/components/ui';
import { startFor } from '@/features/auth/roleHome';
import { useSession } from '@/features/auth/SessionProvider';

// Start: signed out → sign-in; signed in → the next gate or the role's home.
export default function Index() {
  const { t } = useTranslation();
  const { state, retry } = useSession();
  switch (state.status) {
    case 'loading':
      return null;
    case 'signedOut':
      return <Redirect href="/sign-in" />;
    case 'signedIn':
      return <Redirect href={startFor(state.user.profile)} />;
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
