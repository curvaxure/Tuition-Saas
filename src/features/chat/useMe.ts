import { useSession } from '@/features/auth/SessionProvider';
import type { MyProfile } from '@/services/api';

/** The signed-in person (chat screens sit behind RequireSection). */
export function useMe(): MyProfile | null {
  const { state } = useSession();
  return state.status === 'signedIn' ? state.user.profile : null;
}
