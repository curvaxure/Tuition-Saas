import { useQueries } from '@tanstack/react-query';

import { assignmentKeys } from '@/features/assignments/queries';
import { contentKeys, useContentSubjects } from '@/features/content/queries';
import { doubtKeys } from '@/features/doubts/queries';
import { quizKeys } from '@/features/quizzes/queries';
import { listAssignments, type AssignmentRow } from '@/services/assignmentsApi';
import { getClassNote } from '@/services/contentApi';
import { listDoubts, type DoubtRow } from '@/services/doubtsApi';
import { listQuizzes, type QuizRow } from '@/services/quizzesApi';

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

/** Where a row of a cross-class list lives. */
export interface ClassOf {
  branchId: string;
  batchId: string;
  batchName: string;
  subjectId: string;
  subjectName: string;
  canPost: boolean;
}

export type TeacherAssignment = AssignmentRow & ClassOf;
export type TeacherQuiz = QuizRow & ClassOf;

/**
 * Every assignment or quiz in the classes a teacher teaches (canvas
 * T-Assignments, T-Quizzes, W-T-Assignments, W-T-Quizzes), built from the
 * per-class lists (assignment_list, quiz_list) like the doubts above, so
 * no new database function. Newest due or closing time first.
 */
function useAcrossClasses<Row, Out>(
  enabled: boolean,
  key: (batchId: string, subjectId: string) => readonly unknown[],
  load: (batchId: string, subjectId: string) => Promise<Row[]>,
  sortKey: (row: Row) => string,
) {
  const subjects = useContentSubjects(null, null, enabled);
  const classes = subjects.data ?? [];
  const lists = useQueries({
    queries: classes.map((row) => ({
      queryKey: key(row.batchId, row.subjectId),
      queryFn: () => load(row.batchId, row.subjectId),
      enabled,
    })),
  });
  const rows = lists
    .flatMap((list, index) => {
      const at = classes[index];
      if (!at || !list.data) return [];
      return list.data.map(
        (row) =>
          ({
            ...row,
            branchId: at.branchId,
            batchId: at.batchId,
            batchName: at.batchName,
            subjectId: at.subjectId,
            subjectName: at.subjectName,
            canPost: at.canPost,
          }) as Out,
      );
    })
    .sort((a, b) => sortKey(b as unknown as Row).localeCompare(sortKey(a as unknown as Row)));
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

export function useTeacherAssignments(enabled = true) {
  return useAcrossClasses<AssignmentRow, TeacherAssignment>(
    enabled,
    assignmentKeys.list,
    listAssignments,
    (row) => row.dueAt,
  );
}

export function useTeacherQuizzes(enabled = true) {
  return useAcrossClasses<QuizRow, TeacherQuiz>(
    enabled,
    quizKeys.list,
    listQuizzes,
    (row) => row.closesAt,
  );
}
