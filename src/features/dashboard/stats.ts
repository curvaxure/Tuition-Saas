// Totals across branches and the series behind the stat cards. Pure, so
// the dashboard's arithmetic is tested on its own.
import type { BranchToday, TrendPoint } from '@/services/dashboardApi';

/** Sum of the values that are known; null when none are (no Fees switch). */
function sumKnown(values: (number | null)[]): number | null {
  const known = values.filter((value): value is number => value !== null);
  return known.length === 0 ? null : known.reduce((total, value) => total + value, 0);
}

/** Mean of the known values, one decimal (attendance across branches). */
function meanKnown(values: (number | null)[]): number | null {
  const known = values.filter((value): value is number => value !== null);
  if (known.length === 0) return null;
  return Math.round((known.reduce((total, value) => total + value, 0) / known.length) * 10) / 10;
}

export type TodayTotals = Omit<BranchToday, 'branchId' | 'branchName'>;

/** The branches' numbers added up (attendance is the mean of the branches). */
export function totalToday(rows: BranchToday[]): TodayTotals {
  return {
    students: rows.reduce((total, row) => total + row.students, 0),
    lecturesToday: rows.reduce((total, row) => total + row.lecturesToday, 0),
    lecturesMarked: rows.reduce((total, row) => total + row.lecturesMarked, 0),
    lecturesUnmarked: rows.reduce((total, row) => total + row.lecturesUnmarked, 0),
    attendanceToday: meanKnown(rows.map((row) => row.attendanceToday)),
    collectedMonthPaise: sumKnown(rows.map((row) => row.collectedMonthPaise)),
    duesPaise: sumKnown(rows.map((row) => row.duesPaise)),
    overdueStudents: sumKnown(rows.map((row) => row.overdueStudents)),
    openLeave: rows.reduce((total, row) => total + row.openLeave, 0),
    postsWaiting: sumKnown(rows.map((row) => row.postsWaiting)),
  };
}

export interface PeriodPoint {
  periodStart: string;
  label: string;
  students: number;
  attendancePct: number | null;
  collectedPaise: number | null;
  pendingPaise: number | null;
}

/** One point per month or year, the branches added up, oldest first. */
export function periodSeries(points: TrendPoint[]): PeriodPoint[] {
  const groups = new Map<string, TrendPoint[]>();
  for (const point of points) {
    groups.set(point.periodStart, [...(groups.get(point.periodStart) ?? []), point]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([periodStart, rows]) => ({
      periodStart,
      label: rows[0]?.label ?? periodStart,
      students: rows.reduce((total, row) => total + row.students, 0),
      attendancePct: meanKnown(rows.map((row) => row.attendancePct)),
      collectedPaise: sumKnown(rows.map((row) => row.collectedPaise)),
      pendingPaise: sumKnown(rows.map((row) => row.pendingPaise)),
    }));
}

export type Direction = 'up' | 'down' | 'same';

export interface Change {
  direction: Direction;
  /** The difference, always positive (its sign is in direction). */
  amount: number;
}

/** How the current value moved from the previous one; null when either is unknown. */
export function changeOf(current: number | null, previous: number | null): Change | null {
  if (current === null || previous === null) return null;
  const diff = Math.round((current - previous) * 10) / 10;
  return {
    direction: diff > 0 ? 'up' : diff < 0 ? 'down' : 'same',
    amount: Math.abs(diff),
  };
}

/**
 * The series a card plots: the trend values with the current period's
 * point replaced by the live value (when there is one).
 */
export function withLive(
  values: (number | null)[],
  live: number | null | undefined,
): (number | null)[] {
  if (live === undefined || values.length === 0) return values;
  return [...values.slice(0, -1), live];
}

export interface CollectedShown {
  /** Money received, never below zero; null when unknown (no Fees switch). */
  collected: number | null;
  /** How much more was refunded than received (0 when money came in). */
  refundedOver: number;
}

/**
 * The SQL figure is net (payments, minus reversals and refunds), so a month
 * with only a refund comes back negative. A tile labelled "Collected" shows
 * 0 then, and the excess refund is shown on its own line.
 */
export function shownCollected(net: number | null): CollectedShown {
  if (net === null) return { collected: null, refundedOver: 0 };
  return net < 0 ? { collected: 0, refundedOver: -net } : { collected: net, refundedOver: 0 };
}

/**
 * A change as a whole percent of the earlier amount; null when the earlier
 * amount is not positive (a percent of zero or of a negative is meaningless).
 */
export function percentChange(amount: number, before: number | null): number | null {
  if (before === null || before <= 0) return null;
  return Math.round((Math.abs(amount) / before) * 100);
}
