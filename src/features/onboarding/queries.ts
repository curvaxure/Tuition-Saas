import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useMutation } from '@/lib/useMutation';
import * as api from '@/services/onboardingApi';

export const onboardingKeys = {
  all: ['onboarding'] as const,
  setup: () => [...onboardingKeys.all, 'setup'] as const,
};

/** The wizard's data (Centre head only; null for anyone else). */
export function useCentreSetup(enabled = true) {
  return useQuery({ queryKey: onboardingKeys.setup(), queryFn: api.getCentreSetup, enabled });
}

/** A step's save; the setup (saved steps, code, limits) is read again after. */
export function useSaveStep<T>(save: (input: T) => Promise<void>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: save,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: onboardingKeys.setup() }),
  });
}
