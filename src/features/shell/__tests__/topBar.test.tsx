import { fireEvent, render, screen } from '@testing-library/react-native';

import { TopBar } from '../TopBar';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockPath = { value: '/staff' };

jest.mock('expo-router', () => ({
  router: {
    push: (to: unknown) => mockPush(to),
    replace: (to: unknown) => mockReplace(to),
    back: jest.fn(),
    canGoBack: () => true,
  },
  usePathname: () => mockPath.value,
}));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/features/notifications/queries', () => ({
  useUnreadCount: () => ({ data: 0 }),
}));
jest.mock('@/components/files/PersonAvatar', () => ({ PersonAvatar: () => null }));
jest.mock('@/features/profile/queries', () => ({
  useMyDetails: () => ({ data: undefined }),
}));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: {
      status: 'signedIn',
      user: { userId: 'u1', profile: { id: 'u1', role: 'admin', fullName: 'Priya Kulkarni' } },
    },
    signOut: jest.fn(),
  }),
}));
jest.mock('@/components/ui/Toast', () => ({ useToast: () => ({ show: jest.fn() }) }));

beforeEach(() => jest.clearAllMocks());

test('the bell opens the inbox once from an app screen', async () => {
  mockPath.value = '/staff';
  await render(<TopBar title="Dashboard" />);
  await fireEvent.press(screen.getByLabelText('Notifications'));
  expect(mockPush).toHaveBeenCalledWith('/notifications');
});

test('pressing the bell on the inbox does not stack another inbox', async () => {
  mockPath.value = '/notifications';
  await render(<TopBar title="Notifications" />);
  await fireEvent.press(screen.getByLabelText('Notifications'));
  await fireEvent.press(screen.getByLabelText('Notifications'));
  expect(mockPush).not.toHaveBeenCalled();
  expect(mockReplace).not.toHaveBeenCalled();
});

test('from Settings the bell replaces the page, so Back returns to the app', async () => {
  mockPath.value = '/settings';
  await render(<TopBar title="Settings" />);
  await fireEvent.press(screen.getByLabelText('Notifications'));
  expect(mockReplace).toHaveBeenCalledWith('/notifications');
  expect(mockPush).not.toHaveBeenCalled();
});
