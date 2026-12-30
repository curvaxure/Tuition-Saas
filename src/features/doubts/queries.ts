import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useMutation } from '@/lib/useMutation';
import * as api from '@/services/doubtsApi';

export const doubtKeys = {
  all: ['doubts'] as const,
  list: (batchId: string, subjectId: string) =>
    [...doubtKeys.all, 'list', batchId, subjectId] as const,
  detail: (id: string) => [...doubtKeys.all, 'detail', id] as const,
};

export function useDoubts(batchId: string, subjectId: string, enabled = true) {
  return useQuery({
    queryKey: doubtKeys.list(batchId, subjectId),
    queryFn: () => api.listDoubts(batchId, subjectId),
    enabled: enabled && batchId !== '' && subjectId !== '',
  });
}

export function useDoubt(id: string) {
  return useQuery({
    queryKey: doubtKeys.detail(id),
    queryFn: () => api.getDoubt(id),
    enabled: id !== '',
  });
}

function useDoubtMutation<Input, Output>(run: (input: Input) => Promise<Output>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => client.invalidateQueries({ queryKey: doubtKeys.all }),
  });
}

export const useAskDoubt = () => useDoubtMutation(api.askDoubt);
export const useReplyDoubt = () => useDoubtMutation(api.replyDoubt);
export const useDeleteDoubt = () => useDoubtMutation(api.deleteDoubt);
export const useHideDoubt = () => useDoubtMutation(api.hideDoubt);
export const useHideReply = () => useDoubtMutation(api.hideReply);
