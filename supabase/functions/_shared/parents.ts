// Input of create-parent-login (M3) and the arguments it passes to
// create_parent_rows(). Pure code: tested with Jest
// (src/services/__tests__/parentFunctions.test.ts).
import { z } from 'npm:zod@4';

import { USERNAME } from './accounts.ts';
import { cleanString } from './text.ts';

const PHONE = /^\+?[0-9 ]{6,20}$/;
/** Empty strings from forms count as "not given". */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    schema.optional(),
  );

export const RELATIONS = ['mother', 'father', 'guardian'] as const;

export const createParentLoginInput = z.object({
  student_id: z.uuid(),
  username: z.string().trim().regex(USERNAME),
  full_name: cleanString().min(2).max(100),
  relation: z.enum(RELATIONS),
  contact_phone: optional(z.string().trim().regex(PHONE)),
  contact_email: optional(z.email().max(254)),
});

export type CreateParentLoginInput = z.infer<typeof createParentLoginInput>;

/** Arguments for create_parent_rows(). */
export function createParentArgs(input: CreateParentLoginInput, userId: string) {
  return {
    p_user_id: userId,
    p_username: input.username,
    p_full_name: input.full_name,
    p_student: input.student_id,
    p_relation: input.relation,
    p_phone: input.contact_phone ?? null,
    p_email: input.contact_email ?? null,
  };
}
