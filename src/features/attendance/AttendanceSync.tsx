import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { useSession } from '@/features/auth/SessionProvider';
import { useFeature } from '@/lib/useFeature';

import { syncQueue } from './offlineQueue';
import { attendanceKeys } from './queries';

const EVERY_MS = 60_000;

/**
 * Sends attendance sheets saved offline: when the teacher's screens open,
 * every minute, when the app comes back to the front and (web) when the
 * browser is back online. Renders nothing.
 */
export function AttendanceSync() {
  const enabled = useFeature('offlineAttendance');
  const client = useQueryClient();
  const { state } = useSession();
  const userId = state.status === 'signedIn' ? state.user.userId : null;

  useEffect(() => {
    if (!enabled || !userId) return;
    let running = false;
    const run = async () => {
      if (running) return;
      running = true;
      try {
        if (await syncQueue(userId)) {
          await client.invalidateQueries({ queryKey: attendanceKeys.all });
        }
      } catch {
        // Storage or an unexpected error: try again on the next tick.
      } finally {
        running = false;
      }
    };
    void run();
    const timer = setInterval(() => void run(), EVERY_MS);
    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') void run();
    });
    const onOnline = () => void run();
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('online', onOnline);
    }
    return () => {
      clearInterval(timer);
      appState.remove();
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('online', onOnline);
      }
    };
  }, [enabled, userId, client]);

  return null;
}
