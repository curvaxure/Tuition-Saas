import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useMutation } from '@/lib/useMutation';
import { toAppError } from '@/lib/errors';
import * as attendanceApi from '@/services/attendanceApi';

import { dismissFailed, enqueue, forget, readQueue } from './offlineQueue';

export const attendanceKeys = {
  all: ['attendance'] as const,
  sheet: (lectureId: string) => [...attendanceKeys.all, 'sheet', lectureId] as const,
  board: (day: string, filter: attendanceApi.BoardFilter) =>
    [...attendanceKeys.all, 'board', day, filter] as const,
  student: (studentId: string, from: string, to: string) =>
    [...attendanceKeys.all, 'student', studentId, from, to] as const,
  queue: (userId: string) => [...attendanceKeys.all, 'queue', userId] as const,
};

export function useSheet(lectureId: string) {
  return useQuery({
    queryKey: attendanceKeys.sheet(lectureId),
    queryFn: () => attendanceApi.getSheet(lectureId),
  });
}

export type SaveResult = 'sent' | 'queued';

export interface SheetToSave extends attendanceApi.SheetInput {
  /** For messages about a sheet sent later, e.g. "Mathematics · 9A, Fri, 11 Dec". */
  label: string;
}

/**
 * Saves a sheet. With offline attendance on, a sheet that cannot reach
 * the server is kept on the phone and sent later ('queued').
 */
export function useSaveSheet(userId: string, offline: boolean) {
  const client = useQueryClient();
  return useMutation({
    // Run even when the device says it is offline: the save itself
    // decides to keep the sheet on the phone (React Query would pause it).
    networkMode: 'always',
    mutationFn: async (sheet: SheetToSave): Promise<SaveResult> => {
      const input = { lectureId: sheet.lectureId, absent: sheet.absent, late: sheet.late };
      try {
        await attendanceApi.saveSheet(input);
      } catch (error) {
        if (!offline || toAppError(error).code !== 'network') throw error;
        await enqueue(userId, { ...sheet, savedAt: new Date().toISOString() });
        return 'queued';
      }
      if (offline) await forget(userId, sheet.lectureId).catch(() => undefined);
      return 'sent';
    },
    onSuccess: () => client.invalidateQueries({ queryKey: attendanceKeys.all }),
  });
}

/** Sheets kept on this phone: waiting to send, or refused when sent. */
export function useOfflineQueue(userId: string, enabled: boolean) {
  return useQuery({
    queryKey: attendanceKeys.queue(userId),
    queryFn: () => readQueue(userId),
    enabled: enabled && userId !== '',
  });
}

export function useDismissFailed(userId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => dismissFailed(userId),
    onSuccess: () => client.invalidateQueries({ queryKey: attendanceKeys.queue(userId) }),
  });
}

/** A day's lectures with counts; refreshed every minute (the Admin board). */
export function useBoard(day: string, filter: attendanceApi.BoardFilter, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.board(day, filter),
    queryFn: () => attendanceApi.getBoard(day, filter),
    refetchInterval: 60_000,
    enabled,
  });
}

export function useStudentAttendance(studentId: string, from: string, to: string) {
  return useQuery({
    queryKey: attendanceKeys.student(studentId, from, to),
    queryFn: () => attendanceApi.listStudentAttendance(studentId, from, to),
    enabled: studentId !== '',
  });
}
