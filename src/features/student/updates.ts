import type { TFunction } from 'i18next';
import { FileText, Megaphone, MessageSquareText, type LucideIcon } from 'lucide-react-native';

import type { IconTileTone } from '@/components/ui';
import { daysInRange, istDate, todayIst } from '@/lib/dates';
import type { Announcement } from '@/services/announcementsApi';

/**
 * Posts to one batch come from its teachers (or the office writing to that
 * batch) and show the writer's name; wider posts come from the office.
 * The list has no author role, so the batch decides (canvas S-Updates
 * "From office" and "From teachers").
 */
export const fromTeacher = (row: Announcement) => row.batchId !== null;

/** "Today", "Yesterday", "3 days ago", "2 weeks ago". */
export function daysAgo(t: TFunction, at: string, today: string = todayIst()): string {
  const days = daysInRange(istDate(at), today) - 1;
  if (days <= 0) return t('home.when.today');
  if (days === 1) return t('home.when.yesterday');
  if (days < 7) return t('home.when.days', { count: days });
  return t('home.when.weeks', { count: Math.floor(days / 7) });
}

/**
 * Who posted and when: "Office · Today" on the phone, "From the centre ·
 * today" on wide screens (S-Home, W-S-Home); a teacher's post shows the name.
 */
export function postFrom(t: TFunction, row: Announcement, wide = false): string {
  const who = fromTeacher(row) ? row.authorName : t(wide ? 'home.fromCentre' : 'home.fromOffice');
  const when = daysAgo(t, row.publishedAt ?? row.createdAt);
  return `${who} · ${wide ? when.toLocaleLowerCase() : when}`;
}

/** The icon tile of a post: a file, a teacher's note or an office notice. */
export function postIcon(row: Announcement): { icon: LucideIcon; tone: IconTileTone } {
  if (row.fileId) return { icon: FileText, tone: 'b' };
  if (fromTeacher(row)) return { icon: MessageSquareText, tone: 'p' };
  return { icon: Megaphone, tone: 'y' };
}
