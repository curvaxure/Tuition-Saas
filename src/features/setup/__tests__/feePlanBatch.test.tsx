import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { ToastProvider } from '@/components/ui';

import { FeePlansSection } from '../FeePlansSection';

const mockSave = jest.fn();

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({ state: { status: 'signedOut' } }),
}));
jest.mock('@/services/feesApi', () => ({
  listBatchFees: () =>
    Promise.resolve([
      {
        batchId: 'b1',
        batchName: '10 A',
        className: '10',
        installment1Paise: null,
        installment1DueOn: null,
        installment2Paise: null,
        installment2DueOn: null,
      },
      {
        batchId: 'b2',
        batchName: '10 B',
        className: '10',
        installment1Paise: null,
        installment1DueOn: null,
        installment2Paise: null,
        installment2DueOn: null,
      },
    ]),
  saveBatchFee: (input: unknown) => mockSave(input),
}));

it('Add fee plan starts with no batch picked and asks for one on save', async () => {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  await render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <FeePlansSection branchId="br1" yearId="y1" yearLabel="2026-27" canEdit />
      </ToastProvider>
    </QueryClientProvider>,
  );
  await fireEvent.press(await screen.findByRole('button', { name: 'Add fee plan' }));
  const save = screen.getAllByRole('button', { name: 'Add fee plan' });
  await fireEvent.press(save[save.length - 1]);
  expect(await screen.findByText('Pick the batch this fee is for.')).toBeTruthy();
  expect(mockSave).not.toHaveBeenCalled();
});
