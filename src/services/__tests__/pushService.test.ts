import type * as Notifications from 'expo-notifications';

const mockRpc = jest.fn().mockResolvedValue({ error: null });
let mockProjectId: string | undefined = 'project-1';
let mockIsDevice = true;

jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('expo-device', () => ({
  get isDevice() {
    return mockIsDevice;
  },
  deviceName: 'Pixel',
}));
jest.mock('expo-constants', () => ({
  __esModule: true,
  ExecutionEnvironment: { StoreClient: 'storeClient', Standalone: 'standalone' },
  default: {
    get expoConfig() {
      return { extra: mockProjectId ? { eas: { projectId: mockProjectId } } : {} };
    },
    executionEnvironment: 'standalone',
  },
}));
jest.mock('@/services/supabaseClient', () => ({
  supabase: { rpc: (...args: unknown[]) => mockRpc(...args) },
}));

// eslint-disable-next-line import/first
import * as push from '../pushService';

const notifications = jest.requireMock<typeof Notifications>('expo-notifications');

beforeEach(() => {
  jest.clearAllMocks();
  mockProjectId = 'project-1';
  mockIsDevice = true;
});

function response(data: Record<string, unknown>) {
  return { notification: { request: { content: { data } } } } as never;
}

describe('pushService', () => {
  it('registers this phone for the signed-in person once allowed', async () => {
    jest.mocked(notifications.getPermissionsAsync).mockResolvedValueOnce({
      granted: false,
      canAskAgain: true,
    } as never);
    jest.mocked(notifications.requestPermissionsAsync).mockResolvedValueOnce({
      granted: true,
    } as never);
    await expect(push.registerForPush()).resolves.toBe('ExponentPushToken[test]');
    expect(notifications.getExpoPushTokenAsync).toHaveBeenCalledWith({ projectId: 'project-1' });
    expect(mockRpc).toHaveBeenCalledWith('register_push_token', {
      p_token: 'ExponentPushToken[test]',
      p_platform: 'android',
      p_device: 'Pixel',
    });
    await push.unregisterPush();
    expect(mockRpc).toHaveBeenLastCalledWith('remove_push_token', {
      p_token: 'ExponentPushToken[test]',
    });
  });

  it('does nothing without an EAS project, on a simulator, or when refused', async () => {
    mockProjectId = undefined;
    await expect(push.registerForPush()).resolves.toBeNull();
    mockProjectId = 'project-1';
    mockIsDevice = false;
    await expect(push.registerForPush()).resolves.toBeNull();
    mockIsDevice = true;
    await expect(push.registerForPush()).resolves.toBeNull();
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('reads the screen and the child a notification is for', () => {
    expect(push.targetOf(response({ screen: '/student/me/fees', userId: 'u2' }))).toEqual({
      screen: '/student/me/fees',
      userId: 'u2',
    });
    expect(push.targetOf(response({ screen: 'https://evil.test' }))).toEqual({
      screen: null,
      userId: null,
    });
  });
});
