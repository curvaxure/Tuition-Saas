import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import type { BoardRow } from '@/services/attendanceApi';
import type { BranchToday, TrendPoint } from '@/services/dashboardApi';

import { DashboardScreen } from '../DashboardScreen';

const mockOverview = jest.fn<Promise<BranchToday[]>, [string | null]>();
const mockTrend = jest.fn<Promise<TrendPoint[]>, [string | null, string]>();
const mockBoard = jest.fn<Promise<BoardRow[]>, unknown[]>();
const mockPush = jest.fn();
const mockSetBranch = jest.fn();
const mockWorking = { branchId: 'br1' as string | null, isSuperAdmin: false };

jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args) },
}));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/dashboardApi', () => ({
  getOverview: (branch: string | null) => mockOverview(branch),
  getTrend: (branch: string | null, period: string) => mockTrend(branch, period),
}));
jest.mock('@/services/attendanceApi', () => ({
  getBoard: (...args: unknown[]) => mockBoard(...args),
}));
jest.mock('@/features/setup/parts', () => ({
  useWorkingBranch: () => ({ ...mockWorking, branches: [], loading: false }),
}));
jest.mock('@/stores/scope', () => ({
  useScope: (pick: (state: { setBranch: typeof mockSetBranch }) => unknown) =>
    pick({ setBranch: mockSetBranch }),
}));
jest.mock('@/lib/useBreakpoint', () => ({ useBreakpoint: () => 'desktop' }));
const mockProfile: { id: string; role: string; fullName: string; levels?: Record<string, number> } =
  { id: 'u1', role: 'super_admin', fullName: 'Sanjay Rao' };
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: { status: 'signedIn', user: { userId: 'u1', profile: mockProfile } },
  }),
}));
let mockDue = 4;
jest.mock('@/features/enquiries/queries', () => ({
  useCanHandleEnquiries: () => true,
  useFollowUpsDue: () => ({ data: mockDue }),
}));

