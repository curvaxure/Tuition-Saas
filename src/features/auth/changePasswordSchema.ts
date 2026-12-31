import { z } from 'zod';

/** Messages are i18n keys; the screen translates them. */
export type ChangePasswordMessageKey =
  | 'auth.passwordTooShort'
  | 'auth.passwordTooLong'
  | 'auth.passwordNeedsKinds'
  | 'auth.passwordsDiffer';

const message = (key: ChangePasswordMessageKey) => ({ message: key });

// These rules must match the hosted project's Auth password setting
// (Authentication > Providers > Email: minimum length and "Password
// requirements"), mirrored in supabase/config.jsonc. The live project asks
// for a small letter, a capital letter, a digit and a symbol (round 3,
// R3L-2); a password the screen accepts but Auth refuses reads as a broken
// form. 72 is the bcrypt limit Supabase Auth uses.
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;

// Auth counts only these ASCII characters as letters, digits and symbols
// (GoTrue's lower_upper_letters_digits_symbols set).
const LOWER = /[a-z]/;
const UPPER = /[A-Z]/;
const DIGIT = /[0-9]/;
const SYMBOL = /[!@#$%^&*()_+\-=[\]{};'\\:"|<>?,./`~]/;

/** The rules shown as a live checklist under the new-password field. */
export const PASSWORD_RULES = [
  { key: 'auth.ruleLength', test: (value: string) => value.length >= PASSWORD_MIN },
  { key: 'auth.ruleLower', test: (value: string) => LOWER.test(value) },
  { key: 'auth.ruleUpper', test: (value: string) => UPPER.test(value) },
  { key: 'auth.ruleNumber', test: (value: string) => DIGIT.test(value) },
  { key: 'auth.ruleSymbol', test: (value: string) => SYMBOL.test(value) },
] as const;

export type PasswordRuleKey = (typeof PASSWORD_RULES)[number]['key'];

export const changePasswordSchema = z
  .object({
    newPassword: z
      .string()
      .min(PASSWORD_MIN, message('auth.passwordTooShort'))
      .max(PASSWORD_MAX, message('auth.passwordTooLong'))
      .regex(LOWER, message('auth.passwordNeedsKinds'))
      .regex(UPPER, message('auth.passwordNeedsKinds'))
      .regex(DIGIT, message('auth.passwordNeedsKinds'))
      .regex(SYMBOL, message('auth.passwordNeedsKinds')),
    confirmPassword: z.string(),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    ...message('auth.passwordsDiffer'),
    path: ['confirmPassword'],
  });

export type ChangePasswordInput = z.input<typeof changePasswordSchema>;
export type ChangePasswordOutput = z.output<typeof changePasswordSchema>;
