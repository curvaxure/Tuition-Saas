import { Redirect } from 'expo-router';

import { SignInScreen } from '@/features/auth/SignInScreen';
import { useSession } from '@/features/auth/SessionProvider';

export default function SignInRoute() {
  const { state } = useSession();
  if (state.status === 'signedIn') return <Redirect href="/" />;
  return <SignInScreen />;
}
