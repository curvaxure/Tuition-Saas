// What a payment would clear, worked out the way fee_installment_status()
// does in SQL: credits (discounts, scholarships, waivers, payments less
// refunds) go to the opening due first, then installment 1, then 2.
// Fines are owed on top and are cleared after the installments.
import type { StudentFees } from '@/services/feesApi';

export interface CoverLine {
  /** 0 for the opening due (last year's balance), else the installment number. */
  seq: number;
  amountPaise: number;
  /** Of this item, what the payment pays. */
  paysPaise: number;
  /** True when this payment finishes paying the item. */
  clears: boolean;
}

export interface CoverPreview {
  lines: CoverLine[];
  /** Left after the opening due and installments: fines, then paid ahead. */
  restPaise: number;
}

function covered(items: { seq: number; amountPaise: number }[], credits: number) {
  let left = credits;
  return items.map((item) => {
    const cover = Math.min(Math.max(left, 0), item.amountPaise);
    left -= cover;
    return cover;
  });
}

export function previewCover(fees: StudentFees, amountPaise: number): CoverPreview {
  const t = fees.totals;
  const items = [
    ...(t.openingPaise > 0 ? [{ seq: 0, amountPaise: t.openingPaise }] : []),
    ...fees.installments.map((i) => ({ seq: i.seq, amountPaise: i.amountPaise })),
  ];
  const credits =
    t.discountsPaise + t.scholarshipsPaise + t.waiversPaise + t.paidPaise - t.refundedPaise;
  const before = covered(items, credits);
  const after = covered(items, credits + amountPaise);
  const lines = items
    .map((item, index) => ({
      seq: item.seq,
      amountPaise: item.amountPaise,
      paysPaise: after[index] - before[index],
      clears: after[index] >= item.amountPaise && before[index] < item.amountPaise,
    }))
    .filter((line) => line.paysPaise > 0);
  const used = lines.reduce((sum, line) => sum + line.paysPaise, 0);
  return { lines, restPaise: amountPaise - used };
}
