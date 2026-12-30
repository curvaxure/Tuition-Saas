import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import type { DeletedItem } from '@/services/deletedApi';

import { DeletedScreen } from '../DeletedScreen';

const mockList = jest.fn<Promise<DeletedItem[]>, [string, string]>();
const mockRestore = jest.fn().mockResolvedValue(undefined);
const mockProfile = { role: 'admin', permissions: ['accounts'] as string[] };

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/deletedApi', () => ({
  ...jest.requireActual('@/services/deletedApi'),
  listDeleted: (branchId: string, branchName: string) => mockList(branchId, branchName),
  restoreItem: (item: unknown) => mockRestore(item),
}));
jest.mock('@/features/setup/parts', () => ({
  useWorkingBranch: () => ({
    branchId: 'b1',
    branches: [{ id: 'b1', name: 'Andheri' }],
    isSuperAdmin: false,
    loading: false,
  }),
}));
jest.mock('@/lib/useBreakpoint', () => ({ useBreakpoint: () => 'phone' }));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: {
      status: 'signedIn',
      user: {
        userId: 'u1',
        profile: {
          id: 'u1',
          ...mockProfile,
          levels: jest
            .requireActual('@/lib/staffLevels')
            .levelsFromSwitches(mockProfile.permissions),
        },
      },
    },
  }),
}));

const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
const ITEMS: DeletedItem[] = [
  {
    key: 'person:s1',
    kind: 'student',
    id: 's1',
    name: 'Om Kulkarni',
    where: '9 Morning',
    deletedAt: twoDaysAgo,
  },
  { key: 'room:r1', kind: 'room', id: 'r1', name: 'Room 5', where: 'Andheri', deletedAt: null },
];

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

beforeEach(() => {
  jest.clearAllMocks();
  mockProfile.role = 'admin';
  mockProfile.permissions = ['accounts'];
  mockList.mockResolvedValue(ITEMS);
});

test('shows people with the days left and restores in place', async () => {
  await wrap(<DeletedScreen />);
  expect(await screen.findByText('Om Kulkarni')).toBeTruthy();
  expect(mockList).toHaveBeenCalledWith('b1', 'Andheri');
  expect(screen.getByText('28 days left to restore')).toBeTruthy();
  // Rooms need the Academics switch.
  expect(screen.queryByText('Room 5')).toBeNull();
  mockList.mockResolvedValue([]);
  await fireEvent.press(screen.getByLabelText('Restore Om Kulkarni'));
  await waitFor(() => expect(mockRestore).toHaveBeenCalledWith({ kind: 'student', id: 's1' }));
  expect(await screen.findByText('Restored')).toBeTruthy();
  expect(screen.getByText('Om Kulkarni')).toBeTruthy();
});

test('the Centre head sees rooms too', async () => {
  mockProfile.role = 'super_admin';
  mockProfile.permissions = [];
  await wrap(<DeletedScreen />);
  expect(await screen.findByText('Room 5')).toBeTruthy();
  expect(screen.getByText(/made inactive/)).toBeTruthy();
});

test('daysLeft counts down from 30 and stops at 0', () => {
  const { daysLeft } = jest.requireActual('@/services/deletedApi');
  const now = new Date('2026-12-25T10:00:00Z');
  expect(daysLeft('2026-12-23T09:00:00Z', now)).toBe(28);
  expect(daysLeft('2026-11-01T09:00:00Z', now)).toBe(0);
});

test('enquiries and notes show for staff without the Accounts switch and restore', async () => {
  mockProfile.permissions = [];
  mockList.mockResolvedValue([
    {
      key: 'enquiry:e1',
      kind: 'enquiry',
      id: 'e1',
      name: 'Riya Shah',
      where: 'Meera Shah',
      deletedAt: twoDaysAgo,
    },
    {
      key: 'note:n1',
      kind: 'note',
      id: 'n1',
      name: 'Light chapter notes',
      where: 'Science',
      deletedAt: twoDaysAgo,
    },
    ...ITEMS,
  ]);
  await wrap(<DeletedScreen />);
  expect(await screen.findByText('Riya Shah')).toBeTruthy();
  expect(screen.getByText('Light chapter notes')).toBeTruthy();
  expect(screen.getByText(/Enquiry · Meera Shah/)).toBeTruthy();
  expect(screen.getByText(/Note · Science/)).toBeTruthy();
  // People still need the Accounts switch.
  expect(screen.queryByText('Om Kulkarni')).toBeNull();
  await fireEvent.press(screen.getByLabelText('Restore Light chapter notes'));
  await waitFor(() => expect(mockRestore).toHaveBeenCalledWith({ kind: 'note', id: 'n1' }));
});
