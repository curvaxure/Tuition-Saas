import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ToastProvider } from '@/components/ui';
import { presetLevels } from '@/lib/staffLevels';

import { AdminsScreen } from '../AdminsScreen';

const mockSave = jest.fn().mockResolvedValue(undefined);
const mockLevels = () => presetLevels('frontDesk');
const mockBreakpoint = jest.fn(() => 'phone');

const mockPriya = {
  id: 'u1',
  fullName: 'Priya Kulkarni',
  username: 'priya.k',
  branchId: 'andheri',
  status: 'active',
  contactEmail: null,
  contactPhone: null,
  dateOfBirth: null,
  address: null,
};
const mockRahul = {
  ...mockPriya,
  id: 'u2',
  fullName: 'Rahul Shetty',
  username: 'rahul.s',
  branchId: 'borivali',
};

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/lib/useBreakpoint', () => ({ useBreakpoint: () => mockBreakpoint() }));
jest.mock('@/features/shell/queries', () => ({
  useBranches: () => ({
    data: [
      { id: 'andheri', name: 'Andheri' },
      { id: 'borivali', name: 'Borivali' },
    ],
  }),
}));
jest.mock('@/features/policies/queries', () => ({
  useStaffLevels: () => ({
    data: mockLevels(),
    isPending: false,
    isError: false,
  }),
}));
jest.mock('@/features/policies/useTeacherPolicies', () => ({
  useStaffPermissionsNotInPlan: () => [],
}));
jest.mock('../queries', () => {
  const idle = { mutateAsync: jest.fn(), isPending: false, error: null, variables: undefined };
  return {
    useAdmins: () => ({
      data: [mockPriya, mockRahul],
      isPending: false,
      isError: false,
      refetch: jest.fn(),
    }),
    useSaveAdmin: () => ({ ...idle, mutateAsync: mockSave }),
    useCreateStaff: () => idle,
    useResetPassword: () => idle,
    usePersonStatus: () => idle,
    useChangeUsername: () => idle,
  };
});

function wrap() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <AdminsScreen />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('AdminsScreen (canvas SA-Admins)', () => {
  beforeEach(() => {
    mockSave.mockClear();
    mockBreakpoint.mockReturnValue('phone');
  });

  it('opens a person on a page of their own and saves their levels', async () => {
    await wrap();
    expect(screen.getByRole('button', { name: 'Add office staff' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Priya Kulkarni'));

    expect(screen.getByText('Office staff · Andheri')).toBeOnTheScreen();
    expect(screen.getByText('What Priya can do')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Add another office staff' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    expect(mockSave.mock.calls[0][0]).toMatchObject({
      id: 'u1',
      details: { fullName: 'Priya Kulkarni' },
      levels: presetLevels('frontDesk'),
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByText('Rahul Shetty')).toBeOnTheScreen();
  });

  it('shows the list beside the picked person on wide screens', async () => {
    mockBreakpoint.mockReturnValue('desktop');
    await wrap();
    expect(screen.getByText('What Priya can do')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Rahul Shetty'));
    expect(screen.getByText('What Rahul can do')).toBeOnTheScreen();
  });
});
