import { yearIsPast } from '../useActiveYear';

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));

describe('yearIsPast', () => {
  it('is past only after the end date, so the next year stays open', () => {
    expect(yearIsPast({ endsOn: '2027-05-31' }, '2027-05-31')).toBe(false);
    expect(yearIsPast({ endsOn: '2027-05-31' }, '2027-06-01')).toBe(true);
    expect(yearIsPast({ endsOn: '2028-05-31' }, '2027-02-01')).toBe(false);
  });
});
