import { render, screen } from '@testing-library/react-native';

import type { StudentFees } from '@/services/feesApi';

import { FeesBody } from '../ParentFeesScreen';

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/lib/useBreakpoint', () => ({ useBreakpoint: () => 'phone' }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const payment = {
  mode: 'cash' as const,
  reference: null,
  reason: null,
  reversesPaymentId: null,
  reversed: false,
  receiptFileId: null,
  receivedBy: null,
  createdAt: '2026-12-30T05:00:00Z',
};

const mockFees: StudentFees = {
  planId: 'p1',
  academicYearId: 'y1',
  yearLabel: '2026-27',
  batchName: '10 CBSE Morning',
  totals: {
    openingPaise: 0,
    installmentsPaise: 4500000,
    installmentsDuePaise: 4500000,
    finesPaise: 0,
    discountsPaise: 0,
    scholarshipsPaise: 0,
    waiversPaise: 0,
    paidPaise: 50000,
    refundedPaise: 20101,
    dueNowPaise: 4470101,
    outstandingPaise: 4470101,
    carriedPaise: 0,
  },
  installments: [],
  adjustments: [],
  payments: [
    {
      ...payment,
      id: 'pay1',
      amountPaise: 50000,
      paidOn: '2026-12-30',
      receiptId: 'r1',
      receiptNumber: 'PUNE/2026-27/0025',
    },
    {
      ...payment,
      id: 'pay2',
      amountPaise: 30000,
      paidOn: '2026-12-29',
      reversed: true,
      receiptId: 'r2',
      receiptNumber: 'PUNE/2026-27/0024',
    },
    {
      ...payment,
      id: 'pay3',
      amountPaise: -30000,
      paidOn: '2026-12-29',
      reason: 'Entered twice',
      reversesPaymentId: 'pay2',
      receiptId: null,
      receiptNumber: null,
    },
  ],
  refunds: [
    {
      id: 'rf1',
      amountPaise: 20000,
      mode: 'cash',
      reference: null,
      reason: 'Extra paid',
      refundedOn: '2026-12-30',
      refundedBy: null,
      createdAt: '2026-12-30T06:00:00Z',
    },
  ],
  reminders: [],
};

jest.mock('@/features/fees/queries', () => ({
  useStudentFees: () => ({ isPending: false, isError: false, data: mockFees, refetch: jest.fn() }),
}));

describe('parent fees show refunds and cancelled receipts (R3L-10)', () => {
  it('lists the refund, the cancelled receipt, and how Paid so far adds up', async () => {
    await render(
      <FeesBody
        child={{
          studentId: 's1',
          fullName: 'QA Test Student One',
          admissionNo: 'A1',
          relation: 'mother',
          branchName: 'Pune Central',
          className: null,
          batchName: null,
        }}
      />,
    );
    expect(screen.getByText('Refunds')).toBeTruthy();
    expect(screen.getByText('− ₹200')).toBeTruthy();
    expect(screen.getByText('₹500 paid − ₹201.01 refunded')).toBeTruthy();
    expect(screen.getByText('PUNE/2026-27/0024')).toBeTruthy();
    expect(screen.getByText(/Entered twice/)).toBeTruthy();
    expect(screen.getAllByText('Cancelled').length).toBe(1);
  });
});
