import { Redirect } from 'expo-router';

import { SignInScreen } from '@/features/auth/SignInScreen';
import { useSession } from '@/features/auth/SessionProvider';
import { MAX_CHILDREN } from '@/services/authService';

// "Add another child" (Unit 06b): only a signed-in student past the gates,
// while fewer than MAX_CHILDREN children are on this device.
export default function AddChildRoute() {
  const { state, otherAccounts } = useSession();
  if (state.status === 'loading') return null;
  if (
    state.status !== 'signedIn' ||
    state.user.profile.role !== 'student' ||
    state.user.profile.gate !== 'ok' ||
    otherAccounts.length + 1 >= MAX_CHILDREN
  ) {
    return <Redirect href="/" />;
  }
  return <SignInScreen mode="addChild" />;
}
