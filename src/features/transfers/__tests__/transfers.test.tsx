import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ToastProvider } from '@/components/ui';
import { todayIst } from '@/lib/dates';

import { TransfersScreen } from '../TransfersScreen';

const mockTransfer = jest.fn().mockResolvedValue('t1');

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/api', () => ({
  ...jest.requireActual<object>('@/services/api'),
  listBranches: () =>
    Promise.resolve([
      { id: 'pune', name: 'Pune Central' },
      { id: 'kothrud', name: 'Kothrud' },
    ]),
  listAcademicYears: () => Promise.resolve([]),
}));
jest.mock('@/services/accountsApi', () => ({
  listStudents: () =>
    Promise.resolve([
      {
        id: 's1',
        fullName: 'Diya Shah',
        admissionNo: 'PUNE26002',
        status: 'active',
        batch: { id: 'b1', name: '10 CBSE Morning' },
      },
    ]),
}));
jest.mock('@/services/setupApi', () => ({
  listBatches: () =>
    Promise.resolve([
      { id: 'k1', name: '10 CBSE Evening', isActive: true },
      { id: 'k2', name: 'Old batch', isActive: false },
    ]),
}));
jest.mock('@/services/transfersApi', () => ({
  listTransfers: () =>
    Promise.resolve([
      {
        id: 'x1',
        studentName: 'Ishita Rao',
        admissionNo: 'PUNE26012',
        fromBranch: 'Pune Central',
        toBranch: 'Kothrud',
        fromBatch: '10 CBSE Morning',
        toBatch: '10 CBSE Evening',
        transferredOn: '2026-12-01',
        reason: null,
        carriedPaise: 4520000,
        byName: 'Owner',
      },
    ]),
  transferPreview: () =>
    Promise.resolve({
      branchId: 'pune',
      batchId: 'b1',
      yearId: 'y1',
      startsOn: '2026-06-01',
      hasPlan: true,
      carriedPaise: 2600000,
      dueNowPaise: 600000,
    }),
  transferStudent: (input: unknown) => mockTransfer(input),
}));

function wrap() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <TransfersScreen />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('transfers', () => {
  it('lists past transfers with the fee that moved', async () => {
    await wrap();
    expect(await screen.findByText('Ishita Rao · PUNE26012')).toBeTruthy();
    expect(screen.getByText(/₹45,200 fee moved/)).toBeTruthy();
  });

  it('moves a student to a batch in another branch, saying what fee moves', async () => {
    await wrap();
    await fireEvent.press(await screen.findByRole('button', { name: 'Transfer a student' }));
    await fireEvent.press(screen.getByRole('button', { name: /From branch/ }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Pune Central' }));
    await fireEvent.changeText(
      screen.getByLabelText('Search students by name or admission number'),
      'diya',
    );
    await fireEvent.press(await screen.findByText('Diya Shah'));
    expect(await screen.findByText(/₹26,000 unpaid moves to the new branch/)).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: /To branch/ }));
    // The student's own branch is not offered.
    expect(screen.queryByRole('radio', { name: 'Pune Central' })).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'Kothrud' }));
    await waitFor(() => expect(screen.getByRole('button', { name: /New batch/ })).toBeEnabled());
    await fireEvent.press(screen.getByRole('button', { name: /New batch/ }));
    expect(screen.queryByRole('radio', { name: 'Old batch' })).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: '10 CBSE Evening' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Transfer to Kothrud' }));
    await waitFor(() =>
      expect(mockTransfer).toHaveBeenCalledWith({
        studentId: 's1',
        batchId: 'k1',
        on: todayIst(),
        reason: '',
      }),
    );
  });
});
