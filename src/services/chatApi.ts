// Chat (M4). Everything goes through the chat_* database functions, which
// check who may do what (context/specs/M4-chat.md). Every error leaves
// this file as an AppError.
import { toAppError } from '@/lib/errors';

import type { Role } from './api';
import { supabase } from './supabaseClient';

function fail(error: unknown): never {
  throw toAppError(error);
}

/** Roles that appear in chats (parents arrive with M3). */
export type ChatRole = Role | 'parent';
export type ChatKind = 'direct' | 'group';
export type MessageKind = 'text' | 'image' | 'file' | 'link' | 'system';
export type SystemEvent = 'created' | 'approved' | 'added' | 'removed' | 'left' | 'renamed';

const asRole = (value: string | null): ChatRole | null => (value as ChatRole | null) ?? null;

export interface ChatListRow {
  id: string;
  kind: ChatKind;
  title: string;
  otherId: string | null;
  otherRole: ChatRole | null;
  otherAvatarFileId: string | null;
  memberCount: number;
  last: {
    kind: MessageKind | null;
    body: string | null;
    event: SystemEvent | null;
    senderId: string | null;
    senderName: string | null;
    targetName: string | null;
    fileName: string | null;
  };
  lastAt: string;
  unread: number;
  isPinned: boolean;
  isFavourite: boolean;
  isMuted: boolean;
  hasLeft: boolean;
  hasBlocked: boolean;
}

export interface ChatConversation {
  id: string;
  kind: ChatKind;
  status: 'pending' | 'active' | 'rejected';
  title: string;
  otherId: string | null;
  otherRole: ChatRole | null;
  otherDetail: string | null;
  otherAvatarFileId: string | null;
  /** First names of current members; null stands for the caller. */
  memberNames: (string | null)[];
  memberCount: number;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  isAdmin: boolean;
  isPinned: boolean;
  isFavourite: boolean;
  isMuted: boolean;
  hasLeft: boolean;
  hasBlocked: boolean;
  blockedMe: boolean;
  canSend: boolean;
}

export interface ChatMessage {
  id: string;
  kind: MessageKind;
  senderId: string | null;
  senderName: string | null;
  senderRole: ChatRole | null;
  body: string | null;
  fileId: string | null;
  fileName: string | null;
  fileMime: string | null;
  fileSize: number | null;
  linkUrl: string | null;
  event: SystemEvent | null;
  targetName: string | null;
  createdAt: string;
  mine: boolean;
  readByAll: boolean;
}

export interface ChatMember {
  userId: string;
  fullName: string;
  role: ChatRole;
  detail: string | null;
  avatarFileId: string | null;
  isAdmin: boolean;
  isMe: boolean;
}

export interface ChatPerson {
  userId: string;
  fullName: string;
  role: ChatRole;
  detail: string | null;
  avatarFileId: string | null;
  /** False: shown locked (a student and the Centre head). */
  allowed: boolean;
}

export interface CommonGroup {
  id: string;
  name: string;
  memberCount: number;
}

export interface GroupRequest {
  id: string;
  name: string;
  status: 'pending' | 'active' | 'rejected';
  createdBy: string;
  creatorName: string;
  createdAt: string;
  decidedByName: string | null;
  decidedAt: string | null;
  memberCount: number;
  members: { name: string; role: ChatRole }[];
  mine: boolean;
  canDecide: boolean;
}

export type NewMessage =
  | { kind: 'text'; body: string }
  | { kind: 'image'; fileId: string; body?: string }
  | { kind: 'file'; fileId: string }
  | { kind: 'link'; url: string; body?: string };

export async function fetchChatList(): Promise<ChatListRow[]> {
  const { data, error } = await supabase.rpc('chat_list');
  if (error) fail(error);
  return (data ?? []).map((r) => ({
    id: r.id,
    kind: r.kind as ChatKind,
    title: r.title,
    otherId: r.other_id,
    otherRole: asRole(r.other_role),
    otherAvatarFileId: r.other_avatar_file_id,
    memberCount: r.member_count,
    last: {
      kind: (r.last_kind as MessageKind | null) ?? null,
      body: r.last_body,
      event: (r.last_event as SystemEvent | null) ?? null,
      senderId: r.last_sender_id,
      senderName: r.last_sender_name,
      targetName: r.last_target_name,
      fileName: r.last_file_name,
    },
    lastAt: r.last_at,
    unread: r.unread,
    isPinned: r.is_pinned,
    isFavourite: r.is_favourite,
    isMuted: r.is_muted,
    hasLeft: r.has_left,
    hasBlocked: r.has_blocked,
  }));
}

export async function fetchChatUnread(): Promise<number> {
  const { data, error } = await supabase.rpc('chat_unread_total');
  if (error) fail(error);
  return data ?? 0;
}

