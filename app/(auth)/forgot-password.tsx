import { Redirect } from 'expo-router';

import { ForgotPasswordScreen } from '@/features/auth/ForgotPasswordScreen';
import { useSession } from '@/features/auth/SessionProvider';

export default function ForgotPasswordRoute() {
  const { state } = useSession();
  if (state.status === 'signedIn') return <Redirect href="/" />;
  return <ForgotPasswordScreen />;
}
