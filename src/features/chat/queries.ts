import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';

import { useMutation } from '@/lib/useMutation';
import * as api from '@/services/chatApi';

export const chatKeys = {
  all: ['chat'] as const,
  list: () => [...chatKeys.all, 'list'] as const,
  unread: () => [...chatKeys.all, 'unread'] as const,
  abilities: () => [...chatKeys.all, 'abilities'] as const,
  requests: () => [...chatKeys.all, 'requests'] as const,
  people: (search: string) => [...chatKeys.all, 'people', search] as const,
  conversation: (id: string) => [...chatKeys.all, 'conversation', id] as const,
  messages: (id: string) => [...chatKeys.all, 'messages', id] as const,
  media: (id: string) => [...chatKeys.all, 'media', id] as const,
  members: (id: string) => [...chatKeys.all, 'members', id] as const,
  common: (id: string) => [...chatKeys.all, 'common', id] as const,
};

/** How often the tab badge is refreshed when no realtime event arrives. */
export const CHAT_UNREAD_POLL_MS = 60_000;
export const PAGE_SIZE = 50;

export function useChatList() {
  return useQuery({ queryKey: chatKeys.list(), queryFn: api.fetchChatList });
}

export function useChatUnread(enabled = true) {
  return useQuery({
    queryKey: chatKeys.unread(),
    queryFn: api.fetchChatUnread,
    enabled,
    refetchInterval: CHAT_UNREAD_POLL_MS,
  });
}

export function useChatAbilities() {
  return useQuery({
    queryKey: chatKeys.abilities(),
    queryFn: api.fetchChatAbilities,
    staleTime: 5 * 60_000,
  });
}

export function useGroupRequests(enabled = true) {
  return useQuery({ queryKey: chatKeys.requests(), queryFn: api.fetchGroupRequests, enabled });
}

export function useChatPeople(search: string, enabled = true) {
  return useQuery({
    queryKey: chatKeys.people(search),
    queryFn: () => api.fetchChatPeople(search),
    enabled,
  });
}

export function useConversation(id: string) {
  return useQuery({
    queryKey: chatKeys.conversation(id),
    queryFn: () => api.fetchConversation(id),
    enabled: id !== '',
  });
}

/** Pages newest first; the next page holds older messages. */
export function useMessages(id: string) {
  return useInfiniteQuery({
    queryKey: chatKeys.messages(id),
    queryFn: ({ pageParam }) => api.fetchMessages(id, { before: pageParam, limit: PAGE_SIZE }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) =>
      last.length < PAGE_SIZE ? undefined : (last[last.length - 1]?.createdAt ?? undefined),
    enabled: id !== '',
  });
}

export function useChatMedia(id: string) {
  return useQuery({
    queryKey: chatKeys.media(id),
    queryFn: () => api.fetchMessages(id, { limit: 500, kinds: ['image', 'file', 'link'] }),
    enabled: id !== '',
  });
}

export function useMembers(id: string, enabled = true) {
  return useQuery({
    queryKey: chatKeys.members(id),
    queryFn: () => api.fetchMembers(id),
    enabled: enabled && id !== '',
  });
}

export function useCommonGroups(id: string, enabled = true) {
  return useQuery({
    queryKey: chatKeys.common(id),
    queryFn: () => api.fetchCommonGroups(id),
    enabled: enabled && id !== '',
  });
}

/** Everything about one chat changed (messages, settings, members). */
export function useInvalidateChat() {
  const client = useQueryClient();
  return (id: string | null) => {
    void client.invalidateQueries({ queryKey: chatKeys.list() });
    void client.invalidateQueries({ queryKey: chatKeys.unread() });
    if (id) {
      void client.invalidateQueries({ queryKey: chatKeys.conversation(id) });
      void client.invalidateQueries({ queryKey: chatKeys.messages(id) });
      void client.invalidateQueries({ queryKey: chatKeys.media(id) });
      void client.invalidateQueries({ queryKey: chatKeys.members(id) });
      void client.invalidateQueries({ queryKey: chatKeys.common(id) });
    }
  };
}

