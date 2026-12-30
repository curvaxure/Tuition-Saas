import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useMutation } from '@/lib/useMutation';
import * as api from '@/services/transfersApi';

export const transferKeys = {
  all: ['transfers'] as const,
  list: () => [...transferKeys.all, 'list'] as const,
  preview: (studentId: string) => [...transferKeys.all, 'preview', studentId] as const,
};

export function useTransfers() {
  return useQuery({ queryKey: transferKeys.list(), queryFn: api.listTransfers });
}

export function useTransferPreview(studentId: string | null) {
  return useQuery({
    queryKey: transferKeys.preview(studentId ?? ''),
    queryFn: () => api.transferPreview(studentId ?? ''),
    enabled: studentId !== null,
  });
}

/** Students, fees and enrolments change in both branches. */
export function useTransferStudent() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.transferStudent,
    onSuccess: () => client.invalidateQueries(),
  });
}
