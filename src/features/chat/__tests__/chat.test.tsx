import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import type {
  ChatAbilities,
  ChatConversation,
  ChatListRow,
  ChatMessage,
  ChatPerson,
  GroupRequest,
} from '@/services/chatApi';

import { ChatInfoScreen } from '../ChatInfoScreen';
import { ChatListPane } from '../ChatListPane';
import { ConversationView } from '../ConversationView';
import { NewGroupScreen } from '../NewGroupScreen';

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
jest.mock('expo-router', () => ({
  get router() {
    return mockRouter;
  },
  useLocalSearchParams: () => ({ id: 'c1' }),
}));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/openFile', () => ({ openFile: jest.fn() }));
jest.mock('@/services/textExport', () => ({ shareText: jest.fn().mockResolvedValue(undefined) }));
jest.mock('@/lib/clientConfig', () => ({ isFeatureEnabled: () => true }));

const mockApi = {
  fetchChatList: jest.fn<Promise<ChatListRow[]>, []>(),
  fetchChatUnread: jest.fn().mockResolvedValue(0),
  fetchChatAbilities: jest.fn<Promise<ChatAbilities>, []>(),
  fetchGroupRequests: jest.fn<Promise<GroupRequest[]>, []>(),
  fetchChatPeople: jest.fn<Promise<ChatPerson[]>, [string]>(),
  fetchConversation: jest.fn<Promise<ChatConversation>, [string]>(),
  fetchMessages: jest.fn<Promise<ChatMessage[]>, [string, unknown]>(),
  fetchMembers: jest.fn().mockResolvedValue([]),
  fetchCommonGroups: jest.fn().mockResolvedValue([]),
  openDirectChat: jest.fn().mockResolvedValue('c9'),
  sendMessage: jest.fn().mockResolvedValue('m9'),
  markRead: jest.fn().mockResolvedValue(undefined),
  setChatFlags: jest.fn().mockResolvedValue(undefined),
  clearChat: jest.fn().mockResolvedValue(undefined),
  deleteChat: jest.fn().mockResolvedValue(undefined),
  setBlocked: jest.fn().mockResolvedValue(undefined),
  leaveGroup: jest.fn().mockResolvedValue(undefined),
  reportChat: jest.fn().mockResolvedValue(undefined),
  decideGroup: jest.fn().mockResolvedValue(undefined),
  addMembers: jest.fn().mockResolvedValue(undefined),
  removeMember: jest.fn().mockResolvedValue(undefined),
  renameGroup: jest.fn().mockResolvedValue(undefined),
  createGroup: jest.fn().mockResolvedValue({ id: 'g9', status: 'pending' }),
};
// Each call goes to mockApi at call time (the factory runs before mockApi exists).
jest.mock(
  '@/services/chatApi',
  () =>
    new Proxy(
      {},
      {
        get:
          (_target, name: string) =>
          (...args: unknown[]) =>
            (mockApi as unknown as Record<string, (...a: unknown[]) => unknown>)[name]?.(...args),
      },
    ),
);

async function wrap(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
}

const listRow = (over: Partial<ChatListRow> = {}): ChatListRow => ({
  id: 'c1',
  kind: 'direct',
  title: 'Priya Kulkarni',
  otherId: 'u2',
  otherRole: 'admin',
  otherAvatarFileId: null,
  memberCount: 2,
  last: {
    kind: 'text',
    body: 'Thanks!',
    event: null,
    senderId: 'u2',
    senderName: 'Priya Kulkarni',
    targetName: null,
    fileName: null,
  },
  lastAt: new Date().toISOString(),
  unread: 2,
  isPinned: false,
  isFavourite: false,
  isMuted: false,
  hasLeft: false,
  hasBlocked: false,
  ...over,
});

const conv = (over: Partial<ChatConversation> = {}): ChatConversation => ({
  id: 'c1',
  kind: 'direct',
  status: 'active',
  title: 'Priya Kulkarni',
  otherId: 'u2',
  otherRole: 'admin',
  otherDetail: 'Andheri',
  otherAvatarFileId: null,
  memberNames: [null, 'Priya'],
  memberCount: 2,
  createdBy: 'u2',
  createdByName: 'Priya Kulkarni',
  createdAt: '2026-12-24T05:00:00Z',
  isAdmin: false,
  isPinned: false,
  isFavourite: false,
  isMuted: false,
  hasLeft: false,
  hasBlocked: false,
  blockedMe: false,
  canSend: true,
  ...over,
});

