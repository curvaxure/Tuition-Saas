import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { ToastProvider } from '@/components/ui';
import { addDays, istInstant, todayIst } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import type { BoardRow, SheetRow } from '@/services/attendanceApi';
import type { Lecture } from '@/services/timetableApi';

import { AttendanceSheetScreen } from '../AttendanceSheetScreen';
import { StaffSheetScreen } from '../StaffSheetScreen';
import { TeacherTodayScreen } from '../TeacherTodayScreen';

let mockPolicy: Record<string, unknown> = {};
const mockGetLecture = jest.fn<Promise<Lecture>, [string]>();
const mockGetSheet = jest.fn<Promise<SheetRow[]>, [string]>();
const mockSave = jest.fn();
const mockBoard = jest.fn<Promise<BoardRow[]>, [string, unknown]>();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  router: {
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
    push: (...args: unknown[]) => mockPush(...args),
  },
  useLocalSearchParams: () => ({ id: 'l1' }),
}));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/policiesApi', () => ({
  ...jest.requireActual('@/services/policiesApi'),
  // The rules these tests were written for: teachers mark their own
  // lectures for 48 hours and change their own lectures.
  getCentrePolicies: () =>
    Promise.resolve({
      ...jest.requireActual('@/services/policiesApi').POLICY_DEFAULTS,
      attendance_marking: 'teacher_window',
      attendance_window_hours: 48,
      teacher_lecture_changes: 'allowed',
      ...mockPolicy,
    }),
}));
jest.mock('@/services/timetableApi', () => ({ getLecture: (id: string) => mockGetLecture(id) }));
jest.mock('@/services/attendanceApi', () => ({
  getSheet: (id: string) => mockGetSheet(id),
  saveSheet: (...args: unknown[]) => mockSave(...args),
  getBoard: (day: string, filter: unknown) => mockBoard(day, filter),
}));
jest.mock('@/lib/useFeature', () => ({ useFeature: () => true }));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: { status: 'signedIn', user: { userId: 't1', profile: { role: 'teacher' } } },
  }),
}));

// A fixed clock (Wednesday 16 Dec 2026, 6 PM in India) that still moves
// with real time, so the lecture times below and the screen's own
// Date.now() agree however long the run takes.
const NOW = Date.parse('2026-12-16T12:30:00Z');
jest.useFakeTimers({ now: NOW, advanceTimers: true });

/**
 * The sheet opens read only until the centre's attendance policy has
 * loaded (a separate query from the roster), so wait for the rows to take
 * taps before pressing anything.
 */
async function sheetReady() {
  await waitFor(() => expect(screen.getByLabelText(/^Aarav Shah, PUNE26001/)).toBeEnabled());
}

const HOUR = 60 * 60 * 1000;
const iso = (offset: number) => new Date(NOW + offset).toISOString();

const lecture: Lecture = {
  id: 'l1',
  seriesId: null,
  batchId: 'b1',
  batchName: '9 State Evening',
  subjectId: 's1',
  subjectName: 'Mathematics',
  teacherId: 't1',
  teacherName: 'Rahul Deshmukh',
  roomId: null,
  roomName: 'Room 1',
  startsAt: iso(-HOUR),
  endsAt: iso(0),
  meetLink: null,
  status: 'scheduled',
  cancelReason: null,
  isCustom: false,
  onHoliday: false,
  holidayReason: null,
};

const rows: SheetRow[] = [
  {
    studentId: 's1',
    fullName: 'Aarav Shah',
    admissionNo: 'PUNE26001',
    status: null,
    onLeave: false,
  },
  {
    studentId: 's2',
    fullName: 'Diya Patel',
    admissionNo: 'PUNE26002',
    status: null,
    onLeave: false,
  },
  {
    studentId: 's3',
    fullName: 'Kabir Rao',
    admissionNo: 'PUNE26003',
    status: null,
    onLeave: false,
  },
];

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

