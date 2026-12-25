import type { TFunction } from 'i18next';

import i18n from '@/lib/i18n';
import type { ChatListRow, ChatMessage } from '@/services/chatApi';

import {
  conversationRows,
  exportText,
  fileSize,
  linkDomain,
  listPreview,
  systemText,
  timeLabel,
} from '../format';

const t = i18n.t.bind(i18n) as TFunction;

const row = (over: Partial<ChatListRow> = {}): ChatListRow => ({
  id: 'c1',
  kind: 'group',
  title: 'Class 9 Maths',
  otherId: null,
  otherRole: null,
  otherAvatarFileId: null,
  memberCount: 5,
  last: {
    kind: 'text',
    body: 'See you at 4',
    event: null,
    senderId: 'u2',
    senderName: 'Mahesh Rao',
    targetName: null,
    fileName: null,
  },
  lastAt: '2026-12-24T05:00:00Z',
  unread: 0,
  isPinned: false,
  isFavourite: false,
  isMuted: false,
  hasLeft: false,
  hasBlocked: false,
  ...over,
});

const msg = (over: Partial<ChatMessage> = {}): ChatMessage => ({
  id: 'm1',
  kind: 'text',
  senderId: 'u2',
  senderName: 'Mahesh Rao',
  senderRole: 'teacher',
  body: 'Hello',
  fileId: null,
  fileName: null,
  fileMime: null,
  fileSize: null,
  linkUrl: null,
  event: null,
  targetName: null,
  createdAt: '2026-12-24T05:00:00Z',
  mine: false,
  readByAll: false,
  ...over,
});

describe('listPreview', () => {
  it('names the sender in groups and says You for my messages', () => {
    expect(listPreview(row(), 'me', t)).toBe('Mahesh: See you at 4');
    expect(listPreview(row({ last: { ...row().last, senderId: 'me' } }), 'me', t)).toBe(
      'You: See you at 4',
    );
    expect(listPreview(row({ kind: 'direct' }), 'me', t)).toBe('See you at 4');
  });

  it('describes photos, documents, links and system lines', () => {
    const last = row().last;
    expect(
      listPreview(row({ kind: 'direct', last: { ...last, kind: 'image', body: null } }), 'me', t),
    ).toBe('Photo');
    expect(
      listPreview(
        row({ kind: 'direct', last: { ...last, kind: 'file', fileName: 'Notes.pdf' } }),
        'me',
        t,
      ),
    ).toBe('Document · Notes.pdf');
    expect(
      listPreview(
        row({ last: { ...last, kind: 'system', event: 'created', senderId: 'me' } }),
        'me',
        t,
      ),
    ).toBe('You created this group');
    expect(listPreview(row({ last: { ...last, kind: null } }), 'me', t)).toBe('No messages yet');
  });
});

describe('systemText', () => {
  it('says you for the reader as actor and target', () => {
    const base = {
      senderId: 'u1',
      senderName: 'Priya Kulkarni',
      targetName: 'Aarav Shah',
      body: null,
    };
    expect(systemText({ ...base, event: 'added' }, 'me', t, 'Aarav Shah')).toBe(
      'Priya Kulkarni added you',
    );
    expect(systemText({ ...base, event: 'renamed', body: 'Physics' }, 'u1', t)).toBe(
      'You renamed the group to “Physics”',
    );
  });
});

describe('conversationRows', () => {
  it('adds a day divider when the IST day changes and names senders in groups', () => {
    const rows = conversationRows(
      [
        msg({ id: 'a', createdAt: '2026-12-23T10:00:00Z' }),
        msg({ id: 'b', createdAt: '2026-12-24T05:00:00Z', mine: true }),
        msg({ id: 'c', kind: 'system', event: 'left', createdAt: '2026-12-24T06:00:00Z' }),
      ],
      { isGroup: true, meId: 'me', t, today: '2026-12-24' },
    );
    expect(rows.map((r) => r.type)).toEqual(['day', 'message', 'day', 'message', 'system']);
    expect(rows[0]).toMatchObject({ label: 'Yesterday' });
    expect(rows[1]).toMatchObject({ showName: true });
    expect(rows[3]).toMatchObject({ showName: false });
    expect(rows[4]).toMatchObject({ text: 'Mahesh Rao left' });
  });
});

describe('small helpers', () => {
  it('formats sizes, links and times', () => {
    expect(fileSize(340 * 1024)).toBe('340 KB');
    expect(fileSize(1.1 * 1024 * 1024)).toBe('1.1 MB');
    expect(linkDomain('https://demotuition.in/notes/')).toBe('demotuition.in/notes');
    expect(timeLabel('2026-12-23T10:00:00Z', t, '2026-12-24')).toBe('Yesterday');
  });

  it('exports messages as text with files by name', () => {
    const text = exportText(
      'Andheri staff',
      [msg({ body: 'Hi' }), msg({ id: 'f', kind: 'file', fileName: 'Plan.pdf', body: null })],
      'me',
      t,
      new Date('2026-12-24T06:00:00Z'),
    );
    expect(text).toContain('Chat: Andheri staff.');
    expect(text).toContain('Mahesh Rao: Hi');
    expect(text).toContain('Mahesh Rao: [Document: Plan.pdf]');
  });
});
