// Inputs of the account functions and the helpers they share. Pure code:
// tested with Jest (src/services/__tests__/accountFunctions.test.ts).
import { z } from 'npm:zod@4';
import { cleanString } from './text.ts';

export const USERNAME = /^[A-Za-z0-9][A-Za-z0-9._-]{2,29}$/;
const PHONE = /^\+?[0-9 ]{6,20}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const username = z.string().trim().regex(USERNAME);
const fullName = cleanString().min(1).max(120);
const id = z.uuid();
const phone = z.string().trim().regex(PHONE);
const email = z.email().max(254);
/** Empty strings from forms count as "not given". */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    schema.optional(),
  );

const staffContact = {
  contact_email: optional(email),
  contact_phone: optional(phone),
};

export const PERMISSIONS = [
  'fees',
  'teacher_pay',
  'accounts',
  'academics',
  'enquiries',
  'reports',
  'announcements',
] as const;

export const createAccountInput = z.discriminatedUnion('role', [
  z.object({
    role: z.literal('admin'),
    username,
    full_name: fullName,
    branch_id: id,
    permissions: z.array(z.enum(PERMISSIONS)).max(PERMISSIONS.length),
    ...staffContact,
  }),
  z.object({
    role: z.literal('teacher'),
    username,
    full_name: fullName,
    branch_ids: z.array(id).min(1).max(20),
    pay_model: z.enum(['fixed_monthly', 'per_lecture', 'per_hour']),
    rate_paise: z.int().min(0).max(100_000_000),
    subject_ids: z.array(id).max(100),
    ...staffContact,
  }),
  z.object({
    role: z.literal('student'),
    username,
    full_name: fullName,
    branch_id: id,
    batch_id: id,
    parent_name: cleanString().min(2).max(100),
    parent_phone: phone,
    parent_email: optional(email),
    student_phone: optional(phone),
    date_of_birth: optional(z.string().regex(ISO_DATE)),
    address: optional(cleanString().min(1).max(300)),
    school_name: optional(cleanString().min(1).max(120)),
    paper_consent: z
      .object({
        given_by_name: cleanString().min(2).max(100),
        relation: z.enum(['mother', 'father', 'guardian']),
        form_no: z.string().trim().min(1).max(40),
      })
      .optional(),
  }),
]);

export type CreateAccountInput = z.infer<typeof createAccountInput>;

export const resetPasswordInput = z.object({ user_id: id });
export const changeUsernameInput = z.object({ user_id: id, username });

/** Arguments for create_account_rows(). */
export function createAccountArgs(input: CreateAccountInput, userId: string) {
  const { role, username: name, full_name, ...rest } = input;
  let branchIds: string[];
  let details: Record<string, unknown>;
  if (rest && 'branch_ids' in rest) {
    const { branch_ids, ...teacher } = rest;
    branchIds = branch_ids;
    details = teacher;
  } else {
    const { branch_id, ...other } = rest as { branch_id: string } & Record<string, unknown>;
    branchIds = [branch_id];
    details = other;
  }
  return {
    p_user_id: userId,
    p_role: role,
    p_username: name,
    p_full_name: full_name,
    p_branch_ids: branchIds,
    p_details: details,
  };
}

/**
 * A centre's login domain: {centre code}.login.{app domain}. Every staff and
 * student login of the centre is {username}@ this domain (SaaS, unit S03).
 */
export function centreLoginDomain(centreCode: string, appDomain: string): string {
  const code = centreCode.trim().toLowerCase();
  const domain = appDomain.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{2,29}$/.test(code)) throw new Error('Not a centre code');
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) throw new Error('Not an app domain');
  return `${code}.login.${domain}`;
}

/** True for an internal login address (made from a username), false for a real email. */
export function isUsernameLogin(address: string): boolean {
  return /^[^@]+@[a-z0-9-]+\.login\./.test(address.toLowerCase());
}

/** The internal login address: lower-cased username at the client's login domain. */
export function loginEmail(name: string, domain: string): string {
  return `${name.trim().toLowerCase()}@${domain}`;
}

export function domainOf(address: string): string {
  const domain = address.split('@')[1];
  if (!domain) throw new Error('Not an email address');
  return domain;
}

const LOWER = 'abcdefghjkmnpqrstuvwxyz';
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const DIGITS = '23456789';
// Easy to read out and type on a phone keyboard; all in Auth's symbol set.
const SYMBOLS = '@#$%&*';
const ALPHABET = LOWER + UPPER + DIGITS;

/**
 * A temporary password: 12 characters without look-alikes (0/O, 1/l/I),
 * with a small letter, a capital letter and a digit, and a symbol as the
 * last character, so it meets the strictest Auth password setting
 * (lower_upper_letters_digits_symbols, R3L-2) as well as the app's rules.
 */
export function temporaryPassword(
  random: (count: number) => Uint32Array = (count) =>
    crypto.getRandomValues(new Uint32Array(count)),
): string {
  for (;;) {
    const draw = random(12);
    const head = Array.from(draw.subarray(0, 11), (n) => ALPHABET[n % ALPHABET.length]).join('');
    const chars = head + SYMBOLS[(draw[11] ?? 0) % SYMBOLS.length];
    if (/[a-z]/.test(chars) && /[A-Z]/.test(chars) && /[0-9]/.test(chars)) return chars;
  }
}
