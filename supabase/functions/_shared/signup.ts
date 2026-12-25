// Sign up (SaaS unit M1b): what signup-start takes and answers.
import { z } from 'npm:zod@4';

export const signupStartInput = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/),
});

export type SignupStartInput = z.infer<typeof signupStartInput>;

/** signup_email_state(): what sign up may do with the email. */
export type SignupEmailState = 'new' | 'pending' | 'in_use';

export function isSignupEmailState(value: unknown): value is SignupEmailState {
  return value === 'new' || value === 'pending' || value === 'in_use';
}
