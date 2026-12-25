import type { DoubtRow } from '@/services/doubtsApi';

export interface MyDoubtRow extends DoubtRow {
  subjectName: string;
}

/** The student's own doubts across every subject, latest activity first (tested in __tests__/myDoubts.test.ts). */
export function myDoubts(
  lists: readonly { subjectName: string; rows: readonly DoubtRow[] | undefined }[],
): MyDoubtRow[] {
  return lists
    .flatMap(({ subjectName, rows }) =>
      (rows ?? []).filter((row) => row.mine).map((row) => ({ ...row, subjectName })),
    )
    .sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));
}
