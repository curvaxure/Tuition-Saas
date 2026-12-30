import { useQuery, useQueryClient } from '@tanstack/react-query';

import { levelRights } from '@/lib/staffLevels';
import { useMutation } from '@/lib/useMutation';
import { useSession } from '@/features/auth/SessionProvider';
import * as deletedApi from '@/services/deletedApi';

export const deletedKeys = {
  all: ['deleted'] as const,
  list: (branchId: string) => ['deleted', branchId] as const,
};

/**
 * What the caller may bring back: people need the Accounts switch, rooms
 * the Academics switch (the Centre head has both). The database applies
 * the same rules; this only hides what would fail.
 */
export function useDeletedRights() {
  const { state } = useSession();
  if (state.status !== 'signedIn') return { people: false, rooms: false };
  const { role, permissions, levels } = state.user.profile;
  if (role === 'super_admin') return { people: true, rooms: true };
  // Rooms are Setup (M5 levels; the rooms policies check Setup at Edit).
  return {
    people: permissions.includes('accounts'),
    rooms: levelRights(role, levels, 'setup').edit,
  };
}

export function useDeleted(branchId: string | null, branchName: string) {
  return useQuery({
    queryKey: deletedKeys.list(branchId ?? ''),
    queryFn: () => deletedApi.listDeleted(branchId ?? '', branchName),
    enabled: branchId !== null,
  });
}

export function useRestore() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: deletedApi.restoreItem,
    // People and rooms show again on their own pages.
    onSuccess: () => void client.invalidateQueries(),
  });
}
