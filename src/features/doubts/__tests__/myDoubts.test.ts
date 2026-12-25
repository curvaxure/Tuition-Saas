import { myDoubts } from '../myDoubts';

import type { DoubtRow } from '@/services/doubtsApi';

const row = (id: string, mine: boolean, lastActivityAt: string): DoubtRow => ({
  id,
  body: `Doubt ${id}`,
  studentName: 'Aarav',
  hasFile: false,
  replies: 0,
  answeredAt: null,
  hidden: false,
  mine,
  createdAt: lastActivityAt,
  lastActivityAt,
});

describe('myDoubts', () => {
  it('keeps only the student’s own doubts, with their subject, latest first', () => {
    const rows = myDoubts([
      {
        subjectName: 'Maths',
        rows: [row('a', true, '2026-12-10T10:00:00Z'), row('b', false, '2026-12-16T10:00:00Z')],
      },
      { subjectName: 'Physics', rows: [row('c', true, '2026-12-15T10:00:00Z')] },
      { subjectName: 'English', rows: undefined },
    ]);
    expect(rows.map((one) => [one.id, one.subjectName])).toEqual([
      ['c', 'Physics'],
      ['a', 'Maths'],
    ]);
  });
});
