// Calendar dates (no time) travel as ISO strings "YYYY-MM-DD", exactly as
// Postgres `date` columns return them. Formatting uses UTC so a date never
// shifts by a day in the viewer's time zone.

const DAY = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const DAY_MONTH = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for a real calendar date written as YYYY-MM-DD. */
export function isIsoDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const date = fromIsoDate(value);
  return date.getUTCDate() === Number(match[3]) && date.getUTCMonth() + 1 === Number(match[2]);
}

/** "2026-12-09" → Date at 00:00 UTC. */
export function fromIsoDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1));
}

/** Date → "YYYY-MM-DD", using the date as the user sees it (local time). */
export function toIsoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Completed years from a date of birth to `today` (both "YYYY-MM-DD"). */
export function ageOn(dateOfBirth: string, today: string): number {
  const years = Number(today.slice(0, 4)) - Number(dateOfBirth.slice(0, 4));
  return today.slice(5) < dateOfBirth.slice(5) ? years - 1 : years;
}

/** "9 Dec 2026" */
export function formatDate(value: string): string {
  return DAY.format(fromIsoDate(value));
}

/** "2 Nov – 15 Nov 2026", or "9 Dec 2026" for a single day. */
export function formatDateRange(from: string, to: string): string {
  if (from === to) return formatDate(from);
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  const start = sameYear ? DAY_MONTH.format(fromIsoDate(from)) : formatDate(from);
  return `${start} – ${formatDate(to)}`;
}

/** Whole days from `from` to `to`, both included. */
export function daysInRange(from: string, to: string): number {
  return Math.round((fromIsoDate(to).getTime() - fromIsoDate(from).getTime()) / 86_400_000) + 1;
}

// Moments (timestamps) are shown in IST, like lecture times: the business
// works in IST whatever the device's zone (R3L-5: doubt pages said
// "30 Dec, 9:13 pm" on a UTC device for a doubt asked 31 Dec, 2:43 am IST).
const MOMENT_TIME = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  hour: 'numeric',
  minute: '2-digit',
});
const MOMENT_DAY = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: 'numeric',
  month: 'short',
});
const MOMENT_DAY_YEAR = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** "10:42 am" today, "9 Dec, 10:42 am" this year, "9 Dec 2025" before that (IST). */
export function formatMoment(value: string, now: Date = new Date()): string {
  const at = new Date(value);
  const day = istDate(at);
  const today = istDate(now);
  if (day === today) return MOMENT_TIME.format(at);
  if (day.slice(0, 4) === today.slice(0, 4)) {
    return `${MOMENT_DAY.format(at)}, ${MOMENT_TIME.format(at)}`;
  }
  return MOMENT_DAY_YEAR.format(at);
}

// The business works in IST only (architecture.md). Lecture times are
// shown and entered in IST whatever the device's time zone.
const IST = 'Asia/Kolkata';
const IST_PARTS = new Intl.DateTimeFormat('en-GB', {
  timeZone: IST,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const IST_TIME = new Intl.DateTimeFormat('en-IN', {
  timeZone: IST,
  hour: 'numeric',
  minute: '2-digit',
});
const WEEKDAY_DAY = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const WEEKDAY_LONG = new Intl.DateTimeFormat('en-IN', { weekday: 'long', timeZone: 'UTC' });

function istParts(value: string | Date): Record<string, string> {
  const at = typeof value === 'string' ? new Date(value) : value;
  return Object.fromEntries(IST_PARTS.formatToParts(at).map((part) => [part.type, part.value]));
}

/** The IST calendar date of a moment: "2026-12-14". */
export function istDate(value: string | Date): string {
  const p = istParts(value);
  return `${p.year}-${p.month}-${p.day}`;
}

/** The IST clock time of a moment: "09:30". */
export function istClock(value: string | Date): string {
  const p = istParts(value);
  return `${p.hour === '24' ? '00' : p.hour}:${p.minute}`;
}

/** "9:30 am" in IST. */
export function formatIstTime(value: string): string {
  return IST_TIME.format(new Date(value));
}

/** "2026-12-14" + "09:30" → the ISO moment at that IST time. */
export function istInstant(date: string, clock: string): string {
  return new Date(`${date}T${clock}:00+05:30`).toISOString();
}

/** Today's date in IST. */
export function todayIst(): string {
  return istDate(new Date());
}

/** "2026-12-14" plus n days. */
export function addDays(value: string, days: number): string {
  const date = fromIsoDate(value);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** 1 = Monday ... 7 = Sunday. */
export function isoWeekday(value: string): number {
  return ((fromIsoDate(value).getUTCDay() + 6) % 7) + 1;
}

/** The Monday of the week the date is in. */
export function mondayOf(value: string): string {
  return addDays(value, 1 - isoWeekday(value));
}

/** The first day of the date's month: "2026-12-14" → "2026-12-01". */
export function firstOfMonth(value: string): string {
  return `${value.slice(0, 7)}-01`;
}

/** A first-of-month date moved by n months. */
export function addMonths(value: string, months: number): string {
  const date = fromIsoDate(value);
  date.setUTCMonth(date.getUTCMonth() + months, 1);
  return date.toISOString().slice(0, 10);
}

/** "Mon, 14 Dec" */
export function formatDayShort(value: string): string {
  return WEEKDAY_DAY.format(fromIsoDate(value));
}

/**
 * "Mon, 14 Dec" in this year (IST), "Mon, 15 Jun 2026" in any other, so a
 * date months ago never reads as one still to come (R3L-8).
 */
export function formatDayShortYear(value: string, today: string = todayIst()): string {
  const day = formatDayShort(value);
  return value.slice(0, 4) === today.slice(0, 4) ? day : `${day} ${value.slice(0, 4)}`;
}

const WEEKDAY_DAY_LONG = new Intl.DateTimeFormat('en-IN', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

/**
 * A lecture's day and IST times: "Mon, 14 Dec, 9:15 pm – 10:15 pm", or
 * without the end time when it is not known. IST whatever the device zone.
 */
export function formatIstSlot(startsAt: string, endsAt?: string | null): string {
  const day = formatDayShort(istDate(startsAt));
  const end = endsAt ? ` – ${formatIstTime(endsAt)}` : '';
  return `${day}, ${formatIstTime(startsAt)}${end}`;
}

/** "Monday, 14 December" */
export function formatDayLong(value: string): string {
  return WEEKDAY_DAY_LONG.format(fromIsoDate(value));
}

/** "Monday" for 1 ... "Sunday" for 7. */
export function weekdayName(weekday: number): string {
  return WEEKDAY_LONG.format(fromIsoDate(addDays('2026-12-14', weekday - 1)));
}

const MONTH_YEAR = new Intl.DateTimeFormat('en-IN', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/** "2026-11-01" → "November 2026". */
export function formatMonth(value: string): string {
  return MONTH_YEAR.format(fromIsoDate(value));
}

/** First days of the last `count` months up to this one (IST), newest first. */
export function recentMonths(count: number, today: string = todayIst()): string[] {
  const [year = 0, month = 1] = today.split('-').map(Number);
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 - index, 1));
    return date.toISOString().slice(0, 10);
  });
}