function useChatMutation<Input>(
  run: (input: Input) => Promise<unknown>,
  idOf: (input: Input) => string | null,
) {
  const invalidate = useInvalidateChat();
  return useMutation({
    mutationFn: run,
    onSuccess: (_data, input) => invalidate(idOf(input)),
  });
}

/**
 * Sends one message; resolves with its id. Runs even when the device says it
 * is offline, so a message that cannot go fails at once (and is retried when
 * the connection returns, see usePendingMessages) instead of waiting unseen
 * in a paused mutation. The client id makes a resend safe: the server keeps
 * one message per client id.
 */
export function useSendMessage() {
  const invalidate = useInvalidateChat();
  return useMutation({
    networkMode: 'always',
    mutationFn: (input: { id: string; message: api.NewMessage; clientId: string }) =>
      api.sendMessage(input.id, input.message, input.clientId),
    onSuccess: (_data, input) => invalidate(input.id),
  });
}

export function useMarkRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.markRead(id),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: chatKeys.list() });
      void client.invalidateQueries({ queryKey: chatKeys.unread() });
    },
  });
}

export const useSetFlags = () =>
  useChatMutation(
    (input: { id: string; pinned?: boolean; favourite?: boolean; muted?: boolean }) =>
      api.setChatFlags(input.id, input),
    (input) => input.id,
  );
export const useClearChat = () =>
  useChatMutation(
    (id: string) => api.clearChat(id),
    (id) => id,
  );
export const useDeleteChat = () =>
  useChatMutation(
    (id: string) => api.deleteChat(id),
    (id) => id,
  );
export const useSetBlocked = () =>
  useChatMutation(
    (input: { id: string; blocked: boolean }) => api.setBlocked(input.id, input.blocked),
    (input) => input.id,
  );
export const useLeaveGroup = () =>
  useChatMutation(
    (id: string) => api.leaveGroup(id),
    (id) => id,
  );
export const useReportChat = () =>
  useChatMutation(
    (id: string) => api.reportChat(id),
    (id) => id,
  );
export const useAddMembers = () =>
  useChatMutation(
    (input: { id: string; members: string[] }) => api.addMembers(input.id, input.members),
    (input) => input.id,
  );
export const useRemoveMember = () =>
  useChatMutation(
    (input: { id: string; userId: string }) => api.removeMember(input.id, input.userId),
    (input) => input.id,
  );
export const useRenameGroup = () =>
  useChatMutation(
    (input: { id: string; name: string }) => api.renameGroup(input.id, input.name),
    (input) => input.id,
  );

export function useOpenDirect() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (otherId: string) => api.openDirectChat(otherId),
    onSuccess: () => void client.invalidateQueries({ queryKey: chatKeys.list() }),
  });
}

export function useCreateGroup() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; members: string[] }) =>
      api.createGroup(input.name, input.members),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: chatKeys.list() });
      void client.invalidateQueries({ queryKey: chatKeys.requests() });
    },
  });
}

export function useDecideGroup() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; approve: boolean }) =>
      api.decideGroup(input.id, input.approve),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: chatKeys.requests() });
      void client.invalidateQueries({ queryKey: chatKeys.list() });
    },
  });
}

// --- Chat reports (staff) ---

export const chatReportKeys = {
  all: [...chatKeys.all, 'reports'] as const,
  list: (status: api.ChatReportStatus) => [...chatReportKeys.all, 'list', status] as const,
  one: (id: string) => [...chatReportKeys.all, 'one', id] as const,
};

export function useChatReports(status: api.ChatReportStatus, enabled = true) {
  return useQuery({
    queryKey: chatReportKeys.list(status),
    queryFn: () => api.fetchChatReports(status),
    enabled,
  });
}

export function useChatReport(id: string, enabled = true) {
  return useQuery({
    queryKey: chatReportKeys.one(id),
    queryFn: () => api.fetchChatReport(id),
    enabled,
  });
}

export function useSetReportClosed() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; closed: boolean }) =>
      api.setReportClosed(input.id, input.closed),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: chatReportKeys.all });
    },
  });
}
