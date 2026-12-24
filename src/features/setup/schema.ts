import { z } from 'zod';

import { isIsoDate } from '@/lib/dates';

// Form schemas for the setup screens. They repeat the database checks
// (migrations …0200_organisation, …0900, Unit 07) so mistakes show in the
// form before saving. Messages are i18n keys; the screens translate them.

export type SetupMessageKey =
  | 'setup.errors.required'
  | 'setup.errors.tooLong'
  | 'setup.errors.branchCode'
  | 'setup.errors.phone'
  | 'setup.errors.yearLabel'
  | 'setup.errors.date'
  | 'setup.errors.endBeforeStart'
  | 'setup.errors.capacity'
  | 'setup.errors.sortOrder'
  | 'setup.errors.pickBranch'
  | 'setup.errors.pickBatch'
  | 'setup.errors.pick';

const message = (key: SetupMessageKey) => ({ message: key });

const name = (max: number) =>
  z
    .string()
    .trim()
    .min(1, message('setup.errors.required'))
    .max(max, message('setup.errors.tooLong'));

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, message('setup.errors.tooLong'))
    .transform((value) => (value === '' ? null : value));

const isoDate = z.string().refine(isIsoDate, message('setup.errors.date'));

const wholeNumber = (min: number, max: number, key: SetupMessageKey) =>
  z
    .string()
    .trim()
    .refine((value) => /^\d+$/.test(value) && Number(value) >= min && Number(value) <= max, {
      ...message(key),
    })
    .transform(Number);

const picked = z.string().min(1, message('setup.errors.pick'));

export const branchSchema = z.object({
  code: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .refine((value) => /^[A-Z]{4}$/.test(value), message('setup.errors.branchCode')),
  name: name(120),
  address: optionalText(500),
  phone: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || /^\+?[0-9 ]{6,20}$/.test(value),
      message('setup.errors.phone'),
    )
    .transform((value) => (value === '' ? null : value)),
  receiptFooter: optionalText(300),
  isActive: z.boolean(),
});

export const yearSchema = z
  .object({
    label: z
      .string()
      .trim()
      .refine((value) => /^\d{4}-\d{2}$/.test(value), message('setup.errors.yearLabel')),
    startsOn: isoDate,
    endsOn: isoDate,
  })
  .refine((values) => values.endsOn > values.startsOn, {
    ...message('setup.errors.endBeforeStart'),
    path: ['endsOn'],
  });

export const catalogSchema = z.object({ name: name(80), isActive: z.boolean() });

export const roomSchema = z.object({
  name: name(80),
  capacity: wholeNumber(1, 1000, 'setup.errors.capacity'),
  isActive: z.boolean(),
});

export const classSchema = z.object({
  name: name(80),
  sortOrder: wholeNumber(0, 1000, 'setup.errors.sortOrder'),
  isActive: z.boolean(),
  branchIds: z.array(z.string()).min(1, message('setup.errors.pickBranch')),
});

export const subjectSchema = z.object({
  name: name(80),
  isActive: z.boolean(),
  branchIds: z.array(z.string()).min(1, message('setup.errors.pickBranch')),
  batchIds: z.array(z.string()),
});

export const batchSchema = z.object({
  name: name(80),
  classId: picked,
  boardId: picked,
  mediumId: picked,
  shift: z.enum(['morning', 'evening']),
  isActive: z.boolean(),
  // Empty: follow the class (or the year).
  startsOn: z.union([z.literal(''), isoDate]).transform((value) => value || null),
});

export const holidaySchema = z
  .object({
    reason: name(120),
    startsOn: isoDate,
    endsOn: isoDate,
    batchIds: z.array(z.string()).min(1, message('setup.errors.pickBatch')),
  })
  .refine((values) => values.endsOn >= values.startsOn, {
    ...message('setup.errors.endBeforeStart'),
    path: ['endsOn'],
  });

export type BranchForm = z.input<typeof branchSchema>;
export type YearForm = z.input<typeof yearSchema>;
export type CatalogForm = z.input<typeof catalogSchema>;
export type RoomForm = z.input<typeof roomSchema>;
export type ClassForm = z.input<typeof classSchema>;
export type SubjectForm = z.input<typeof subjectSchema>;
export type BatchForm = z.input<typeof batchSchema>;
export type HolidayForm = z.input<typeof holidaySchema>;
