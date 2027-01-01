import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import { fullLevels } from '@/lib/staffLevels';
import type { Candidate, PromotionBatch } from '@/services/rolloverApi';

import { movesOf, PromotionScreen } from '../PromotionScreen';

const mockLevels = () => fullLevels();
const mockBatches = jest.fn<Promise<PromotionBatch[]>, [string, string]>();
const mockCandidates = jest.fn<Promise<Candidate[]>, [string, string]>();
const mockPromote = jest.fn().mockResolvedValue({
  promoted: 1,
  repeated: 1,
  left: 1,
  feePlans: 2,
  feePlansMissing: 0,
});

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/features/setup/parts', () => ({
  useWorkingBranch: () => ({ branchId: 'br1', isSuperAdmin: false, branches: [], loading: false }),
}));
jest.mock('@/features/shell/useActiveYear', () => ({
  useActiveYear: () => ({
    year: {
      id: 'y1',
      label: '2026-27',
      startsOn: '2026-06-01',
      endsOn: '2027-05-31',
      isCurrent: true,
    },
    years: [
      { id: 'y1', label: '2026-27', startsOn: '2026-06-01', endsOn: '2027-05-31', isCurrent: true },
      {
        id: 'y2',
        label: '2027-28',
        startsOn: '2027-06-01',
        endsOn: '2028-05-31',
        isCurrent: false,
      },
    ],
    isPastYear: false,
  }),
}));
jest.mock('@/features/setup/queries', () => ({
  useBatches: () => ({
    isPending: false,
    isError: false,
    data: [
      { id: 'n10', name: '10 CBSE Morning', isActive: true },
      { id: 'n9', name: '9 CBSE Morning', isActive: true },
    ],
    refetch: jest.fn(),
  }),
}));
jest.mock('@/services/rolloverApi', () => ({
  listPromotionBatches: (branch: string, year: string) => mockBatches(branch, year),
  listCandidates: (batch: string, year: string) => mockCandidates(batch, year),
  promoteStudents: (input: unknown) => mockPromote(input),
}));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: {
      status: 'signedIn',
      user: {
        userId: 'a1',
        profile: { role: 'admin', permissions: ['academics'], levels: mockLevels() },
      },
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

const candidate = (over: Partial<Candidate>): Candidate => ({
  studentId: 's1',
  fullName: 'Diya Shah',
  admissionNo: 'PUNE26002',
  outstandingPaise: null,
  nextBatchId: 'n10',
  sameBatchId: 'n9',
  ...over,
});

describe('movesOf', () => {
  it('promotes ticked students and lets others repeat or leave', () => {
    const rows = [
      candidate({}),
      candidate({ studentId: 's2' }),
      candidate({ studentId: 's3' }),
      candidate({ studentId: 's4', sameBatchId: null }),
    ];
    expect(movesOf(rows, new Set(['s1']), { s2: 'repeat', s4: 'repeat' }, 'n10')).toEqual([
      { studentId: 's1', action: 'promote', batchId: 'n10' },
      { studentId: 's2', action: 'repeat', batchId: 'n9' },
      { studentId: 's3', action: 'leave', batchId: null },
      // No batch to repeat in: leaves.
      { studentId: 's4', action: 'leave', batchId: null },
    ]);
  });
});

describe('PromotionScreen', () => {
  it('moves a batch: everyone ticked, one repeats, one leaves', async () => {
    mockBatches.mockResolvedValue([
      { batchId: 'b9', name: '9 CBSE Morning', className: 'Class 9', active: 3, moved: 0 },
    ]);
    mockCandidates.mockResolvedValue([
      candidate({ studentId: 's1', fullName: 'Diya Shah', outstandingPaise: 250000 }),
      candidate({ studentId: 's2', fullName: 'Omkar Pawar', admissionNo: 'PUNE26011' }),
      candidate({ studentId: 's3', fullName: 'Rohan Mehta', admissionNo: 'PUNE26009' }),
    ]);
    await wrap(<PromotionScreen />);
    expect(await screen.findByText('Into 2027-28')).toBeTruthy();
    await fireEvent.press(await screen.findByText('9 CBSE Morning'));
    expect(
      await screen.findByText("Unpaid this year: ₹2,500 (carried to the new year's fee)"),
    ).toBeTruthy();
    expect(screen.getByText('3 promoted to 10 CBSE Morning, 0 repeating, 0 leaving.')).toBeTruthy();

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Promote Omkar Pawar' }));
    await fireEvent.press(screen.getByRole('tab', { name: 'Repeats in 9 CBSE Morning' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Promote Rohan Mehta' }));
    expect(screen.getByText('1 promoted to 10 CBSE Morning, 1 repeating, 1 leaving.')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Move 3 students' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, move them' }));
    await waitFor(() =>
      expect(mockPromote.mock.calls[0]?.[0]).toEqual({
        fromBatchId: 'b9',
        toYearId: 'y2',
        moves: [
          { studentId: 's1', action: 'promote', batchId: 'n10' },
          { studentId: 's2', action: 'repeat', batchId: 'n9' },
          { studentId: 's3', action: 'leave', batchId: null },
        ],
      }),
    );
    expect(await screen.findByText('1 promoted, 1 repeating, 1 left.')).toBeTruthy();
  });

  it('says no batch is chosen yet, and counts one student in the singular (R3STAFF-5)', async () => {
    mockBatches.mockResolvedValue([
      { batchId: 'b9', name: '9 CBSE Morning', className: 'Class 9', active: 1, moved: 0 },
    ]);
    mockCandidates.mockResolvedValue([candidate({ nextBatchId: null })]);
    await wrap(<PromotionScreen />);
    await fireEvent.press(await screen.findByText('9 CBSE Morning'));
    expect(
      await screen.findByText('1 to promote once you choose a batch, 0 repeating, 0 leaving.'),
    ).toBeTruthy();
    expect(screen.queryByText(/promoted to ,/)).toBeNull();
  });

  it('asks to move one student in the singular', async () => {
    mockBatches.mockResolvedValue([
      { batchId: 'b9', name: '9 CBSE Morning', className: 'Class 9', active: 1, moved: 0 },
    ]);
    mockCandidates.mockResolvedValue([candidate({})]);
    await wrap(<PromotionScreen />);
    await fireEvent.press(await screen.findByText('9 CBSE Morning'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Move 1 student' }));
    expect(
      screen.getByText(
        'Move 1 student of 9 CBSE Morning? Their batch for this year is closed. This cannot be undone here.',
      ),
    ).toBeTruthy();
  });
});
