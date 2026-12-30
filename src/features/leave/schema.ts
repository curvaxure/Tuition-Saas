import { z } from 'zod';

import { cleanString } from '@/lib/text';
import { addDays, daysInRange, isIsoDate, todayIst } from '@/lib/dates';

// Form schemas for leave requests. They repeat the database checks
// (migration …0600_leave_requests, Unit 17) so mistakes show before
// sending. Messages are i18n keys; the screens translate them.

export type LeaveMessageKey =
  | 'setup.errors.date'
  | 'setup.errors.endBeforeStart'
  | 'setup.errors.tooLong'
  | 'leave.errors.past'
  | 'leave.errors.tooFar'
  | 'leave.errors.tooMany'
  | 'leave.errors.reason'
  | 'leave.errors.callNote';

const message = (key: LeaveMessageKey) => ({ message: key });
const isoDate = z.string().refine(isIsoDate, message('setup.errors.date'));

/** Whole days, from today up to 60 days ahead, at most 14 days; a reason. */
export const leaveSchema = z
  .object({
    fromDate: isoDate,
    toDate: isoDate,
    reason: cleanString()
      .min(3, message('leave.errors.reason'))
      .max(300, message('setup.errors.tooLong')),
  })
  .refine((values) => values.fromDate >= todayIst(), {
    ...message('leave.errors.past'),
    path: ['fromDate'],
  })
  .refine((values) => values.fromDate <= addDays(todayIst(), 60), {
    ...message('leave.errors.tooFar'),
    path: ['fromDate'],
  })
  .refine((values) => values.toDate >= values.fromDate, {
    ...message('setup.errors.endBeforeStart'),
    path: ['toDate'],
  })
  .refine((values) => daysInRange(values.fromDate, values.toDate) <= 14, {
    ...message('leave.errors.tooMany'),
    path: ['toDate'],
  });

export type LeaveForm = z.input<typeof leaveSchema>;

/** The Admin's note about the call with the parent. */
export const decisionSchema = z.object({
  callNote: cleanString()
    .min(1, message('leave.errors.callNote'))
    .max(300, message('setup.errors.tooLong')),
});

export type DecisionForm = z.input<typeof decisionSchema>;

/** True when the range is one the database would accept (for the preview). */
export function isRequestableRange(from: string, to: string): boolean {
  return (
    isIsoDate(from) &&
    isIsoDate(to) &&
    from >= todayIst() &&
    to >= from &&
    daysInRange(from, to) <= 14
  );
}
