import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import type {
  LeaveLectureRow,
  StaffTeacherLeave as Leave,
  SubstituteOption,
  TeacherLeave,
} from '@/services/teacherLeaveApi';

import { StaffTeacherLeave } from '../StaffTeacherLeave';
import { TeacherLeaveScreen } from '../TeacherLeaveScreen';

const mockMine = jest.fn<Promise<TeacherLeave[]>, []>();
const mockWithdraw = jest.fn();
const mockList = jest.fn<Promise<Leave[]>, [string | null, boolean]>();
const mockDecide = jest.fn();
const mockLectures = jest.fn<Promise<LeaveLectureRow[]>, [string, string | null]>();
const mockOptions = jest.fn<Promise<SubstituteOption[]>, [string]>();
const mockSet = jest.fn();
const mockRemove = jest.fn();

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/teacherLeaveApi', () => ({
  listMyTeacherLeave: () => mockMine(),
  previewTeacherLeave: () => Promise.resolve([]),
  requestTeacherLeave: jest.fn(),
  withdrawTeacherLeave: (...args: unknown[]) => mockWithdraw(...args),
  listTeacherLeaves: (branch: string | null, open: boolean) => mockList(branch, open),
  decideTeacherLeave: (...args: unknown[]) => mockDecide(...args),
  listLeaveLectures: (leave: string, branch: string | null) => mockLectures(leave, branch),
  listSubstituteOptions: (lecture: string) => mockOptions(lecture),
  setSubstitute: (...args: unknown[]) => mockSet(...args),
  removeSubstitute: (...args: unknown[]) => mockRemove(...args),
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

const base: TeacherLeave = {
  id: 'l1',
  fromDate: '2026-12-21',
  toDate: '2026-12-22',
  reason: 'Sister wedding',
  status: 'pending',
  decisionNote: null,
  decidedAt: null,
  createdAt: new Date().toISOString(),
};

const staffLeave: Leave = {
  ...base,
  teacherId: 't1',
  fullName: 'Rahul Deshmukh',
  username: 'rahul.deshmukh26',
  decidedByName: null,
  lectures: 2,
  needsSubstitute: 2,
};

const lecture: LeaveLectureRow = {
  lectureId: 'x1',
  branchId: 'br1',
  startsAt: '2026-12-21T12:30:00Z',
  endsAt: '2026-12-21T13:30:00Z',
  subjectName: 'Maths',
  batchName: '9 State Evening',
  roomName: 'Room A1',
  status: 'scheduled',
  teacherId: 't1',
  teacherName: 'Rahul Deshmukh',
  started: false,
};

describe('TeacherLeaveScreen', () => {
  it('lists leave with its status and withdraws a waiting one after confirming', async () => {
    mockMine.mockResolvedValue([
      base,
      { ...base, id: 'l2', status: 'rejected', decisionNote: 'Exams that week' },
    ]);
    mockWithdraw.mockResolvedValue(undefined);
    await wrap(<TeacherLeaveScreen />);
    expect(await screen.findByText('Waiting for the admin to decide.')).toBeTruthy();
    expect(screen.getByText("Admin's note: Exams that week")).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Withdraw' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Withdraw request' }));
    await waitFor(() => expect(mockWithdraw).toHaveBeenCalledWith('l1'));
  });
});

describe('StaffTeacherLeave', () => {
  beforeEach(() => {
    mockDecide.mockReset().mockResolvedValue(undefined);
    mockSet.mockReset().mockResolvedValue(undefined);
    mockList.mockResolvedValue([staffLeave]);
    mockLectures.mockResolvedValue([lecture]);
    mockOptions.mockResolvedValue([
      {
        teacherId: 't2',
        fullName: 'Sneha Patil',
        teachesSubject: true,
        busy: false,
        onLeave: false,
      },
      { teacherId: 't3', fullName: 'Amit Joshi', teachesSubject: true, busy: true, onLeave: false },
    ]);
  });

  it('needs a note to reject, then approves', async () => {
    await wrap(<StaffTeacherLeave branchId="br1" canDecide />);
    expect(await screen.findByText(/2 lectures need a substitute/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Rahul Deshmukh'));
    await fireEvent.press(screen.getByRole('button', { name: 'Reject' }));
    expect(await screen.findByText("Write why you're rejecting it.")).toBeTruthy();
    expect(mockDecide).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(mockDecide).toHaveBeenCalledWith({ id: 'l1', approve: true, note: '' }),
    );
  });

  it('picks a free substitute; busy teachers cannot be picked', async () => {
    await wrap(<StaffTeacherLeave branchId="br1" canDecide initialId="l1" />);
    expect(await screen.findByText('Needs a substitute')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Pick substitute' }));
    expect(await screen.findByText('Has another lecture then')).toBeTruthy();
    await fireEvent.press(screen.getByText('Amit Joshi'));
    expect(mockSet).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Sneha Patil'));
    await waitFor(() => expect(mockSet).toHaveBeenCalledWith('x1', 't2'));
  });

  it('is read-only with Leave approval below Edit', async () => {
    await wrap(<StaffTeacherLeave branchId="br1" canDecide={false} initialId="l1" />);
    expect(
      await screen.findByText(
        'Approving or rejecting needs Leave approval at Edit. Ask the Centre head.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pick substitute' })).toBeNull();
  });

  it('asks substitutes only for lectures still to come (R3L-6)', async () => {
    mockLectures.mockResolvedValue([
      { ...lecture, lectureId: 'past', started: true },
      { ...lecture, lectureId: 'off', status: 'cancelled' },
      { ...lecture, lectureId: 'next' },
    ]);
    await wrap(<StaffTeacherLeave branchId="br1" canDecide initialId="l1" />);
    expect(await screen.findByText('Over')).toBeTruthy();
    expect(screen.getByText('Approve, 0 of 1 covered')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Pick substitute' })).toHaveLength(1);
  });

  it('plain Approve when every lecture is over', async () => {
    mockLectures.mockResolvedValue([{ ...lecture, started: true }]);
    await wrap(<StaffTeacherLeave branchId="br1" canDecide initialId="l1" />);
    expect(await screen.findByText('Over')).toBeTruthy();
    expect(screen.queryByText(/covered/)).toBeNull();
    expect(screen.queryByText('Pick a substitute for each lecture')).toBeNull();
  });
});
