import type { TFunction } from 'i18next';

import en from '../../../../locales/en.json';
import { updateFrom } from '../updates';

const t = ((key: string, opts?: { count?: number }) => {
  const parent = en.parent as Record<string, unknown>;
  const name = key.replace('parent.', '');
  if (name === 'daysAgo') return `${opts?.count} days ago`;
  return String(parent[name]);
}) as unknown as TFunction;

const update = {
  id: 'u1',
  title: 'Holiday on 25 Dec',
  body: '',
  publishedAt: '2026-12-25T04:00:00Z',
  authorRole: 'admin',
  authorName: 'Priya',
};

describe('updateFrom', () => {
  it('says Office on the phone and From the centre on wide screens', () => {
    expect(updateFrom(t, update, { today: '2026-12-25' })).toBe('Office · Today');
    expect(updateFrom(t, update, { wide: true, today: '2026-12-25' })).toBe(
      'From the centre · today',
    );
  });

  it('names a teacher and counts days', () => {
    expect(
      updateFrom(
        t,
        { ...update, authorRole: 'teacher', authorName: 'Mr Rao' },
        { today: '2026-12-27' },
      ),
    ).toBe('Mr Rao · 2 days ago');
  });
});
