import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useMutation } from '@/lib/useMutation';
import { useStaffRights } from '@/features/auth/useStaffRights';
import * as api from '@/services/rolloverApi';

export const promotionKeys = {
  all: ['promotion'] as const,
  batches: (branchId: string, yearId: string) =>
    [...promotionKeys.all, 'batches', branchId, yearId] as const,
  candidates: (batchId: string, toYearId: string) =>
    [...promotionKeys.all, 'candidates', batchId, toYearId] as const,
};

/** Branch setup at Edit (M5 levels), or the Centre head. */
export function useCanPromote(): boolean {
  return useStaffRights('setup').edit;
}

export function usePromotionBatches(branchId: string | null, yearId: string | undefined) {
  return useQuery({
    queryKey: promotionKeys.batches(branchId ?? '', yearId ?? ''),
    queryFn: () => api.listPromotionBatches(branchId ?? '', yearId ?? ''),
    enabled: Boolean(branchId && yearId),
  });
}

export function useCandidates(batchId: string, toYearId: string) {
  return useQuery({
    queryKey: promotionKeys.candidates(batchId, toYearId),
    queryFn: () => api.listCandidates(batchId, toYearId),
    enabled: batchId !== '' && toYearId !== '',
  });
}

/** Moving students changes batches, enrolments and fees everywhere: refresh it all. */
export function usePromoteStudents() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.promoteStudents,
    onSuccess: () => client.invalidateQueries(),
  });
}

export function useCopyYearSetup() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.copyYearSetup,
    onSuccess: () => client.invalidateQueries(),
  });
}
