import { z } from 'zod';

import { usernameSchema } from '@/features/accounts/schema';
import { RELATIONS } from '@/services/parentApi';

// The office's form for a parent's login (M3). Messages are i18n keys
// under accounts.errors, like the other account forms.

const PHONE_PATTERN = /^\+?[0-9 ]{6,20}$/;

export const parentLoginSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'accounts.errors.required')
    .max(100, 'accounts.errors.tooLong'),
  relation: z.enum(RELATIONS as ['mother', 'father', 'guardian'], 'accounts.errors.choose'),
  username: usernameSchema,
  contactPhone: z
    .string()
    .trim()
    .refine((v) => v === '' || PHONE_PATTERN.test(v), 'accounts.errors.phone'),
  contactEmail: z
    .string()
    .trim()
    .refine((v) => v === '' || z.email().safeParse(v).success, 'accounts.errors.email'),
});

export type ParentLoginForm = z.infer<typeof parentLoginSchema>;
