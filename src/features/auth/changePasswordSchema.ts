import { z } from 'zod';

/** Messages are i18n keys; the screen translates them. */
export type ChangePasswordMessageKey =
  | 'auth.passwordTooShort'
  | 'auth.passwordTooLong'
  | 'auth.passwordNeedsLetterAndNumber'
  | 'auth.passwordsDiffer';

const message = (key: ChangePasswordMessageKey) => ({ message: key });

// 8 to 72 characters (72 is the bcrypt limit Supabase Auth uses), with
// at least one letter and one digit (owner, 2026-12-10). Symbols are
// allowed but not required.
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;

/** The rules shown as a live checklist under the new-password field. */
export const PASSWORD_RULES = [
  { key: 'auth.ruleLength', test: (value: string) => value.length >= PASSWORD_MIN },
  { key: 'auth.ruleLetter', test: (value: string) => /[A-Za-z]/.test(value) },
  { key: 'auth.ruleNumber', test: (value: string) => /[0-9]/.test(value) },
] as const;

export type PasswordRuleKey = (typeof PASSWORD_RULES)[number]['key'];

export const changePasswordSchema = z
  .object({
    newPassword: z
      .string()
      .min(PASSWORD_MIN, message('auth.passwordTooShort'))
      .max(PASSWORD_MAX, message('auth.passwordTooLong'))
      .regex(/[A-Za-z]/, message('auth.passwordNeedsLetterAndNumber'))
      .regex(/[0-9]/, message('auth.passwordNeedsLetterAndNumber')),
    confirmPassword: z.string(),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    ...message('auth.passwordsDiffer'),
    path: ['confirmPassword'],
  });

export type ChangePasswordInput = z.input<typeof changePasswordSchema>;
export type ChangePasswordOutput = z.output<typeof changePasswordSchema>;
