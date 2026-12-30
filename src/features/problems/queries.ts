import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useMutation } from '@/lib/useMutation';
import * as api from '@/services/problemsApi';

export const problemKeys = {
  all: ['problems'] as const,
  list: (status: api.ProblemStatus) => [...problemKeys.all, 'list', status] as const,
};

export function useReportProblem() {
  return useMutation({ mutationFn: (input: api.ProblemInput) => api.reportProblem(input) });
}

export function useProblems(status: api.ProblemStatus, enabled = true) {
  return useQuery({
    queryKey: problemKeys.list(status),
    queryFn: () => api.listProblems(status),
    enabled,
  });
}

export function useResolveProblem() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, resolved }: { id: string; resolved: boolean }) =>
      api.resolveProblem(id, resolved),
    onSuccess: () => client.invalidateQueries({ queryKey: problemKeys.all }),
  });
}
