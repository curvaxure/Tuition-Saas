import { z } from 'zod';

import { addDays, isIsoDate, todayIst } from '@/lib/dates';
import { RUPEES_PATTERN, rupeesToPaise } from '@/lib/money';

const rupees = z
  .string()
  .trim()
  .regex(RUPEES_PATTERN, 'fees.errors.amount')
  .refine((text) => rupeesToPaise(text) > 0, 'fees.errors.amount');

export const paymentSchema = z
  .object({
    amount: rupees,
    mode: z.enum(['cash', 'upi', 'bank', 'cheque']),
    reference: z.string().trim().max(60, 'fees.errors.referenceLong'),
    paidOn: z.string().refine(isIsoDate, 'fees.errors.date'),
  })
  .superRefine((value, ctx) => {
    if (value.mode === 'cheque' && !value.reference)
      ctx.addIssue({ code: 'custom', path: ['reference'], message: 'fees.errors.chequeNumber' });
    if (value.paidOn > todayIst() || value.paidOn < addDays(todayIst(), -365))
      ctx.addIssue({ code: 'custom', path: ['paidOn'], message: 'fees.errors.date' });
  });

export type PaymentForm = z.input<typeof paymentSchema>;

export const reverseSchema = z.object({
  reason: z.string().trim().min(3, 'fees.errors.reason').max(300, 'fees.errors.reason'),
});

export type ReverseForm = z.input<typeof reverseSchema>;

const feeRupees = z.string().trim().regex(RUPEES_PATTERN, 'fees.errors.amount');

export const batchFeeSchema = z
  .object({
    installment1: feeRupees,
    installment1DueOn: z.string().refine(isIsoDate, 'fees.errors.dueDate'),
    installment2: feeRupees,
    installment2DueOn: z.string().refine(isIsoDate, 'fees.errors.dueDate'),
  })
  .superRefine((value, ctx) => {
    if (
      isIsoDate(value.installment1DueOn) &&
      isIsoDate(value.installment2DueOn) &&
      value.installment2DueOn <= value.installment1DueOn
    )
      ctx.addIssue({
        code: 'custom',
        path: ['installment2DueOn'],
        message: 'fees.errors.dueOrder',
      });
  });

export type BatchFeeForm = z.input<typeof batchFeeSchema>;

/** Rupees or empty (an empty amount is zero). */
export const optionalRupees = z
  .string()
  .trim()
  .refine((text) => text === '' || RUPEES_PATTERN.test(text), 'fees.errors.amount');

export const planSchema = z
  .object({
    discount: optionalRupees,
    scholarship: optionalRupees,
    opening: optionalRupees,
    note: z.string().trim().max(200, 'fees.errors.reason'),
  })
  .superRefine((value, ctx) => {
    const reduced =
      (value.discount && rupeesToPaise(value.discount) > 0) ||
      (value.scholarship && rupeesToPaise(value.scholarship) > 0);
    if (reduced && value.note.length < 3)
      ctx.addIssue({ code: 'custom', path: ['note'], message: 'fees.errors.reason' });
  });

export type PlanForm = z.input<typeof planSchema>;

/** "" → 0, "1250.5" → 125050. */
export const toPaise = (text: string) => (text.trim() ? rupeesToPaise(text) : 0);

export const adjustmentSchema = z.object({
  kind: z.enum(['discount', 'scholarship', 'fine', 'waiver']),
  amount: rupees,
  reason: z.string().trim().min(3, 'fees.errors.reason').max(300, 'fees.errors.reason'),
});

export type AdjustmentForm = z.input<typeof adjustmentSchema>;

export const refundSchema = paymentSchema.and(
  z.object({
    reason: z.string().trim().min(3, 'fees.errors.reason').max(300, 'fees.errors.reason'),
  }),
);

export type RefundForm = z.input<typeof refundSchema>;

export const fineSettingsSchema = z.object({
  enabled: z.boolean(),
  graceDays: z
    .string()
    .trim()
    .regex(/^\d{1,2}$/, 'fees.errors.graceDays')
    .refine((text) => Number(text) <= 90, 'fees.errors.graceDays'),
  amount: rupees.refine((text) => {
    const paise = rupeesToPaise(text);
    return paise >= 100 && paise <= 10_000_000;
  }, 'fees.errors.fineAmount'),
});

export type FineSettingsForm = z.input<typeof fineSettingsSchema>;
