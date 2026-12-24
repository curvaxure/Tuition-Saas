// Push notifications on phones (Unit 12d). The server already sends
// through Expo (dispatch-notifications); this registers the device and
// reads what a tapped notification points at. Needs the client's EAS
// project id (clients/<id>/config.ts easProjectId) and a development or
// store build: Expo Go on Android cannot receive remote push. On the web
// nothing is registered (Web Push comes later).
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { toAppError } from '@/lib/errors';

import { supabase } from './supabaseClient';

/** The EAS project id from app.config.ts, or null before the owner has one. */
export function pushProjectId(): string | null {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: unknown } } | undefined;
  const id = extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  return typeof id === 'string' && id.length > 0 ? id : null;
}

export function canUsePush(): boolean {
  if (Platform.OS === 'web' || !Device.isDevice || pushProjectId() === null) return false;
  const expoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
  return !(expoGo && Platform.OS === 'android');
}

/** Notifications that arrive while the app is open show as a banner. */
export function showWhileOpen(): void {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: () =>
      Promise.resolve({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
  });
}

let registered: string | null = null;

/**
 * Asks once for permission, then saves this device's token for the
 * signed-in person (siblings on one phone each get a row). Null when push
 * is not possible here or permission was refused.
 */
export async function registerForPush(): Promise<string | null> {
  const projectId = pushProjectId();
  if (!canUsePush() || projectId === null) return null;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Notifications',
      importance: AndroidImportance.HIGH,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  let granted = current.granted;
  if (!granted && current.canAskAgain) {
    granted = (await Notifications.requestPermissionsAsync()).granted;
  }
  if (!granted) return null;
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  const { error } = await supabase.rpc('register_push_token', {
    p_token: token,
    p_platform: Platform.OS,
    p_device: Device.deviceName ?? undefined,
  });
  if (error) throw toAppError(error);
  registered = token;
  return token;
}

/** Signing out: no more push for this person on this device. */
export async function unregisterPush(): Promise<void> {
  if (!registered) return;
  const token = registered;
  registered = null;
  await supabase.rpc('remove_push_token', { p_token: token });
}

/** Where a tapped notification points: the screen, and whose it is (siblings). */
export interface PushTarget {
  screen: string | null;
  userId: string | null;
}

export function targetOf(response: Notifications.NotificationResponse): PushTarget {
  const data = response.notification.request.content.data as Record<string, unknown> | undefined;
  const screen =
    typeof data?.screen === 'string' && data.screen.startsWith('/') ? data.screen : null;
  const userId = typeof data?.userId === 'string' ? data.userId : null;
  return { screen, userId };
}

export function onPushTapped(listener: (target: PushTarget) => void): () => void {
  if (Platform.OS === 'web') return () => undefined;
  const subscription = Notifications.addNotificationResponseReceivedListener((response) =>
    listener(targetOf(response)),
  );
  return () => subscription.remove();
}

/** The notification that opened the app from closed, if any. */
export async function launchTarget(): Promise<PushTarget | null> {
  if (Platform.OS === 'web') return null;
  const response = await Notifications.getLastNotificationResponseAsync();
  return response ? targetOf(response) : null;
}
