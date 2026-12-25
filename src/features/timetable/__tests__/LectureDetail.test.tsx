import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { Linking } from 'react-native';

import { ToastProvider } from '@/components/ui';
import { istDate, istInstant } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import type { Lecture } from '@/services/timetableApi';

import { LectureDetailScreen } from '../LectureDetailScreen';
import { TeacherLectureScreen } from '../TeacherLectureScreen';

const mockGet = jest.fn<Promise<Lecture>, [string]>();
const mockCanChange = jest.fn<Promise<'off' | 'approval' | 'allowed'>, []>();
const mockCancel = jest.fn();
const mockRestore = jest.fn();
const mockMove = jest.fn();

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ id: 'l1' }),
}));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/policiesApi', () => ({
  ...jest.requireActual('@/services/policiesApi'),
  getCentrePolicies: async () => ({
    ...jest.requireActual('@/services/policiesApi').POLICY_DEFAULTS,
    attendance_marking: 'teacher_window',
    attendance_window_hours: 48,
    teacher_lecture_changes: await mockCanChange(),
  }),
  listLectureRequests: () => Promise.resolve([]),
}));
jest.mock('@/services/timetableApi', () => ({
  getLecture: (id: string) => mockGet(id),
  cancelLecture: (...args: unknown[]) => mockCancel(...args),
  restoreLecture: (...args: unknown[]) => mockRestore(...args),
  rescheduleLecture: (...args: unknown[]) => mockMove(...args),
  branchOfBatch: () => Promise.resolve('br1'),
}));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: { status: 'signedIn', user: { userId: 't1', profile: { role: 'teacher' } } },
  }),
}));
jest.mock('@/features/setup/queries', () => ({
  useRooms: () => ({
    data: [{ id: 'r1', name: 'Room 1', capacity: 30, isActive: true }],
    isPending: false,
    isError: false,
  }),
}));

const lecture: Lecture = {
  id: 'l1',
  seriesId: 's1',
  batchId: 'b1',
  batchName: '9 State Evening',
  subjectId: 'sub1',
  subjectName: 'Mathematics',
  teacherId: 't1',
  teacherName: 'Rahul Deshmukh',
  roomId: null,
  roomName: null,
  startsAt: '2026-12-14T10:30:00Z',
  endsAt: '2026-12-14T11:30:00Z',
  meetLink: 'https://meet.google.com/abc-defg-hij',
  status: 'scheduled',
  cancelReason: null,
  isCustom: false,
  onHoliday: false,
  holidayReason: null,
};

function wrap(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
}

