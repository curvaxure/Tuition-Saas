import { z } from 'zod';

import { RELATIONS } from '@/services/api';

/** Messages are i18n keys; the screen translates them. */
export type ConsentMessageKey =
  'consent.nameRequired' | 'consent.relationRequired' | 'consent.agreeRequired';

const message = (key: ConsentMessageKey) => ({ message: key });

// Same limits as the consents table (given_by_name 2-100 characters).
export const consentSchema = z.object({
  givenByName: z
    .string()
    .trim()
    .min(2, message('consent.nameRequired'))
    .max(100, message('consent.nameRequired')),
  relation: z.enum(RELATIONS, message('consent.relationRequired')),
  agreed: z.boolean().refine((value) => value, message('consent.agreeRequired')),
});

export type ConsentInput = z.input<typeof consentSchema>;
export type ConsentOutput = z.output<typeof consentSchema>;
