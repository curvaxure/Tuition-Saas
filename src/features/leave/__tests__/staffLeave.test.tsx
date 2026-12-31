import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { Linking } from 'react-native';

import { ToastProvider } from '@/components/ui';
import type { LeaveRequest } from '@/services/leaveApi';

import { StaffLeaveScreen } from '../StaffLeaveScreen';

const mockList = jest.fn<Promise<LeaveRequest[]>, [string | null, boolean]>();
const mockDecide = jest.fn();
const mockWatch = jest.fn();
let mockPermissions: string[] = ['academics'];

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), replace: jest.fn(), push: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({}),
}));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/realtimeService', () => ({
  watchTable: (...args: unknown[]) => {
    mockWatch(...args);
    return () => undefined;
  },
}));
jest.mock('@/services/leaveApi', () => ({
  listLeaveRequests: (branch: string | null, open: boolean) => mockList(branch, open),
  decideLeave: (...args: unknown[]) => mockDecide(...args),
}));
jest.mock('@/features/setup/parts', () => ({
  useWorkingBranch: () => ({ branchId: 'br1', loading: false }),
}));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: {
      status: 'signedIn',
      user: {
        userId: 'a1',
        profile: {
          role: 'admin',
          permissions: mockPermissions,
          levels: jest.requireActual('@/lib/staffLevels').levelsFromSwitches(mockPermissions),
        },
      },
    },
  }),
}));
jest.mock('@/lib/useBreakpoint', () => ({ useBreakpoint: () => 'phone' }));

function wrap(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
}

const request: LeaveRequest = {
  id: 'r1',
  studentId: 's1',
  fullName: 'Aarav Shah',
  admissionNo: 'PUNE26001',
  batchName: '9 State Evening',
  branchId: 'br1',
  fromDate: '2026-12-14',
  toDate: '2026-12-15',
  reason: 'Family wedding',
  status: 'pending',
  callNote: null,
  decidedByName: null,
  decidedAt: null,
  createdAt: new Date().toISOString(),
  parentName: 'Meera Shah',
  parentPhone: '+91 98765 43210',
  studentPhone: null,
  lectures: 3,
};

describe('StaffLeaveScreen', () => {
  beforeEach(() => {
    mockPermissions = ['academics'];
    mockDecide.mockReset().mockResolvedValue(undefined);
    mockList.mockImplementation((_branch, open) =>
      Promise.resolve(
        open
          ? [request]
          : [
              {
                ...request,
                id: 'r2',
                status: 'approved',
                callNote: 'Spoke to mother',
                decidedByName: 'Admin A',
                decidedAt: new Date().toISOString(),
              },
            ],
      ),
    );
  });

  it('opens a waiting request, calls the parent, and approves with a call note', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await wrap(<StaffLeaveScreen />);
    expect(mockWatch).toHaveBeenCalledWith(
      expect.objectContaining({ table: 'leave_requests', filter: 'branch_id=eq.br1' }),
    );
    await fireEvent.press(await screen.findByText('Aarav Shah'));
    expect(screen.getByText('Family wedding')).toBeTruthy();
    expect(screen.getByText('Parent: Meera Shah')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Call' }));
    expect(openURL).toHaveBeenCalledWith('tel:+919876543210');
    await fireEvent.press(screen.getByRole('button', { name: 'Approve' }));
    expect(await screen.findByText('Write what the parent said on the call.')).toBeTruthy();
    expect(mockDecide).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Call note'), 'Spoke to mother, fine');
    await fireEvent.press(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(mockDecide).toHaveBeenCalledWith({
        id: 'r1',
        approve: true,
        callNote: 'Spoke to mother, fine',
      }),
    );
    expect(await screen.findByText('Leave approved. The student has been told.')).toBeTruthy();
  });

  it('shows decided requests with the call note', async () => {
    await wrap(<StaffLeaveScreen />);
    await fireEvent.press(await screen.findByRole('tab', { name: 'Decided' }));
    await fireEvent.press(await screen.findByText('Aarav Shah'));
    expect(screen.getByText('Spoke to mother')).toBeTruthy();
    expect(screen.getByText(/Decided by Admin A/)).toBeTruthy();
  });

  it('is read-only with Leave approval below Edit', async () => {
    mockPermissions = [];
    await wrap(<StaffLeaveScreen />);
    await fireEvent.press(await screen.findByText('Aarav Shah'));
    expect(
      screen.getByText('Approving or rejecting needs Leave approval at Edit. Ask the Centre head.'),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
  });
});
