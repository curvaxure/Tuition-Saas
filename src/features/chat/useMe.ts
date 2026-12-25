import { useSession } from '@/features/auth/SessionProvider';
import type { MyProfile } from '@/services/api';

/** A centre member: platform staff have no chat. */
export type ChatMe = MyProfile & { role: Exclude<MyProfile['role'], 'platform'> };

/** The signed-in person (chat screens sit behind RequireSection). */
export function useMe(): ChatMe | null {
  const { state } = useSession();
  if (state.status !== 'signedIn') return null;
  const profile = state.user.profile;
  return profile.role === 'platform' ? null : (profile as ChatMe);
}
