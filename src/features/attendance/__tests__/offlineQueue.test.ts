import AsyncStorage from '@react-native-async-storage/async-storage';

import { AppError } from '@/lib/errors';

import { dismissFailed, enqueue, forget, readQueue, syncQueue } from '../offlineQueue';

const mockSave = jest.fn();

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/attendanceApi', () => ({
  saveSheet: (...args: unknown[]) => mockSave(...args),
}));

const sheet = (lectureId: string, absent: string[] = []) => ({
  lectureId,
  absent,
  late: [],
  label: `Maths ${lectureId}`,
  savedAt: '2026-12-11T10:00:00Z',
});

describe('offline attendance queue', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    mockSave.mockReset();
  });

  it('keeps one sheet per lecture, the newest', async () => {
    await enqueue('t1', sheet('l1', ['a']));
    await enqueue('t1', sheet('l2'));
    await enqueue('t1', sheet('l1', ['b']));
    const queue = await readQueue('t1');
    expect(queue.pending.map((item) => [item.lectureId, item.absent])).toEqual([
      ['l2', []],
      ['l1', ['b']],
    ]);
  });

  it('is kept per person', async () => {
    await enqueue('t1', sheet('l1'));
    expect((await readQueue('t2')).pending).toEqual([]);
  });

  it('sends queued sheets and empties the queue', async () => {
    mockSave.mockResolvedValue(2);
    await enqueue('t1', sheet('l1', ['a']));
    await enqueue('t1', sheet('l2'));
    expect(await syncQueue('t1')).toBe(true);
    expect(mockSave).toHaveBeenCalledWith({ lectureId: 'l1', absent: ['a'], late: [] });
    expect(mockSave).toHaveBeenCalledTimes(2);
    expect(await readQueue('t1')).toEqual({ pending: [], failed: [] });
  });

  it('stops while still offline and keeps the sheets', async () => {
    mockSave.mockRejectedValue(new AppError('network'));
    await enqueue('t1', sheet('l1'));
    await enqueue('t1', sheet('l2'));
    expect(await syncQueue('t1')).toBe(false);
    expect(mockSave).toHaveBeenCalledTimes(1);
    expect((await readQueue('t1')).pending).toHaveLength(2);
  });

  it('moves a sheet the server refuses to failed, and goes on', async () => {
    mockSave.mockRejectedValueOnce(new AppError('attendance_closed')).mockResolvedValueOnce(2);
    await enqueue('t1', sheet('l1'));
    await enqueue('t1', sheet('l2'));
    await syncQueue('t1');
    expect(await readQueue('t1')).toEqual({
      pending: [],
      failed: [{ lectureId: 'l1', label: 'Maths l1', code: 'attendance_closed' }],
    });
    await dismissFailed('t1');
    expect(await readQueue('t1')).toEqual({ pending: [], failed: [] });
  });

  it('keeps a sheet saved while a sync is sending', async () => {
    await enqueue('t1', sheet('l1'));
    let release: () => void = () => undefined;
    mockSave.mockImplementationOnce(() => new Promise<void>((resolve) => (release = resolve)));
    const syncing = syncQueue('t1');
    await new Promise((resolve) => setTimeout(resolve, 0));
    await enqueue('t1', sheet('l2'));
    release();
    mockSave.mockResolvedValue(undefined);
    await syncing;
    expect(mockSave).toHaveBeenCalledTimes(2);
    expect((await readQueue('t1')).pending).toEqual([]);
  });

  it('sends a newer sheet of the same lecture saved during the sync', async () => {
    await enqueue('t1', sheet('l1', ['a']));
    let release: () => void = () => undefined;
    mockSave.mockImplementationOnce(() => new Promise<void>((resolve) => (release = resolve)));
    const syncing = syncQueue('t1');
    await new Promise((resolve) => setTimeout(resolve, 0));
    await enqueue('t1', { ...sheet('l1', ['b']), savedAt: '2026-12-11T10:05:00Z' });
    expect(await syncQueue('t1')).toBe(false);
    release();
    mockSave.mockResolvedValue(undefined);
    await syncing;
    expect(mockSave).toHaveBeenLastCalledWith({ lectureId: 'l1', absent: ['b'], late: [] });
    expect((await readQueue('t1')).pending).toEqual([]);
  });

  it('forgets a lecture saved online', async () => {
    await enqueue('t1', sheet('l1'));
    await forget('t1', 'l1');
    expect((await readQueue('t1')).pending).toEqual([]);
  });
});
