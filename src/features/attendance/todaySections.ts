// How a teacher's Today splits the day's lectures (canvas T-Today): the one
// that needs them now (focus), the ones on now, later today and done. Pure,
// so the split is tested on its own.
import type { BoardRow } from '@/services/attendanceApi';

type Row = Pick<BoardRow, 'lectureId' | 'status' | 'onHoliday' | 'startsAt' | 'endsAt'>;

/** A lecture that has started and not ended yet (and still runs). */
export function isOnNow(row: Row, now: number): boolean {
  return (
    row.status === 'scheduled' &&
    !row.onHoliday &&
    Date.parse(row.startsAt) <= now &&
    Date.parse(row.endsAt) > now
  );
}

export interface TodaySections<T extends Row> {
  onNow: T[];
  later: T[];
  done: T[];
}

/**
 * The day's lectures apart from the focus one: started and not ended (on
 * now), not started (later today), and the rest of those that started
 * (ended, cancelled or on a holiday: done).
 */
export function todaySections<T extends Row>(
  rows: T[],
  now: number,
  focusId: string | undefined,
): TodaySections<T> {
  const rest = rows.filter((row) => row.lectureId !== focusId);
  const started = rest.filter((row) => Date.parse(row.startsAt) <= now);
  return {
    onNow: started.filter((row) => isOnNow(row, now)),
    later: rows.filter((row) => Date.parse(row.startsAt) > now),
    done: started.filter((row) => !isOnNow(row, now)),
  };
}
