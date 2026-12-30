import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';

import { levelRights } from '@/lib/staffLevels';
import { useMutation } from '@/lib/useMutation';
import { useSession } from '@/features/auth/SessionProvider';
import * as api from '@/services/examsApi';

export const examKeys = {
  all: ['exams'] as const,
  list: (branchId: string | null, yearId: string) =>
    [...examKeys.all, 'list', branchId, yearId] as const,
  detail: (id: string) => [...examKeys.all, 'detail', id] as const,
  sheet: (examSubjectId: string) => [...examKeys.all, 'sheet', examSubjectId] as const,
  results: (studentId: string | null, yearId: string) =>
    [...examKeys.all, 'results', studentId ?? 'me', yearId] as const,
  reportCards: (examId: string) => [...examKeys.all, 'reportCards', examId] as const,
};

/**
 * Whether the signed-in person sets up exams: the Centre head, or office
 * staff with Content at Edit (M5 levels; save_exam checks the same).
 */
export function useCanManageExams(): boolean {
  const { state } = useSession();
  if (state.status !== 'signedIn') return false;
  const { role, levels } = state.user.profile;
  return levelRights(role, levels, 'content').edit;
}

export function useExams(branchId: string | null, yearId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: examKeys.list(branchId, yearId ?? ''),
    queryFn: () => api.listExams(branchId, yearId),
    enabled,
  });
}

export function useExam(id: string | null) {
  return useQuery({
    queryKey: examKeys.detail(id ?? ''),
    queryFn: () => api.getExam(id ?? ''),
    enabled: id !== null,
  });
}

export function useMarksSheet(examSubjectId: string | null) {
  return useQuery({
    queryKey: examKeys.sheet(examSubjectId ?? ''),
    queryFn: () => api.getMarksSheet(examSubjectId ?? ''),
    enabled: examSubjectId !== null,
  });
}

/** Every paper's marks sheet of an exam, for the results table (staff). */
export function useMarksSheets(examSubjectIds: readonly string[]) {
  return useQueries({
    queries: examSubjectIds.map((id) => ({
      queryKey: examKeys.sheet(id),
      queryFn: () => api.getMarksSheet(id),
    })),
  });
}

/** Own results (studentId null) or, for staff, a student's. */
export function useExamResults(studentId: string | null, yearId?: string, enabled = true) {
  return useQuery({
    queryKey: examKeys.results(studentId, yearId ?? ''),
    queryFn: () => api.getResults(studentId ?? undefined, yearId),
    enabled,
  });
}

/** Students of an exam with their report cards (Academics staff only). */
export function useReportCards(examId: string | null) {
  return useQuery({
    queryKey: examKeys.reportCards(examId ?? ''),
    queryFn: () => api.listReportCards(examId ?? ''),
    enabled: examId !== null,
  });
}

function useExamMutation<Input, Output>(run: (input: Input) => Promise<Output>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => client.invalidateQueries({ queryKey: examKeys.all }),
  });
}

export const useSaveExam = () => useExamMutation(api.saveExam);
export const useDeleteExam = () => useExamMutation(api.deleteExam);
export const usePublishResults = () => useExamMutation(api.publishResults);
export const useSaveMarks = () => useExamMutation(api.saveMarks);
export const useMakeReportCards = () => useExamMutation(api.makeReportCards);
