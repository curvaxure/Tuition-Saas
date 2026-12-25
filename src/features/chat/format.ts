// Pure helpers for the chat screens: previews, system lines, day labels,
// role colours. Tested with Jest (format.test.ts).
import type { TFunction } from 'i18next';

import { formatDayShort, formatIstTime, istDate, todayIst, addDays } from '@/lib/dates';
import type {
  ChatListRow,
  ChatMessage,
  ChatRole,
  MessageKind,
  SystemEvent,
} from '@/services/chatApi';

/** Canvas role colours: SuperAdmin purple, Admin blue, Teacher yellow, Student green. */
export interface RoleStyle {
  bg: string;
  text: string;
}

const ROLE_STYLES: Record<ChatRole, RoleStyle> = {
  super_admin: { bg: 'bg-accent3-soft', text: 'text-accent3' },
  admin: { bg: 'bg-accent2-soft', text: 'text-accent2' },
  teacher: { bg: 'bg-accent-soft', text: 'text-accent' },
  student: { bg: 'bg-success-soft', text: 'text-success' },
  parent: { bg: 'bg-info-soft', text: 'text-info' },
};

export const GROUP_STYLE: RoleStyle = { bg: 'bg-subtle', text: 'text-secondary' };

export function roleStyle(role: ChatRole | null | undefined): RoleStyle {
  return role ? ROLE_STYLES[role] : GROUP_STYLE;
}

export function firstName(name: string | null | undefined): string {
  return (name ?? '').trim().split(/\s+/)[0] ?? '';
}

/** "9:02 am" today, "Yesterday", else "Mon, 14 Dec". */
export function timeLabel(iso: string, t: TFunction, today: string = todayIst()): string {
  const day = istDate(iso);
  if (day === today) return formatIstTime(iso);
  if (day === addDays(today, -1)) return t('chat.yesterday');
  return formatDayShort(day);
}

/** Day divider in a conversation: Today, Yesterday or the date. */
export function dayLabel(day: string, t: TFunction, today: string = todayIst()): string {
  if (day === today) return t('chat.today');
  if (day === addDays(today, -1)) return t('chat.yesterday');
  return formatDayShort(day);
}

interface SystemSource {
  event: SystemEvent | null;
  senderId: string | null;
  senderName: string | null;
  targetName: string | null;
  body: string | null;
}

export function systemText(m: SystemSource, meId: string, t: TFunction, meName?: string): string {
  const who = m.senderId === meId ? t('chat.system.youSubject') : (m.senderName ?? '');
  const target =
    m.targetName && meName && m.targetName === meName
      ? t('chat.system.youObject')
      : (m.targetName ?? '');
  switch (m.event) {
    case 'created':
      return t('chat.system.created', { who });
    case 'approved':
      return t('chat.system.approved', { who });
    case 'added':
      return t('chat.system.added', { who, target });
    case 'removed':
      return t('chat.system.removed', { who, target });
    case 'left':
      return t('chat.system.left', { who });
    case 'renamed':
      return t('chat.system.renamed', { who, name: m.body ?? '' });
    default:
      return '';
  }
}

interface BodySource {
  kind: MessageKind | null;
  body: string | null;
  fileName: string | null;
  linkUrl?: string | null;
}

/** What a message says in one line: "Photo · caption", "Document · x.pdf". */
export function messageSummary(m: BodySource, t: TFunction): string {
  switch (m.kind) {
    case 'image':
      return m.body ? t('chat.previewPhotoCaption', { caption: m.body }) : t('chat.previewPhoto');
    case 'file':
      return t('chat.previewDocument', { name: m.fileName ?? '' });
    case 'link':
      return t('chat.previewLink', { title: m.body ?? m.linkUrl ?? '' });
    default:
      return m.body ?? '';
  }
}

/** The second line of a chat in the list. */
export function listPreview(row: ChatListRow, meId: string, t: TFunction): string {
  const last = row.last;
  if (!last.kind) return t('chat.noMessagesYet');
  if (last.kind === 'system') return systemText(last, meId, t);
  const prefix =
    last.senderId === meId
      ? t('chat.youPrefix')
      : row.kind === 'group'
        ? t('chat.namePrefix', { name: firstName(last.senderName) })
        : '';
  return prefix + messageSummary(last, t);
}

/** "hello.pdf" + size → "340 KB" (sizes as the canvas shows them). */
export function fileSize(bytes: number | null): string {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Host and path of a link, for the link card: "demotuition.in/notes". */
export function linkDomain(url: string | null): string {
  if (!url) return '';
  return url.replace(/^https?:\/\//i, '').replace(/\/$/, '');
}

export type ConversationRow =
  | { type: 'day'; key: string; label: string }
  | { type: 'system'; key: string; text: string }
  | { type: 'message'; key: string; message: ChatMessage; showName: boolean };

/**
 * Messages (oldest first) into rows with day dividers. Names and avatars
 * show on other people's messages in groups.
 */
export function conversationRows(
  messages: readonly ChatMessage[],
  options: { isGroup: boolean; meId: string; meName?: string; t: TFunction; today?: string },
): ConversationRow[] {
  const rows: ConversationRow[] = [];
  let lastDay = '';
  for (const message of messages) {
    const day = istDate(message.createdAt);
    if (day !== lastDay) {
      rows.push({ type: 'day', key: `day:${day}`, label: dayLabel(day, options.t, options.today) });
      lastDay = day;
    }
    if (message.kind === 'system') {
      rows.push({
        type: 'system',
        key: message.id,
        text: systemText(message, options.meId, options.t, options.meName),
      });
    } else {
      rows.push({
        type: 'message',
        key: message.id,
        message,
        showName: options.isGroup && !message.mine,
      });
    }
  }
  return rows;
}

/** A text file of the messages the person can see (Export chat). */
export function exportText(
  title: string,
  messages: readonly ChatMessage[],
  meId: string,
  t: TFunction,
  now: Date = new Date(),
): string {
  const lines = [
    t('chat.export.header', {
      name: title,
      at: `${formatDayShort(istDate(now))} ${formatIstTime(now.toISOString())}`,
    }),
    '',
  ];
  for (const m of messages) {
    const at = `${formatDayShort(istDate(m.createdAt))} ${formatIstTime(m.createdAt)}`;
    if (m.kind === 'system') {
      lines.push(`${at} · ${systemText(m, meId, t)}`);
      continue;
    }
    const body =
      m.kind === 'image'
        ? [t('chat.export.photo', { name: m.fileName ?? '' }), m.body].filter(Boolean).join(' ')
        : m.kind === 'file'
          ? t('chat.export.document', { name: m.fileName ?? '' })
          : m.kind === 'link'
            ? [m.body, m.linkUrl].filter(Boolean).join(' ')
            : (m.body ?? '');
    lines.push(`${at} · ${m.senderName ?? ''}: ${body}`);
  }
  return lines.join('\n');
}
