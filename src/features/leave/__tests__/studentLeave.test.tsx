import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import { addDays, todayIst } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import type { LeaveLecture, MyLeave } from '@/services/leaveApi';

import { MyLeaveScreen } from '../MyLeaveScreen';
import { NewLeaveScreen } from '../NewLeaveScreen';
import { leaveSchema } from '../schema';

const mockList = jest.fn<Promise<MyLeave[]>, []>();
const mockPreview = jest.fn<Promise<LeaveLecture[]>, [string, string]>();
const mockRequest = jest.fn();
const mockWithdraw = jest.fn();
const mockReplace = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  router: {
    back: jest.fn(),
    replace: (...args: unknown[]) => mockReplace(...args),
    push: (...args: unknown[]) => mockPush(...args),
    canGoBack: () => true,
  },
  Redirect: () => null,
}));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/realtimeService', () => ({ watchTable: () => () => undefined }));
jest.mock('@/services/leaveApi', () => ({
  listMyLeave: () => mockList(),
  previewLeave: (from: string, to: string) => mockPreview(from, to),
  requestLeave: (...args: unknown[]) => mockRequest(...args),
  withdrawLeave: (...args: unknown[]) => mockWithdraw(...args),
}));
jest.mock('@/lib/useFeature', () => ({ useFeature: () => true }));
jest.mock('@/features/policies/useSelfAbsence', () => ({ useSelfAbsence: () => true }));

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

const request = (over: Partial<MyLeave>): MyLeave => ({
  id: 'r1',
  fromDate: '2026-12-14',
  toDate: '2026-12-15',
  reason: 'Family wedding',
  status: 'pending',
  decidedAt: null,
  createdAt: '2026-12-11T04:00:00Z',
  ...over,
});

describe('leave form rules', () => {
  const today = todayIst();
  const parse = (fromDate: string, toDate: string, reason = 'Doctor visit') =>
    leaveSchema.safeParse({ fromDate, toDate, reason });

  it('accepts up to 14 days from today', () => {
    expect(parse(today, addDays(today, 13)).success).toBe(true);
  });

  it('refuses past days, more than 14 days, a late start and a missing reason', () => {
    expect(parse(addDays(today, -1), today).success).toBe(false);
    expect(parse(today, addDays(today, 14)).success).toBe(false);
    expect(parse(addDays(today, 61), addDays(today, 61)).success).toBe(false);
    expect(parse(today, addDays(today, -1)).success).toBe(false);
    expect(parse(today, today, ' x ').success).toBe(false);
  });
});

describe('MyLeaveScreen', () => {
  it('lists requests with their status and withdraws a waiting one after confirming', async () => {
    mockList.mockResolvedValue([
      request({}),
      request({ id: 'r2', fromDate: '2026-12-01', toDate: '2026-12-01', status: 'approved' }),
      request({ id: 'r3', fromDate: '2026-11-20', toDate: '2026-11-20', status: 'rejected' }),
    ]);
    mockWithdraw.mockResolvedValue(undefined);
    await wrap(<MyLeaveScreen />);
    expect(await screen.findByText('Waiting')).toBeTruthy();
    expect(screen.getByText('Approved')).toBeTruthy();
    expect(screen.getByText('Not approved')).toBeTruthy();
    expect(screen.getByText('Please come to class as usual.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Withdraw' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Withdraw request' }));
    await waitFor(() => expect(mockWithdraw).toHaveBeenCalledWith('r1'));
    expect(await screen.findByText('Request withdrawn')).toBeTruthy();
  });

  it('opens the request form', async () => {
    mockList.mockResolvedValue([]);
    await wrap(<MyLeaveScreen />);
    expect(await screen.findByText("You haven't asked for leave yet.")).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'I will be absent' }));
    expect(mockPush).toHaveBeenCalledWith('/student/me/leave-new');
  });
});

describe('NewLeaveScreen', () => {
  beforeEach(() => {
    mockRequest.mockReset();
    mockPreview.mockResolvedValue([
      {
        lectureId: 'l1',
        startsAt: new Date(Date.now() + 3_600_000).toISOString(),
        subjectName: 'Mathematics',
      },
    ]);
  });

  it('shows the lectures it covers and sends the request', async () => {
    mockRequest.mockResolvedValue('r9');
    await wrap(<NewLeaveScreen />);
    expect(await screen.findByText('This covers 1 lecture:')).toBeTruthy();
    expect(mockPreview).toHaveBeenCalledWith(todayIst(), todayIst());
    expect(screen.getByText('Mathematics')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Details'), 'Doctor visit');
    await fireEvent.press(screen.getByRole('button', { name: 'Send request' }));
    await waitFor(() =>
      expect(mockRequest).toHaveBeenCalledWith({
        fromDate: todayIst(),
        toDate: todayIst(),
        reason: 'Doctor visit',
      }),
    );
    expect(await screen.findByText('Request sent')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'See my requests' }));
    expect(mockReplace).toHaveBeenCalledWith('/student/me/leave');
  });

  it('fills the reason from a quick choice and asks for tomorrow', async () => {
    mockRequest.mockResolvedValue('r9');
    await wrap(<NewLeaveScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Tomorrow' }));
    await waitFor(() =>
      expect(mockPreview).toHaveBeenCalledWith(addDays(todayIst(), 1), addDays(todayIst(), 1)),
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Not well' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Send request' }));
    await waitFor(() =>
      expect(mockRequest).toHaveBeenCalledWith({
        fromDate: addDays(todayIst(), 1),
        toDate: addDays(todayIst(), 1),
        reason: 'Not well',
      }),
    );
  });

  it('asks for a reason and shows the server refusing an overlap', async () => {
    mockRequest.mockRejectedValue(new AppError('leave_overlap'));
    await wrap(<NewLeaveScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Send request' }));
    expect(await screen.findByText('Write a short reason (at least 3 letters).')).toBeTruthy();
    expect(mockRequest).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Details'), 'Doctor visit');
    await fireEvent.press(screen.getByRole('button', { name: 'Send request' }));
    expect(
      await screen.findByText('You already asked for leave on some of these days.'),
    ).toBeTruthy();
  });
});
