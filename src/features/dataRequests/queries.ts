import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useMutation } from '@/lib/useMutation';
import * as api from '@/services/dataRequestsApi';
import { openLink } from '@/services/openFile';

export const dataRequestKeys = {
  all: ['dataRequests'] as const,
  list: () => [...dataRequestKeys.all, 'list'] as const,
  consents: (studentId: string) => [...dataRequestKeys.all, 'consents', studentId] as const,
};

export function useDataRequests() {
  return useQuery({ queryKey: dataRequestKeys.list(), queryFn: api.listDataRequests });
}

export function useStudentConsents(studentId: string | null) {
  return useQuery({
    queryKey: dataRequestKeys.consents(studentId ?? ''),
    queryFn: () => api.studentConsents(studentId ?? ''),
    enabled: studentId !== null,
  });
}

function useRefresh() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: dataRequestKeys.all });
}

export function useAskDataRequest() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: api.askDataRequest, onSuccess: refresh });
}

export function useLogDataRequest() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: api.logDataRequest, onSuccess: refresh });
}

/** Deleting or closing an account changes the people lists too. */
export function useHandleDataRequest() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.handleDataRequest,
    onSuccess: () => client.invalidateQueries(),
  });
}

export function useExportStudentData() {
  return useMutation({
    mutationFn: (studentId: string) => openLink(() => api.exportStudentData(studentId)),
  });
}
