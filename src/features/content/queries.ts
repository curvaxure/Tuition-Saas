import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useMutation } from '@/lib/useMutation';
import * as contentApi from '@/services/contentApi';

export const contentKeys = {
  all: ['content'] as const,
  subjects: (branchId: string | null, yearId: string | null) =>
    [...contentKeys.all, 'subjects', branchId, yearId] as const,
  list: (batchId: string, subjectId: string) =>
    [...contentKeys.all, 'list', batchId, subjectId] as const,
  classNote: (lectureId: string) => [...contentKeys.all, 'classNote', lectureId] as const,
  library: () => [...contentKeys.all, 'library'] as const,
};

/** Teacher: other batches' notes and recordings they may read (shared library). */
export function useLibrarySubjects(enabled = true) {
  return useQuery({
    queryKey: contentKeys.library(),
    queryFn: contentApi.listLibrarySubjects,
    enabled,
  });
}

/**
 * The batches and subjects the caller sees content for. Staff pass the
 * working branch and year; students and teachers pass nothing.
 */
export function useContentSubjects(branchId: string | null, yearId: string | null, enabled = true) {
  return useQuery({
    queryKey: contentKeys.subjects(branchId, yearId),
    queryFn: () => contentApi.listContentSubjects(branchId, yearId),
    enabled,
  });
}

export function useContentList(batchId: string, subjectId: string) {
  return useQuery({
    queryKey: contentKeys.list(batchId, subjectId),
    queryFn: () => contentApi.listContent(batchId, subjectId),
    enabled: Boolean(batchId && subjectId),
  });
}

export function useClassNote(lectureId: string, enabled = true) {
  return useQuery({
    queryKey: contentKeys.classNote(lectureId),
    queryFn: () => contentApi.getClassNote(lectureId),
    enabled: Boolean(lectureId) && enabled,
  });
}

function useContentMutation<Input, Output>(run: (input: Input) => Promise<Output>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => client.invalidateQueries({ queryKey: contentKeys.all }),
  });
}

export const useSaveNote = () => useContentMutation(contentApi.saveNote);
export const useSaveRecording = () => useContentMutation(contentApi.saveRecording);
export const useSaveClassNote = () => useContentMutation(contentApi.saveClassNote);
export const useDeleteContent = () =>
  useContentMutation((input: { kind: contentApi.ContentKind; id: string }) =>
    contentApi.deleteContent(input.kind, input.id),
  );
