import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ToastProvider } from '@/components/ui';

import { YearsScreen } from '../YearsScreen';

const mockSetCurrent = jest.fn((_id: string) => Promise.resolve());

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/rolloverApi', () => ({ copyYearSetup: jest.fn() }));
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
  listBranches: () => Promise.resolve([]),
}));
jest.mock('@/services/setupApi', () => ({
  setCurrentYear: (id: string) => mockSetCurrent(id),
  saveYear: jest.fn(),
}));

async function openNextYear() {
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
  await fireEvent.press((await screen.findAllByText('2027-28'))[0]);
  await fireEvent.press(await screen.findByRole('button', { name: 'Make current' }));
}

describe('Make current year', () => {
  beforeEach(() => mockSetCurrent.mockClear());

  it('asks first, saying what changes, and Keep changes nothing', async () => {
    await openNextYear();
    expect(screen.getByText('Make 2027-28 the current year?')).toBeTruthy();
    expect(screen.getByText(/opens on 2027-28 instead of 2026-27/)).toBeTruthy();
    expect(mockSetCurrent).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Keep as it is' }));
    expect(screen.queryByText('Make 2027-28 the current year?')).toBeNull();
    expect(mockSetCurrent).not.toHaveBeenCalled();
  });

  it('changes the year only after the confirm', async () => {
    await openNextYear();
    const buttons = screen.getAllByRole('button', { name: 'Make current' });
    await fireEvent.press(buttons[buttons.length - 1]);
    await waitFor(() => expect(mockSetCurrent).toHaveBeenCalledWith('y2'));
    expect(await screen.findByText('2027-28 is now the current year')).toBeTruthy();
  });
});
