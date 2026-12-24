// Dashboards (Unit 23). Today's numbers per branch and the Month / Year
// trends from the monthly snapshots. Fee numbers come back null without
// the Fees switch; posts waiting null without the Announcements switch.
// Every Supabase error leaves this file as an AppError.
import { toAppError } from '@/lib/errors';

import { supabase } from './supabaseClient';

function fail(error: unknown): never {
  throw toAppError(error);
}

export interface BranchToday {
  branchId: string;
  branchName: string;
  students: number;
  lecturesToday: number;
  lecturesMarked: number;
  /** Ended today without attendance. */
  lecturesUnmarked: number;
  /** Present or late out of marked today; null when nothing was marked. */
  attendanceToday: number | null;
  collectedMonthPaise: number | null;
  duesPaise: number | null;
  overdueStudents: number | null;
  openLeave: number;
  postsWaiting: number | null;
}

/** Today per branch (branchId null = every branch the caller sees). */
export async function getOverview(branchId: string | null): Promise<BranchToday[]> {
  const { data, error } = await supabase.rpc('dashboard_overview', {
    p_branch: branchId ?? undefined,
  });
  if (error) fail(error);
  return (data ?? []).map((row) => ({
    branchId: row.branch_id,
    branchName: row.branch_name,
    students: row.students,
    lecturesToday: row.lectures_today,
    lecturesMarked: row.lectures_marked,
    lecturesUnmarked: row.lectures_unmarked,
    attendanceToday: row.attendance_today,
    collectedMonthPaise: row.collected_month_paise,
    duesPaise: row.dues_paise,
    overdueStudents: row.overdue_students,
    openLeave: row.open_leave,
    postsWaiting: row.posts_waiting,
  }));
}

export type Period = 'month' | 'year';

export interface TrendPoint {
  branchId: string;
  /** First day of the month, or the academic year's first day. */
  periodStart: string;
  /** "Dec 2026" or "2026-27". */
  label: string;
  students: number;
  attendancePct: number | null;
  collectedPaise: number | null;
  pendingPaise: number | null;
}

/** The last 7 months or 5 academic years, per branch, oldest first. */
export async function getTrend(branchId: string | null, period: Period): Promise<TrendPoint[]> {
  const { data, error } = await supabase.rpc('dashboard_trend', {
    p_branch: branchId ?? undefined,
    p_period: period,
  });
  if (error) fail(error);
  return (data ?? []).map((row) => ({
    branchId: row.branch_id,
    periodStart: row.period_start,
    label: row.label,
    students: row.students,
    attendancePct: row.attendance_pct,
    collectedPaise: row.collected_paise,
    pendingPaise: row.pending_paise,
  }));
}
