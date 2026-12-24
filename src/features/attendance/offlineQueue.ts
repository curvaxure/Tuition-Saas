import AsyncStorage from '@react-native-async-storage/async-storage';

import { toAppError, type AppErrorCode } from '@/lib/errors';
import * as attendanceApi from '@/services/attendanceApi';

// Attendance sheets saved without network (Unit 16c). Kept on the device
// per signed-in person (the query cache is cleared on every account
// switch, so TanStack's persisted paused mutations would be lost), and
// sent by syncQueue() when the network is back. A sheet sent again is
// simply saved again, so sending twice is harmless. The server refuses
// sheets more than 48 hours after the lecture; those land in `failed`
// and the Today screen says so.

export interface QueuedSheet extends attendanceApi.SheetInput {
  /** "Mathematics · 9 State Evening, Fri, 11 Dec" for messages. */
  label: string;
  savedAt: string;
}

export interface FailedSheet {
  lectureId: string;
  label: string;
  code: AppErrorCode;
}

export interface OfflineQueue {
  pending: QueuedSheet[];
  failed: FailedSheet[];
}

const EMPTY: OfflineQueue = { pending: [], failed: [] };
const storageKey = (userId: string) => `attendance-queue:${userId}`;

export async function readQueue(userId: string): Promise<OfflineQueue> {
  const raw = await AsyncStorage.getItem(storageKey(userId));
  if (!raw) return EMPTY;
  try {
    const parsed = JSON.parse(raw) as Partial<OfflineQueue>;
    return { pending: parsed.pending ?? [], failed: parsed.failed ?? [] };
  } catch {
    return EMPTY;
  }
}

async function writeQueue(userId: string, queue: OfflineQueue): Promise<void> {
  if (queue.pending.length === 0 && queue.failed.length === 0) {
    await AsyncStorage.removeItem(storageKey(userId));
  } else {
    await AsyncStorage.setItem(storageKey(userId), JSON.stringify(queue));
  }
}

// Every change reads, edits and writes the stored queue under one lock
// per person, so a sheet saved while a sync is sending is never lost.
const locks = new Map<string, Promise<unknown>>();
function withLock<T>(userId: string, work: () => Promise<T>): Promise<T> {
  const before = locks.get(userId) ?? Promise.resolve();
  const run = before.then(work, work);
  locks.set(
    userId,
    run.catch(() => undefined),
  );
  return run;
}

async function change(userId: string, edit: (queue: OfflineQueue) => OfflineQueue): Promise<void> {
  await withLock(userId, async () => writeQueue(userId, edit(await readQueue(userId))));
}

/** Keeps a sheet to send later; a newer sheet of the same lecture replaces it. */
export async function enqueue(userId: string, sheet: QueuedSheet): Promise<void> {
  await change(userId, (queue) => ({
    pending: [...queue.pending.filter((item) => item.lectureId !== sheet.lectureId), sheet],
    failed: queue.failed.filter((item) => item.lectureId !== sheet.lectureId),
  }));
}

/** Forgets a lecture's queued or failed sheet (it was saved online). */
export async function forget(userId: string, lectureId: string): Promise<void> {
  await change(userId, (queue) => ({
    pending: queue.pending.filter((item) => item.lectureId !== lectureId),
    failed: queue.failed.filter((item) => item.lectureId !== lectureId),
  }));
}

export async function dismissFailed(userId: string): Promise<void> {
  await change(userId, (queue) => ({ pending: queue.pending, failed: [] }));
}

const syncing = new Set<string>();

/**
 * Sends the queued sheets, oldest first. Stops at the first network
 * error (still offline); a sheet the server refuses moves to `failed`.
 * Only the sheet that was sent leaves the queue: a newer sheet of the
 * same lecture saved meanwhile stays to be sent next. One sync at a time
 * per person. Returns true when something changed.
 */
export async function syncQueue(userId: string): Promise<boolean> {
  if (syncing.has(userId)) return false;
  syncing.add(userId);
  try {
    let changed = false;
    for (;;) {
      const sheet = (await readQueue(userId)).pending[0];
      if (!sheet) return changed;
      let refused: AppErrorCode | null = null;
      try {
        await attendanceApi.saveSheet({
          lectureId: sheet.lectureId,
          absent: sheet.absent,
          late: sheet.late,
        });
      } catch (error) {
        const { code } = toAppError(error);
        if (code === 'network') return changed;
        refused = code;
      }
      const same = (item: QueuedSheet) =>
        item.lectureId === sheet.lectureId && item.savedAt === sheet.savedAt;
      await change(userId, (queue) => {
        const stillQueued = queue.pending.some(same);
        return {
          pending: queue.pending.filter((item) => !same(item)),
          failed:
            refused && stillQueued
              ? [...queue.failed, { lectureId: sheet.lectureId, label: sheet.label, code: refused }]
              : queue.failed,
        };
      });
      changed = true;
    }
  } finally {
    syncing.delete(userId);
  }
}
