import { Redirect } from 'expo-router';

import { SignInScreen } from '@/features/auth/SignInScreen';
import { useSession } from '@/features/auth/SessionProvider';
import { MAX_CHILDREN } from '@/services/authService';

// "Add another child" (Unit 06b): a signed-in student, or (M3) a parent,
// past the gates, while fewer than MAX_CHILDREN children are on this device.
export default function AddChildRoute() {
  const { state, otherAccounts } = useSession();
  if (state.status === 'loading') return null;
  const role = state.status === 'signedIn' ? state.user.profile.role : null;
  const children =
    otherAccounts.filter((a) => a.role === 'student').length + (role === 'student' ? 1 : 0);
  if (
    state.status !== 'signedIn' ||
    (role !== 'student' && role !== 'parent') ||
    state.user.profile.gate !== 'ok' ||
    children >= MAX_CHILDREN
  ) {
    return <Redirect href="/" />;
  }
  return <SignInScreen mode="addChild" />;
}
