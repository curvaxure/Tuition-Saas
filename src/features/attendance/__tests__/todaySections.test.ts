import type { BoardRow } from '@/services/attendanceApi';

import { isOnNow, todaySections } from '../todaySections';

const NOW = Date.parse('2026-12-31T08:30:00Z');
const at = (minutes: number) => new Date(NOW + minutes * 60000).toISOString();
const row = (
  lectureId: string,
  from: number,
  to: number,
  over: Partial<Pick<BoardRow, 'status' | 'onHoliday'>> = {},
) => ({
  lectureId,
  status: 'scheduled' as BoardRow['status'],
  onHoliday: false,
  startsAt: at(from),
  endsAt: at(to),
  ...over,
});

describe('todaySections', () => {
  it('puts a started, unfinished lecture on now and never under done', () => {
    const rows = [
      row('ended', -120, -60),
      row('running', -30, 30),
      row('later', 60, 120),
      row('cancelled', -30, 30, { status: 'cancelled' }),
      row('holiday', -30, 30, { onHoliday: true }),
    ];
    const split = todaySections(rows, NOW, undefined);
    expect(split.onNow.map((r) => r.lectureId)).toEqual(['running']);
    expect(split.later.map((r) => r.lectureId)).toEqual(['later']);
    expect(split.done.map((r) => r.lectureId)).toEqual(['ended', 'cancelled', 'holiday']);
  });

  it('leaves the focus lecture out of on now and done', () => {
    const rows = [row('running', -30, 30), row('ended', -120, -60)];
    const split = todaySections(rows, NOW, 'running');
    expect(split.onNow).toEqual([]);
    expect(split.done.map((r) => r.lectureId)).toEqual(['ended']);
  });

  it('counts a lecture as ended from its end time', () => {
    expect(isOnNow(row('a', -60, 0), NOW)).toBe(false);
    expect(isOnNow(row('a', 0, 60), NOW)).toBe(true);
  });
});
