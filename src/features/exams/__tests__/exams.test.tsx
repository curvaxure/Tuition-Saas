import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import type {
  ExamDetail,
  ExamResult,
  ExamRow,
  ExamSubject,
  ReportCardRow,
  SheetRow,
} from '@/services/examsApi';

import { ExamEditor, MarksSheet, ReportCards } from '../ExamsScreen';
import { MyExamsScreen } from '../MyExamsScreen';
import { TeacherExamsScreen } from '../TeacherExamsScreen';
import { examTotal } from '../schema';

const mockSave = jest.fn().mockResolvedValue('e1');
const mockSaveMarks = jest.fn().mockResolvedValue(2);
const mockSheet = jest.fn<Promise<SheetRow[]>, [string]>();
const mockList = jest.fn<Promise<ExamRow[]>, []>();
const mockExam = jest.fn<Promise<ExamDetail | null>, [string]>();
const mockResults = jest.fn<Promise<ExamResult[]>, []>();
const mockCards = jest.fn<Promise<ReportCardRow[]>, [string]>();
const mockMake = jest.fn().mockResolvedValue({ made: 2, failed: [] });
const mockOpen = jest.fn().mockResolvedValue(undefined);

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
}));
// The calendar is replaced by a text box that reports the typed date.
jest.mock('@/components/ui/AppCalendar', () => {
  const { TextInput } = jest.requireActual('react-native');
  return {
    AppCalendar: ({ onDayPress }: { onDayPress: (day: { dateString: string }) => void }) => (
      <TextInput
        accessibilityLabel="Pick a date"
        onChangeText={(iso: string) => onDayPress({ dateString: iso })}
      />
    ),
  };
});
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/examsApi', () => ({
  saveExam: (input: unknown) => mockSave(input),
  saveMarks: (input: unknown) => mockSaveMarks(input),
  getMarksSheet: (id: string) => mockSheet(id),
  listExams: () => mockList(),
  getExam: (id: string) => mockExam(id),
  getResults: () => mockResults(),
  listReportCards: (id: string) => mockCards(id),
  makeReportCards: (input: unknown) => mockMake(input),
}));
jest.mock('@/services/openFile', () => ({ openFile: (id: string) => mockOpen(id) }));
jest.mock('@/services/setupApi', () => ({
  listBatches: () =>
    Promise.resolve([
      { id: 'b1', name: '10 CBSE Morning', isActive: true, subjectIds: ['m', 's'] },
    ]),
  listSubjects: () =>
    Promise.resolve([
      { id: 'm', branchId: 'br1', name: 'Mathematics', isActive: true },
      { id: 's', branchId: 'br1', name: 'Science', isActive: true },
    ]),
}));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: {
      status: 'signedIn',
      user: { userId: 'a1', profile: { role: 'admin', permissions: ['academics'] } },
    },
  }),
}));

async function wrap(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
}

describe('ExamEditor', () => {
  it('asks for the details, then saves the exam with its subjects', async () => {
    const onDone = jest.fn();
    await wrap(<ExamEditor branchId="br1" yearId="y1" exam={null} onDone={onDone} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Write a name (up to 80 characters).')).toBeTruthy();
    expect(mockSave).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Batch: Choose a batch' }));
    await fireEvent.press(await screen.findByText('10 CBSE Morning'));
    await fireEvent.changeText(screen.getByLabelText('Exam name'), 'Unit test 1');
    await fireEvent.press(screen.getByRole('button', { name: /^Starts on/ }));
    await fireEvent.changeText(screen.getByLabelText('Pick a date'), '2026-12-20');
    await fireEvent.press(screen.getByRole('button', { name: /^Ends on/ }));
    await fireEvent.changeText(screen.getByLabelText('Pick a date'), '2026-12-22');
    await fireEvent.press(await screen.findByRole('checkbox', { name: 'Mathematics' }));
    await fireEvent.changeText(screen.getByLabelText('Out of (Mathematics)'), '50');
    // Pass marks follow the maximum (35%, rounded up) until changed by hand.
    expect(screen.getByLabelText('Pass marks (Mathematics)').props.value).toBe('18');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(mockSave.mock.calls[0]?.[0]).toEqual({
        id: null,
        batchId: 'b1',
        name: 'Unit test 1',
        startsOn: '2026-12-20',
        endsOn: '2026-12-22',
        subjects: [{ subjectId: 'm', maxMarks: 50, passMarks: 18, examDate: null }],
      }),
    );
    expect(onDone).toHaveBeenCalledWith('e1');
  });
});

const subject: ExamSubject = {
  id: 'es1',
  subjectId: 'm',
  subjectName: 'Mathematics',
  maxMarks: 50,
  passMarks: 18,
  examDate: null,
  canEnter: true,
  canView: true,
  entered: 1,
  average: 42.5,
};

