import type { TFunction } from 'i18next';

import { daysInRange, istDate, todayIst } from '@/lib/dates';
import type { ChildUpdate } from '@/services/parentApi';

/** "Office · Today", "Mr Rao · 2 days ago": who posted an update, and when. */
export function updateFrom(t: TFunction, update: ChildUpdate, today: string = todayIst()): string {
  const who =
    update.authorRole === 'teacher' && update.authorName
      ? update.authorName
      : t('parent.fromOffice');
  if (!update.publishedAt) return who;
  const days = daysInRange(istDate(update.publishedAt), today) - 1;
  const when =
    days <= 0
      ? t('parent.today')
      : days === 1
        ? t('parent.yesterday')
        : t('parent.daysAgo', { count: days });
  return `${who} · ${when}`;
}