describe('LectureDetailScreen', () => {
  it('shows when, who and where, and joins the online class', async () => {
    mockGet.mockResolvedValue(lecture);
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await wrap(<LectureDetailScreen section="student" />);
    expect(await screen.findByText('Mathematics')).toBeTruthy();
    expect(screen.getByText(/Monday, 14 Dec 2026 · 4:00\s?pm – 5:00\s?pm/)).toBeTruthy();
    expect(screen.getByText('Online')).toBeTruthy();
    expect(screen.getByText('Opens meet.google.com')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Join online class' }));
    expect(open).toHaveBeenCalledWith('https://meet.google.com/abc-defg-hij');
  });

  it('hides Join for a cancelled lecture and says why', async () => {
    mockGet.mockResolvedValue({ ...lecture, status: 'cancelled', cancelReason: 'Teacher unwell' });
    await wrap(<LectureDetailScreen section="student" />);
    expect(await screen.findByText('Cancelled: Teacher unwell')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Join online class' })).toBeNull();
  });

  it('hides Join on a holiday', async () => {
    mockGet.mockResolvedValue({ ...lecture, onHoliday: true, holidayReason: 'Diwali' });
    await wrap(<LectureDetailScreen section="student" />);
    expect(await screen.findByText('Holiday: Diwali')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Join online class' })).toBeNull();
  });
});

// A week from now, 16:00-17:00 IST: still to come whenever the tests run.
const nextWeek = istDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
const upcoming: Lecture = {
  ...lecture,
  meetLink: null,
  startsAt: istInstant(nextWeek, '16:00'),
  endsAt: istInstant(nextWeek, '17:00'),
};

describe('LectureDetailScreen: changing a lecture (Unit 15)', () => {
  beforeEach(() => {
    mockCanChange.mockResolvedValue('allowed');
    mockCancel.mockReset().mockResolvedValue(undefined);
    mockRestore.mockReset().mockResolvedValue(undefined);
    mockMove.mockReset().mockResolvedValue(undefined);
  });

  it('lets the teacher cancel their upcoming lecture, with a reason', async () => {
    mockGet.mockResolvedValue(upcoming);
    await wrap(<LectureDetailScreen section="teacher" />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Cancel lecture' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel lecture' }));
    expect(await screen.findByText('Write why the lecture is cancelled.')).toBeTruthy();
    expect(mockCancel).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Reason'), 'Teacher unwell');
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel lecture' }));
    await waitFor(() => expect(mockCancel).toHaveBeenCalledWith('l1', 'Teacher unwell'));
    expect(await screen.findByText('Lecture cancelled. The batch has been told.')).toBeTruthy();
  });

  it('moves the lecture to a new time and room, and shows a clash', async () => {
    mockGet.mockResolvedValue(upcoming);
    mockMove.mockRejectedValueOnce(new AppError('room_clash'));
    await wrap(<LectureDetailScreen section="teacher" />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Move lecture' }));
    await fireEvent.changeText(await screen.findByLabelText('Starts'), '18:00');
    await fireEvent.changeText(screen.getByLabelText('Ends'), '19:00');
    await fireEvent.press(screen.getByRole('button', { name: 'Move lecture' }));
    expect(
      await screen.findByText(
        'The room is already in use at that time. Pick another time or room.',
      ),
    ).toBeTruthy();
    expect(mockMove).toHaveBeenCalledWith('l1', {
      startsAt: istInstant(nextWeek, '18:00'),
      endsAt: istInstant(nextWeek, '19:00'),
      roomId: null,
      reason: '',
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Move lecture' }));
    expect(await screen.findByText('Lecture moved. The batch has been told.')).toBeTruthy();
  });

  it('restores a cancelled lecture', async () => {
    mockGet.mockResolvedValue({ ...upcoming, status: 'cancelled', cancelReason: 'Rain' });
    await wrap(<LectureDetailScreen section="teacher" />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Restore lecture' }));
    await waitFor(() => expect(mockRestore).toHaveBeenCalledWith('l1'));
  });

  it('offers no changes to students', async () => {
    mockGet.mockResolvedValue(upcoming);
    await wrap(<LectureDetailScreen section="student" />);
    expect(await screen.findByText('Mathematics')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cancel lecture' })).toBeNull();
  });

  it("offers no changes on another teacher's lecture", async () => {
    mockGet.mockResolvedValue({ ...upcoming, teacherId: 't2' });
    await wrap(<LectureDetailScreen section="teacher" />);
    expect(await screen.findByText('Mathematics')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cancel lecture' })).toBeNull();
  });

  it('offers no changes when teachers may not change lectures', async () => {
    mockGet.mockResolvedValue(upcoming);
    mockCanChange.mockResolvedValue('off');
    await wrap(<LectureDetailScreen section="teacher" />);
    expect(await screen.findByText('Mathematics')).toBeTruthy();
    await waitFor(() => expect(mockCanChange).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Cancel lecture' })).toBeNull();
  });
});

describe('TeacherLectureScreen (canvas T-Lecture)', () => {
  beforeEach(() => {
    mockCanChange.mockResolvedValue('allowed');
    mockCancel.mockReset().mockResolvedValue(undefined);
    mockMove.mockReset().mockResolvedValue(undefined);
  });

  it('shows the batch and subject, and cancels with a reason', async () => {
    mockGet.mockResolvedValue(upcoming);
    await wrap(<TeacherLectureScreen />);
    expect(await screen.findByText('9 State Evening · Mathematics')).toBeTruthy();
    await fireEvent.press(await screen.findByRole('button', { name: 'Cancel lecture' }));
    await fireEvent.changeText(await screen.findByLabelText('Reason'), 'Teacher unwell');
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel lecture' }));
    await waitFor(() => expect(mockCancel).toHaveBeenCalledWith('l1', 'Teacher unwell'));
  });

  it('opens Reschedule', async () => {
    mockGet.mockResolvedValue(upcoming);
    await wrap(<TeacherLectureScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Reschedule' }));
    expect(await screen.findByLabelText('Starts')).toBeTruthy();
  });

  it("offers no changes on another teacher's lecture", async () => {
    mockGet.mockResolvedValue({ ...upcoming, teacherId: 't2' });
    await wrap(<TeacherLectureScreen />);
    expect(await screen.findByText('Rahul Deshmukh')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cancel lecture' })).toBeNull();
  });
});
