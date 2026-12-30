import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useMutation } from '@/lib/useMutation';
import * as api from '@/services/quizzesApi';

export const quizKeys = {
  all: ['quizzes'] as const,
  list: (batchId: string, subjectId: string) =>
    [...quizKeys.all, 'list', batchId, subjectId] as const,
  detail: (id: string) => [...quizKeys.all, 'detail', id] as const,
  attempts: (id: string) => [...quizKeys.all, 'attempts', id] as const,
  attempt: (quizId: string, attemptId: string | null) =>
    [...quizKeys.all, 'attempt', quizId, attemptId ?? 'mine'] as const,
};

export function useQuizzes(batchId: string, subjectId: string, enabled = true) {
  return useQuery({
    queryKey: quizKeys.list(batchId, subjectId),
    queryFn: () => api.listQuizzes(batchId, subjectId),
    enabled: enabled && Boolean(batchId && subjectId),
  });
}

export function useQuiz(id: string) {
  return useQuery({
    queryKey: quizKeys.detail(id),
    queryFn: () => api.getQuiz(id),
    enabled: Boolean(id),
  });
}

export function useQuizAttempts(id: string, enabled: boolean) {
  return useQuery({
    queryKey: quizKeys.attempts(id),
    queryFn: () => api.listAttempts(id),
    enabled: Boolean(id) && enabled,
  });
}

/** A student's own attempt (attemptId null) or, for staff, one attempt. */
export function useQuizAttempt(quizId: string, attemptId: string | null, enabled = true) {
  return useQuery({
    queryKey: quizKeys.attempt(quizId, attemptId),
    queryFn: () => api.getAttempt(quizId, attemptId ?? undefined),
    enabled: Boolean(quizId) && enabled,
  });
}

function useQuizMutation<Input, Output>(run: (input: Input) => Promise<Output>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => client.invalidateQueries({ queryKey: quizKeys.all }),
  });
}

export const useSaveQuiz = () => useQuizMutation(api.saveQuiz);
export const usePublishQuiz = () => useQuizMutation(api.publishQuiz);
export const useDeleteQuiz = () => useQuizMutation(api.deleteQuiz);
export const useSubmitQuiz = () => useQuizMutation(api.submitQuiz);
export const useGradeAttempt = () => useQuizMutation(api.gradeAttempt);
