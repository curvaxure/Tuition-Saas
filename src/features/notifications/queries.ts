import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';

import { useMutation } from '@/lib/useMutation';
import * as notificationsApi from '@/services/notificationsApi';

export const notificationKeys = {
  all: ['notifications'] as const,
  list: () => [...notificationKeys.all, 'list'] as const,
  unread: () => [...notificationKeys.all, 'unread'] as const,
  settings: () => ['notification-settings'] as const,
};

/** How often the bell checks for new notifications while the app is open. */
export const UNREAD_POLL_MS = 60_000;

export function useUnreadCount(enabled = true) {
  return useQuery({
    queryKey: notificationKeys.unread(),
    queryFn: notificationsApi.countUnread,
    enabled,
    refetchInterval: UNREAD_POLL_MS,
  });
}

export function useInbox() {
  return useInfiniteQuery({
    queryKey: notificationKeys.list(),
    queryFn: ({ pageParam }) => notificationsApi.listNotifications(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextBefore,
  });
}

function useRefreshInbox() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: notificationKeys.all });
}

export function useMarkRead() {
  const refresh = useRefreshInbox();
  return useMutation({ mutationFn: notificationsApi.markRead, onSuccess: refresh });
}

export function useMarkAllRead() {
  const refresh = useRefreshInbox();
  return useMutation({ mutationFn: notificationsApi.markAllRead, onSuccess: refresh });
}

export function useNotificationSettings() {
  return useQuery({
    queryKey: notificationKeys.settings(),
    queryFn: notificationsApi.getNotificationSettings,
  });
}

export function useSetMuteAnnouncements(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (mute: boolean) => notificationsApi.setMuteAnnouncements(userId, mute),
    onSuccess: (_data, mute) =>
      queryClient.setQueryData(notificationKeys.settings(), { muteAnnouncements: mute }),
  });
}
