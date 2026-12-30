import { z } from 'zod';

import { cleanString } from '@/lib/text';

// Book a demo and Contact (canvas W-Site-Demo, W-Site-Contact). Messages are
// i18n keys; the database checks the same rules (submit_site_lead).
const PHONE = /^\+?[0-9 ]{10,20}$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const demoSchema = z.object({
  name: cleanString().min(1, 'site.form.nameRequired').max(120),
  phone: cleanString().min(1, 'site.form.phoneRequired').regex(PHONE, 'site.form.phoneInvalid'),
  centreName: cleanString().max(120),
  website: z.string(),
});

export const contactSchema = z.object({
  name: cleanString().min(1, 'site.form.nameRequired').max(120),
  reach: cleanString()
    .min(1, 'site.form.reachRequired')
    .refine((v) => PHONE.test(v) || EMAIL.test(v), 'site.form.reachInvalid'),
  message: cleanString().min(1, 'site.form.messageRequired').max(2000),
  website: z.string(),
});

export type DemoInput = z.input<typeof demoSchema>;
export type ContactInput = z.input<typeof contactSchema>;
export type LeadMessageKey =
  | 'site.form.nameRequired'
  | 'site.form.phoneRequired'
  | 'site.form.phoneInvalid'
  | 'site.form.reachRequired'
  | 'site.form.reachInvalid'
  | 'site.form.messageRequired';

/** "a@b.in" is an email; anything else typed in "Phone or email" is a phone. */
export function splitReach(reach: string): { phone?: string; email?: string } {
  const value = reach.trim();
  return EMAIL.test(value) ? { email: value.toLowerCase() } : { phone: value };
}
