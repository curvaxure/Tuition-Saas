import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { useMutation } from '@/lib/useMutation';
import * as api from '@/services/announcementsApi';
import { watchTable } from '@/services/realtimeService';

export const announcementKeys = {
  all: ['announcements'] as const,
  list: (status: api.AnnouncementStatus | null, branchId: string | null) =>
    [...announcementKeys.all, 'list', status, branchId] as const,
  reach: (audience: api.Audience) =>
    [
      ...announcementKeys.all,
      'reach',
      audience.branchId,
      audience.classId,
      audience.batchId,
      audience.role,
    ] as const,
};

export function useAnnouncements(
  status: api.AnnouncementStatus | null,
  branchId: string | null,
  enabled = true,
) {
  return useQuery({
    queryKey: announcementKeys.list(status, branchId),
    queryFn: () => api.listAnnouncements(status, branchId),
    enabled,
  });
}

/** How many people the audience reaches now (composer preview). */
export function useAudienceReach(audience: api.Audience, enabled: boolean) {
  return useQuery({
    queryKey: announcementKeys.reach(audience),
    queryFn: () => api.audienceCount(audience),
    enabled,
  });
}

export function useSaveAnnouncement() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: api.AnnouncementInput) => api.saveAnnouncement(input),
    onSuccess: () => client.invalidateQueries({ queryKey: announcementKeys.all }),
  });
}

export function useDecideAnnouncement() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (decision: api.AnnouncementDecision) => api.decideAnnouncement(decision),
    onSuccess: () => client.invalidateQueries({ queryKey: announcementKeys.all }),
  });
}

export function useDeleteAnnouncement() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.deleteAnnouncement(id),
    onSuccess: () => client.invalidateQueries({ queryKey: announcementKeys.all }),
  });
}

/** Staff only (invariant 9): refetch when a post they can read changes. */
export function useAnnouncementsRealtime(enabled = true) {
  const client = useQueryClient();
  useEffect(() => {
    if (!enabled) return undefined;
    return watchTable({
      channel: 'announcements',
      table: 'announcements',
      onChange: () => void client.invalidateQueries({ queryKey: announcementKeys.all }),
    });
  }, [client, enabled]);
}
