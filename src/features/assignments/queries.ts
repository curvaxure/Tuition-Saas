import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { useMutation } from '@/lib/useMutation';
import { contentKeys } from '@/features/content/queries';
import * as api from '@/services/assignmentsApi';

export const assignmentKeys = {
  all: ['assignments'] as const,
  list: (batchId: string, subjectId: string) =>
    [...assignmentKeys.all, 'list', batchId, subjectId] as const,
  detail: (id: string) => [...assignmentKeys.all, 'detail', id] as const,
  queue: (id: string) => [...assignmentKeys.all, 'queue', id] as const,
  mine: (id: string) => [...assignmentKeys.all, 'mine', id] as const,
  draft: (id: string) => [...assignmentKeys.all, 'draft', id] as const,
  toGrade: () => [...assignmentKeys.all, 'toGrade'] as const,
};

export function useAssignments(batchId: string, subjectId: string) {
  return useQuery({
    queryKey: assignmentKeys.list(batchId, subjectId),
    queryFn: () => api.listAssignments(batchId, subjectId),
    enabled: Boolean(batchId && subjectId),
  });
}

export function useAssignment(id: string) {
  return useQuery({
    queryKey: assignmentKeys.detail(id),
    queryFn: () => api.getAssignment(id),
    enabled: Boolean(id),
  });
}

export function useGradingQueue(id: string, enabled: boolean) {
  return useQuery({
    queryKey: assignmentKeys.queue(id),
    queryFn: () => api.listQueue(id),
    enabled: Boolean(id) && enabled,
  });
}

export function useMySubmission(id: string, enabled: boolean) {
  return useQuery({
    queryKey: assignmentKeys.mine(id),
    queryFn: () => api.getMySubmission(id),
    enabled: Boolean(id) && enabled,
  });
}

/** The student's draft after Undo turn in (null when there is none). */
export function useAnswerDraft(id: string, enabled: boolean) {
  return useQuery({
    queryKey: assignmentKeys.draft(id),
    queryFn: () => api.getAnswerDraft(id),
    enabled: Boolean(id) && enabled,
  });
}

export function useDueWork(enabled = true) {
  return useQuery({ queryKey: [...assignmentKeys.all, 'due'], queryFn: api.listDueWork, enabled });
}

export function useToGrade(enabled: boolean) {
  return useQuery({ queryKey: assignmentKeys.toGrade(), queryFn: api.listToGrade, enabled });
}

function useAssignmentMutation<Input, Output>(run: (input: Input) => Promise<Output>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: assignmentKeys.all }),
        // The subject lists count assignments.
        client.invalidateQueries({ queryKey: contentKeys.all }),
      ]),
  });
}

export const useSaveAssignment = () => useAssignmentMutation(api.saveAssignment);
/**
 * Delete: the item's own queries (detail, queue, answers) are left alone,
 * since refetching them would only fail while the page leaves (R3L-3).
 */
export function useDeleteAssignment() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.deleteAssignment,
    onSuccess: (_data, id: string) =>
      Promise.all([
        client.invalidateQueries({
          queryKey: assignmentKeys.all,
          predicate: (query) => query.queryKey[2] !== id,
        }),
        client.invalidateQueries({ queryKey: contentKeys.all }),
      ]),
  });
}
export const useGrade = () => useAssignmentMutation(api.gradeSubmission);
export const useSubmitAnswer = () => useAssignmentMutation(api.submitAssignment);
export const useUndoTurnIn = () => useAssignmentMutation(api.undoTurnIn);

/** Longest wait for the due time on an open screen (setTimeout's limit is ~24.8 days). */
const MAX_WAIT_MS = 24 * 60 * 60 * 1000;

/**
 * Drafts left after Undo turn in become turned in at the due time: when the
 * screen opens after it, and at that moment on an open screen. The server
 * decides (settle_assignment); a 5-minute job is the backup.
 */
export function useSettleAtDue(assignment: { id: string; dueAt: string }, enabled: boolean) {
  const client = useQueryClient();
  const { id, dueAt } = assignment;
  useEffect(() => {
    if (!enabled) return undefined;
    let live = true;
    const settle = (always: boolean) => {
      api
        .settleAssignment(id)
        .then((count) => {
          if (live && (always || count > 0))
            void client.invalidateQueries({ queryKey: assignmentKeys.all });
        })
        .catch(() => undefined);
    };
    const wait = Date.parse(dueAt) - Date.now();
    if (wait <= 0) {
      settle(false);
      return () => {
        live = false;
      };
    }
    if (wait > MAX_WAIT_MS) return undefined;
    const timer = setTimeout(() => settle(true), wait + 1000);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [client, id, dueAt, enabled]);
}

/** Removes an answer file before turning in (deleted at once); the draft is read again. */
export function useRemoveAnswerFile() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.removeAnswerFile,
    onSuccess: (_data, input) =>
      client.invalidateQueries({ queryKey: assignmentKeys.draft(input.assignmentId) }),
  });
}
