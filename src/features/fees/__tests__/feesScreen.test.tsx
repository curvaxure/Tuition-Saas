import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import { todayIst } from '@/lib/dates';
import type { DueRow, PaymentRow, StudentFees } from '@/services/feesApi';

import { FeesScreen } from '../FeesScreen';

const mockDues = jest.fn<Promise<DueRow[]>, [string | null]>();
const mockPayments = jest.fn<Promise<PaymentRow[]>, [string, string, string]>();
const mockFees = jest.fn<Promise<StudentFees | null>, [string]>();
const mockPreview = jest.fn();
const mockSend = jest.fn();
const mockRecord = jest.fn();
const mockReverse = jest.fn();
const mockOpen = jest.fn().mockResolvedValue(undefined);
let mockPermissions: string[] = ['fees'];

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), replace: jest.fn(), push: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({}),
}));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/openFile', () => ({ openFile: (id: string) => mockOpen(id) }));
jest.mock('@/services/feesApi', () => ({
  listDues: (branch: string | null) => mockDues(branch),
  listPayments: (branch: string, from: string, to: string) => mockPayments(branch, from, to),
  getStudentFees: (id: string) => mockFees(id),
  getPlanYear: jest.fn().mockResolvedValue('y1'),
  previewReminders: (ids: string[]) => mockPreview(ids),
  sendReminders: (ids: string[]) => mockSend(ids),
  recordPayment: (input: unknown) => mockRecord(input),
  reversePayment: (id: string, reason: string) => mockReverse(id, reason),
  remakeReceipt: jest.fn(),
  listBatchFees: jest.fn().mockResolvedValue([]),
}));
jest.mock('@/services/accountsApi', () => ({ listStudents: jest.fn().mockResolvedValue([]) }));
jest.mock('@/features/setup/parts', () => ({
  useWorkingBranch: () => ({ branchId: 'br1', loading: false }),
}));
jest.mock('@/features/shell/useActiveYear', () => ({
  useActiveYear: () => ({ year: { id: 'y1', label: '2026-27' }, isPastYear: false }),
}));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: {
      status: 'signedIn',
      user: { userId: 'a1', profile: { role: 'admin', permissions: mockPermissions } },
    },
  }),
}));

function wrap(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
}

const due = (n: number, overdue: number | null): DueRow => ({
  planId: `p${n}`,
  studentId: `s${n}`,
  fullName: n === 1 ? 'Aarav Shah' : 'Diya Patil',
  admissionNo: `PUNE2600${n}`,
  batchName: '10 CBSE Morning',
  branchId: 'br1',
  totalPaise: 5000000,
  dueNowPaise: 3000000,
  outstandingPaise: 5000000,
  installmentsDue: 1,
  overdueDays: overdue,
  lastPaidOn: null,
});

