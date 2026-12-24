import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';

import { LateFeesTab } from '../LateFeesTab';

const mockGet = jest.fn();
const mockSave = jest.fn();
let mockPermissions: string[] = ['fees'];

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/feesApi', () => ({
  getFineSettings: (branchId: string) => mockGet(branchId),
  saveFineSettings: (input: unknown) => mockSave(input),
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

describe('LateFeesTab', () => {
  beforeEach(() => {
    mockPermissions = ['fees'];
    mockGet.mockReset().mockResolvedValue({
      enabled: false,
      graceDays: 7,
      amountPaise: 10000,
      updatedAt: null,
    });
    mockSave.mockReset().mockResolvedValue(undefined);
  });

  it('turns the rule on and saves it', async () => {
    await wrap(<LateFeesTab branchId="b1" />);
    expect(await screen.findByText(/Late fees are off for this branch/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('switch', { name: 'Add a late fee automatically' }));
    await fireEvent.changeText(screen.getByLabelText('Grace days after the due date'), '5');
    await fireEvent.changeText(screen.getByLabelText('Late fee amount (₹)'), '250');
    expect(
      screen.getByText(
        'An installment still unpaid 5 days after its due date gets a ₹250 late fee.',
      ),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(mockSave).toHaveBeenCalledWith({
        branchId: 'b1',
        enabled: true,
        graceDays: 5,
        amountPaise: 25000,
      }),
    );
    expect(mockGet).toHaveBeenCalledWith('b1');
  });

  it('rejects grace days over 90', async () => {
    await wrap(<LateFeesTab branchId="b1" />);
    await fireEvent.changeText(await screen.findByLabelText('Grace days after the due date'), '95');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter whole days from 0 to 90.')).toBeTruthy();
    expect(mockSave).not.toHaveBeenCalled();
  });
});
