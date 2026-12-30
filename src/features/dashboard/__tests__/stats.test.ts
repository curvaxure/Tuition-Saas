import type { BranchToday, TrendPoint } from '@/services/dashboardApi';

import { compactRupees } from '../DashboardScreen';
import {
  changeOf,
  percentChange,
  periodSeries,
  shownCollected,
  totalToday,
  withLive,
} from '../stats';

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));

const branch = (over: Partial<BranchToday>): BranchToday => ({
  branchId: 'a',
  branchName: 'A',
  students: 10,
  lecturesToday: 3,
  lecturesMarked: 2,
  lecturesUnmarked: 1,
  attendanceToday: 80,
  collectedMonthPaise: 100_00,
  duesPaise: 50_00,
  overdueStudents: 2,
  openLeave: 1,
  postsWaiting: null,
  ...over,
});

test('totals add branches; attendance is their mean; unknown fee numbers stay unknown', () => {
  const total = totalToday([
    branch({}),
    branch({
      branchId: 'b',
      students: 5,
      attendanceToday: 90,
      collectedMonthPaise: null,
      duesPaise: null,
      overdueStudents: null,
    }),
  ]);
  expect(total).toMatchObject({
    students: 15,
    lecturesUnmarked: 2,
    attendanceToday: 85,
    collectedMonthPaise: 100_00,
    duesPaise: 50_00,
    overdueStudents: 2,
    openLeave: 2,
    postsWaiting: null,
  });
});

test('trend points are grouped by period, oldest first', () => {
  const point = (over: Partial<TrendPoint>): TrendPoint => ({
    branchId: 'a',
    periodStart: '2026-11-01',
    label: 'Nov 2026',
    students: 10,
    attendancePct: 80,
    collectedPaise: 1000,
    pendingPaise: null,
    ...over,
  });
  const series = periodSeries([
    point({ periodStart: '2026-12-01', label: 'Dec 2026', pendingPaise: 500 }),
    point({
      branchId: 'b',
      periodStart: '2026-12-01',
      label: 'Dec 2026',
      students: 4,
      attendancePct: 90,
    }),
    point({}),
  ]);
  expect(series.map((entry) => entry.label)).toEqual(['Nov 2026', 'Dec 2026']);
  expect(series[1]).toMatchObject({
    students: 14,
    attendancePct: 85,
    collectedPaise: 2000,
    pendingPaise: 500,
  });
  expect(series[0]?.pendingPaise).toBeNull();
});

test('changes, live points and compact rupees', () => {
  expect(changeOf(87, 85)).toEqual({ direction: 'up', amount: 2 });
  expect(changeOf(80.5, 82)).toEqual({ direction: 'down', amount: 1.5 });
  expect(changeOf(null, 3)).toBeNull();
  expect(withLive([1, 2, 3], 9)).toEqual([1, 2, 9]);
  expect(withLive([1, 2, 3], undefined)).toEqual([1, 2, 3]);
  expect(compactRupees(340_000_00)).toBe('₹3.4L');
  expect(compactRupees(2_50_00_000_00)).toBe('₹2.5Cr');
  expect(compactRupees(12_500_00)).toBe('₹12,500');
});

describe('collected money', () => {
  it('never shows a negative collected and keeps the excess refund apart', () => {
    expect(shownCollected(-2_500_00)).toEqual({ collected: 0, refundedOver: 2_500_00 });
    expect(shownCollected(10_000_00)).toEqual({ collected: 10_000_00, refundedOver: 0 });
    expect(shownCollected(0)).toEqual({ collected: 0, refundedOver: 0 });
    expect(shownCollected(null)).toEqual({ collected: null, refundedOver: 0 });
  });

  it('gives a percent only against a positive earlier amount', () => {
    expect(percentChange(1_40_000_00, 2_00_000_00)).toBe(70);
    expect(percentChange(2_00_000_00, 2_00_000_00)).toBe(100);
    expect(percentChange(5_00, 0)).toBeNull();
    expect(percentChange(5_00, -2_500_00)).toBeNull();
    expect(percentChange(5_00, null)).toBeNull();
  });
});
