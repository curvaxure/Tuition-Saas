import { useQuery } from '@tanstack/react-query';

import { listAcademicYears, listBranches } from '@/services/api';

export const shellKeys = {
  branches: () => ['branches'] as const,
  years: () => ['academic-years'] as const,
};

export function useBranches(enabled = true) {
  return useQuery({ queryKey: shellKeys.branches(), queryFn: listBranches, enabled });
}

export function useAcademicYears(enabled = true) {
  return useQuery({ queryKey: shellKeys.years(), queryFn: listAcademicYears, enabled });
}
