// "Forgot password" (Unit 12): input and the link to the app. Pure code,
// tested with Jest.
import { z } from 'npm:zod@4';

export const RESETS_PER_HOUR = 3;

export const requestResetInput = z.object({
  username: z.string().trim().min(3).max(30),
  /** The centre's code (SaaS): usernames are unique only within a centre. */
  centre: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-]{2,29}$/),
});

/** {APP_URL}/reset-password?token_hash=…&type=recovery */
export function resetLink(appUrl: string, tokenHash: string): string {
  const base = appUrl.replace(/\/+$/, '');
  if (!/^https?:\/\//.test(base)) throw new Error('APP_URL must start with http:// or https://');
  return `${base}/reset-password?token_hash=${encodeURIComponent(tokenHash)}&type=recovery`;
}
