import { daysInRange, formatDateRange } from '@/lib/dates';

import { groupHolidays } from '../HolidaysSection';

// parts.tsx reaches the Supabase client through the session; tests never call it.
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));

describe('groupHolidays', () => {
  it('shows one entry per holiday set for several batches', () => {
    const groups = groupHolidays([
      { id: 'h2', batchId: 'b2', startsOn: '2026-11-02', endsOn: '2026-11-15', reason: 'Diwali' },
      { id: 'h1', batchId: 'b1', startsOn: '2026-11-08', endsOn: '2026-11-10', reason: 'Diwali' },
      { id: 'h3', batchId: 'b3', startsOn: '2026-11-02', endsOn: '2026-11-15', reason: 'diwali ' },
    ]);
    expect(groups.map((group) => [group.startsOn, group.batchIds, group.ids])).toEqual([
      ['2026-11-02', ['b2', 'b3'], ['h2', 'h3']],
      ['2026-11-08', ['b1'], ['h1']],
    ]);
  });
});

describe('date helpers', () => {
  it('counts both ends of a range', () => {
    expect(daysInRange('2026-11-02', '2026-11-15')).toBe(14);
    expect(daysInRange('2026-11-09', '2026-11-09')).toBe(1);
  });

  it('writes a range compactly', () => {
    expect(formatDateRange('2026-11-02', '2026-11-15')).toBe('2 Nov – 15 Nov 2026');
    expect(formatDateRange('2026-12-28', '2027-01-02')).toBe('28 Dec 2026 – 2 Jan 2027');
    expect(formatDateRange('2026-11-09', '2026-11-09')).toBe('9 Nov 2026');
  });
});
