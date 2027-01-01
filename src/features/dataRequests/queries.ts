import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';

import { AppError } from '@/lib/errors';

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

/** How long after a sent request a second press counts as the same one. */
const SAME_PRESS_MS = 15_000;

/**
 * A second quick press of Send request reaches the server after the first
 * has filed the request, and the server answers request_open ("already
 * asked"). That is the same request, so it counts as sent (R3STAFF-3). An
 * open request from an earlier visit still shows the message.
 */
export function useAskDataRequest() {
  const refresh = useRefresh();
  const sending = useRef(new Map<string, number>());
  const sentAt = useRef(new Map<string, number>());
  return useMutation({
    mutationFn: async (input: Parameters<typeof api.askDataRequest>[0]) => {
      const kind = input.kind;
      sending.current.set(kind, (sending.current.get(kind) ?? 0) + 1);
      try {
        await api.askDataRequest(input);
        sentAt.current.set(kind, Date.now());
      } catch (error) {
        const other = (sending.current.get(kind) ?? 0) > 1;
        const recent = Date.now() - (sentAt.current.get(kind) ?? 0) < SAME_PRESS_MS;
        if (error instanceof AppError && error.code === 'request_open' && (other || recent)) {
          return;
        }
        throw error;
      } finally {
        sending.current.set(kind, (sending.current.get(kind) ?? 1) - 1);
      }
    },
    onSuccess: refresh,
  });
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
