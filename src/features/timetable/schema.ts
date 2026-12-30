import { z } from 'zod';

import { cleanString } from '@/lib/text';
import { isIsoDate } from '@/lib/dates';

// Form schemas for the timetable screens. They repeat the database checks
// (migration …0300_timetable, Unit 13) so mistakes show before saving.
// Messages are i18n keys; the screens translate them.

export type TimetableMessageKey =
  | 'setup.errors.date'
  | 'setup.errors.endBeforeStart'
  | 'setup.errors.pick'
  | 'setup.errors.tooLong'
  | 'timetable.errors.time'
  | 'timetable.errors.length'
  | 'timetable.errors.link'
  | 'timetable.errors.reason';

const message = (key: TimetableMessageKey) => ({ message: key });
const isoDate = z.string().refine(isIsoDate, message('setup.errors.date'));
const picked = z.string().min(1, message('setup.errors.pick'));
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const time = z.string().refine((value) => TIME.test(value), message('timetable.errors.time'));

/** "09:30" → minutes after midnight. */
export function minutesOf(value: string): number {
  const [h, m] = value.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

const meetLink = cleanString()
  .max(300, message('setup.errors.tooLong'))
  .refine(
    (value) => value === '' || /^https:\/\/\S{4,}$/.test(value),
    message('timetable.errors.link'),
  )
  .transform((value) => (value === '' ? null : value));

export const assignmentSchema = z
  .object({
    teacherId: picked,
    startsOn: isoDate,
    untilYearEnd: z.boolean(),
    endsOn: z.string(),
  })
  .refine((values) => values.untilYearEnd || isIsoDate(values.endsOn), {
    ...message('setup.errors.date'),
    path: ['endsOn'],
  })
  .refine((values) => values.untilYearEnd || values.endsOn >= values.startsOn, {
    ...message('setup.errors.endBeforeStart'),
    path: ['endsOn'],
  });

export type AssignmentForm = z.input<typeof assignmentSchema>;

/** A lecture lasts 15 minutes to 4 hours (the database refuses others). */
function lengthOk(values: { startsAt: string; endsAt: string }): boolean {
  if (!TIME.test(values.startsAt) || !TIME.test(values.endsAt)) return true;
  const minutes = minutesOf(values.endsAt) - minutesOf(values.startsAt);
  return minutes >= 15 && minutes <= 240;
}

export const lectureSchema = z
  .object({
    subjectId: picked,
    teacherId: picked,
    roomId: z.string(),
    weekly: z.boolean(),
    weekday: z.string(),
    date: z.string(),
    startsAt: time,
    endsAt: time,
    meetLink,
    startsOn: z.string(),
    untilYearEnd: z.boolean(),
    endsOn: z.string(),
  })
  .refine(lengthOk, { ...message('timetable.errors.length'), path: ['endsAt'] })
  .refine((values) => !values.weekly || /^[1-7]$/.test(values.weekday), {
    ...message('setup.errors.pick'),
    path: ['weekday'],
  })
  .refine((values) => values.weekly || isIsoDate(values.date), {
    ...message('setup.errors.date'),
    path: ['date'],
  })
  .refine((values) => !values.weekly || isIsoDate(values.startsOn), {
    ...message('setup.errors.date'),
    path: ['startsOn'],
  })
  .refine((values) => !values.weekly || values.untilYearEnd || isIsoDate(values.endsOn), {
    ...message('setup.errors.date'),
    path: ['endsOn'],
  })
  .refine(
    (values) =>
      !values.weekly ||
      values.untilYearEnd ||
      !isIsoDate(values.endsOn) ||
      values.endsOn >= values.startsOn,
    { ...message('setup.errors.endBeforeStart'), path: ['endsOn'] },
  );

export type LectureForm = z.input<typeof lectureSchema>;
export type LectureValues = z.output<typeof lectureSchema>;

/** Cancelling a lecture needs a reason (students see it). */
export const cancelSchema = z.object({
  reason: cleanString()
    .min(1, message('timetable.errors.reason'))
    .max(300, message('setup.errors.tooLong')),
});

export type CancelForm = z.input<typeof cancelSchema>;

/** Moving one lecture: new day, times and room; the reason is optional. */
export const moveSchema = z
  .object({
    date: isoDate,
    startsAt: time,
    endsAt: time,
    roomId: z.string(),
    reason: cleanString().max(300, message('setup.errors.tooLong')),
  })
  .refine(lengthOk, { ...message('timetable.errors.length'), path: ['endsAt'] });

export type MoveForm = z.input<typeof moveSchema>;
export type MoveValues = z.output<typeof moveSchema>;