async function wrap(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const today = (over: Partial<BranchToday> = {}): BranchToday => ({
  branchId: 'br1',
  branchName: 'Pune Central',
  students: 212,
  lecturesToday: 6,
  lecturesMarked: 4,
  lecturesUnmarked: 2,
  attendanceToday: 87,
  collectedMonthPaise: 3_40_000_00,
  duesPaise: 1_12_500_00,
  overdueStudents: 5,
  openLeave: 3,
  postsWaiting: 0,
  ...over,
});

const trend: TrendPoint[] = [
  {
    branchId: 'br1',
    periodStart: '2026-11-01',
    label: 'Nov 2026',
    students: 200,
    attendancePct: 85,
    collectedPaise: 2_00_000_00,
    pendingPaise: null,
  },
  {
    branchId: 'br1',
    periodStart: '2026-12-01',
    label: 'Dec 2026',
    students: 210,
    attendancePct: 86,
    collectedPaise: 3_00_000_00,
    pendingPaise: 1_00_000_00,
  },
];

beforeEach(() => {
  jest.clearAllMocks();
  Object.assign(mockWorking, { branchId: 'br1', isSuperAdmin: false });
  Object.assign(mockProfile, { role: 'super_admin', levels: undefined });
  mockDue = 4;
  mockBoard.mockResolvedValue([]);
  mockTrend.mockResolvedValue(trend);
});

test('an Admin sees coloured cards with changes and what needs action, no chart', async () => {
  mockOverview.mockResolvedValue([today()]);
  await wrap(<DashboardScreen />);
  expect(await screen.findByText('212')).toBeTruthy();
  expect(screen.getByText('▲ 12')).toBeTruthy();
  expect(screen.getByText('vs 200 in Nov 2026')).toBeTruthy();
  expect(screen.getByText('₹3,40,000')).toBeTruthy();
  expect(screen.getByText('▲ 70%')).toBeTruthy();
  expect(screen.getByText('4 of 6')).toBeTruthy();
  expect(screen.getByText('Dues now')).toBeTruthy();
  expect(screen.queryByText('Fee collection by month')).toBeNull();
  expect(screen.getByText('Lectures marked today')).toBeTruthy();
  expect(screen.getByText('Leave requests to decide')).toBeTruthy();
  expect(screen.getByText('3 leave requests to decide')).toBeTruthy();
  expect(screen.getByText('4 enquiry follow-ups due')).toBeTruthy();
  expect(screen.getByText('5 students with overdue fees')).toBeTruthy();
  expect(screen.getByText('2 lectures ended without attendance')).toBeTruthy();
  expect(screen.queryByText(/teacher post/)).toBeNull();
  await fireEvent.press(screen.getByText('3 leave requests to decide'));
  expect(mockPush).toHaveBeenCalledWith('/staff/leave-requests');
  expect(mockOverview).toHaveBeenCalledWith('br1');
  await fireEvent.press(screen.getByRole('button', { name: /^Dues now/ }));
  expect(mockPush).toHaveBeenLastCalledWith('/staff/fees');
});

test('without the Fees switch there are no money cards', async () => {
  mockOverview.mockResolvedValue([
    today({
      collectedMonthPaise: null,
      duesPaise: null,
      overdueStudents: null,
      openLeave: 0,
      lecturesUnmarked: 0,
    }),
  ]);
  mockTrend.mockResolvedValue(
    trend.map((point) => ({ ...point, collectedPaise: null, pendingPaise: null })),
  );
  mockDue = 0;
  await wrap(<DashboardScreen />);
  expect(await screen.findByText('212')).toBeTruthy();
  expect(screen.queryByText('Dues now')).toBeNull();
  expect(screen.queryByText(/^Collected/)).toBeNull();
  expect(screen.getByText('Nothing needs you right now.')).toBeTruthy();
});

test('the SuperAdmin with all branches gets totals and a branch table', async () => {
  Object.assign(mockWorking, { branchId: null, isSuperAdmin: true });
  mockOverview.mockResolvedValue([
    today(),
    // No leave waiting, but one teacher post: still something to decide.
    today({ branchId: 'br2', branchName: 'Kothrud', students: 100, openLeave: 0, postsWaiting: 1 }),
  ]);
  await wrap(<DashboardScreen />);
  expect(await screen.findByText('312')).toBeTruthy();
  expect(screen.getAllByText('3 to decide').length).toBeGreaterThan(0);
  expect(screen.getAllByText('1 to decide').length).toBeGreaterThan(0);
  expect(screen.queryByText('All clear')).toBeNull();
  expect(screen.getByText('All branches')).toBeTruthy();
  expect(screen.getByText(/^Good (morning|afternoon|evening), Sanjay$/)).toBeTruthy();
  // Changes are plain captions here, and there is no Month / Year choice.
  expect(screen.getByText('▲ 112 this month')).toBeTruthy();
  expect(screen.getByText('▲ 1 pt vs Nov 2026')).toBeTruthy();
  expect(screen.queryByText('Compare with')).toBeNull();
  expect(screen.getByText('Branches')).toBeTruthy();
  await fireEvent.press(screen.getByText('Kothrud'));
  expect(mockSetBranch).toHaveBeenCalledWith('br2');
  expect(mockOverview).toHaveBeenCalledWith(null);
});

test('a month with only a refund shows ₹0 collected and the refund on its own line', async () => {
  Object.assign(mockWorking, { branchId: null, isSuperAdmin: true });
  mockOverview.mockResolvedValue([
    today({ collectedMonthPaise: 0 }),
    today({ branchId: 'br2', branchName: 'Kothrud', collectedMonthPaise: -2_500_00 }),
  ]);
  await wrap(<DashboardScreen />);
  expect(await screen.findByText('Collected this month')).toBeTruthy();
  expect(screen.queryByText(/₹-/)).toBeNull();
  // Down from ₹2,00,000 in Nov to ₹0: 100%, never more.
  expect(screen.getByText('▼ 100% vs Nov 2026 · ₹2,500 more refunded than received')).toBeTruthy();
  // The branch table shows ₹0 with the refund under it.
  expect(screen.getByText('₹2,500 more refunded than received')).toBeTruthy();
});

test('office staff see only the cards and rows their level can open (R4-4)', async () => {
  Object.assign(mockProfile, {
    role: 'admin',
    levels: {
      enquiries: 3,
      students: 0,
      teachers: 0,
      attendance: 0,
      timetable: 0,
      content: 0,
      leave: 0,
      announcements: 3,
      fees_record: 0,
      fees_adjust: 0,
      teacher_pay: 0,
      reports: 0,
      setup: 0,
    },
  });
  mockOverview.mockResolvedValue([today()]);
  await wrap(<DashboardScreen />);
  expect(await screen.findByText('4 enquiry follow-ups due')).toBeTruthy();
  expect(screen.queryByText('212')).toBeNull();
  expect(screen.queryByText('Lectures marked today')).toBeNull();
  expect(screen.queryByText('Leave requests to decide')).toBeNull();
  expect(screen.queryByText('Dues now')).toBeNull();
  expect(screen.queryByText('3 leave requests to decide')).toBeNull();
  expect(screen.queryByText('5 students with overdue fees')).toBeNull();
  expect(screen.queryByText('2 lectures ended without attendance')).toBeNull();
  expect(mockBoard).not.toHaveBeenCalled();
});
