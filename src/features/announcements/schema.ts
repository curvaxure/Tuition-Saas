import { z } from 'zod';

import { cleanString } from '@/lib/text';
import { isIsoDate } from '@/lib/dates';

/** Times a post can be scheduled for, every half hour (IST). */
export const SCHEDULE_TIMES: readonly string[] = Array.from({ length: 48 }, (_, index) => {
  const minutes = index * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${minutes % 60 === 0 ? '00' : '30'}`;
});

export const announcementSchema = z.object({
  title: cleanString().min(1, 'announcements.errors.title').max(120, 'announcements.errors.title'),
  body: cleanString().min(1, 'announcements.errors.body').max(4000, 'announcements.errors.body'),
  /** Used only when scheduling. */
  sendOn: z.string().refine(isIsoDate, 'announcements.errors.when'),
  sendTime: z.string().regex(/^\d{2}:\d{2}$/, 'announcements.errors.when'),
});

export type AnnouncementForm = z.input<typeof announcementSchema>;

export const rejectSchema = z.object({
  reason: cleanString()
    .min(3, 'announcements.errors.reason')
    .max(300, 'announcements.errors.reason'),
});

export type RejectForm = z.input<typeof rejectSchema>;
