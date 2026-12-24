import { useQuery } from '@tanstack/react-query';

import { getCurrentPolicy } from '@/services/api';

export const authKeys = {
  currentPolicy: () => ['policy', 'current'] as const,
};

export function useCurrentPolicy() {
  return useQuery({ queryKey: authKeys.currentPolicy(), queryFn: getCurrentPolicy });
}
