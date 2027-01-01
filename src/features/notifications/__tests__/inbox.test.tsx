import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import { formatMoment } from '@/lib/dates';
import { screenFrom, type InboxItem, type InboxPage } from '@/services/notificationsApi';

import { SettingsScreen } from '../../settings/SettingsScreen';
import { NotificationsScreen } from '../NotificationsScreen';

const mockList = jest.fn<Promise<InboxPage>, [string | null]>();
const mockCount = jest.fn<Promise<number>, []>();
const mockMarkRead = jest.fn<Promise<void>, [string]>();
const mockMarkAll = jest.fn<Promise<void>, []>();
const mockSettings = jest.fn<Promise<{ muteAnnouncements: boolean }>, []>();
const mockSetMute = jest.fn<Promise<void>, [string, boolean]>();

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  usePathname: () => '/notifications',
}));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: {
      status: 'signedIn',
      user: { userId: 'u1', profile: { fullName: 'Riya Shah', role: 'teacher' } },
    },
    signOut: jest.fn(),
  }),
}));
jest.mock('@/services/notificationsApi', () => ({
  ...jest.requireActual('@/services/notificationsApi'),
  listNotifications: (before: string | null) => mockList(before),
  countUnread: () => mockCount(),
  markRead: (id: string) => mockMarkRead(id),
  markAllRead: () => mockMarkAll(),
  getNotificationSettings: () => mockSettings(),
  setMuteAnnouncements: (user: string, mute: boolean) => mockSetMute(user, mute),
}));

function item(id: string, extra: Partial<InboxItem> = {}): InboxItem {
  return {
    id,
    kind: 'announcement',
    title: `Title ${id}`,
    body: `Body ${id}`,
    screen: null,
    readAt: null,
    createdAt: '2026-12-11T05:00:00Z',
    ...extra,
  };
}

function wrap(ui: ReactElement) {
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

beforeEach(() => {
  jest.clearAllMocks();
  mockCount.mockResolvedValue(1);
  mockMarkRead.mockResolvedValue(undefined);
  mockMarkAll.mockResolvedValue(undefined);
  mockSetMute.mockResolvedValue(undefined);
});

describe('screenFrom', () => {
  it('keeps paths inside the app and drops anything else', () => {
    expect(screenFrom({ screen: '/student/timetable' })).toBe('/student/timetable');
    expect(screenFrom({ screen: 'https://example.com' })).toBeNull();
    expect(screenFrom({ screen: '//example.com/x' })).toBeNull();
    expect(screenFrom({ screen: '/\\example.com' })).toBeNull();
    expect(screenFrom({ screen: 42 })).toBeNull();
    expect(screenFrom(['/student'])).toBeNull();
    expect(screenFrom(null)).toBeNull();
  });
});

describe('formatMoment', () => {
  const now = new Date('2026-12-11T18:00:00+05:30');
  it('shows only the time today, the day this year, the year before that', () => {
    expect(formatMoment('2026-12-11T10:42:00+05:30', now)).toMatch(/^10:42\s?am$/i);
    expect(formatMoment('2026-12-09T10:42:00+05:30', now)).toMatch(/^9 Dec, 10:42\s?am$/i);
    expect(formatMoment('2025-12-09T10:42:00+05:30', now)).toBe('9 Dec 2025');
  });

  it('uses IST whatever the device zone (R3L-5)', () => {
    // 21:13 UTC on 30 Dec is 2:43 am on 31 Dec in IST.
    const late = new Date('2026-12-31T06:00:00+05:30');
    expect(formatMoment('2026-12-30T21:13:00Z', late)).toMatch(/^2:43\s?am$/i);
    expect(formatMoment('2026-12-30T21:13:00Z', new Date('2027-01-02T10:00:00+05:30'))).toBe(
      '31 Dec 2026',
    );
  });
});

describe('NotificationsScreen', () => {
  it('marks a notification read and opens its screen', async () => {
    mockList.mockResolvedValue({
      items: [item('a', { screen: '/teacher' }), item('b', { readAt: '2026-12-11T06:00:00Z' })],
      nextBefore: null,
    });
    await wrap(<NotificationsScreen />);
    const unread = await screen.findByRole('button', { name: /^Unread\. Title a\. Body a/ });
    expect(screen.getByRole('button', { name: /^Title b\. Body b/ })).toBeTruthy();
    await fireEvent.press(unread);
    await waitFor(() => expect(mockMarkRead).toHaveBeenCalledWith('a'));
    expect(router.push).toHaveBeenCalledWith('/teacher');
  });

  it('does not mark a read one again, nor open anything without a screen', async () => {
    mockList.mockResolvedValue({
      items: [item('b', { readAt: '2026-12-11T06:00:00Z' })],
      nextBefore: null,
    });
    mockCount.mockResolvedValue(0);
    await wrap(<NotificationsScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: /^Title b/ }));
    expect(mockMarkRead).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Mark all read' })).toBeNull();
  });

  it('marks everything read', async () => {
    mockList.mockResolvedValue({ items: [item('a')], nextBefore: null });
    await wrap(<NotificationsScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Mark all read' }));
    await waitFor(() => expect(mockMarkAll).toHaveBeenCalled());
  });

  it('loads older notifications on request', async () => {
    mockList.mockImplementation((before) =>
      Promise.resolve(
        before === null
          ? { items: [item('a')], nextBefore: '2026-12-11T05:00:00Z' }
          : { items: [item('old', { createdAt: '2026-12-01T05:00:00Z' })], nextBefore: null },
      ),
    );
    await wrap(<NotificationsScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Show older' }));
    expect(await screen.findByText('Title old')).toBeTruthy();
    expect(mockList).toHaveBeenLastCalledWith('2026-12-11T05:00:00Z');
    expect(screen.queryByRole('button', { name: 'Show older' })).toBeNull();
  });

  it('says when there is nothing yet', async () => {
    mockList.mockResolvedValue({ items: [], nextBefore: null });
    mockCount.mockResolvedValue(0);
    await wrap(<NotificationsScreen />);
    expect(await screen.findByText(/No notifications yet/)).toBeTruthy();
  });

  it('shows the unread count under the title (phones: no bell, canvas X-Notifications)', async () => {
    mockList.mockResolvedValue({ items: [item('a')], nextBefore: null });
    mockCount.mockResolvedValue(3);
    await wrap(<NotificationsScreen />);
    expect(await screen.findByText('3 unread')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Notifications, 3 unread' })).toBeNull();
  });
});

describe('Settings: announcements', () => {
  it('mutes announcements when switched off', async () => {
    mockSettings.mockResolvedValue({ muteAnnouncements: false });
    await wrap(<SettingsScreen />);
    const toggle = await screen.findByRole('switch', { name: 'Announcements by push and email' });
    expect(toggle).toBeChecked();
    await fireEvent.press(toggle);
    await waitFor(() => expect(mockSetMute).toHaveBeenCalledWith('u1', true));
    await waitFor(() =>
      expect(
        screen.getByRole('switch', { name: 'Announcements by push and email' }),
      ).not.toBeChecked(),
    );
  });
});
