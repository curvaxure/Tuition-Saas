// Pure helpers of the parent screens (tested in __tests__/logic.test.ts).
import type { Status } from '@/components/ui/statusStyles';
import type { StudentMark } from '@/services/attendanceApi';
import type { ExamResult } from '@/services/examsApi';
import type { StudentFees } from '@/services/feesApi';
import type { ChildLecture } from '@/services/parentApi';

/** Marks and maximum over the subjects that have marks; null when none. */
export function examScore(exam: Pick<ExamResult, 'subjects'>): {
  marks: number;
  max: number;
  percent: number;
} | null {
  const entered = exam.subjects.filter((s) => s.entered);
  if (entered.length === 0) return null;
  const marks = entered.reduce((sum, s) => sum + (s.absent ? 0 : (s.marks ?? 0)), 0);
  const max = entered.reduce((sum, s) => sum + s.maxMarks, 0);
  return { marks, max, percent: max > 0 ? Math.round((marks / max) * 100) : 0 };
}

/** One subject's percent, or null when its mark is missing. */
export function subjectPercent(s: ExamResult['subjects'][number]): number | null {
  if (!s.entered || s.maxMarks <= 0) return null;
  return Math.round(((s.absent ? 0 : (s.marks ?? 0)) / s.maxMarks) * 100);
}

/** Published exams with marks, oldest first. */
export function publishedExams(results: readonly ExamResult[]): ExamResult[] {
  return results.filter((exam) => exam.published && examScore(exam) !== null);
}

/** The next installment not fully paid, with what is left of it. */
export function nextDue(
  fees: Pick<StudentFees, 'installments'> | null,
): { amountPaise: number; dueOn: string } | null {
  const open = fees?.installments
    .filter((i) => i.status !== 'paid')
    .sort((a, b) => a.seq - b.seq)[0];
  if (!open) return null;
  return { amountPaise: Math.max(0, open.amountPaise - open.coveredPaise), dueOn: open.dueOn };
}

export interface SubjectAttendance {
  subjectName: string;
  attended: number;
  marked: number;
  percent: number;
}

/** Attended (present + late) of the marked lectures, per subject; leave counts neither way. */
export function bySubject(marks: readonly StudentMark[]): SubjectAttendance[] {
  const groups = new Map<string, { attended: number; marked: number }>();
  for (const mark of marks) {
    if (mark.status === null || mark.status === 'on_leave') continue;
    const group = groups.get(mark.subjectName) ?? { attended: 0, marked: 0 };
    group.marked += 1;
    if (mark.status !== 'absent') group.attended += 1;
    groups.set(mark.subjectName, group);
  }
  return [...groups.entries()]
    .map(([subjectName, g]) => ({
      subjectName,
      attended: g.attended,
      marked: g.marked,
      percent: Math.round((g.attended / g.marked) * 100),
    }))
    .sort((a, b) => a.subjectName.localeCompare(b.subjectName));
}

/** The status word of a child's lecture: cancelled, the mark, upcoming or not marked yet. */
export function lectureStatus(
  lecture: Pick<ChildLecture, 'status' | 'attendance' | 'startsAt'>,
  now: Date = new Date(),
): Status {
  if (lecture.status === 'cancelled') return 'cancelled';
  switch (lecture.attendance) {
    case 'present':
      return 'present';
    case 'late':
      return 'late';
    case 'absent':
      return 'absent';
    case 'on_leave':
      return 'onLeave';
    default:
      return new Date(lecture.startsAt) > now ? 'upcoming' : 'notYet';
  }
}

/** A mark of student_attendance() as a status word. */
export function markStatus(status: StudentMark['status']): Status {
  switch (status) {
    case 'present':
      return 'present';
    case 'late':
      return 'late';
    case 'absent':
      return 'absent';
    case 'on_leave':
      return 'onLeave';
    default:
      return 'notYet';
  }
}

/** Short exam names for the progress chart: "Unit test 2" → "UT2", else the first word. */
export function shortExamName(name: string): string {
  const unit = /^unit\s*test\s*(\d+)/i.exec(name.trim());
  if (unit) return `UT${unit[1]}`;
  const words = name.trim().split(/\s+/);
  const first = words[0] ?? '';
  return first.length <= 6 ? first : first.slice(0, 5);
}

/** The year's fee after discounts, fines and last year's balance (as My fees shows it). */
export function yearFeePaise(fees: Pick<StudentFees, 'totals'>): number {
  const x = fees.totals;
  return (
    x.installmentsPaise +
    x.openingPaise +
    x.finesPaise -
    x.discountsPaise -
    x.scholarshipsPaise -
    x.waiversPaise
  );
}
