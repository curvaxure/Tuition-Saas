import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import type { StudentFees } from '@/services/feesApi';

import { StudentFeesCard } from '../StudentFeesCard';

const mockFees = jest.fn<Promise<StudentFees | null>, [string]>();
const mockCreatePlan = jest.fn();
const mockAdjust = jest.fn();
const mockWaive = jest.fn();
const mockRefund = jest.fn();
let mockPermissions: string[] = ['fees'];

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/openFile', () => ({ openFile: jest.fn().mockResolvedValue(undefined) }));
jest.mock('@/services/feesApi', () => ({
  getStudentFees: (id: string) => mockFees(id),
  createFeePlan: (input: unknown) => mockCreatePlan(input),
  addAdjustment: (input: unknown) => mockAdjust(input),
  waiveFine: (id: string, reason: string) => mockWaive(id, reason),
  recordRefund: (input: unknown) => mockRefund(input),
}));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: {
      status: 'signedIn',
      user: { userId: 'a1', profile: { role: 'admin', permissions: mockPermissions } },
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

const plan: StudentFees = {
  planId: 'p1',
  academicYearId: 'y1',
  yearLabel: '2026-27',
  batchName: '10 CBSE Morning',
  totals: {
    openingPaise: 0,
    installmentsPaise: 4500000,
    installmentsDuePaise: 4500000,
    finesPaise: 0,
    discountsPaise: 200000,
    scholarshipsPaise: 0,
    waiversPaise: 0,
    paidPaise: 1000000,
    refundedPaise: 0,
    dueNowPaise: 3300000,
    outstandingPaise: 3300000,
    carriedPaise: 0,
  },
  installments: [
    {
      id: 'i1',
      seq: 1,
      amountPaise: 2500000,
      dueOn: '2026-06-15',
      coveredPaise: 1200000,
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
  adjustments: [
    {
      id: 'a1',
      kind: 'discount',
      amountPaise: 200000,
      reason: 'Sibling',
      createdAt: '2026-12-11T05:00:00Z',
      lateFee: false,
      waivesId: null,
      waived: false,
      createdBy: null,
      movedTo: null,
      undonePaise: 0,
      backOn: null,
    },
  ],
  payments: [],
  refunds: [],
  reminders: [],
};

describe('StudentFeesCard', () => {
  beforeEach(() => {
    mockPermissions = ['fees'];
    mockFees.mockReset();
    mockCreatePlan.mockReset().mockResolvedValue('p1');
    mockAdjust.mockReset().mockResolvedValue('a2');
    mockWaive.mockReset().mockResolvedValue('w1');
    mockRefund.mockReset().mockResolvedValue('rf1');
  });

  it('sets up the plan, asking for a reason with a discount', async () => {
    mockFees.mockResolvedValue(null);
    await wrap(<StudentFeesCard studentId="s1" fullName="Diya Shah" />);
    expect(await screen.findByText(/No fee plan for this year yet/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Scholarship (₹, optional)'), '5000');
    await fireEvent.press(screen.getByRole('button', { name: 'Set up fee plan' }));
    expect(await screen.findByText('Write a reason (3 to 300 characters).')).toBeTruthy();
    await fireEvent.changeText(
      screen.getByLabelText('Reason for the discount or scholarship'),
      'Merit scholarship',
    );
    await fireEvent.changeText(screen.getByLabelText("Last year's balance (₹, optional)"), '1500');
    await fireEvent.press(screen.getByRole('button', { name: 'Set up fee plan' }));
    await waitFor(() =>
      expect(mockCreatePlan).toHaveBeenCalledWith({
        studentId: 's1',
        discountPaise: 0,
        scholarshipPaise: 500000,
        openingDuePaise: 150000,
        note: 'Merit scholarship',
      }),
    );
  });

  it('shows the ledger and adds a fine', async () => {
    mockFees.mockResolvedValue(plan);
    await wrap(<StudentFeesCard studentId="s1" fullName="Diya Shah" />);
    expect(await screen.findByText('Fees 2026-27')).toBeTruthy();
    // The balance tile, due now and left for the year
    expect(screen.getAllByText('₹33,000')).toHaveLength(3);
    expect(screen.getByLabelText('Overdue')).toBeTruthy();
    expect(screen.getByText('Discount: − ₹2,000')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Add discount or fine' }));
    await fireEvent.changeText(screen.getByLabelText('Amount (₹)'), '200');
    await fireEvent.changeText(screen.getByLabelText('Reason'), 'Late payment');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(mockAdjust).toHaveBeenCalledWith({
        planId: 'p1',
        kind: 'discount',
        amountPaise: 20000,
        reason: 'Late payment',
      }),
    );
  });

  it('waives a late fee with a reason', async () => {
    mockFees.mockResolvedValue({
      ...plan,
      adjustments: [
        {
          id: 'f1',
          kind: 'fine',
          amountPaise: 10000,
          reason: 'Late fee for installment 1',
          createdAt: '2026-12-12T19:30:00Z',
          lateFee: true,
          waivesId: null,
          waived: false,
          createdBy: null,
          movedTo: null,
          undonePaise: 0,
          backOn: null,
        },
      ],
    });
    await wrap(<StudentFeesCard studentId="s1" fullName="Diya Shah" />);
    expect(await screen.findByText('Late fee: ₹100')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Waive' }));
    const confirm = screen.getByRole('button', { name: 'Waive ₹100' });
    expect(confirm.props.accessibilityState?.disabled).toBe(true);
    await fireEvent.changeText(
      screen.getByLabelText('Why waive this fee?'),
      'Paid on time at bank',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Waive ₹100' }));
    await waitFor(() => expect(mockWaive).toHaveBeenCalledWith('f1', 'Paid on time at bank'));
  });

  it('records a refund with a reason', async () => {
    mockFees.mockResolvedValue(plan);
    await wrap(<StudentFeesCard studentId="s1" fullName="Diya Shah" />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Refund' }));
    expect(screen.getByText('You can refund up to ₹10,000.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Amount (₹)'), '500');
    await fireEvent.press(screen.getByRole('button', { name: 'Record refund' }));
    expect(await screen.findByText('Write a reason (3 to 300 characters).')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Reason'), 'Left the batch early');
    await fireEvent.press(screen.getByRole('button', { name: 'Record refund' }));
    await waitFor(() =>
      expect(mockRefund).toHaveBeenCalledWith(
        expect.objectContaining({
          planId: 'p1',
          amountPaise: 50000,
          mode: 'bank',
          reason: 'Left the batch early',
        }),
      ),
    );
  });

  it('is hidden without the Fees switch', async () => {
    mockPermissions = ['accounts'];
    mockFees.mockResolvedValue(plan);
    await wrap(<StudentFeesCard studentId="s1" fullName="Diya Shah" />);
    expect(screen.queryByText('Fees 2026-27')).toBeNull();
    expect(mockFees).not.toHaveBeenCalled();
  });
  const move = (over: Partial<StudentFees['adjustments'][number]>) => ({
    id: 'c1',
    kind: 'carried_forward' as const,
    amountPaise: 4500000,
    reason: 'Moved with the student to Kothrud (10 CBSE Evening)',
    createdAt: '2026-12-31T05:25:00Z',
    lateFee: false,
    waivesId: null,
    waived: false,
    createdBy: null,
    movedTo: 'Kothrud',
    undonePaise: 0,
    backOn: null,
    ...over,
  });

  it('names a branch move, not a carry to next year (R4-6)', async () => {
    mockFees.mockResolvedValue({
      ...plan,
      totals: { ...plan.totals, carriedPaise: 4500000 },
      adjustments: [move({})],
    });
    await wrap(<StudentFeesCard studentId="s1" fullName="Diya Shah" />);
    expect(await screen.findByText('Moved to Kothrud: − ₹45,000')).toBeTruthy();
    expect(screen.getByText('Moved to Kothrud')).toBeTruthy();
    expect(screen.queryByText(/next year/)).toBeNull();
  });

  it('shows a move away and back as undone, with no carry line (R4-6)', async () => {
    mockFees.mockResolvedValue({
      ...plan,
      adjustments: [move({ undonePaise: 4500000, backOn: '2027-01-01' })],
    });
    await wrap(<StudentFeesCard studentId="s1" fullName="Diya Shah" />);
    expect(await screen.findByText('Moved to Kothrud and back')).toBeTruthy();
    expect(screen.getByText('Moved to Kothrud and back on 1 Jan 2027')).toBeTruthy();
    expect(screen.getByText(/₹45,000 came back with the student/)).toBeTruthy();
    expect(screen.queryByText(/next year/)).toBeNull();
    expect(screen.queryByText(/− ₹45,000/)).toBeNull();
  });
});
