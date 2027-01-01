import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import { AppError } from '@/lib/errors';
import type {
  AssignmentDetail,
  MySubmission,
  QueueRow,
  ToGradeRow,
} from '@/services/assignmentsApi';

import { AssignmentScreen } from '../AssignmentScreen';
import { TeacherAssignmentScreen } from '../TeacherAssignmentScreen';
import { ToGradeCard } from '../ToGradeCard';

const mockDetail = jest.fn<Promise<AssignmentDetail>, [string]>();
const mockQueue = jest.fn<Promise<QueueRow[]>, [string]>();
const mockMine = jest.fn<Promise<MySubmission | null>, [string]>();
const mockToGrade = jest.fn<Promise<ToGradeRow[]>, []>();
const mockSubmit = jest.fn().mockResolvedValue('sub1');
const mockGrade = jest.fn().mockResolvedValue(undefined);
const mockDraft = jest.fn().mockResolvedValue(null);
const mockUndo = jest.fn().mockResolvedValue(null);
const mockRemoveFile = jest.fn().mockResolvedValue(undefined);
const mockSettle = jest.fn().mockResolvedValue(0);
const mockPush = jest.fn();
const mockBack = jest.fn();
const mockDelete = jest.fn().mockResolvedValue(undefined);

jest.mock('expo-router', () => ({
  router: {
    push: (...a: unknown[]) => mockPush(...a),
    back: () => mockBack(),
    replace: jest.fn(),
    canGoBack: () => true,
  },
  useLocalSearchParams: () => ({ id: 'a1' }),
}));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/assignmentsApi', () => ({
  getAssignment: (id: string) => mockDetail(id),
  listQueue: (id: string) => mockQueue(id),
  getMySubmission: (id: string) => mockMine(id),
  listToGrade: () => mockToGrade(),
  submitAssignment: (input: unknown) => mockSubmit(input),
  gradeSubmission: (input: unknown) => mockGrade(input),
  getAnswerDraft: (id: string) => mockDraft(id),
  undoTurnIn: (id: string) => mockUndo(id),
  removeAnswerFile: (input: unknown) => mockRemoveFile(input),
  settleAssignment: (id: string) => mockSettle(id),
  deleteAssignment: (id: string) => mockDelete(id),
}));
// Uploads and file previews are covered elsewhere; here they are stand-ins.
jest.mock('@/components/files/FileUploader', () => {
  const { Pressable, Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    FileUploader: ({
      label,
      onUploaded,
    }: {
      label: string;
      onUploaded: (id: string, f: object) => void;
    }) => (
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          onUploaded(`up-${label}`, { name: `${label}.jpg`, size: 2048, mimeType: 'image/jpeg' })
        }
      >
        <Text>{label}</Text>
      </Pressable>
    ),
  };
});
jest.mock('@/components/files/FileViewer', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return { FileViewer: ({ label }: { label: string }) => <Text>{`[${label}]`}</Text> };
});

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

const detail = (over: Partial<AssignmentDetail> = {}): AssignmentDetail => ({
  id: 'a1',
  batchId: 'b1',
  batchName: '9 State Evening',
  subjectId: 's1',
  subjectName: 'Mathematics',
  branchId: 'br1',
  title: 'Worksheet 1',
  instructions: 'Do all questions.',
  dueAt: '2026-12-14T14:30:00Z',
  closesAt: null,
  maxMarks: 20,
  fileId: null,
  authorName: 'Rahul Deshmukh',
  createdAt: '2026-12-11T05:00:00Z',
  canEdit: false,
  canGrade: false,
  ...over,
});

beforeEach(() => jest.clearAllMocks());

