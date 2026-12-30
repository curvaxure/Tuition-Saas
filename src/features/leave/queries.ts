import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { useMutation } from '@/lib/useMutation';
import { attendanceKeys } from '@/features/attendance/queries';
import * as leaveApi from '@/services/leaveApi';
import { watchTable } from '@/services/realtimeService';

export const leaveKeys = {
  all: ['leave'] as const,
  mine: () => [...leaveKeys.all, 'mine'] as const,
  preview: (from: string, to: string) => [...leaveKeys.all, 'preview', from, to] as const,
  list: (branchId: string | null, open: boolean) =>
    [...leaveKeys.all, 'list', branchId, open] as const,
};

/** The signed-in student's requests. */
export function useMyLeave() {
  return useQuery({ queryKey: leaveKeys.mine(), queryFn: leaveApi.listMyLeave });
}

/** The lectures a leave on those days would cover. */
export function useLeavePreview(from: string, to: string, enabled: boolean) {
  return useQuery({
    queryKey: leaveKeys.preview(from, to),
    queryFn: () => leaveApi.previewLeave(from, to),
    enabled,
  });
}

export function useRequestLeave() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: leaveApi.LeaveInput) => leaveApi.requestLeave(input),
    onSuccess: () => client.invalidateQueries({ queryKey: leaveKeys.all }),
  });
}

export function useWithdrawLeave() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => leaveApi.withdrawLeave(id),
    onSuccess: () => client.invalidateQueries({ queryKey: leaveKeys.all }),
  });
}

/** Requests for the Admin screen (waiting, or decided in the last 90 days). */
export function useLeaveRequests(branchId: string | null, open: boolean, enabled = true) {
  return useQuery({
    queryKey: leaveKeys.list(branchId, open),
    queryFn: () => leaveApi.listLeaveRequests(branchId, open),
    enabled,
  });
}

export function useDecideLeave() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (decision: leaveApi.Decision) => leaveApi.decideLeave(decision),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: leaveKeys.all });
      // An approval can turn absences into leave on sheets and boards.
      void client.invalidateQueries({ queryKey: attendanceKeys.all });
    },
  });
}

/** Staff only: refetch the request lists when a request of the branch changes. */
export function useLeaveRealtime(branchId: string | null, enabled: boolean) {
  const client = useQueryClient();
  useEffect(() => {
    if (!enabled) return undefined;
    return watchTable({
      channel: `leave-requests:${branchId ?? 'all'}`,
      table: 'leave_requests',
      filter: branchId ? `branch_id=eq.${branchId}` : undefined,
      onChange: () => void client.invalidateQueries({ queryKey: leaveKeys.all }),
    });
  }, [branchId, client, enabled]);
}
