import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import * as timetableApi from '@/services/timetableApi';

export const timetableKeys = {
  all: ['timetable'] as const,
  assignments: (batchId: string) => [...timetableKeys.all, 'assignments', batchId] as const,
  lectures: (from: string, to: string, filter: timetableApi.TimetableFilter) =>
    [...timetableKeys.all, 'lectures', from, to, filter] as const,
  series: (id: string) => [...timetableKeys.all, 'series', id] as const,
  lecture: (id: string) => [...timetableKeys.all, 'lecture', id] as const,
};

function useRefreshTimetable() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: timetableKeys.all });
}

export function useAssignments(batchId: string | null) {
  return useQuery({
    queryKey: timetableKeys.assignments(batchId ?? ''),
    queryFn: () => timetableApi.listAssignments(batchId ?? ''),
    enabled: batchId !== null,
  });
}

export function useSaveAssignment() {
  const refresh = useRefreshTimetable();
  return useMutation({
    mutationFn: ({ id, input }: { id: string | null; input: timetableApi.AssignmentInput }) =>
      timetableApi.saveAssignment(id, input),
    onSuccess: refresh,
  });
}

export function useRemoveAssignment() {
  const refresh = useRefreshTimetable();
  return useMutation({ mutationFn: timetableApi.removeAssignment, onSuccess: refresh });
}

export function useLectures(
  from: string,
  to: string,
  filter: timetableApi.TimetableFilter,
  enabled = true,
) {
  return useQuery({
    queryKey: timetableKeys.lectures(from, to, filter),
    queryFn: () => timetableApi.listLectures(from, to, filter),
    enabled,
  });
}

export function useLecture(id: string) {
  return useQuery({
    queryKey: timetableKeys.lecture(id),
    queryFn: () => timetableApi.getLecture(id),
  });
}

export function useSeries(id: string | null) {
  return useQuery({
    queryKey: timetableKeys.series(id ?? ''),
    queryFn: () => timetableApi.getSeries(id ?? ''),
    enabled: id !== null,
  });
}

export function useSaveSeries() {
  const refresh = useRefreshTimetable();
  return useMutation({
    mutationFn: ({ id, input }: { id: string | null; input: timetableApi.SeriesInput }) =>
      timetableApi.saveSeries(id, input),
    onSuccess: refresh,
  });
}

export function useEndSeries() {
  const refresh = useRefreshTimetable();
  return useMutation({
    mutationFn: ({ id, lastDay }: { id: string; lastDay: string | null }) =>
      timetableApi.endSeries(id, lastDay),
    onSuccess: refresh,
  });
}

export function useSaveLecture() {
  const refresh = useRefreshTimetable();
  return useMutation({
    mutationFn: ({ id, input }: { id: string | null; input: timetableApi.LectureInput }) =>
      timetableApi.saveLecture(id, input),
    onSuccess: refresh,
  });
}

export function useCancelLecture() {
  const refresh = useRefreshTimetable();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      timetableApi.cancelLecture(id, reason),
    onSuccess: refresh,
  });
}

export function useRestoreLecture() {
  const refresh = useRefreshTimetable();
  return useMutation({
    mutationFn: (id: string) => timetableApi.restoreLecture(id),
    onSuccess: refresh,
  });
}

export function useRescheduleLecture() {
  const refresh = useRefreshTimetable();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: timetableApi.MoveInput }) =>
      timetableApi.rescheduleLecture(id, input),
    onSuccess: refresh,
  });
}

export function useTeachersCanChangeLectures(enabled: boolean) {
  return useQuery({
    queryKey: [...timetableKeys.all, 'teachersCanChange'],
    queryFn: timetableApi.teachersCanChangeLectures,
    enabled,
  });
}

export function useBranchOfBatch(batchId: string | null) {
  return useQuery({
    queryKey: [...timetableKeys.all, 'branchOf', batchId ?? ''],
    queryFn: () => timetableApi.branchOfBatch(batchId ?? ''),
    enabled: batchId !== null,
  });
}