describe('assignments', () => {
  it('lets a student send photos as their answer', async () => {
    mockDetail.mockResolvedValue(detail());
    mockMine.mockResolvedValue(null);
    await wrap(<AssignmentScreen section="student" />);
    expect(await screen.findByText('Worksheet 1')).toBeTruthy();
    expect(screen.getByText('Due 14 Dec 2026, 8:00 pm · Out of 20')).toBeTruthy();

    await fireEvent.press(await screen.findByText('Turn in'));
    expect(await screen.findByText('Add at least one photo or file.')).toBeTruthy();
    expect(mockSubmit).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Add photo'));
    expect(screen.getByText('Add photo.jpg')).toBeTruthy();
    await fireEvent.changeText(
      screen.getByLabelText('Note to the teacher (optional)'),
      'Q5 skipped',
    );
    await fireEvent.press(screen.getByText('Turn in'));
    await waitFor(() =>
      expect(mockSubmit).toHaveBeenCalledWith({
        assignmentId: 'a1',
        fileIds: ['up-Add photo'],
        note: 'Q5 skipped',
      }),
    );
  });

  it('lets a student undo turn in and keeps their files as a draft', async () => {
    mockDetail.mockResolvedValue(detail());
    mockMine.mockResolvedValue({
      submissionId: 'sub1',
      submittedAt: '2026-12-13T10:00:00Z',
      late: false,
      note: null,
      marks: null,
      reply: null,
      gradedAt: null,
      files: [{ id: 'f1', name: 'Page 1.jpg', mime: 'image/jpeg', size: 100 }],
    });
    await wrap(<AssignmentScreen section="student" />);
    expect(await screen.findByText('Turned in')).toBeTruthy();
    mockMine.mockResolvedValue(null);
    mockDraft.mockResolvedValue({
      note: null,
      files: [{ id: 'f1', name: 'Page 1.jpg', mime: 'image/jpeg', size: 100 }],
    });
    await fireEvent.press(screen.getByText('Undo turn in'));
    await waitFor(() => expect(mockUndo).toHaveBeenCalledWith('a1'));
    expect(await screen.findByText('Assigned')).toBeTruthy();
    expect(screen.getByText('Page 1.jpg')).toBeTruthy();
    await fireEvent.press(screen.getByText('Turn in'));
    await waitFor(() =>
      expect(mockSubmit).toHaveBeenCalledWith({ assignmentId: 'a1', fileIds: ['f1'], note: '' }),
    );
  });

  it('deletes a removed draft file at once', async () => {
    mockDetail.mockResolvedValue(detail());
    mockMine.mockResolvedValue(null);
    mockDraft.mockResolvedValue({
      note: null,
      files: [{ id: 'f1', name: 'Page 1.jpg', mime: 'image/jpeg', size: 100 }],
    });
    await wrap(<AssignmentScreen section="student" />);
    expect(await screen.findByText('Page 1.jpg')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Remove file 1'));
    await waitFor(() =>
      expect(mockRemoveFile).toHaveBeenCalledWith({ assignmentId: 'a1', fileId: 'f1' }),
    );
    await waitFor(() => expect(screen.queryByText('Page 1.jpg')).toBeNull());
  });

  it('turns in a draft left at the due time when the student opens it', async () => {
    mockDetail.mockResolvedValue(detail({ dueAt: '2026-01-01T14:30:00Z' }));
    mockMine.mockResolvedValueOnce(null).mockResolvedValue({
      submissionId: 'sub1',
      submittedAt: '2026-01-01T14:30:00Z',
      late: false,
      note: null,
      marks: null,
      reply: null,
      gradedAt: null,
      files: [{ id: 'f1', name: 'Page 1.jpg', mime: 'image/jpeg', size: 100 }],
    });
    mockDraft.mockResolvedValue({
      note: null,
      files: [{ id: 'f1', name: 'Page 1.jpg', mime: 'image/jpeg', size: 100 }],
    });
    mockSettle.mockResolvedValueOnce(1);
    await wrap(<AssignmentScreen section="student" />);
    await waitFor(() => expect(mockSettle).toHaveBeenCalledWith('a1'));
    expect(await screen.findByText('Turned in')).toBeTruthy();
  });

  it('shows a closed assignment without the answer form', async () => {
    mockDetail.mockResolvedValue(
      detail({ dueAt: '2026-01-01T14:30:00Z', closesAt: '2026-01-01T14:30:00Z' }),
    );
    mockMine.mockResolvedValue(null);
    mockDraft.mockResolvedValue(null);
    await wrap(<AssignmentScreen section="student" />);
    expect(await screen.findByText('Closed')).toBeTruthy();
    expect(screen.getByText('No late turn-ins')).toBeTruthy();
    expect(screen.queryByText('Turn in')).toBeNull();
  });

  it('shows a student their marks and the reply once graded', async () => {
    mockDetail.mockResolvedValue(detail());
    mockMine.mockResolvedValue({
      submissionId: 'sub1',
      submittedAt: '2026-12-13T10:00:00Z',
      late: false,
      note: null,
      marks: 18.5,
      reply: 'Good work. Check Q4.',
      gradedAt: '2026-12-15T10:00:00Z',
      files: [{ id: 'f1', name: 'Page 1.jpg', mime: 'image/jpeg', size: 100 }],
    });
    await wrap(<AssignmentScreen section="student" />);
    expect(await screen.findByText('Graded 18.5/20')).toBeTruthy();
    expect(screen.getByText('Good work. Check Q4.')).toBeTruthy();
    expect(screen.getByText('[Answer file 1]')).toBeTruthy();
    expect(screen.queryByText('Undo turn in')).toBeNull();
  });

  it('lets a teacher grade the waiting answer, checking the maximum', async () => {
    mockDetail.mockResolvedValue(detail({ canEdit: true, canGrade: true }));
    mockQueue.mockResolvedValue([
      {
        studentId: 'st1',
        fullName: 'Ishaan Shah',
        admissionNo: 'PUNE26003',
        submissionId: 'sub1',
        submittedAt: '2026-12-15T10:00:00Z',
        late: true,
        note: 'Q5 skipped',
        marks: null,
        reply: null,
        gradedAt: null,
        files: [{ id: 'f1', name: 'Page 1.jpg', mime: 'image/jpeg', size: 100 }],
      },
      {
        studentId: 'st2',
        fullName: 'Aarav Shah',
        admissionNo: 'PUNE26001',
        submissionId: null,
        submittedAt: null,
        late: false,
        note: null,
        marks: null,
        reply: null,
        gradedAt: null,
        files: [],
      },
    ]);
    await wrap(<AssignmentScreen section="teacher" />);
    expect(await screen.findByText('1 of 2 turned in · 0 graded')).toBeTruthy();
    expect(screen.getByText('To grade · late')).toBeTruthy();
    expect(screen.getByText('Not turned in')).toBeTruthy();

    await fireEvent.press(screen.getByText('Ishaan Shah'));
    expect(await screen.findByText('“Q5 skipped”')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Marks (out of 20)'), '21');
    await fireEvent.press(screen.getByText('Save and next'));
    expect(
      await screen.findByText('Enter marks from 0 to the maximum, in halves (like 17.5).'),
    ).toBeTruthy();
    expect(mockGrade).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Marks (out of 20)'), '18.5');
    await fireEvent.changeText(
      screen.getByLabelText('Reply to the student (optional)'),
      'Good work.',
    );
    await fireEvent.press(screen.getByText('Save and next'));
    await waitFor(() =>
      expect(mockGrade).toHaveBeenCalledWith({
        submissionId: 'sub1',
        marks: 18.5,
        reply: 'Good work.',
      }),
    );
  });

  it('teacher page (canvas T-Submissions, T-Grade): grades with − / + and saves', async () => {
    mockDetail.mockResolvedValue(detail({ canEdit: true, canGrade: true }));
    mockQueue.mockResolvedValue([
      {
        studentId: 'st1',
        fullName: 'Ishaan Shah',
        admissionNo: 'PUNE26003',
        submissionId: 'sub1',
        submittedAt: '2026-12-15T10:00:00Z',
        late: false,
        note: 'Q5 skipped',
        marks: null,
        reply: null,
        gradedAt: null,
        files: [],
      },
      {
        studentId: 'st2',
        fullName: 'Aarav Shah',
        admissionNo: 'PUNE26001',
        submissionId: null,
        submittedAt: null,
        late: false,
        note: null,
        marks: null,
        reply: null,
        gradedAt: null,
        files: [],
      },
    ]);
    await wrap(<TeacherAssignmentScreen />);
    expect(await screen.findByText('1 of 2 turned in · 0 graded')).toBeTruthy();
    await fireEvent.press(screen.getByRole('tab', { name: 'Missing' }));
    expect(screen.getByText('Not turned in')).toBeTruthy();
    await fireEvent.press(screen.getByRole('tab', { name: 'To grade · 1' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Ishaan Shah' }));
    expect(await screen.findByText('“Q5 skipped”')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Marks (out of 20)'), '17');
    await fireEvent.press(screen.getByRole('button', { name: 'One more' }));
    await fireEvent.press(screen.getByText('Save and next'));
    await waitFor(() =>
      expect(mockGrade).toHaveBeenCalledWith({ submissionId: 'sub1', marks: 18, reply: '' }),
    );
  });

  it('says a deleted or out-of-reach assignment is gone, with a way back (R3L-3)', async () => {
    mockDetail.mockRejectedValue(new AppError('not_found'));
    await wrap(<AssignmentScreen section="student" />);
    expect(await screen.findByText('This was deleted or you no longer have access.')).toBeTruthy();
    expect(screen.queryByText('Something went wrong.')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(mockBack).toHaveBeenCalled();
  });

  it('teacher page leaves after a delete without reloading the deleted assignment', async () => {
    mockDetail.mockResolvedValue(detail({ canEdit: true, canGrade: true }));
    mockQueue.mockResolvedValue([]);
    await wrap(<TeacherAssignmentScreen />);
    await fireEvent.press(await screen.findByText('Delete assignment'));
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, delete' }));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(mockDelete).toHaveBeenCalledWith('a1');
    expect(mockDetail).toHaveBeenCalledTimes(1);
  });

  it('shows Today what is waiting to be graded, and nothing when all is done', async () => {
    mockToGrade.mockResolvedValue([
      {
        assignmentId: 'a1',
        title: 'Worksheet 1',
        batchName: '9 State Evening',
        subjectName: 'Mathematics',
        waiting: 3,
      },
    ]);
    const first = await wrap(<ToGradeCard />);
    expect(await screen.findByText('To grade (3)')).toBeTruthy();
    await fireEvent.press(screen.getByText('Worksheet 1 · 9 State Evening'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/teacher/classes/assignment/[id]',
      params: { id: 'a1' },
    });
    first.unmount();

    mockToGrade.mockResolvedValue([]);
    await wrap(<ToGradeCard />);
    await waitFor(() => expect(mockToGrade).toHaveBeenCalledTimes(2));
    expect(screen.queryByText(/To grade/)).toBeNull();
  });
});
