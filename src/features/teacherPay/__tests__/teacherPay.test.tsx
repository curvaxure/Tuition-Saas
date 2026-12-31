import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import type { MyPayLine, PayLine, PayPeriod, Payout } from '@/services/teacherPayApi';

import { MyPayScreen } from '../MyPayScreen';
import { TeacherPayScreen } from '../TeacherPayScreen';

const mockPeriods = jest.fn<Promise<PayPeriod[]>, [string]>();
const mockLines = jest.fn<Promise<PayLine[]>, [string]>();
const mockOpen = jest.fn();
const mockClose = jest.fn();
const mockAdjust = jest.fn();
const mockPayout = jest.fn();
const mockMine = jest.fn<Promise<MyPayLine[]>, []>();
const mockPayouts = jest.fn<Promise<Payout[]>, [string]>();

jest.mock('expo-router', () => ({ Redirect: () => null }));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/teacherPayApi', () => ({
  listPayPeriods: (branch: string) => mockPeriods(branch),
  listPayLines: (period: string) => mockLines(period),
  openPayPeriod: (...args: unknown[]) => mockOpen(...args),
  refreshPayPeriod: jest.fn(),
  closePayPeriod: (...args: unknown[]) => mockClose(...args),
  reopenPayPeriod: jest.fn(),
  adjustPayLine: (...args: unknown[]) => mockAdjust(...args),
  recordPayout: (...args: unknown[]) => mockPayout(...args),
  cancelPayout: jest.fn(),
  listPayLectures: () =>
    Promise.resolve([
      {
        lectureId: 'x1',
        startsAt: '2026-11-02T01:30:00Z',
        batchName: '10 CBSE Morning',
        subjectName: 'Mathematics',
        minutes: 60,
        marked: false,
        substitute: true,
      },
    ]),
  listPayouts: (line: string) => mockPayouts(line),
  listMyPay: () => mockMine(),
}));
jest.mock('@/features/setup/parts', () => ({
  useWorkingBranch: () => ({ branchId: 'br1', loading: false }),
}));
jest.mock('@/lib/useFeature', () => ({ useFeature: () => true }));
let mockPayEdit = true;
jest.mock('@/features/auth/useStaffRights', () => ({
  useStaffRights: () => ({ view: true, edit: mockPayEdit, full: mockPayEdit }),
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

const period: PayPeriod = {
  id: 'p1',
  month: '2026-11-01',
  status: 'open',
  teachers: 2,
  totalPaise: 4200000,
  paidPaise: 0,
};

const line: PayLine = {
  id: 'l1',
  teacherId: 't1',
  fullName: 'Rahul Deshmukh',
  payModel: 'per_lecture',
  ratePaise: 60000,
  lectures: 12,
  minutes: 720,
  unmarked: 1,
  basePaise: 720000,
  adjustmentPaise: 0,
  adjustmentNote: null,
  totalPaise: 720000,
  paidPaise: 0,
};

describe('TeacherPayScreen', () => {
  beforeEach(() => {
    mockPayEdit = true;
    mockPeriods.mockResolvedValue([period]);
    mockLines.mockResolvedValue([line]);
    mockPayouts.mockResolvedValue([]);
    mockOpen.mockReset().mockResolvedValue('p2');
    mockClose.mockReset().mockResolvedValue(undefined);
    mockAdjust.mockReset().mockResolvedValue(undefined);
    mockPayout.mockReset().mockResolvedValue('po1');
  });

  it('works out a new month', async () => {
    await wrap(<TeacherPayScreen />);
    expect(await screen.findByText('November 2026')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Work out pay for a month' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Work out pay' }));
    await waitFor(() =>
      expect(mockOpen).toHaveBeenCalledWith('br1', expect.stringMatching(/-01$/)),
    );
  });

  it('shows the months and lines read only at View', async () => {
    mockPayEdit = false;
    await wrap(<TeacherPayScreen />);
    await fireEvent.press(await screen.findByText('November 2026'));
    expect(await screen.findByText(/^12 lectures × ₹600 · ₹/)).toBeTruthy();
    expect(screen.getByText(/Working it out and paying needs Teacher pay at Edit/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Close/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Recalculate/ })).toBeNull();
    await fireEvent.press(screen.getByText('Rahul Deshmukh'));
    expect(await screen.findByText(/as substitute · not marked/)).toBeTruthy();
    expect(screen.queryByRole('tab', { name: 'Bonus' })).toBeNull();
  });

  it('opens a month, adds a bonus with a reason and closes it', async () => {
    await wrap(<TeacherPayScreen />);
    await fireEvent.press(await screen.findByText('November 2026'));
    expect(await screen.findByText(/^12 lectures × ₹600 · ₹/)).toBeTruthy();
    expect(screen.getByText(/1 lecture this month has no attendance yet/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Rahul Deshmukh'));
    expect(await screen.findByText(/as substitute · not marked/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('tab', { name: 'Bonus' }));
    await fireEvent.changeText(screen.getByLabelText('Amount (₹)'), '500');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Write at least a few words.')).toBeTruthy();
    expect(mockAdjust).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Why'), 'Extra revision class');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(mockAdjust.mock.calls[0]?.[0]).toEqual({
        lineId: 'l1',
        amountPaise: 50000,
        note: 'Extra revision class',
      }),
    );
    await fireEvent.press(screen.getByRole('button', { name: 'All teachers' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Close month' }));
    await waitFor(() => expect(mockClose.mock.calls[0]?.[0]).toBe('p1'));
  });

  it('records a payout on a closed month', async () => {
    mockPeriods.mockResolvedValue([{ ...period, status: 'closed' }]);
    await wrap(<TeacherPayScreen />);
    await fireEvent.press(await screen.findByText('November 2026'));
    await fireEvent.press(await screen.findByText('Rahul Deshmukh'));
    expect(screen.queryByText('Bonus or deduction')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Record payout' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Record ₹7,200' }));
    await waitFor(() =>
      expect(mockPayout.mock.calls[0]?.[0]).toEqual(
        expect.objectContaining({ lineId: 'l1', amountPaise: 720000, mode: 'bank' }),
      ),
    );
  });
});

describe('MyPayScreen', () => {
  it('shows each month, not final while open, and the payouts', async () => {
    mockMine.mockResolvedValue([
      {
        id: 'l1',
        branchName: 'Pune Central',
        month: '2026-11-01',
        status: 'closed',
        payModel: 'per_hour',
        ratePaise: 50000,
        lectures: 10,
        minutes: 630,
        adjustmentPaise: -10000,
        adjustmentNote: 'Late twice',
        totalPaise: 515000,
        paidPaise: 300000,
      },
      {
        id: 'l2',
        branchName: 'Pune Central',
        month: '2026-12-01',
        status: 'open',
        payModel: 'per_hour',
        ratePaise: 50000,
        lectures: 4,
        minutes: 240,
        adjustmentPaise: 0,
        adjustmentNote: null,
        totalPaise: 200000,
        paidPaise: 0,
      },
    ]);
    mockPayouts.mockResolvedValue([
      {
        id: 'po1',
        amountPaise: 300000,
        mode: 'upi',
        reference: 'UPI 123',
        paidOn: '2026-12-05',
        note: null,
        paidByName: 'Priya Kulkarni',
        cancelledAt: null,
        cancelReason: null,
      },
    ]);
    await wrap(<MyPayScreen />);
    // Canvas T-Pay: the open month on the yellow card, then each month.
    expect(await screen.findByText('December so far')).toBeTruthy();
    expect(screen.getByText('4 lectures · 4 h · ₹2,000')).toBeTruthy();
    expect(screen.getByText('Not final yet')).toBeTruthy();
    expect(screen.getByText('₹2,150 left')).toBeTruthy();
    await fireEvent.press(screen.getByText('November 2026'));
    expect(await screen.findByText('10 h 30 min × ₹500 an hour')).toBeTruthy();
    expect(screen.getByText(/Deduction: Late twice/)).toBeTruthy();
    expect(await screen.findByText('Recorded by Priya Kulkarni')).toBeTruthy();
    expect(screen.getByText('₹2,150')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cancel payout' })).toBeNull();
  });
});
