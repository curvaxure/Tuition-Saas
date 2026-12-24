import { AppError } from '@/lib/errors';

import { recordPayment, toStudentFees } from '../feesApi';

const mockInvoke = jest.fn();

jest.mock('../supabaseClient', () => ({
  supabase: { functions: { invoke: (...args: unknown[]) => mockInvoke(...args) } },
}));

describe('toStudentFees', () => {
  it('reads the summary the database returns', () => {
    const fees = toStudentFees({
      plan_id: 'p1',
      academic_year_id: 'y1',
      year_label: '2026-27',
      batch_name: '10 CBSE Morning',
      totals: { outstanding_paise: 4100000, due_now_paise: -900000, paid_paise: '500000' },
      installments: [
        {
          installment_id: 'i1',
          seq: 1,
          amount_paise: 3000000,
          due_on: '2026-06-15',
          covered_paise: 1900000,
          status: 'overdue',
        },
      ],
      adjustments: [],
      payments: [
        {
          id: 'pay1',
          amount_paise: 500000,
          mode: 'upi',
          reference: 'UPI 4411',
          paid_on: '2026-12-09',
          reason: null,
          reverses_payment_id: null,
          reversed: false,
          receipt_id: 'r2',
          receipt_number: 'PUNE/2026-27/0002',
          receipt_file_id: null,
          received_by: 'Priya',
          created_at: 'x',
        },
      ],
    });
    expect(fees.totals.outstandingPaise).toBe(4100000);
    expect(fees.totals.paidPaise).toBe(500000);
    expect(fees.installments[0]).toMatchObject({
      id: 'i1',
      status: 'overdue',
      coveredPaise: 1900000,
    });
    expect(fees.payments[0]).toMatchObject({ receiptNumber: 'PUNE/2026-27/0002', reversed: false });
  });
});

describe('recordPayment', () => {
  it('sends the payment to record-payment and reads the receipt', async () => {
    mockInvoke.mockResolvedValue({
      data: {
        payment_id: 'pay1',
        receipt_id: 'r1',
        receipt_number: 'PUNE/2026-27/0001',
        pdf: true,
        emailed: true,
      },
      error: null,
    });
    await expect(
      recordPayment({ planId: 'p1', amountPaise: 1250000, mode: 'cash' }),
    ).resolves.toEqual({
      paymentId: 'pay1',
      receiptId: 'r1',
      receiptNumber: 'PUNE/2026-27/0001',
      pdf: true,
      emailed: true,
    });
    expect(mockInvoke).toHaveBeenCalledWith('record-payment', {
      body: { action: 'record', plan_id: 'p1', amount_paise: 1250000, mode: 'cash' },
    });
  });

  it('turns the database hint into the exact error', async () => {
    const { FunctionsHttpError } = jest.requireActual('@supabase/supabase-js');
    mockInvoke.mockResolvedValue({
      data: null,
      error: new FunctionsHttpError(
        new Response(JSON.stringify({ error: 'validation', hint: 'fee_too_much' }), {
          status: 400,
        }),
      ),
    });
    const error = await recordPayment({ planId: 'p1', amountPaise: 1, mode: 'cash' }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).code).toBe('fee_too_much');
  });
});
