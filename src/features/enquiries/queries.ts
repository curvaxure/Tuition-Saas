import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useMutation } from '@/lib/useMutation';
import { useSession } from '@/features/auth/SessionProvider';
import { useFeature } from '@/lib/useFeature';
import * as api from '@/services/enquiriesApi';

export const enquiryKeys = {
  all: ['enquiries'] as const,
  list: (branchId: string | null) => [...enquiryKeys.all, 'list', branchId ?? 'all'] as const,
  one: (id: string) => [...enquiryKeys.all, 'one', id] as const,
  due: (branchId: string | null) => [...enquiryKeys.all, 'due', branchId ?? 'all'] as const,
};

/** Enquiries switch (or SuperAdmin), with the client's enquiries feature on. */
export function useCanHandleEnquiries(): boolean {
  const { state } = useSession();
  const on = useFeature('enquiries');
  if (!on || state.status !== 'signedIn') return false;
  const { role, permissions } = state.user.profile;
  return role === 'super_admin' || (role === 'admin' && permissions.includes('enquiries'));
}

export function useEnquiries(branchId: string | null, enabled = true) {
  return useQuery({
    queryKey: enquiryKeys.list(branchId),
    queryFn: () => api.listEnquiries(branchId),
    enabled,
  });
}

export function useEnquiry(id: string | null) {
  return useQuery({
    queryKey: enquiryKeys.one(id ?? ''),
    queryFn: () => api.getEnquiry(id ?? ''),
    enabled: id !== null && id !== '',
  });
}

export function useFollowUpsDue(branchId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: enquiryKeys.due(branchId),
    queryFn: () => api.followUpsDue(branchId),
    enabled,
  });
}

function useEnquiryMutation<Input, Output>(run: (input: Input) => Promise<Output>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => client.invalidateQueries({ queryKey: enquiryKeys.all }),
  });
}

export const useSaveEnquiry = () => useEnquiryMutation(api.saveEnquiry);
export const useDeleteEnquiry = () => useEnquiryMutation(api.deleteEnquiry);
export const useLinkEnquiryStudent = () => useEnquiryMutation(api.linkEnquiryStudent);
