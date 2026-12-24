// In-app inbox and notification settings (Unit 12c). Rows are written only
// by notify() on the server; people read their own, mark them read, and
// choose whether announcements also come by push and email.
import { toAppError } from '@/lib/errors';

import { supabase } from './supabaseClient';

function fail(error: unknown): never {
  throw toAppError(error);
}

export const INBOX_PAGE = 30;

export interface InboxItem {
  id: string;
  kind: string;
  title: string;
  body: string;
  /** An in-app path to open on tap, or null. */
  screen: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface InboxPage {
  items: InboxItem[];
  /** Pass as `before` to load the next, older page; null when there is none. */
  nextBefore: string | null;
}

/** Only paths inside the app ("/student/timetable"), never a web address. */
export function screenFrom(data: unknown): string | null {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;
  const screen = (data as Record<string, unknown>).screen;
  if (typeof screen !== 'string') return null;
  return /^\/(?![/\\])[\w\-/[\]()?=&.%]*$/.test(screen) ? screen : null;
}

/** Newest first, INBOX_PAGE at a time; `before` is the oldest created_at seen. */
export async function listNotifications(before: string | null = null): Promise<InboxPage> {
  let query = supabase
    .from('notifications')
    .select('id, kind, title, body, data, read_at, created_at')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(INBOX_PAGE + 1);
  if (before) query = query.lt('created_at', before);
  const { data, error } = await query;
  if (error) fail(error);
  const rows = data.slice(0, INBOX_PAGE);
  const items = rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    title: row.title,
    body: row.body,
    screen: screenFrom(row.data),
    readAt: row.read_at,
    createdAt: row.created_at,
  }));
  const last = items[items.length - 1];
  return { items, nextBefore: data.length > INBOX_PAGE && last ? last.createdAt : null };
}

export async function countUnread(): Promise<number> {
  const { count, error } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .is('read_at', null);
  if (error) fail(error);
  return count ?? 0;
}

export async function markRead(id: string): Promise<void> {
  const { error } = await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', id)
    .is('read_at', null);
  if (error) fail(error);
}

export async function markAllRead(): Promise<void> {
  const { error } = await supabase.rpc('mark_all_read');
  if (error) fail(error);
}

export interface NotificationSettings {
  muteAnnouncements: boolean;
}

export async function getNotificationSettings(): Promise<NotificationSettings> {
  const { data, error } = await supabase
    .from('notification_settings')
    .select('mute_announcements')
    .maybeSingle();
  if (error) fail(error);
  return { muteAnnouncements: data?.mute_announcements ?? false };
}

/**
 * Saves the choice for the signed-in person. Update first, insert when
 * there is no row yet: an upsert would also try to update user_id, which
 * the app may not change.
 */
export async function setMuteAnnouncements(userId: string, mute: boolean): Promise<void> {
  const updated = await supabase
    .from('notification_settings')
    .update({ mute_announcements: mute })
    .eq('user_id', userId)
    .select('user_id');
  if (updated.error) fail(updated.error);
  if (updated.data.length > 0) return;
  const inserted = await supabase
    .from('notification_settings')
    .insert({ user_id: userId, mute_announcements: mute });
  if (inserted.error) fail(inserted.error);
}