export async function fetchConversation(id: string): Promise<ChatConversation> {
  const { data, error } = await supabase.rpc('chat_conversation', { p_conversation: id });
  if (error) fail(error);
  const r = data?.[0];
  if (!r) fail({ code: 'P0002' });
  return {
    id: r.id,
    kind: r.kind as ChatKind,
    status: r.status as ChatConversation['status'],
    title: r.title,
    otherId: r.other_id,
    otherRole: asRole(r.other_role),
    otherDetail: r.other_detail,
    otherAvatarFileId: r.other_avatar_file_id,
    memberNames: r.member_names ?? [],
    memberCount: r.member_count,
    createdBy: r.created_by,
    createdByName: r.created_by_name,
    createdAt: r.created_at,
    isAdmin: r.is_admin,
    isPinned: r.is_pinned,
    isFavourite: r.is_favourite,
    isMuted: r.is_muted,
    hasLeft: r.has_left,
    hasBlocked: r.has_blocked,
    blockedMe: r.blocked_me,
    canSend: r.can_send,
  };
}

/** Newest first; pass the oldest createdAt you have to page back. */
export async function fetchMessages(
  id: string,
  options: { before?: string | null; limit?: number; kinds?: MessageKind[] } = {},
): Promise<ChatMessage[]> {
  const { data, error } = await supabase.rpc('chat_messages_page', {
    p_conversation: id,
    p_before: options.before ?? undefined,
    p_limit: options.limit ?? 50,
    p_kinds: options.kinds,
  });
  if (error) fail(error);
  return (data ?? []).map((r) => ({
    id: r.id,
    kind: r.kind as MessageKind,
    senderId: r.sender_id,
    senderName: r.sender_name,
    senderRole: asRole(r.sender_role),
    body: r.body,
    fileId: r.file_id,
    fileName: r.file_name,
    fileMime: r.file_mime,
    fileSize: r.file_size,
    linkUrl: r.link_url,
    event: (r.event as SystemEvent | null) ?? null,
    targetName: r.target_name,
    createdAt: r.created_at,
    mine: r.mine,
    readByAll: r.read_by_all,
  }));
}

export async function fetchMembers(id: string): Promise<ChatMember[]> {
  const { data, error } = await supabase.rpc('chat_members_list', { p_conversation: id });
  if (error) fail(error);
  return (data ?? []).map((r) => ({
    userId: r.user_id,
    fullName: r.full_name,
    role: r.role as ChatRole,
    detail: r.detail,
    avatarFileId: r.avatar_file_id,
    isAdmin: r.is_admin,
    isMe: r.is_me,
  }));
}

export async function fetchCommonGroups(id: string): Promise<CommonGroup[]> {
  const { data, error } = await supabase.rpc('chat_common_groups', { p_conversation: id });
  if (error) fail(error);
  return (data ?? []).map((r) => ({ id: r.id, name: r.name, memberCount: r.member_count }));
}

export async function fetchChatPeople(search?: string): Promise<ChatPerson[]> {
  const { data, error } = await supabase.rpc('chat_people', { p_search: search || undefined });
  if (error) fail(error);
  return (data ?? []).map((r) => ({
    userId: r.user_id,
    fullName: r.full_name,
    role: r.role as ChatRole,
    detail: r.detail,
    avatarFileId: r.avatar_file_id,
    allowed: r.allowed,
  }));
}

export async function fetchGroupRequests(): Promise<GroupRequest[]> {
  const { data, error } = await supabase.rpc('chat_group_requests');
  if (error) fail(error);
  return (data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    status: r.status as GroupRequest['status'],
    createdBy: r.created_by,
    creatorName: r.creator_name,
    createdAt: r.created_at,
    decidedByName: r.decided_by_name,
    decidedAt: r.decided_at,
    memberCount: r.member_count,
    members: Array.isArray(r.members) ? (r.members as GroupRequest['members']) : [],
    mine: r.mine,
    canDecide: r.can_decide,
  }));
}

export async function openDirectChat(otherId: string): Promise<string> {
  const { data, error } = await supabase.rpc('chat_open_direct', { p_other: otherId });
  if (error) fail(error);
  return data;
}

export async function sendMessage(
  conversationId: string,
  message: NewMessage,
  clientId: string,
): Promise<string> {
  const { data, error } = await supabase.rpc('chat_send', {
    p_conversation: conversationId,
    p_kind: message.kind,
    p_body: message.kind === 'file' ? undefined : message.body,
    p_file: message.kind === 'image' || message.kind === 'file' ? message.fileId : undefined,
    p_link_url: message.kind === 'link' ? message.url : undefined,
    p_client_id: clientId,
  });
  if (error) fail(error);
  return data;
}