describe('TeacherExamsScreen', () => {
  beforeEach(() => mockSaveMarks.mockClear());

  it('canvas T-Exams: opens an exam, then the subject sheet with roll numbers and saves', async () => {
    mockList.mockResolvedValue([
      {
        id: 'e1',
        batchId: 'b1',
        batchName: '9A',
        branchId: 'br1',
        name: 'Unit test 3',
        startsOn: '2027-01-06',
        endsOn: '2027-01-10',
        resultsPublishedAt: null,
        subjects: 1,
        students: 2,
        marksEntered: null,
        marksExpected: null,
        canManage: false,
      },
    ]);
    mockExam.mockResolvedValue({
      id: 'e1',
      batchId: 'b1',
      batchName: '9A',
      branchId: 'br1',
      name: 'Unit test 3',
      startsOn: '2027-01-06',
      endsOn: '2027-01-10',
      resultsPublishedAt: null,
      canManage: false,
      students: 2,
      subjects: [subject, { ...subject, id: 'es2', subjectName: 'Science', canView: false }],
    });
    mockSheet.mockResolvedValue([
      {
        studentId: 'st1',
        fullName: 'Aarav Joshi',
        admissionNo: 'PUNE26001',
        marks: 40,
        absent: false,
        entered: true,
      },
      {
        studentId: 'st2',
        fullName: 'Diya Shah',
        admissionNo: 'PUNE26002',
        marks: null,
        absent: false,
        entered: false,
      },
    ]);
    await wrap(<TeacherExamsScreen />);
    await fireEvent.press(await screen.findByText('Unit test 3'));
    expect(await screen.findByText('Mathematics')).toBeTruthy();
    expect(screen.queryByText('Science')).toBeNull();
    await fireEvent.press(screen.getByText('Mathematics'));
    expect(await screen.findByText('Unit test 3 · Mathematics')).toBeTruthy();
    expect(await screen.findByText('1 of 2 entered')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Marks for Diya Shah'), '45');
    await fireEvent.press(screen.getByRole('button', { name: 'Save marks' }));
    await waitFor(() =>
      expect(mockSaveMarks.mock.calls[0]?.[0]).toEqual({
        examSubjectId: 'es1',
        rows: [{ studentId: 'st2', absent: false, marks: 45 }],
      }),
    );
  });
});

describe('MarksSheet', () => {
  beforeEach(() => mockSaveMarks.mockClear());

  it('checks marks against the maximum and saves only what changed', async () => {
    mockSheet.mockResolvedValue([
      {
        studentId: 'st1',
        fullName: 'Aarav Joshi',
        admissionNo: 'PUNE26001',
        marks: 42.5,
        absent: false,
        entered: true,
      },
      {
        studentId: 'st2',
        fullName: 'Diya Shah',
        admissionNo: 'PUNE26002',
        marks: null,
        absent: false,
        entered: false,
      },
      {
        studentId: 'st3',
        fullName: 'Ishita Rao',
        admissionNo: 'PUNE26012',
        marks: null,
        absent: false,
        entered: false,
      },
    ]);
    await wrap(<MarksSheet subject={subject} readOnly={false} onBack={jest.fn()} />);
    expect(await screen.findByText('1 of 3 filled in')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Marks for Diya Shah'), '51');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Absent, Ishita Rao' }));
    expect(screen.getByText('2 changes not saved yet')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Save marks' }));
    expect(screen.getByText('0 to 50, in halves')).toBeTruthy();
    expect(mockSaveMarks).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Marks for Diya Shah'), '38.5');
    await fireEvent.press(screen.getByRole('button', { name: 'Save marks' }));
    await waitFor(() =>
      expect(mockSaveMarks.mock.calls[0]?.[0]).toEqual({
        examSubjectId: 'es1',
        rows: [
          { studentId: 'st2', absent: false, marks: 38.5 },
          { studentId: 'st3', absent: true, marks: null },
        ],
      }),
    );
  });

  it('is read-only for people who cannot enter this subject', async () => {
    mockSheet.mockResolvedValue([
      {
        studentId: 'st1',
        fullName: 'Aarav Joshi',
        admissionNo: 'PUNE26001',
        marks: 42.5,
        absent: false,
        entered: true,
      },
    ]);
    await wrap(<MarksSheet subject={subject} readOnly onBack={jest.fn()} />);
    expect(await screen.findByText('42.5 / 50')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save marks' })).toBeNull();
  });
});

const results: ExamResult[] = [
  {
    examId: 'e1',
    name: 'Unit test 1',
    startsOn: '2026-07-10',
    endsOn: '2026-07-12',
    published: true,
    reportCardFileId: 'f1',
    reportCardOutdated: true,
    subjects: [
      {
        subjectName: 'Mathematics',
        maxMarks: 50,
        passMarks: 18,
        marks: 40,
        absent: false,
        entered: true,
      },
      {
        subjectName: 'Science',
        maxMarks: 50,
        passMarks: 18,
        marks: null,
        absent: true,
        entered: true,
      },
    ],
  },
  {
    examId: 'e2',
    name: 'Mid-term',
    startsOn: '2026-10-05',
    endsOn: '2026-10-12',
    published: true,
    reportCardFileId: null,
    reportCardOutdated: false,
    subjects: [
      {
        subjectName: 'Mathematics',
        maxMarks: 100,
        passMarks: 35,
        marks: 88,
        absent: false,
        entered: true,
      },
      {
        subjectName: 'Science',
        maxMarks: 100,
        passMarks: 35,
        marks: 71.5,
        absent: false,
        entered: true,
      },
    ],
  },
];

describe('results', () => {
  it('totals the subjects with marks, leaving out absences', () => {
    expect(examTotal(results[0] as ExamResult)).toEqual({ marks: 40, max: 50, percent: 80 });
    expect(examTotal(results[1] as ExamResult)).toEqual({ marks: 159.5, max: 200, percent: 79.8 });
  });

  it('shows a student each exam with totals, newest first, and the progress chart', async () => {
    mockResults.mockResolvedValue(results);
    await wrap(<MyExamsScreen />);
    expect(await screen.findByText('Exams and results')).toBeTruthy();
    expect(await screen.findByText('Mid-term · 79.8%')).toBeTruthy();
    expect(screen.getByText('159.5 / 200')).toBeTruthy();
    expect(screen.getByText('Absent')).toBeTruthy();
    expect(
      screen.getByLabelText('Percentage per exam: Unit test 1 80%, Mid-term 79.8%'),
    ).toBeTruthy();
    const heads = screen
      .getAllByText(/^(Unit test 1|Mid-term) · /)
      .map((n) => String(n.props.children));
    expect(heads.findIndex((h) => h.startsWith('Mid-term'))).toBeLessThan(
      heads.findIndex((h) => h.startsWith('Unit test 1')),
    );
  });

  it('lets the student open a report card once it is made', async () => {
    mockResults.mockResolvedValue(results);
    await wrap(<MyExamsScreen />);
    const buttons = await screen.findAllByRole('button', { name: /^Report card of/ });
    expect(buttons).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Report card of Unit test 1 (PDF)' }));
    expect(mockOpen).toHaveBeenCalledWith('f1');
    expect(screen.getByText(/A mark changed after this report card was made/)).toBeTruthy();
  });
});

describe('ReportCards', () => {
  beforeEach(() => {
    mockMake.mockClear();
    mockCards.mockResolvedValue([
      {
        studentId: 'st1',
        fullName: 'Aarav Joshi',
        admissionNo: 'PUNE26001',
        fileId: null,
        madeAt: null,
        outdated: false,
      },
      {
        studentId: 'st2',
        fullName: 'Diya Shah',
        admissionNo: 'PUNE26002',
        fileId: 'f2',
        madeAt: '2026-12-12T10:00:00Z',
        outdated: true,
      },
    ]);
  });

  it('shows who has one and makes them for the exam', async () => {
    await wrap(<ReportCards examId="e1" readOnly={false} />);
    expect(await screen.findByText('1 of 2 made')).toBeTruthy();
    expect(screen.getByText('Not made')).toBeTruthy();
    await fireEvent.press(
      screen.getByRole('button', { name: 'Open the report card of Diya Shah' }),
    );
    expect(mockOpen).toHaveBeenCalledWith('f2');
    await fireEvent.press(screen.getByRole('button', { name: 'Make them again' }));
    await waitFor(() => expect(mockMake.mock.calls[0]?.[0]).toEqual({ examId: 'e1' }));
    expect(await screen.findByText('2 report cards made')).toBeTruthy();
  });

  it('marks outdated cards and makes only those again', async () => {
    await wrap(<ReportCards examId="e1" readOnly={false} />);
    expect(await screen.findByText('Outdated')).toBeTruthy();
    expect(screen.getByText(/1 report card was made before a mark changed/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Make the outdated ones again' }));
    await waitFor(() =>
      expect(mockMake.mock.calls[0]?.[0]).toEqual({ examId: 'e1', studentIds: ['st2'] }),
    );
  });

  it('only lists them in a past year', async () => {
    await wrap(<ReportCards examId="e1" readOnly />);
    expect(await screen.findByText('1 of 2 made')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Make them again' })).toBeNull();
  });
});
