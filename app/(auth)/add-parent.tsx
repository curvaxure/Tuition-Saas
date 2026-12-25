import { Redirect } from 'expo-router';

import { SignInScreen } from '@/features/auth/SignInScreen';
import { useSession } from '@/features/auth/SessionProvider';
import { MAX_PARENTS } from '@/services/authService';

// "Add my parent" (M3): a signed-in student past the gates puts their
// parent's login on this phone, while no parent is saved here yet.
export default function AddParentRoute() {
  const { state, otherAccounts } = useSession();
  if (state.status === 'loading') return null;
  if (
    state.status !== 'signedIn' ||
    state.user.profile.role !== 'student' ||
    state.user.profile.gate !== 'ok' ||
    otherAccounts.filter((a) => a.role === 'parent').length >= MAX_PARENTS
  ) {
    return <Redirect href="/" />;
  }
  return <SignInScreen mode="addParent" />;
}
