import {
  addDays,
  formatDayShort,
  formatDayShortYear,
  formatMonth,
  formatIstSlot,
  formatIstTime,
  istClock,
  istDate,
  istInstant,
  isoWeekday,
  mondayOf,
  recentMonths,
  weekdayName,
} from '../dates';

describe('IST dates', () => {
  it('reads IST date and clock from a moment, whatever the device zone', () => {
    // 20:00 UTC on 13 Dec is 01:30 IST on 14 Dec.
    expect(istDate('2026-12-13T20:00:00Z')).toBe('2026-12-14');
    expect(istClock('2026-12-13T20:00:00Z')).toBe('01:30');
    expect(formatIstTime('2026-12-14T03:30:00Z')).toMatch(/^9:00\s?am$/i);
  });

  it('shows a lecture slot in IST with its day and end time', () => {
    // 15:45 UTC on 31 Dec is 9:15 pm IST the same day; 18:45 UTC is 12:15 am IST on 1 Jan.
    expect(formatIstSlot('2026-12-31T15:45:00Z', '2026-12-31T16:45:00Z')).toMatch(
      /^Thu, 31 Dec, 9:15\s?pm – 10:15\s?pm$/i,
    );
    expect(formatIstSlot('2026-12-31T18:45:00Z')).toMatch(/^Fri, 1 Jan, 12:15\s?am$/i);
  });

  it('turns an IST date and time into a moment', () => {
    expect(istInstant('2026-12-14', '09:30')).toBe('2026-12-14T04:00:00.000Z');
  });

  it('finds weekdays and Mondays', () => {
    expect(isoWeekday('2026-12-14')).toBe(1);
    expect(isoWeekday('2026-12-20')).toBe(7);
    expect(mondayOf('2026-12-20')).toBe('2026-12-14');
    expect(mondayOf('2026-12-14')).toBe('2026-12-14');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(formatDayShort('2026-12-14')).toMatch(/Mon.*14 Dec/);
    expect(weekdayName(1)).toBe('Monday');
    expect(weekdayName(7)).toBe('Sunday');
  });

  it('names months and lists recent ones', () => {
    expect(formatMonth('2026-11-01')).toBe('November 2026');
    expect(recentMonths(3, '2026-01-20')).toEqual(['2026-01-01', '2025-12-01', '2025-11-01']);
  });
});

describe('formatDayShortYear (R3L-8)', () => {
  it('leaves the year out this year and shows it for any other', () => {
    expect(formatDayShortYear('2026-12-14', '2026-12-31')).toBe('Mon, 14 Dec');
    expect(formatDayShortYear('2026-06-15', '2027-01-01')).toBe('Mon, 15 Jun 2026');
    expect(formatDayShortYear('2028-01-03', '2027-01-01')).toBe('Mon, 3 Jan 2028');
  });
});
