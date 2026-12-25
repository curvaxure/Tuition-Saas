import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import { todayIst } from '@/lib/dates';
import type { AcademicYear } from '@/services/api';
import type { Batch } from '@/services/setupApi';
import type { Lecture } from '@/services/timetableApi';

import { LectureEditor } from '../LectureEditor';

const mockSeriesClashes = jest.fn();
const mockSaveSeries = jest.fn();
const mockCancel = jest.fn();

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/timetableApi', () => ({
  seriesClashes: (...args: unknown[]) => mockSeriesClashes(...args),
  saveSeries: (...args: unknown[]) => mockSaveSeries(...args),
  cancelLecture: (...args: unknown[]) => mockCancel(...args),
  listAssignments: () =>
    Promise.resolve([
      {
        id: 'a1',
        teacherId: 't1',
        batchId: 'b1',
        subjectId: 's1',
        startsOn: '2026-06-01',
        endsOn: null,
      },
    ]),
}));
jest.mock('@/features/setup/queries', () => ({
  useSubjects: () => ({
    data: [{ id: 's1', name: 'Mathematics' }],
    isPending: false,
    isError: false,
  }),
  useRooms: () => ({
    data: [{ id: 'r1', name: 'Room 1', capacity: 2, isActive: true }],
    isPending: false,
    isError: false,
  }),
}));
jest.mock('@/features/accounts/queries', () => ({
  useTeachers: () => ({
    data: [{ id: 't1', fullName: 'Rahul Deshmukh' }],
    isPending: false,
    isError: false,
  }),
  useBatchHeadcounts: () => ({ data: { b1: 3 } }),
}));

const batch = { id: 'b1', branchId: 'br1', name: '9 Morning', subjectIds: ['s1'] } as Batch;
const year = {
  id: 'y1',
  label: '2026-27',
  startsOn: '2026-06-01',
  endsOn: '2027-05-31',
  isCurrent: true,
} as AcademicYear;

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

async function fillWeekly() {
  await wrap(
    <LectureEditor
      batch={batch}
      year={year}
      target={{ kind: 'new', date: '2026-12-14' }}
      onDone={jest.fn()}
    />,
  );
  await fireEvent.press(await screen.findByRole('button', { name: /^Subject:/ }));
  await fireEvent.press(await screen.findByText('Mathematics'));
  await fireEvent.press(await screen.findByRole('radio', { name: 'Rahul Deshmukh' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Room 1 · 2 seats' }));
  await fireEvent.changeText(screen.getByLabelText('Starts'), '16:00');
  await fireEvent.changeText(screen.getByLabelText('Ends'), '17:00');
}

beforeEach(() => jest.clearAllMocks());

describe('LectureEditor', () => {
  it('warns when the room is too small, but still saves', async () => {
    mockSeriesClashes.mockResolvedValue([]);
    mockSaveSeries.mockResolvedValue('new-id');
    await fillWeekly();
    expect(screen.getByText(/Room 1 has 2 seats but this batch has 3 students/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Save lecture' }));
    await waitFor(() => expect(mockSaveSeries).toHaveBeenCalled());
    expect(mockSaveSeries.mock.calls[0]).toEqual([
      null,
      {
        batchId: 'b1',
        subjectId: 's1',
        teacherId: 't1',
        roomId: 'r1',
        weekday: 1,
        startsAt: '16:00',
        endsAt: '17:00',
        meetLink: null,
        startsOn: todayIst(),
        endsOn: null,
      },
    ]);
  });

  it('blocks saving when the lecture would clash, and says with what', async () => {
    mockSeriesClashes.mockResolvedValue([
      {
        kind: 'room',
        lectureId: 'l9',
        startsAt: '2026-12-14T10:30:00Z',
        endsAt: '2026-12-14T11:30:00Z',
        batchName: '10 CBSE',
        subjectName: 'Science',
      },
    ]);
    await fillWeekly();
    await fireEvent.press(screen.getByRole('button', { name: 'Save lecture' }));
    expect(
      await screen.findByText(/The room is used by 10 CBSE Science on Mon, 14 Dec, 4:00\s?pm\./),
    ).toBeTruthy();
    expect(mockSaveSeries).not.toHaveBeenCalled();
  });

  it('cancels only this lecture, with a reason (Unit 15)', async () => {
    mockCancel.mockResolvedValue(undefined);
    const onDone = jest.fn();
    const startsAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const lecture = {
      id: 'l9',
      seriesId: null,
      batchId: 'b1',
      subjectId: 's1',
      subjectName: 'Mathematics',
      teacherId: 't1',
      teacherName: 'Rahul Deshmukh',
      roomId: 'r1',
      roomName: 'Room 1',
      startsAt,
      endsAt: new Date(Date.parse(startsAt) + 60 * 60 * 1000).toISOString(),
      meetLink: null,
      status: 'scheduled',
      isCustom: false,
    } as Lecture;
    await wrap(
      <LectureEditor
        batch={batch}
        year={year}
        target={{ kind: 'lecture', lecture }}
        onDone={onDone}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Move lecture' })).toBeNull();
    await fireEvent.press(await screen.findByRole('button', { name: 'Cancel one lecture' }));
    await fireEvent.changeText(screen.getByLabelText('Reason'), 'Exam hall booked');
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel lecture' }));
    await waitFor(() => expect(mockCancel).toHaveBeenCalledWith('l9', 'Exam hall booked'));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });
});
