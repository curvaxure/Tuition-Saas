import { z } from 'zod';

import { cleanString } from '@/lib/text';

// Billing details form (save_billing_details). Repeats the database checks
// on centres.billing_* and gstin. Messages are i18n keys.

export type BillingMessageKey =
  'setup.errors.required' | 'setup.errors.tooLong' | 'billing.gstinInvalid';

const message = (key: BillingMessageKey) => ({ message: key });

export const GSTIN_PATTERN = /^[0-9]{2}[A-Z0-9]{10}[0-9A-Z]Z[0-9A-Z]$/;

export const billingDetailsSchema = z.object({
  name: cleanString()
    .min(1, message('setup.errors.required'))
    .max(120, message('setup.errors.tooLong')),
  address: cleanString().max(300, message('setup.errors.tooLong')),
  state: cleanString().max(60, message('setup.errors.tooLong')),
  gstin: cleanString()
    .transform((value) => value.toUpperCase())
    .refine((value) => value === '' || GSTIN_PATTERN.test(value), message('billing.gstinInvalid')),
});

export type BillingDetailsForm = z.input<typeof billingDetailsSchema>;