async function call(name: Parameters<typeof supabase.rpc>[0], args: object): Promise<void> {
  const { error } = await supabase.rpc(name, args as never);
  if (error) fail(error);
}

export const markRead = (id: string) => call('chat_mark_read', { p_conversation: id });
export const setChatFlags = (
  id: string,
  flags: { pinned?: boolean; favourite?: boolean; muted?: boolean },
) =>
  call('chat_set_flags', {
    p_conversation: id,
    p_pinned: flags.pinned,
    p_favourite: flags.favourite,
    p_muted: flags.muted,
  });
export const clearChat = (id: string) => call('chat_clear', { p_conversation: id });
export const deleteChat = (id: string) => call('chat_hide', { p_conversation: id });
export const setBlocked = (id: string, blocked: boolean) =>
  call('chat_set_block', { p_conversation: id, p_blocked: blocked });
export const leaveGroup = (id: string) => call('chat_leave', { p_conversation: id });
export const reportChat = (id: string) => call('chat_report', { p_conversation: id });
export const decideGroup = (id: string, approve: boolean) =>
  call('chat_decide_group', { p_conversation: id, p_approve: approve });
export const addMembers = (id: string, members: string[]) =>
  call('chat_add_members', { p_conversation: id, p_members: members });
export const removeMember = (id: string, userId: string) =>
  call('chat_remove_member', { p_conversation: id, p_user: userId });
export const renameGroup = (id: string, name: string) =>
  call('chat_rename_group', { p_conversation: id, p_name: name });

export async function createGroup(
  name: string,
  members: string[],
): Promise<{ id: string; status: 'pending' | 'active' }> {
  const { data, error } = await supabase.rpc('chat_create_group', {
    p_name: name,
    p_members: members,
  });
  if (error) fail(error);
  const row = data?.[0];
  if (!row) fail({ code: 'P0002' });
  return { id: row.id, status: row.status as 'pending' | 'active' };
}

export interface ChatAbilities {
  canCreateGroup: boolean;
  groupNeedsApproval: boolean;
  canApprove: boolean;
}

export async function fetchChatAbilities(): Promise<ChatAbilities> {
  const { data, error } = await supabase.rpc('chat_my_abilities');
  if (error) fail(error);
  const row = data?.[0];
  return {
    canCreateGroup: row?.can_create_group ?? false,
    groupNeedsApproval: row?.group_needs_approval ?? false,
    canApprove: row?.can_approve ?? false,
  };
}

// --- Chat reports (Centre head and office staff of the reporter's branch) ---

export type ChatReportStatus = 'open' | 'closed';

/** One message in a report's copy of the chat's last messages. */
export interface ReportedMessage {
  at: string;
  sender: string | null;
  role: ChatRole | null;
  kind: MessageKind;
  body: string | null;
  file: string | null;
  link: string | null;
}

export interface ChatReport {
  id: string;
  status: ChatReportStatus;
  createdAt: string;
  conversationId: string;
  conversationKind: ChatKind;
  conversationName: string | null;
  reporterName: string;
  reporterRole: ChatRole | null;
  reportedName: string | null;
  reportedRole: ChatRole | null;
  messageCount: number;
  closedByName: string | null;
  closedAt: string | null;
  messages: ReportedMessage[];
}

export async function fetchChatReports(
  status: ChatReportStatus | null,
  id: string | null = null,
): Promise<ChatReport[]> {
  const { data, error } = await supabase.rpc('chat_report_list', {
    p_status: status ?? undefined,
    p_id: id ?? undefined,
  });
  if (error) fail(error);
  return (data ?? []).map((r) => ({
    id: r.id,
    status: r.status as ChatReportStatus,
    createdAt: r.created_at,
    conversationId: r.conversation_id,
    conversationKind: r.conversation_kind as ChatKind,
    conversationName: r.conversation_name,
    reporterName: r.reporter_name,
    reporterRole: asRole(r.reporter_role),
    reportedName: r.reported_name,
    reportedRole: asRole(r.reported_role),
    messageCount: r.message_count,
    closedByName: r.closed_by_name,
    closedAt: r.closed_at,
    messages: Array.isArray(r.messages) ? (r.messages as unknown as ReportedMessage[]) : [],
  }));
}

export async function fetchChatReport(id: string): Promise<ChatReport | null> {
  const rows = await fetchChatReports(null, id);
  return rows[0] ?? null;
}

export async function setReportClosed(id: string, closed: boolean): Promise<void> {
  const { error } = await supabase.rpc('chat_set_report_status', {
    p_report: id,
    p_closed: closed,
  });
  if (error) fail(error);
}
