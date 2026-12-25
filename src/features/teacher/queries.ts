import { useQueries } from '@tanstack/react-query';

import { contentKeys, useContentSubjects } from '@/features/content/queries';
import { doubtKeys } from '@/features/doubts/queries';
import { getClassNote } from '@/services/contentApi';
import { listDoubts, type DoubtRow } from '@/services/doubtsApi';

export interface TeacherDoubt extends DoubtRow {
  batchId: string;
  batchName: string;
  subjectId: string;
  subjectName: string;
}

/**
 * Every doubt in the batches and subjects a teacher teaches (canvas
 * T-Doubts), latest activity first. Built from the existing per-class list
 * (doubt_list), one query per class, so no new database function.
 */
export function useTeacherDoubts(enabled = true) {
  const subjects = useContentSubjects(null, null, enabled);
  const classes = subjects.data ?? [];
  const lists = useQueries({
    queries: classes.map((row) => ({
      queryKey: doubtKeys.list(row.batchId, row.subjectId),
      queryFn: () => listDoubts(row.batchId, row.subjectId),
      enabled,
    })),
  });
  const rows: TeacherDoubt[] = lists
    .flatMap((list, index) => {
      const row = classes[index];
      if (!row || !list.data) return [];
      return list.data.map((doubt) => ({
        ...doubt,
        batchId: row.batchId,
        batchName: row.batchName,
        subjectId: row.subjectId,
        subjectName: row.subjectName,
      }));
    })
    .sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));
  return {
    classes,
    rows,
    isPending: subjects.isPending || lists.some((list) => list.isPending),
    isError: subjects.isError || lists.some((list) => list.isError),
    refetch: () => {
      void subjects.refetch();
      for (const list of lists) void list.refetch();
    },
  };
}

/**
 * Which of these lectures have no class note yet (canvas Today "Notes to
 * add"). One read per lecture, sharing the lecture page's cache entry.
 */
export function useLecturesWithoutNotes(lectureIds: string[]) {
  const notes = useQueries({
    queries: lectureIds.map((id) => ({
      queryKey: contentKeys.classNote(id),
      queryFn: () => getClassNote(id),
    })),
  });
  const missing = new Set<string>();
  notes.forEach((note, index) => {
    const id = lectureIds[index];
    if (id && note.data && note.data.note === null) missing.add(id);
  });
  return { missing, ready: notes.every((note) => !note.isPending) };
}
