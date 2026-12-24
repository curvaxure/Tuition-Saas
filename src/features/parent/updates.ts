import type { TFunction } from 'i18next';

import { daysInRange, istDate, todayIst } from '@/lib/dates';
import type { ChildUpdate } from '@/services/parentApi';

/**
 * Who posted an update, and when: "Office · Today" on the phone, "From the
 * centre · today" on wide screens (P-Home and W-P-Home boards); a teacher's
 * own posts show their name.
 */
export function updateFrom(
  t: TFunction,
  update: ChildUpdate,
  { wide = false, today = todayIst() }: { wide?: boolean; today?: string } = {},
): string {
  const who =
    update.authorRole === 'teacher' && update.authorName
      ? update.authorName
      : t(wide ? 'parent.fromCentre' : 'parent.fromOffice');
  if (!update.publishedAt) return who;
  const days = daysInRange(istDate(update.publishedAt), today) - 1;
  const when =
    days <= 0
      ? t('parent.today')
      : days === 1
        ? t('parent.yesterday')
        : t('parent.daysAgo', { count: days });
  return `${who} · ${wide ? when.toLocaleLowerCase() : when}`;
}