const ledger: StudentFees = {
  planId: 'p1',
  academicYearId: 'y1',
  yearLabel: '2026-27',
  batchName: '10 CBSE Morning',
  totals: {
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
  },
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

describe('FeesScreen', () => {
  beforeEach(() => {
    mockPermissions = ['fees'];
    mockDues.mockResolvedValue([due(1, 12), due(2, null)]);
    mockFees.mockResolvedValue(ledger);
    mockPreview.mockReset();
    mockSend.mockReset();
    mockRecord.mockReset();
    mockReverse.mockReset();
  });

  it('lists dues, filters overdue, and sends a reminder after a preview', async () => {
    mockPreview.mockResolvedValue([
      {
        planId: 'p1',
        fullName: 'Aarav Shah',
        amountPaise: 3000000,
        message: 'Installment 1 of ₹30,000 is pending. Please pay at the front desk.',
        sentToday: false,
      },
    ]);
    mockSend.mockResolvedValue({ sent: 1, skipped: [] });
    await wrap(<FeesScreen />);
    expect(await screen.findByText('Diya Patil')).toBeTruthy();
    expect(screen.getByText(/Overdue 12 days/)).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Filter: All dues'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Overdue' }));
    await waitFor(() => expect(screen.queryByText('Diya Patil')).toBeNull());

    await fireEvent.press(screen.getByText('Send fee reminder'));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Aarav Shah' }));
    expect(
      await screen.findByText('Installment 1 of ₹30,000 is pending. Please pay at the front desk.'),
    ).toBeTruthy();
    await fireEvent.press(screen.getByText('Send to 1 parent'));
    await waitFor(() => expect(mockSend).toHaveBeenCalledWith(['p1']));
    expect(await screen.findByText('Reminder sent to 1 student.')).toBeTruthy();
  });

  it('records a payment with a preview of what it pays, then shows the receipt', async () => {
    mockRecord.mockResolvedValue({
      paymentId: 'pay1',
      receiptId: 'rc1',
      receiptNumber: 'PUNE/2026-27/0007',
      pdf: true,
      emailed: true,
    });
    await wrap(<FeesScreen />);
    await screen.findByText('Aarav Shah');
    await fireEvent.press(screen.getByLabelText('Record payment for Aarav Shah'));
    expect(await screen.findByText('Due now: ₹30,000')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Amount (₹)'), '35000');
    expect(screen.getByText('Installment 1: ₹30,000, now fully paid')).toBeTruthy();
    expect(screen.getByText('Installment 2: ₹5,000')).toBeTruthy();

    mockFees.mockResolvedValue({
      ...ledger,
      payments: [
        {
          id: 'pay1',
          amountPaise: 3500000,
          mode: 'cash',
          reference: null,
          paidOn: todayIst(),
          reason: null,
          reversesPaymentId: null,
          reversed: false,
          receiptId: 'rc1',
          receiptNumber: 'PUNE/2026-27/0007',
          receiptFileId: 'f1',
          receivedBy: 'Priya',
          createdAt: new Date().toISOString(),
        },
      ],
    });
    await fireEvent.press(screen.getByText('Record ₹35,000'));
    expect(await screen.findByText('PUNE/2026-27/0007')).toBeTruthy();
    expect(mockRecord).toHaveBeenCalledWith(
      expect.objectContaining({
        planId: 'p1',
        amountPaise: 3500000,
        mode: 'cash',
        requestKey: expect.stringMatching(/^[0-9a-f-]{36}$/),
      }),
    );
    expect(screen.getByText('The receipt was emailed to the parent.')).toBeTruthy();
    await fireEvent.press(await screen.findByText('View PDF'));
    await waitFor(() => expect(mockOpen).toHaveBeenCalledWith('f1'));
  });

  it('cancels a payment only with a reason and a confirmation', async () => {
    mockPayments.mockResolvedValue([
      {
        id: 'pay1',
        studentId: 's1',
        fullName: 'Aarav Shah',
        admissionNo: 'PUNE26001',
        amountPaise: 1000000,
        mode: 'upi',
        reference: 'UTR123',
        paidOn: todayIst(),
        reason: null,
        reversesPaymentId: null,
        reversed: false,
        receiptId: 'rc1',
        receiptNumber: 'PUNE/2026-27/0001',
        receiptFileId: 'f1',
        receivedBy: 'Priya',
        createdAt: new Date().toISOString(),
      },
    ]);
    mockReverse.mockResolvedValue('rev1');
    await wrap(<FeesScreen />);
    await fireEvent.press(await screen.findByRole('tab', { name: 'Payments' }));
    expect(await screen.findByText('PUNE/2026-27/0001')).toBeTruthy();

    await fireEvent.press(screen.getByText('Cancel payment'));
    await fireEvent.press(screen.getAllByText('Cancel payment')[0]);
    expect(await screen.findByText('Write a reason (3 to 300 characters).')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Why cancel it?'), 'Entered twice');
    await fireEvent.press(screen.getAllByText('Cancel payment')[0]);
    await fireEvent.press(await screen.findByText('Yes, cancel payment'));
    await waitFor(() => expect(mockReverse).toHaveBeenCalledWith('pay1', 'Entered twice'));
  });

  it('is read-only without the Fees switch', async () => {
    mockPermissions = [];
    await wrap(<FeesScreen />);
    expect(await screen.findByText('Aarav Shah')).toBeTruthy();
    expect(screen.queryByText('Record payment')).toBeNull();
  });
});
