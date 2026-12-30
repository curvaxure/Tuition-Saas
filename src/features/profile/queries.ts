import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useMutation } from '@/lib/useMutation';
import * as accountsApi from '@/services/accountsApi';
import * as api from '@/services/profileApi';

export const profileKeys = {
  all: ['profile'] as const,
  mine: () => [...profileKeys.all, 'mine'] as const,
};

/** The signed-in person's own details and photo. */
export function useMyDetails(enabled = true) {
  return useQuery({ queryKey: profileKeys.mine(), queryFn: api.getMyDetails, enabled });
}

export function useSetMyAvatar() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.setMyAvatar,
    onSuccess: () => client.invalidateQueries({ queryKey: profileKeys.all }),
  });
}

/** The SuperAdmin's own details; everyone else asks an admin to change theirs. */
export function useSaveMyDetails() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      id: string;
      details: { fullName: string; contactEmail: string; contactPhone: string };
      info: accountsApi.PersonInfo;
    }) => {
      await accountsApi.updatePersonDetails(input.id, input.details);
      await accountsApi.setPersonInfo(input.id, input.info);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: profileKeys.all }),
  });
}
