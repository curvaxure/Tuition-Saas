import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ToastProvider } from '@/components/ui';
import { daysLeft, type DeletedPerson } from '@/services/deletedApi';

import { RecentlyDeletedScreen } from '../RecentlyDeletedScreen';

const mockList = jest.fn<Promise<DeletedPerson[]>, []>();
const mockRestore = jest.fn().mockResolvedValue(undefined);

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
}));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/deletedApi', () => ({
  ...jest.requireActual('@/services/deletedApi'),
  listDeletedPeople: () => mockList(),
}));
jest.mock('@/services/accountsApi', () => ({
  restorePerson: (id: string) => mockRestore(id),
}));
jest.mock('@/features/setup/parts', () => ({
  useWorkingBranch: () => ({
    branchId: 'br1',
    branches: [{ id: 'br1', name: 'Pune Central' }],
    isSuperAdmin: false,
    loading: false,
  }),
}));

describe('recently deleted', () => {
  it('counts the days left of the 30', () => {
    const now = Date.parse('2026-12-25T10:00:00Z');
    expect(daysLeft('2026-12-25T09:00:00Z', now)).toBe(30);
    expect(daysLeft('2026-12-20T09:00:00Z', now)).toBe(25);
    expect(daysLeft('2026-11-01T09:00:00Z', now)).toBe(0);
  });

  it('lists deleted people of the branch and restores one', async () => {
    mockList.mockResolvedValue([
      {
        id: 's1',
        name: 'Diya Shah',
        role: 'student',
        deletedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
        branchIds: ['br1'],
        detail: 'PUNE26002',
      },
      {
        id: 't9',
        name: 'Elsewhere Teacher',
        role: 'teacher',
        deletedAt: new Date().toISOString(),
        branchIds: ['br2'],
        detail: null,
      },
    ]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <ToastProvider>
          <RecentlyDeletedScreen />
        </ToastProvider>
      </QueryClientProvider>,
    );
    expect(await screen.findByText('Diya Shah')).toBeTruthy();
    expect(screen.getByText('28 days left')).toBeTruthy();
    expect(screen.queryByText('Elsewhere Teacher')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Restore Diya Shah' }));
    await waitFor(() => expect(mockRestore).toHaveBeenCalledWith('s1'));
    expect(await screen.findByText('Restored')).toBeTruthy();
  });
});
