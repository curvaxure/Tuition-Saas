import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useSession } from '@/features/auth/SessionProvider';
import * as parentPin from '@/services/parentPin';

const pinKey = (parentId: string) => ['parentPin', parentId] as const;

/** For the signed-in parent: whether a PIN is set and how many child logins share this phone. */
export function usePinOnThisPhone(): {
  hasPin: boolean;
  childrenHere: number;
  refresh: () => void;
} {
  const { state, otherAccounts } = useSession();
  const client = useQueryClient();
  const parentId =
    state.status === 'signedIn' && state.user.profile.role === 'parent' ? state.user.userId : '';
  const query = useQuery({
    queryKey: pinKey(parentId),
    queryFn: () => parentPin.hasPin(parentId),
    enabled: parentId !== '',
  });
  return {
    hasPin: query.data === true,
    childrenHere: otherAccounts.filter((a) => a.role === 'student').length,
    refresh: () => void client.invalidateQueries({ queryKey: pinKey(parentId) }),
  };
}
