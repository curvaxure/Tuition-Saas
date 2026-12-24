import { z } from 'zod';

import { isEmailLogin, isValidUsername, normaliseUsername } from '@/lib/username';

/** Messages are i18n keys; the screen translates them. */
export type SignInMessageKey =
  'auth.usernameRequired' | 'auth.usernameInvalid' | 'auth.passwordRequired';

const message = (key: SignInMessageKey) => ({ message: key });

export const signInSchema = z.object({
  username: z
    .string()
    .trim()
    .min(1, message('auth.usernameRequired'))
    // A Centre head or platform staff types their email instead (SaaS).
    .refine((v) => isValidUsername(v) || isEmailLogin(v), message('auth.usernameInvalid'))
    .transform(normaliseUsername),
  password: z.string().min(1, message('auth.passwordRequired')),
});

export type SignInInput = z.input<typeof signInSchema>;
export type SignInOutput = z.output<typeof signInSchema>;
