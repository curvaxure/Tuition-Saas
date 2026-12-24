import type { FeeTotals, StudentFees } from '@/services/feesApi';

import { previewCover } from '../coverage';
import { batchFeeSchema, paymentSchema } from '../schema';
import { todayIst } from '@/lib/dates';

const zero: FeeTotals = {
  openingPaise: 0,
  installmentsPaise: 5000000,
  installmentsDuePaise: 3000000,
  finesPaise: 0,
  discountsPaise: 0,
  scholarshipsPaise: 0,
  waiversPaise: 0,
  paidPaise: 0,
  refundedPaise: 0,
  dueNowPaise: 3000000,
  outstandingPaise: 5000000,
  carriedPaise: 0,
};

function fees(totals: Partial<FeeTotals>): StudentFees {
  return {
    planId: 'p1',
    academicYearId: 'y1',
    yearLabel: '2026-27',
    batchName: '10 CBSE',
    totals: { ...zero, ...totals },
    installments: [
      {
        id: 'i1',
        seq: 1,
        amountPaise: 3000000,
        dueOn: '2026-06-15',
        coveredPaise: 0,
        status: 'overdue',
      },
      {
        id: 'i2',
        seq: 2,
        amountPaise: 2000000,
        dueOn: '2027-01-15',
        coveredPaise: 0,
        status: 'upcoming',
      },
    ],
    adjustments: [],
    payments: [],
    refunds: [],
    reminders: [],
  };
}

describe('previewCover', () => {
  it('pays the oldest installment first', () => {
    expect(previewCover(fees({}), 1000000)).toEqual({
      lines: [{ seq: 1, amountPaise: 3000000, paysPaise: 1000000, clears: false }],
      restPaise: 0,
    });
  });

  it('finishes installment 1 then starts 2, counting earlier payments and discounts', () => {
    const preview = previewCover(fees({ paidPaise: 1500000, discountsPaise: 500000 }), 1500000);
    expect(preview.lines).toEqual([
      { seq: 1, amountPaise: 3000000, paysPaise: 1000000, clears: true },
      { seq: 2, amountPaise: 2000000, paysPaise: 500000, clears: false },
    ]);
  });

  it("clears last year's balance before the installments", () => {
    const preview = previewCover(fees({ openingPaise: 400000 }), 500000);
    expect(preview.lines.map((l) => [l.seq, l.paysPaise, l.clears])).toEqual([
      [0, 400000, true],
      [1, 100000, false],
    ]);
  });

  it('leaves the rest for fines or paying ahead', () => {
    expect(previewCover(fees({ paidPaise: 5000000 }), 20000)).toEqual({
      lines: [],
      restPaise: 20000,
    });
  });
});

describe('paymentSchema', () => {
  const base = { amount: '12500', mode: 'cash', reference: '', paidOn: todayIst() };
  it('takes rupees and today', () => {
    expect(paymentSchema.safeParse(base).success).toBe(true);
  });
  it('needs a cheque number, a positive amount and a date not in the future', () => {
    expect(paymentSchema.safeParse({ ...base, mode: 'cheque' }).success).toBe(false);
    expect(paymentSchema.safeParse({ ...base, amount: '0' }).success).toBe(false);
    expect(paymentSchema.safeParse({ ...base, amount: '12,500' }).success).toBe(false);
    expect(paymentSchema.safeParse({ ...base, paidOn: '2999-01-01' }).success).toBe(false);
  });
});

describe('batchFeeSchema', () => {
  it('needs installment 2 due after installment 1', () => {
    const fee = {
      installment1: '30000',
      installment1DueOn: '2026-06-15',
      installment2: '20000',
      installment2DueOn: '2026-06-15',
    };
    expect(batchFeeSchema.safeParse(fee).success).toBe(false);
    expect(batchFeeSchema.safeParse({ ...fee, installment2DueOn: '2026-10-15' }).success).toBe(
      true,
    );
  });
});
