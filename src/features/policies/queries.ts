import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useMutation } from '@/lib/useMutation';
import type { StaffLevels } from '@/lib/staffLevels';
import { openLink } from '@/services/openFile';
import * as api from '@/services/policiesApi';

export const policyKeys = {
  all: ['policies'] as const,
  centre: () => [...policyKeys.all, 'centre'] as const,
  staffLevels: (userId: string) => [...policyKeys.all, 'staffLevels', userId] as const,
  lectureRequests: (branchId: string, status: string) =>
    [...policyKeys.all, 'lectureRequests', branchId, status] as const,
  support: () => [...policyKeys.all, 'support'] as const,
  tickets: () => [...policyKeys.all, 'tickets'] as const,
  centreCode: () => [...policyKeys.all, 'centreCode'] as const,
  teaching: () => [...policyKeys.all, 'teaching'] as const,
};

export function useCentrePolicies(enabled = true) {
  return useQuery({ queryKey: policyKeys.centre(), queryFn: api.getCentrePolicies, enabled });
}

export function useSetCentrePolicies() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.setCentrePolicies,
    onSuccess: (data) => client.setQueryData(policyKeys.centre(), data),
  });
}

export function useStaffLevels(userId: string | null) {
  return useQuery({
    queryKey: policyKeys.staffLevels(userId ?? ''),
    queryFn: () => api.getStaffLevels(userId ?? undefined),
    enabled: userId !== null,
  });
}

export function useSetStaffLevels() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { userId: string; levels: StaffLevels }) =>
      api.setStaffLevels(input.userId, input.levels),
    onSuccess: (_data, input) =>
      client.invalidateQueries({ queryKey: policyKeys.staffLevels(input.userId) }),
  });
}

export function useLectureRequests(branchId: string | undefined, status: 'pending' | 'all') {
  return useQuery({
    queryKey: policyKeys.lectureRequests(branchId ?? 'mine', status),
    queryFn: () =>
      api.listLectureRequests({
        branchId,
        status: status === 'pending' ? 'pending' : undefined,
      }),
  });
}

function useRefreshRequests() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: [...policyKeys.all, 'lectureRequests'] });
}

export function useRequestLectureChange() {
  const refresh = useRefreshRequests();
  return useMutation({ mutationFn: api.requestLectureChange, onSuccess: refresh });
}

/** Approving changes the lecture too, so timetable data refreshes. */
export function useDecideLectureChange() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.decideLectureChange,
    onSuccess: () => client.invalidateQueries(),
  });
}

export function useWithdrawLectureChange() {
  const refresh = useRefreshRequests();
  return useMutation({ mutationFn: api.withdrawLectureChange, onSuccess: refresh });
}

export function useSupportAccess() {
  return useQuery({ queryKey: policyKeys.support(), queryFn: api.getSupportAccess });
}

function useRefreshSupport() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: policyKeys.support() });
}

export function useGrantSupportAccess() {
  const refresh = useRefreshSupport();
  return useMutation({ mutationFn: api.grantSupportAccess, onSuccess: refresh });
}

export function useEndSupportAccess() {
  const refresh = useRefreshSupport();
  return useMutation({ mutationFn: api.endSupportAccess, onSuccess: refresh });
}

export function useTickets() {
  return useQuery({ queryKey: policyKeys.tickets(), queryFn: api.listTickets });
}

function useRefreshTickets() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: policyKeys.tickets() });
}

export function useOpenTicket() {
  const refresh = useRefreshTickets();
  return useMutation({ mutationFn: api.openTicket, onSuccess: refresh });
}

export function useReplyTicket() {
  const refresh = useRefreshTickets();
  return useMutation({ mutationFn: api.replyTicket, onSuccess: refresh });
}

export function useCentreCode() {
  return useQuery({ queryKey: policyKeys.centreCode(), queryFn: api.getMyCentreCode });
}

export function useExportCentreData() {
  return useMutation({ mutationFn: () => openLink(api.exportCentreData) });
}

export function useCloseCentre() {
  return useMutation({ mutationFn: api.closeCentre });
}

export function useDeleteMyAccount() {
  return useMutation({ mutationFn: api.deleteMyAccount });
}

export function useMyTeaching(enabled = true) {
  return useQuery({ queryKey: policyKeys.teaching(), queryFn: api.getMyTeaching, enabled });
}

/** Saving teaching changes the Teacher view and every teacher picker. */
export function useSetMyTeaching() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.setMyTeaching,
    onSuccess: async (result) => {
      client.setQueryData(policyKeys.teaching(), result);
      await client.invalidateQueries({ queryKey: ['accounts'] });
    },
  });
}
