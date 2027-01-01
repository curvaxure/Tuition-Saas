import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ToastProvider } from '@/components/ui';

import { YearsScreen } from '../YearsScreen';

const mockCopy = jest.fn((_input: unknown) =>
  Promise.resolve([
    { branchId: 'b1', branchName: 'Kothrud', batchesCopied: 2, batchesSkipped: 0, feesCopied: 2 },
  ]),
);

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/rolloverApi', () => ({
  copyYearSetup: (input: unknown) => mockCopy(input),
}));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({ state: { status: 'signedOut' } }),
}));
jest.mock('@/services/api', () => ({
  listAcademicYears: () =>
    Promise.resolve([
      {
        id: 'y2',
        label: '2027-28',
        startsOn: '2027-06-01',
        endsOn: '2028-05-31',
        isCurrent: false,
      },
      { id: 'y1', label: '2026-27', startsOn: '2026-06-01', endsOn: '2027-05-31', isCurrent: true },
    ]),
  listBranches: () =>
    Promise.resolve([
      { id: 'b1', code: 'KOTH', name: 'Kothrud' },
      { id: 'b2', code: 'PUNE', name: 'Pune Central' },
    ]),
}));
jest.mock('@/services/setupApi', () => ({ setCurrentYear: jest.fn(), saveYear: jest.fn() }));

async function open() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  await render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <YearsScreen />
      </ToastProvider>
    </QueryClientProvider>,
  );
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Copy batches, subjects and fees' }),
  );
}

describe('Copy setup into a new year (R3STAFF-5)', () => {
  beforeEach(() => mockCopy.mockClear());

  it('asks first, naming the years and branches, and Keep copies nothing', async () => {
    await open();
    expect(screen.getByText('Copy the setup from 2026-27 into 2027-28?')).toBeTruthy();
    expect(
      await screen.findByText(
        'Batches, their subjects and fees are added to 2027-28 for: Kothrud, Pune Central.',
      ),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Keep as it is' }));
    expect(screen.queryByText('Copy the setup from 2026-27 into 2027-28?')).toBeNull();
    expect(mockCopy).not.toHaveBeenCalled();
  });

  it('copies after Copy now', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Copy now' }));
    await waitFor(() =>
      expect(mockCopy).toHaveBeenCalledWith({ fromYearId: 'y1', toYearId: 'y2' }),
    );
    expect(
      await screen.findByText('Kothrud: 2 batches copied, 0 already there, 2 fees copied.'),
    ).toBeTruthy();
  });
});
