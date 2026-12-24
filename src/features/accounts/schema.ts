import { z } from 'zod';

import { optionalRupees, toPaise } from '@/features/fees/schema';
import { RUPEES_PATTERN } from '@/lib/money';
import { ADMIN_PERMISSIONS } from '@/services/api';

// Messages are i18n keys under accounts.errors.

/** Same rule as the database (architecture.md "Auth and Access Model"). */
export const USERNAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{2,29}$/;
const PHONE_PATTERN = /^\+?[0-9 ]{6,20}$/;

export const usernameSchema = z
  .string()
  .trim()
  .min(1, 'accounts.errors.required')
  .regex(USERNAME_PATTERN, 'accounts.errors.usernameFormat');

const optionalEmail = z
  .string()
  .trim()
  .refine((v) => v === '' || z.email().safeParse(v).success, 'accounts.errors.email');
const optionalPhone = z
  .string()
  .trim()
  .refine((v) => v === '' || PHONE_PATTERN.test(v), 'accounts.errors.phone');

export const personDetailsSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, 'accounts.errors.required')
    .max(120, 'accounts.errors.tooLong'),
  contactEmail: optionalEmail,
  contactPhone: optionalPhone,
});
export type PersonDetailsForm = z.input<typeof personDetailsSchema>;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const optionalDate = z.string().refine((v) => v === '' || ISO_DATE.test(v), 'accounts.errors.date');

/** Staff only: students keep these in their admission details. */
const staffInfo = {
  dateOfBirth: optionalDate,
  address: z.string().trim().max(300, 'accounts.errors.tooLong'),
};

/** Edit form of an Admin, and the SuperAdmin's own details. */
export const staffDetailsSchema = personDetailsSchema.extend(staffInfo);
export type StaffDetailsForm = z.input<typeof staffDetailsSchema>;

export const newAdminSchema = staffDetailsSchema.extend({
  username: usernameSchema,
  branchId: z.string().min(1, 'accounts.errors.choose'),
  permissions: z.array(z.enum(ADMIN_PERMISSIONS)),
});
export type NewAdminForm = z.input<typeof newAdminSchema>;

export const renameSchema = z.object({ username: usernameSchema });
export type RenameForm = z.input<typeof renameSchema>;

export const PAY_MODELS = ['fixed_monthly', 'per_lecture', 'per_hour'] as const;

/** Edit form of a teacher; the rate is typed in rupees. */
export const teacherSchema = personDetailsSchema.extend({
  payModel: z.enum(PAY_MODELS),
  rate: z.string().trim().regex(RUPEES_PATTERN, 'accounts.errors.amount'),
  branchIds: z.array(z.string()).min(1, 'accounts.errors.pickBranch'),
  subjectIds: z.array(z.string()),
});
export type TeacherForm = z.input<typeof teacherSchema>;

export const editTeacherSchema = teacherSchema.extend(staffInfo);
export type EditTeacherForm = z.input<typeof editTeacherSchema>;

export const newTeacherSchema = editTeacherSchema.extend({ username: usernameSchema });
export type NewTeacherForm = z.input<typeof newTeacherSchema>;

const optionalText = (max: number) => z.string().trim().max(max, 'accounts.errors.tooLong');

/** Student and parent details: the profile's edit form and admission step 1. */
export const studentSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, 'accounts.errors.required')
    .max(120, 'accounts.errors.tooLong'),
  dateOfBirth: optionalDate,
  schoolName: optionalText(120),
  studentPhone: optionalPhone,
  address: optionalText(300),
  parentName: z
    .string()
    .trim()
    .min(2, 'accounts.errors.required')
    .max(100, 'accounts.errors.tooLong'),
  parentPhone: z
    .string()
    .trim()
    .min(1, 'accounts.errors.required')
    .refine((v) => PHONE_PATTERN.test(v), 'accounts.errors.phone'),
  parentEmail: optionalEmail,
});
export type StudentForm = z.input<typeof studentSchema>;

export const RELATIONS = ['mother', 'father', 'guardian'] as const;

/** The whole admission (stepper); each step validates its own fields. */
export const admissionSchema = studentSchema
  .extend({
    username: usernameSchema,
    relation: z.enum(RELATIONS),
    batchId: z.string().min(1, 'accounts.errors.chooseBatch'),
    paperConsent: z.boolean(),
    consentFormNo: z.string().trim().max(40, 'accounts.errors.tooLong'),
    consentGivenBy: z.string().trim().max(100, 'accounts.errors.tooLong'),
    // Fee step (Unit 19): optional; the plan copies the batch fee.
    feeDiscount: optionalRupees,
    feeScholarship: optionalRupees,
    feeNote: z.string().trim().max(200, 'fees.errors.reason'),
  })
  .superRefine((value, ctx) => {
    const reduced = toPaise(value.feeDiscount) > 0 || toPaise(value.feeScholarship) > 0;
    if (reduced && value.feeNote.length < 3)
      ctx.addIssue({ code: 'custom', path: ['feeNote'], message: 'fees.errors.reason' });
    if (!value.paperConsent) return;
    if (value.consentFormNo === '') {
      ctx.addIssue({
        code: 'custom',
        path: ['consentFormNo'],
        message: 'accounts.errors.required',
      });
    }
    if (value.consentGivenBy.length < 2) {
      ctx.addIssue({
        code: 'custom',
        path: ['consentGivenBy'],
        message: 'accounts.errors.required',
      });
    }
  });
export type AdmissionForm = z.input<typeof admissionSchema>;

/** Fields checked before leaving each step. */
export const ADMISSION_STEPS = [
  [
    'username',
    'fullName',
    'dateOfBirth',
    'schoolName',
    'studentPhone',
    'address',
    'parentName',
    'relation',
    'parentPhone',
    'parentEmail',
  ],
  ['batchId'],
  ['paperConsent', 'consentFormNo', 'consentGivenBy'],
  ['feeDiscount', 'feeScholarship', 'feeNote'],
  [],
] as const satisfies readonly (readonly (keyof AdmissionForm)[])[];