describe('AttendanceSheetScreen', () => {
  beforeEach(() => {
    mockSave.mockReset().mockResolvedValue(3);
    mockGetSheet.mockResolvedValue(rows);
  });

  it('starts everyone present, cycles a tap through absent and late, and saves', async () => {
    mockGetLecture.mockResolvedValue(lecture);
    await wrap(<AttendanceSheetScreen section="teacher" />);
    expect(await screen.findByText('3 present · 0 late · 0 absent')).toBeTruthy();
    await sheetReady();
    await fireEvent.press(screen.getByText('Diya Patel'));
    expect(screen.getByText('2 present · 0 late · 1 absent')).toBeTruthy();
    await fireEvent.press(screen.getByText('Kabir Rao'));
    await fireEvent.press(screen.getByText('Kabir Rao'));
    expect(screen.getByText('1 present · 1 late · 1 absent')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Save attendance' }));
    await waitFor(() =>
      expect(mockSave).toHaveBeenCalledWith({ lectureId: 'l1', absent: ['s2'], late: ['s3'] }),
    );
    expect(await screen.findByText('Attendance saved')).toBeTruthy();
  });

  it('locks a student on leave and leaves them out of the counts', async () => {
    mockGetLecture.mockResolvedValue(lecture);
    mockGetSheet.mockResolvedValue([
      rows[0]!,
      { ...rows[1]!, status: 'on_leave', onLeave: true },
      rows[2]!,
    ]);
    await wrap(<AttendanceSheetScreen section="teacher" />);
    expect(await screen.findByText('2 present · 0 late · 0 absent · 1 on leave')).toBeTruthy();
    await sheetReady();
    expect(screen.getByText('On leave')).toBeTruthy();
    await fireEvent.press(screen.getByText('Diya Patel'));
    expect(screen.getByText('2 present · 0 late · 0 absent · 1 on leave')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Save attendance' }));
    await waitFor(() =>
      expect(mockSave).toHaveBeenCalledWith({ lectureId: 'l1', absent: [], late: [] }),
    );
  });

  it('keeps the sheet on the phone when there is no network', async () => {
    mockGetLecture.mockResolvedValue(lecture);
    mockSave.mockRejectedValue(new AppError('network'));
    await wrap(<AttendanceSheetScreen section="teacher" />);
    await sheetReady();
    await fireEvent.press(screen.getByText('Diya Patel'));
    await fireEvent.press(screen.getByRole('button', { name: 'Save attendance' }));
    expect(
      await screen.findByText("Saved on this phone. It will be sent when you're back online."),
    ).toBeTruthy();
    const stored = JSON.parse((await AsyncStorage.getItem('attendance-queue:t1')) ?? '{}');
    expect(stored.pending[0]).toMatchObject({
      lectureId: 'l1',
      absent: ['s2'],
      late: [],
      label: expect.stringContaining('Mathematics · 9 State Evening, ') as string,
    });
  });

  it('opens a saved sheet as saved, and All present resets it', async () => {
    mockGetLecture.mockResolvedValue(lecture);
    mockGetSheet.mockResolvedValue([
      { ...rows[0]!, status: 'absent' },
      { ...rows[1]!, status: 'late' },
      { ...rows[2]!, status: 'present' },
    ]);
    await wrap(<AttendanceSheetScreen section="teacher" />);
    expect(await screen.findByText('1 present · 1 late · 1 absent')).toBeTruthy();
    await sheetReady();
    await fireEvent.press(screen.getByRole('button', { name: 'All present' }));
    expect(screen.getByText('3 present · 0 late · 0 absent')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeTruthy();
  });

  it('finds a student by name or admission number', async () => {
    mockGetLecture.mockResolvedValue(lecture);
    await wrap(<AttendanceSheetScreen section="teacher" />);
    await fireEvent.changeText(await screen.findByLabelText('Find a student'), 'pune26003');
    expect(screen.getByText('Kabir Rao')).toBeTruthy();
    expect(screen.queryByText('Aarav Shah')).toBeNull();
  });

  it('cannot be saved before the lecture starts', async () => {
    mockGetLecture.mockResolvedValue({ ...lecture, startsAt: iso(HOUR), endsAt: iso(2 * HOUR) });
    await wrap(<AttendanceSheetScreen section="teacher" />);
    expect(await screen.findByText(/Attendance opens when the lecture starts/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save attendance' })).toBeNull();
  });

  it('is closed to the teacher 48 hours after the lecture', async () => {
    mockGetLecture.mockResolvedValue({
      ...lecture,
      startsAt: iso(-50 * HOUR),
      endsAt: iso(-49 * HOUR),
    });
    await wrap(<AttendanceSheetScreen section="teacher" />);
    expect(await screen.findByText(/until 48 hours after the lecture/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save attendance' })).toBeNull();
  });

  it("uses the policy's own window hours", async () => {
    mockPolicy = { attendance_window_hours: 24 };
    mockGetLecture.mockResolvedValue({
      ...lecture,
      startsAt: iso(-30 * HOUR),
      endsAt: iso(-29 * HOUR),
    });
    await wrap(<AttendanceSheetScreen section="teacher" />);
    expect(await screen.findByText(/until 24 hours after the lecture/)).toBeTruthy();
    mockPolicy = {};
  });

  it('says the office marks attendance under the office policy, not that time ran out', async () => {
    mockPolicy = { attendance_marking: 'office' };
    mockGetLecture.mockResolvedValue({
      ...lecture,
      startsAt: iso(-3 * HOUR),
      endsAt: iso(-2 * HOUR),
    });
    await wrap(<AttendanceSheetScreen section="teacher" />);
    expect(await screen.findByText('The office marks attendance at this centre.')).toBeTruthy();
    expect(screen.queryByText(/hours after the lecture/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save attendance' })).toBeNull();
    mockPolicy = {};
  });

  it('stays open to an Admin after 48 hours', async () => {
    mockGetLecture.mockResolvedValue({
      ...lecture,
      startsAt: iso(-50 * HOUR),
      endsAt: iso(-49 * HOUR),
    });
    await wrap(<AttendanceSheetScreen section="staff" />);
    expect(await screen.findByRole('button', { name: 'Save attendance' })).toBeTruthy();
  });
});

describe('StaffSheetScreen', () => {
  beforeEach(() => {
    mockSave.mockReset().mockResolvedValue(3);
    mockGetSheet.mockResolvedValue(rows);
  });

  it('marks with P / A / Late chips, counts them and saves', async () => {
    mockGetLecture.mockResolvedValue({
      ...lecture,
      startsAt: iso(-50 * HOUR),
      endsAt: iso(-49 * HOUR),
    });
    await wrap(<StaffSheetScreen />);
    expect(await screen.findByText('9 State Evening · Mathematics')).toBeTruthy();
    expect(screen.getByText('3 P')).toBeTruthy();
    await fireEvent.press(screen.getAllByRole('radio', { name: 'Absent' })[1]!);
    await fireEvent.press(screen.getAllByRole('radio', { name: 'Late' })[2]!);
    expect(screen.getByText('1 P')).toBeTruthy();
    expect(screen.getByText('1 A')).toBeTruthy();
    expect(screen.getByText('1 Late')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Save attendance' }));
    await waitFor(() => expect(mockSave).toHaveBeenCalled());
    expect(mockSave.mock.calls[0]?.[0]).toEqual({ lectureId: 'l1', absent: ['s2'], late: ['s3'] });
  });

  it('is read only without the Academics switch', async () => {
    mockGetLecture.mockResolvedValue(lecture);
    await wrap(<StaffSheetScreen canEdit={false} />);
    expect(await screen.findByText('9 State Evening · Mathematics')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save attendance' })).toBeNull();
    expect(screen.queryByRole('radio', { name: 'Absent' })).toBeNull();
  });
});

const board = (over: Partial<BoardRow>): BoardRow => ({
  lectureId: 'x',
  batchId: 'b1',
  batchName: '9 State Evening',
  subjectName: 'Mathematics',
  teacherId: 't1',
  teacherName: 'Rahul Deshmukh',
  roomName: 'Room 1',
  startsAt: iso(-HOUR),
  endsAt: iso(0),
  status: 'scheduled',
  onHoliday: false,
  students: 32,
  marked: false,
  present: 0,
  late: 0,
  absent: 0,
  onLeave: 0,
  ...over,
});

describe('TeacherTodayScreen', () => {
  it("lists today's lectures with their attendance and the ones still to mark", async () => {
    const today = todayIst();
    mockBoard.mockImplementation((day) => {
      if (day === today) {
        return Promise.resolve([
          board({ lectureId: 'a', marked: true, present: 29, late: 1, absent: 2 }),
          board({ lectureId: 'b', subjectName: 'Science' }),
          board({
            lectureId: 'c',
            subjectName: 'English',
            startsAt: istInstant(addDays(today, 1), '10:00'),
            endsAt: istInstant(addDays(today, 1), '11:00'),
          }),
        ]);
      }
      if (day === addDays(today, -1)) {
        return Promise.resolve([
          board({
            lectureId: 'd',
            subjectName: 'History',
            startsAt: iso(-20 * HOUR),
            endsAt: iso(-19 * HOUR),
          }),
        ]);
      }
      return Promise.resolve([]);
    });
    await wrap(<TeacherTodayScreen />);
    expect(await screen.findByText('Marked · 30 of 32 attended')).toBeTruthy();
    expect(screen.getByText('Attendance opens at 10:00 am')).toBeTruthy();
    expect(await screen.findByText('Still to mark')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Mark attendance' })).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Change attendance' })).toBeTruthy();
    await fireEvent.press(screen.getAllByRole('button', { name: 'Mark attendance' })[0]!);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/teacher/timetable/attendance/[id]',
      params: { id: 'b' },
    });
    expect(mockBoard).toHaveBeenCalledWith(today, { teacherId: 't1' });
  });

  it('lists a lecture that has started and not ended under On now, not Done', async () => {
    const today = todayIst();
    mockBoard.mockImplementation((day) =>
      Promise.resolve(
        day === today
          ? [
              board({
                lectureId: 'n',
                marked: true,
                present: 30,
                late: 0,
                absent: 2,
                startsAt: iso(-HOUR / 2),
                endsAt: iso(HOUR / 2),
              }),
            ]
          : [],
      ),
    );
    await wrap(<TeacherTodayScreen />);
    expect(await screen.findByText('On now')).toBeTruthy();
    expect(screen.queryByText('Done')).toBeNull();
  });
});
