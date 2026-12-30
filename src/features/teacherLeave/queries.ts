import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useMutation } from '@/lib/useMutation';
import { attendanceKeys } from '@/features/attendance/queries';
import { timetableKeys } from '@/features/timetable/queries';
import * as api from '@/services/teacherLeaveApi';

export const teacherLeaveKeys = {
  all: ['teacher-leave'] as const,
  mine: () => [...teacherLeaveKeys.all, 'mine'] as const,
  preview: (from: string, to: string) => [...teacherLeaveKeys.all, 'preview', from, to] as const,
  list: (branchId: string | null, open: boolean) =>
    [...teacherLeaveKeys.all, 'list', branchId, open] as const,
  lectures: (leaveId: string, branchId: string | null) =>
    [...teacherLeaveKeys.all, 'lectures', leaveId, branchId] as const,
  options: (lectureId: string) => [...teacherLeaveKeys.all, 'options', lectureId] as const,
};

export function useMyTeacherLeave() {
  return useQuery({ queryKey: teacherLeaveKeys.mine(), queryFn: api.listMyTeacherLeave });
}

export function useTeacherLeavePreview(from: string, to: string, enabled: boolean) {
  return useQuery({
    queryKey: teacherLeaveKeys.preview(from, to),
    queryFn: () => api.previewTeacherLeave(from, to),
    enabled,
  });
}

export function useRequestTeacherLeave() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: api.TeacherLeaveInput) => api.requestTeacherLeave(input),
    onSuccess: () => client.invalidateQueries({ queryKey: teacherLeaveKeys.all }),
  });
}

export function useWithdrawTeacherLeave() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.withdrawTeacherLeave(id),
    onSuccess: () => client.invalidateQueries({ queryKey: teacherLeaveKeys.all }),
  });
}

export function useTeacherLeaves(branchId: string | null, open: boolean, enabled = true) {
  return useQuery({
    queryKey: teacherLeaveKeys.list(branchId, open),
    queryFn: () => api.listTeacherLeaves(branchId, open),
    enabled,
  });
}

export function useDecideTeacherLeave() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (decision: api.TeacherLeaveDecision) => api.decideTeacherLeave(decision),
    onSuccess: () => client.invalidateQueries({ queryKey: teacherLeaveKeys.all }),
  });
}

export function useLeaveLectures(leaveId: string, branchId: string | null) {
  return useQuery({
    queryKey: teacherLeaveKeys.lectures(leaveId, branchId),
    queryFn: () => api.listLeaveLectures(leaveId, branchId),
  });
}

export function useSubstituteOptions(lectureId: string | null) {
  return useQuery({
    queryKey: teacherLeaveKeys.options(lectureId ?? ''),
    queryFn: () => api.listSubstituteOptions(lectureId ?? ''),
    enabled: lectureId !== null,
  });
}

function useAfterSubstitute() {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: teacherLeaveKeys.all });
    // The lecture's teacher changed: boards and timetables refetch.
    void client.invalidateQueries({ queryKey: attendanceKeys.all });
    void client.invalidateQueries({ queryKey: timetableKeys.all });
  };
}

export function useSetSubstitute() {
  const after = useAfterSubstitute();
  return useMutation({
    mutationFn: ({ lectureId, teacherId }: { lectureId: string; teacherId: string }) =>
      api.setSubstitute(lectureId, teacherId),
    onSuccess: after,
  });
}

export function useRemoveSubstitute() {
  const after = useAfterSubstitute();
  return useMutation({
    mutationFn: (lectureId: string) => api.removeSubstitute(lectureId),
    onSuccess: after,
  });
}
