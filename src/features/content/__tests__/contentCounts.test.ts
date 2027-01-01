import i18n from '@/lib/i18n';

import { contentCounts } from '../parts';

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));

describe('contentCounts (R3L-1)', () => {
  const t = i18n.t.bind(i18n);

  it('says 1 note, 1 video and 1 assignment in the singular', () => {
    expect(contentCounts(t, { notes: 1, recordings: 1, assignments: 1 })).toBe(
      '1 note · 1 video · 1 assignment',
    );
  });

  it('uses the plural for other counts, and marks the library read only', () => {
    expect(contentCounts(t, { notes: 3, recordings: 0, assignments: 2 })).toBe(
      '3 notes · 0 videos · 2 assignments',
    );
    expect(contentCounts(t, { notes: 2, recordings: 1, readOnly: true })).toBe(
      '2 notes · 1 video · read only',
    );
  });
});
