import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import type { BoardRow, StudentMark } from '@/services/attendanceApi';

import {
  attendanceYearStart,
  MyAttendanceScreen,
  summarise,
  yearStart,
} from '../MyAttendanceScreen';
import { StaffAttendanceScreen } from '../StaffAttendanceScreen';

const mockStudent = jest.fn<Promise<StudentMark[]>, [string, string, string]>();
const mockBoard = jest.fn<Promise<BoardRow[]>, [string, unknown]>();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  router: {
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
    push: (...args: unknown[]) => mockPush(...args),
  },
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
    }),
}));
jest.mock('@/features/shell/queries', () => ({
  useAcademicYears: () => ({ data: [] }),
}));
jest.mock('@/services/attendanceApi', () => ({
  listStudentAttendance: (id: string, from: string, to: string) => mockStudent(id, from, to),
  getBoard: (day: string, filter: unknown) => mockBoard(day, filter),
}));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: { status: 'signedIn', user: { userId: 'st1', profile: { role: 'teacher' } } },
  }),
}));
jest.mock('@/features/setup/parts', () => ({
  useWorkingBranch: () => ({ branchId: 'br1', loading: false }),
}));

const HOUR = 60 * 60 * 1000;
const iso = (offset: number) => new Date(Date.now() + offset).toISOString();

const mark = (subjectName: string, status: StudentMark['status'], n: number): StudentMark => ({
  lectureId: `${subjectName}-${n}`,
  startsAt: iso(-n * 24 * HOUR),
  subjectName,
  batchName: '9 State Evening',
  status,
});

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

describe('attendance summaries', () => {
  it('counts late as attended, out of marked lectures only', () => {
    expect(
      summarise([
        mark('Maths', 'present', 1),
        mark('Maths', 'late', 2),
        mark('Maths', 'absent', 3),
        mark('Maths', null, 4),
      ]),
    ).toEqual({ marked: 3, attended: 2, late: 1, absent: 1, onLeave: 0, percent: 67 });
    expect(summarise([mark('Maths', null, 1)]).percent).toBeNull();
    expect(summarise([mark('Maths', 'present', 1), mark('Maths', 'on_leave', 2)])).toMatchObject({
      marked: 1,
      attended: 1,
      onLeave: 1,
      percent: 100,
    });
  });

  it('starts the academic year on 1 June', () => {
    expect(yearStart('2026-12-11')).toBe('2026-06-01');
    expect(yearStart('2027-03-02')).toBe('2026-06-01');
    expect(yearStart('2027-06-01')).toBe('2027-06-01');
  });

  it('uses the academic year set up for today', () => {
    const years = [
      { startsOn: '2026-04-01', endsOn: '2027-03-31', isCurrent: true },
      { startsOn: '2027-04-01', endsOn: '2028-03-31', isCurrent: false },
    ];
    expect(attendanceYearStart(years, '2026-12-11')).toBe('2026-04-01');
    expect(attendanceYearStart(years, '2027-05-02')).toBe('2027-04-01');
    expect(attendanceYearStart([], '2026-12-11')).toBe('2026-06-01');
  });
});

describe('MyAttendanceScreen', () => {
  it('shows the percentage, each subject and each lecture', async () => {
    mockStudent.mockResolvedValue([
      mark('Maths', 'present', 1),
      mark('Maths', 'absent', 2),
      mark('Science', 'late', 3),
      mark('Science', null, 4),
    ]);
    await wrap(<MyAttendanceScreen />);
    expect(await screen.findByText('67% attended')).toBeTruthy();
    expect(screen.getByText('2 of 3 lectures · 1 late · 1 absent')).toBeTruthy();
    expect(screen.getByText('1 of 2 · 50%')).toBeTruthy();
    expect(screen.getByText('1 of 1 · 100%')).toBeTruthy();
    expect(screen.getAllByText('Not marked yet').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByRole('tab', { name: 'This year' }));
    expect(mockStudent).toHaveBeenLastCalledWith(
      'st1',
      expect.stringMatching(/-06-01$/),
      expect.any(String),
    );
  });
});

describe('StaffAttendanceScreen', () => {
  it("lists the branch's lectures with their attendance and opens a sheet", async () => {
    const row = (over: Partial<BoardRow>): BoardRow => ({
      lectureId: 'l1',
      batchId: 'b1',
      batchName: '9 State Evening',
      subjectName: 'Mathematics',
      teacherId: 't1',
      teacherName: 'Rahul Deshmukh',
      roomName: 'Room 1',
      startsAt: iso(-2 * HOUR),
      endsAt: iso(-HOUR),
      status: 'scheduled',
      onHoliday: false,
      students: 32,
      marked: true,
      present: 28,
      late: 2,
      absent: 2,
      onLeave: 0,
      ...over,
    });
    mockBoard.mockResolvedValue([
      row({}),
      row({
        lectureId: 'l2',
        subjectName: 'Science',
        marked: false,
        present: 0,
        late: 0,
        absent: 0,
      }),
      row({ lectureId: 'l3', subjectName: 'English', status: 'cancelled', marked: false }),
    ]);
    await wrap(<StaffAttendanceScreen />);
    expect(await screen.findByText('Marked: 1 of 2 lectures so far')).toBeTruthy();
    expect(screen.getByText('94% attended (30 of 32 students)')).toBeTruthy();
    expect(screen.getByText('30 of 32')).toBeTruthy();
    expect(screen.getByText('Not marked')).toBeTruthy();
    expect(mockBoard).toHaveBeenCalledWith(expect.any(String), { branchId: 'br1' });
    await fireEvent.press(screen.getByText(/Science · 9 State Evening/));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/staff/attendance/[id]',
      params: { id: 'l2' },
    });
    await fireEvent.press(screen.getByLabelText('Filter: All'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Still to mark' }));
    expect(screen.queryByText(/Mathematics · 9 State Evening/)).toBeNull();
    expect(screen.getByText(/Science · 9 State Evening/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Filter: Still to mark'));
    await fireEvent.press(screen.getByRole('radio', { name: 'All' }));
    await fireEvent.changeText(screen.getByLabelText('Search'), 'english');
    expect(screen.getByText(/English · 9 State Evening/)).toBeTruthy();
    expect(screen.queryByText(/Science · 9 State Evening/)).toBeNull();
  });
});
