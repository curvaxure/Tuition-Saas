import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import type { StudentFees } from '@/services/feesApi';

import { MyFeesScreen } from '../MyFeesScreen';
import { StudentReceiptScreen } from '../StudentReceiptScreen';

const mockFees = jest.fn<Promise<StudentFees | null>, [string]>();
const mockOpen = jest.fn().mockResolvedValue(undefined);

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), replace: jest.fn(), push: jest.fn(), canGoBack: () => true },
}));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/openFile', () => ({ openFile: (id: string) => mockOpen(id) }));
jest.mock('@/services/feesApi', () => ({ getStudentFees: (id: string) => mockFees(id) }));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: {
      status: 'signedIn',
      user: { userId: 's1', profile: { role: 'student', permissions: [], fullName: 'Aarav' } },
    },
  }),
}));

async function wrap(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
}

const fees: StudentFees = {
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
    paidPaise: 1000000,
    refundedPaise: 0,
    dueNowPaise: 3500000,
    outstandingPaise: 3500000,
    carriedPaise: 0,
  },
  installments: [
    {
      id: 'i1',
      seq: 1,
      amountPaise: 2500000,
      dueOn: '2026-06-15',
      coveredPaise: 1000000,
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
  payments: [
    {
      id: 'pay1',
      amountPaise: 1000000,
      mode: 'cash',
      reference: null,
      paidOn: '2026-12-01',
      reason: null,
      reversesPaymentId: null,
      reversed: false,
      receiptId: 'rc1',
      receiptNumber: 'PUNE/2026-27/0003',
      receiptFileId: 'f1',
      receivedBy: 'Priya',
      createdAt: '2026-12-01T05:00:00Z',
    },
  ],
  refunds: [
    {
      id: 'rf1',
      amountPaise: 50000,
      mode: 'upi',
      reference: null,
      reason: 'Dropped the second subject',
      refundedOn: '2026-12-08',
      refundedBy: 'Priya',
      createdAt: '2026-12-08T05:00:00Z',
    },
  ],
  reminders: [
    {
      id: 'r1',
      amountPaise: 1500000,
      message: 'Installment 1 of ₹15,000 is pending. Please pay at the front desk.',
      channel: 'app',
      sentBy: 'Priya',
      sentAt: '2026-12-05T05:00:00Z',
    },
  ],
};

describe('MyFeesScreen', () => {
  it('shows the year calmly: balance, next due, receipts, office messages, never "Overdue"', async () => {
    mockFees.mockResolvedValue(fees);
    await wrap(<MyFeesScreen />);
    expect(await screen.findByText('₹45,000')).toBeTruthy();
    expect(screen.getByText('₹35,000')).toBeTruthy();
    // Due months ago: past wording with the year, still never "Overdue" (R3L-8).
    expect(screen.getByText('₹15,000 due since Mon, 15 Jun 2026')).toBeTruthy();
    expect(screen.getByLabelText('Due')).toBeTruthy();
    expect(screen.queryByText(/Overdue/)).toBeNull();
    expect(
      screen.getByText('Installment 1 of ₹15,000 is pending. Please pay at the front desk.'),
    ).toBeTruthy();
    expect(mockFees).toHaveBeenCalledWith('s1');
    expect(screen.getByText('Refunds')).toBeTruthy();
    expect(screen.getByText('8 Dec 2026 · UPI · Dropped the second subject')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: /^Receipt PUNE\/2026-27\/0003/ }));
    expect(router.push).toHaveBeenCalledWith('/student/me/receipt/pay1');
  });

  it('shows a receipt as a slip and saves its PDF', async () => {
    mockFees.mockResolvedValue(fees);
    await wrap(<StudentReceiptScreen id="pay1" />);
    expect(await screen.findByText('PUNE/2026-27/0003')).toBeTruthy();
    expect(screen.getByText('2026-27 fee')).toBeTruthy();
    expect(screen.getByText('Priya')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Save PDF' }));
    await waitFor(() => expect(mockOpen).toHaveBeenCalledWith('f1'));
  });

  it('says so when the receipt is not there', async () => {
    mockFees.mockResolvedValue(fees);
    await wrap(<StudentReceiptScreen id="nope" />);
    expect(await screen.findByText('This receipt could not be found.')).toBeTruthy();
  });

  it('explains when there is no plan yet', async () => {
    mockFees.mockResolvedValue(null);
    await wrap(<MyFeesScreen />);
    expect(
      await screen.findByText('Your fee details will show here once the office sets them up.'),
    ).toBeTruthy();
  });
});