const message = (over: Partial<ChatMessage> = {}): ChatMessage => ({
  id: 'm1',
  kind: 'text',
  senderId: 'u2',
  senderName: 'Priya Kulkarni',
  senderRole: 'admin',
  body: 'Can you take Saturday?',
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

beforeEach(() => {
  jest.clearAllMocks();
  mockApi.fetchChatUnread.mockResolvedValue(0);
  mockApi.fetchMembers.mockResolvedValue([]);
  mockApi.fetchCommonGroups.mockResolvedValue([]);
  mockApi.openDirectChat.mockResolvedValue('c9');
  mockApi.sendMessage.mockResolvedValue('m9');
  for (const name of [
    'markRead',
    'setChatFlags',
    'clearChat',
    'deleteChat',
    'setBlocked',
    'leaveGroup',
    'reportChat',
    'decideGroup',
    'addMembers',
    'removeMember',
    'renameGroup',
  ] as const) {
    mockApi[name].mockResolvedValue(undefined);
  }
  mockApi.createGroup.mockResolvedValue({ id: 'g9', status: 'pending' });
  mockApi.fetchChatAbilities.mockResolvedValue({
    canCreateGroup: true,
    groupNeedsApproval: false,
    canApprove: true,
  });
  mockApi.fetchGroupRequests.mockResolvedValue([]);
  mockApi.fetchChatPeople.mockResolvedValue([]);
});

describe('chat list', () => {
  it('shows chats with unread counts, filters and search', async () => {
    mockApi.fetchChatList.mockResolvedValue([
      listRow(),
      listRow({
        id: 'c2',
        kind: 'group',
        title: 'Andheri staff',
        otherRole: null,
        unread: 0,
        isFavourite: true,
      }),
    ]);
    await wrap(<ChatListPane meId="me" onOpen={jest.fn()} />);
    expect(await screen.findByText('Priya Kulkarni')).toBeTruthy();
    expect(screen.getByText('Unread 1')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();

    await fireEvent.press(screen.getByText('Groups'));
    expect(screen.queryByText('Priya Kulkarni')).toBeNull();
    expect(screen.getByText('Andheri staff')).toBeTruthy();

    await fireEvent.press(screen.getByText('All'));
    await fireEvent.changeText(screen.getByLabelText('Search chats'), 'zzz');
    expect(screen.getByText('No chats match “zzz”.')).toBeTruthy();
  });

  it('lists people to message with a locked SuperAdmin for students', async () => {
    mockApi.fetchChatList.mockResolvedValue([]);
    mockApi.fetchChatPeople.mockResolvedValue([
      {
        userId: 'h',
        fullName: 'Anand Joshi',
        role: 'super_admin',
        detail: null,
        avatarFileId: null,
        allowed: false,
      },
      {
        userId: 't',
        fullName: 'Mahesh Rao',
        role: 'teacher',
        detail: 'Andheri',
        avatarFileId: null,
        allowed: true,
      },
    ]);
    const onOpen = jest.fn();
    await wrap(<ChatListPane meId="me" onOpen={onOpen} />);
    await fireEvent.press(await screen.findByText('New chat'));
    expect(await screen.findByText('Students can’t message a SuperAdmin')).toBeTruthy();
    await fireEvent.press(screen.getByText('Mahesh Rao'));
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith('c9'));
    expect(mockApi.openDirectChat).toHaveBeenCalledWith('t');
  });

  it('lets an approver approve a teacher’s group', async () => {
    mockApi.fetchChatList.mockResolvedValue([]);
    mockApi.fetchGroupRequests.mockResolvedValue([
      {
        id: 'r1',
        name: 'Algebra extra class',
        status: 'pending',
        createdBy: 't',
        creatorName: 'Mahesh Rao',
        createdAt: new Date().toISOString(),
        decidedByName: null,
        decidedAt: null,
        memberCount: 3,
        members: [
          { name: 'Mahesh Rao', role: 'teacher' },
          { name: 'Aarav Shah', role: 'student' },
          { name: 'Diya Patel', role: 'student' },
        ],
        mine: false,
        canDecide: true,
      },
    ]);
    await wrap(<ChatListPane meId="me" onOpen={jest.fn()} />);
    await fireEvent.press(await screen.findByText('1 group request'));
    expect(screen.getByText('3 members: 1 Teacher, 2 Students')).toBeTruthy();
    await fireEvent.press(screen.getByText('Approve'));
    await waitFor(() => expect(mockApi.decideGroup).toHaveBeenCalledWith('r1', true));
  });
});

describe('conversation', () => {
  it('shows every kind of message with ticks and sends text', async () => {
    mockApi.fetchConversation.mockResolvedValue(conv());
    mockApi.fetchMessages.mockResolvedValue([
      message({
        id: 'm4',
        kind: 'link',
        body: 'Notes',
        linkUrl: 'https://demo.in/notes',
        mine: true,
        readByAll: true,
      }),
      message({
        id: 'm3',
        kind: 'file',
        fileId: 'f1',
        fileName: 'Plan.pdf',
        fileSize: 180 * 1024,
        body: null,
      }),
      message({ id: 'm2', body: 'Yes, 4 to 5 PM works.', mine: true, readByAll: false }),
      message(),
    ]);
    await wrap(<ConversationView id="c1" meId="me" meName="Mahesh Rao" onBack={jest.fn()} />);
    expect(await screen.findByText('Can you take Saturday?')).toBeTruthy();
    expect(screen.getByText('Plan.pdf')).toBeTruthy();
    expect(screen.getByText('180 KB')).toBeTruthy();
    expect(screen.getByText('demo.in/notes')).toBeTruthy();
    expect(screen.getByLabelText('Read')).toBeTruthy();
    expect(screen.getByLabelText('Sent')).toBeTruthy();
    await waitFor(() => expect(mockApi.markRead).toHaveBeenCalledWith('c1'));

    await fireEvent.changeText(screen.getByLabelText('Message'), 'See you then');
    await fireEvent.press(screen.getByLabelText('Send'));
    await waitFor(() =>
      expect(mockApi.sendMessage).toHaveBeenCalledWith(
        'c1',
        { kind: 'text', body: 'See you then' },
        expect.any(String),
      ),
    );
  });

  it('sends a message again, once, when the connection comes back', async () => {
    mockApi.fetchConversation.mockResolvedValue(conv());
    mockApi.fetchMessages.mockResolvedValue([message()]);
    mockApi.sendMessage
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce('m9');
    await wrap(<ConversationView id="c1" meId="me" meName="Mahesh Rao" onBack={jest.fn()} />);
    expect(await screen.findByText('Can you take Saturday?')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Message'), 'Sent offline');
    await fireEvent.press(screen.getByLabelText('Send'));
    expect(await screen.findByText('Not sent. Tap to try again.')).toBeTruthy();

    // Back online: the same client id goes again, and the server's copy replaces it.
    mockApi.fetchMessages.mockResolvedValue([
      message({ id: 'm9', body: 'Sent offline', mine: true }),
      message(),
    ]);
    try {
      onlineManager.setOnline(false);
      onlineManager.setOnline(true);
      await waitFor(() => expect(mockApi.sendMessage).toHaveBeenCalledTimes(2));
      const [first, second] = mockApi.sendMessage.mock.calls;
      expect(second?.[2]).toBe(first?.[2]);
      await waitFor(() => expect(screen.queryByText('Not sent. Tap to try again.')).toBeNull());
      expect(screen.queryByText('Sending')).toBeNull();
      expect(screen.getAllByText('Sent offline')).toHaveLength(1);
    } finally {
      onlineManager.setOnline(true);
    }
  });

  it('leaves a message refused by the server for a tap, not the network', async () => {
    mockApi.fetchConversation.mockResolvedValue(conv());
    mockApi.fetchMessages.mockResolvedValue([message()]);
    mockApi.sendMessage.mockRejectedValueOnce({ code: '42501', message: 'not allowed' });
    await wrap(<ConversationView id="c1" meId="me" meName="Mahesh Rao" onBack={jest.fn()} />);
    expect(await screen.findByText('Can you take Saturday?')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Message'), 'Hello');
    await fireEvent.press(screen.getByLabelText('Send'));
    expect(await screen.findByText('Not sent. Tap to try again.')).toBeTruthy();
    onlineManager.setOnline(false);
    onlineManager.setOnline(true);
    expect(mockApi.sendMessage).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByText('Not sent. Tap to try again.'));
    await waitFor(() => expect(mockApi.sendMessage).toHaveBeenCalledTimes(2));
  });

  it('shows why a blocked chat cannot send, with Unblock', async () => {
    mockApi.fetchConversation.mockResolvedValue(conv({ canSend: false, hasBlocked: true }));
    mockApi.fetchMessages.mockResolvedValue([]);
    await wrap(<ConversationView id="c1" meId="me" meName="Mahesh Rao" />);
    expect(await screen.findByText('You blocked Priya Kulkarni.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Unblock'));
    await waitFor(() => expect(mockApi.setBlocked).toHaveBeenCalledWith('c1', false));
  });

  it('asks before clearing from the menu', async () => {
    mockApi.fetchConversation.mockResolvedValue(conv());
    mockApi.fetchMessages.mockResolvedValue([message()]);
    await wrap(<ConversationView id="c1" meId="me" meName="Mahesh Rao" />);
    await fireEvent.press(await screen.findByLabelText('More options'));
    await fireEvent.press(screen.getByText('Clear chat'));
    expect(screen.getByText('Clear this chat?')).toBeTruthy();
    await fireEvent.press(screen.getAllByText('Clear chat').at(-1)!);
    await waitFor(() => expect(mockApi.clearChat).toHaveBeenCalledWith('c1'));
  });
});

describe('new group', () => {
  it('tells a teacher an admin approves the group, then sends it', async () => {
    mockApi.fetchChatAbilities.mockResolvedValue({
      canCreateGroup: true,
      groupNeedsApproval: true,
      canApprove: false,
    });
    mockApi.fetchChatPeople.mockResolvedValue([
      {
        userId: 's1',
        fullName: 'Aarav Shah',
        role: 'student',
        detail: '9A · Andheri',
        avatarFileId: null,
        allowed: true,
      },
    ]);
    await wrap(<NewGroupScreen meRole="teacher" meName="Mahesh Rao" homeHref="/teacher/chat" />);
    expect(await screen.findByText('An admin approves your group before it opens.')).toBeTruthy();
    await fireEvent.press(await screen.findByText('Aarav Shah'));
    expect(screen.getByText('1 member selected')).toBeTruthy();
    await fireEvent.press(screen.getByText('Next'));
    await fireEvent.changeText(screen.getByLabelText('Group name'), 'Physics revision');
    expect(screen.getByText('An admin approves this group first')).toBeTruthy();
    await fireEvent.press(screen.getByText('Send for approval'));
    await waitFor(() =>
      expect(mockApi.createGroup).toHaveBeenCalledWith('Physics revision', ['s1']),
    );
    expect(mockRouter.replace).toHaveBeenCalledWith('/teacher/chat');
  });
});

describe('chat info', () => {
  it('switches favourite and lists group members with admins', async () => {
    mockApi.fetchConversation.mockResolvedValue(
      conv({
        kind: 'group',
        title: 'Andheri staff',
        otherRole: null,
        memberCount: 2,
        isAdmin: true,
        createdBy: 'me',
      }),
    );
    mockApi.fetchMessages.mockResolvedValue([]);
    mockApi.fetchMembers.mockResolvedValue([
      {
        userId: 'me',
        fullName: 'Priya Kulkarni',
        role: 'admin',
        detail: null,
        avatarFileId: null,
        isAdmin: true,
        isMe: true,
      },
      {
        userId: 'u3',
        fullName: 'Lakshmi Iyer',
        role: 'teacher',
        detail: null,
        avatarFileId: null,
        isAdmin: false,
        isMe: false,
      },
    ]);
    await wrap(<ChatInfoScreen id="c1" meId="me" homeHref="/staff/chat" />);
    expect(await screen.findByText('Group · 2 members · created by you')).toBeTruthy();
    expect(await screen.findByText('Lakshmi Iyer')).toBeTruthy();
    expect(screen.getByText('Group admin')).toBeTruthy();
    expect(screen.getByText('Add members')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Add to favourites'));
    await waitFor(() =>
      expect(mockApi.setChatFlags).toHaveBeenCalledWith(
        'c1',
        expect.objectContaining({ favourite: true }),
      ),
    );
  });
});
