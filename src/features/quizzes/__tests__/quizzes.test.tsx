import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import type { AttemptRow, AttemptView, QuizDetail } from '@/services/quizzesApi';

import { QuizScreen } from '../QuizScreen';
import { QuizEditor } from '../QuizzesTab';
import { TeacherQuizScreen } from '../TeacherQuizScreen';

const mockDetail = jest.fn<Promise<QuizDetail | null>, [string]>();
const mockAttempts = jest.fn<Promise<AttemptRow[]>, [string]>();
const mockAttempt = jest.fn<Promise<AttemptView | null>, [string, string | undefined]>();
const mockSave = jest.fn().mockResolvedValue('q1');
const mockSubmit = jest.fn().mockResolvedValue('att1');
const mockGrade = jest.fn().mockResolvedValue(undefined);
const mockPublish = jest.fn().mockResolvedValue(undefined);

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ id: 'q1' }),
}));
jest.mock('@/lib/clientConfig', () => ({ isFeatureEnabled: () => true }));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/quizzesApi', () => ({
  getQuiz: (id: string) => mockDetail(id),
  listAttempts: (id: string) => mockAttempts(id),
  getAttempt: (quizId: string, attemptId?: string) => mockAttempt(quizId, attemptId),
  saveQuiz: (input: unknown) => mockSave(input),
  submitQuiz: (input: unknown) => mockSubmit(input),
  gradeAttempt: (input: unknown) => mockGrade(input),
  publishQuiz: (id: string) => mockPublish(id),
  deleteQuiz: jest.fn(),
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

const quiz = (over: Partial<QuizDetail> = {}): QuizDetail => ({
  id: 'q1',
  batchId: 'b1',
  batchName: '10 CBSE Morning',
  subjectId: 's1',
  subjectName: 'Mathematics',
  branchId: 'br1',
  title: 'Algebra quiz 1',
  instructions: 'Answer all.',
  closesAt: '2099-12-20T14:30:00Z',
  status: 'published',
  publishedAt: '2026-12-13T05:00:00Z',
  authorName: 'Rahul Deshmukh',
  createdAt: '2026-12-13T04:00:00Z',
  closed: false,
  canEdit: false,
  canGrade: false,
  attempted: 0,
  questions: [
    {
      id: 'x1',
      position: 1,
      kind: 'mcq',
      prompt: '2 + 2 = ?',
      options: ['3', '4'],
      marks: 2,
      correct: null,
    },
    {
      id: 'x2',
      position: 2,
      kind: 'written',
      prompt: 'State Pythagoras theorem.',
      options: [],
      marks: 5,
      correct: null,
    },
  ],
  ...over,
});

describe('QuizEditor', () => {
  beforeEach(() => mockSave.mockClear());

  it('checks the questions and saves a draft', async () => {
    const onDone = jest.fn();
    await wrap(
      <QuizEditor
        target={{ branchId: 'br1', batchId: 'b1', subjectId: 's1' }}
        quiz={null}
        onDone={onDone}
      />,
    );
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Algebra quiz 1');
    await fireEvent.changeText(screen.getByLabelText('Question'), '2 + 2 = ?');
    await fireEvent.press(screen.getByRole('button', { name: 'Save draft' }));
    expect(await screen.findByText(/Fill in every option/)).toBeTruthy();
    expect(screen.getByText('Pick the right answer.')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Remove option D' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Remove option C' }));
    await fireEvent.changeText(screen.getByLabelText('Option A'), '3');
    await fireEvent.changeText(screen.getByLabelText('Option B'), '4');
    await fireEvent.press(screen.getByRole('radio', { name: 'B' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Written' }));
    // The new question opens; the first closes to its canvas card.
    await fireEvent.changeText(screen.getByLabelText('Question'), 'Why?');
    expect(screen.getByText('Questions · 2')).toBeTruthy();
    expect(screen.getByText('Q1 · Multiple choice · 1 mark')).toBeTruthy();
    expect(screen.getByText('2 + 2 = ?')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() =>
      expect(mockSave.mock.calls[0]?.[0]).toMatchObject({
        id: null,
        batchId: 'b1',
        subjectId: 's1',
        title: 'Algebra quiz 1',
        questions: [
          { kind: 'mcq', prompt: '2 + 2 = ?', options: ['3', '4'], correct: 2, marks: 1 },
          { kind: 'written', prompt: 'Why?', marks: 5 },
        ],
      }),
    );
    expect(onDone).toHaveBeenCalledWith('q1');
  });

  it('keeps the questions once someone has submitted', async () => {
    await wrap(
      <QuizEditor
        target={{ branchId: 'br1', batchId: 'b1', subjectId: 's1' }}
        quiz={quiz({ attempted: 3, canEdit: true })}
        onDone={jest.fn()}
      />,
    );
    expect(screen.getByText(/the questions are locked/)).toBeTruthy();
    expect(screen.queryByLabelText('Question')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(mockSave.mock.calls[0]?.[0]).toMatchObject({ id: 'q1', questions: null }),
    );
  });
});

describe('QuizScreen', () => {
  beforeEach(() => {
    mockDetail.mockReset();
    mockAttempts.mockReset();
    mockAttempt.mockReset();
    mockSubmit.mockClear();
    mockGrade.mockClear();
  });

  it('lets a student answer and submit once, after confirming', async () => {
    mockDetail.mockResolvedValue(quiz());
    await wrap(<QuizScreen section="student" />);
    expect(await screen.findByText('2 + 2 = ?')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'B. 4' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Submit answers' }));
    expect(
      screen.getByText('1 question is not answered and will get 0. Submit anyway?'),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Keep answering' }));
    await fireEvent.changeText(screen.getByLabelText('Your answer to Q2'), 'a² + b² = c²');
    await fireEvent.press(screen.getByRole('button', { name: 'Submit answers' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, submit' }));
    await waitFor(() =>
      expect(mockSubmit.mock.calls[0]?.[0]).toEqual({
        quizId: 'q1',
        answers: [
          { questionId: 'x1', choice: 2 },
          { questionId: 'x2', text: 'a² + b² = c²' },
        ],
      }),
    );
  });

  it('shows a student their result and the right answers after the close', async () => {
    mockDetail.mockResolvedValue(quiz({ attempted: 1, closed: true }));
    mockAttempt.mockResolvedValue({
      attemptId: 'att1',
      studentId: 'st1',
      fullName: 'Ishaan Kulkarni',
      submittedAt: '2026-12-14T06:00:00Z',
      marks: 6.5,
      reply: 'Write the formula too.',
      gradedAt: '2026-12-15T06:00:00Z',
      answers: [
        {
          questionId: 'x1',
          position: 1,
          kind: 'mcq',
          prompt: '2 + 2 = ?',
          options: ['3', '4'],
          maxMarks: 2,
          correct: 2,
          choice: 2,
          text: null,
          marks: 2,
        },
        {
          questionId: 'x2',
          position: 2,
          kind: 'written',
          prompt: 'State Pythagoras theorem.',
          options: [],
          maxMarks: 5,
          correct: null,
          choice: null,
          text: 'a² + b² = c²',
          marks: 4.5,
        },
      ],
    });
    await wrap(<QuizScreen section="student" />);
    expect(await screen.findByText('Your score: 6.5 / 7')).toBeTruthy();
    expect(screen.getByText('Teacher: Write the formula too.')).toBeTruthy();
    expect(screen.getByText('B. 4 (chosen, right answer)')).toBeTruthy();
    expect(screen.getByText('4.5 / 5 marks')).toBeTruthy();
    expect(mockAttempt).toHaveBeenCalledWith('q1', undefined);
  });

  it('lets a teacher mark the written answer, checking the maximum', async () => {
    mockDetail.mockResolvedValue(quiz({ canGrade: true, attempted: 1 }));
    mockAttempts.mockResolvedValue([
      {
        studentId: 'st1',
        fullName: 'Ishaan Kulkarni',
        admissionNo: 'PUNE26003',
        attemptId: 'att1',
        submittedAt: '2026-12-14T06:00:00Z',
        marks: null,
        marksSoFar: 2,
        waiting: 1,
        gradedAt: null,
      },
      {
        studentId: 'st2',
        fullName: 'Diya Shah',
        admissionNo: 'PUNE26004',
        attemptId: null,
        submittedAt: null,
        marks: null,
        marksSoFar: null,
        waiting: 0,
        gradedAt: null,
      },
    ]);
    mockAttempt.mockResolvedValue({
      attemptId: 'att1',
      studentId: 'st1',
      fullName: 'Ishaan Kulkarni',
      submittedAt: '2026-12-14T06:00:00Z',
      marks: null,
      reply: null,
      gradedAt: null,
      answers: [
        {
          questionId: 'x1',
          position: 1,
          kind: 'mcq',
          prompt: '2 + 2 = ?',
          options: ['3', '4'],
          maxMarks: 2,
          correct: 2,
          choice: 2,
          text: null,
          marks: 2,
        },
        {
          questionId: 'x2',
          position: 2,
          kind: 'written',
          prompt: 'State Pythagoras theorem.',
          options: [],
          maxMarks: 5,
          correct: null,
          choice: null,
          text: 'a² + b² = c²',
          marks: null,
        },
      ],
    });
    await wrap(<QuizScreen section="teacher" />);
    expect(await screen.findByText('1 of 2 took it · 1 to mark')).toBeTruthy();
    expect(screen.getByLabelText('1 answer to mark')).toBeTruthy();
    await fireEvent.press(screen.getByText('Ishaan Kulkarni'));
    const field = await screen.findByLabelText('Marks for Q2 (out of 5)');
    await fireEvent.changeText(field, '6');
    await fireEvent.press(screen.getByRole('button', { name: 'Save marks and next' }));
    expect(screen.getByText('Marks from 0 to 5, in halves (for example 3.5).')).toBeTruthy();
    expect(mockGrade).not.toHaveBeenCalled();
    await fireEvent.changeText(field, '4.5');
    await fireEvent.press(screen.getByRole('button', { name: 'Save marks and next' }));
    await waitFor(() =>
      expect(mockGrade.mock.calls[0]?.[0]).toEqual({
        attemptId: 'att1',
        marks: [{ questionId: 'x2', marks: 4.5 }],
        reply: '',
      }),
    );
    expect(mockAttempt).toHaveBeenCalledWith('q1', 'att1');
  });

  it('teacher page (canvas T-QuizResults): counts, scores, and marking from the to-mark card', async () => {
    mockGrade.mockClear();
    mockDetail.mockResolvedValue(quiz({ canGrade: true, canEdit: true, attempted: 1 }));
    mockAttempts.mockResolvedValue([
      {
        studentId: 'st1',
        fullName: 'Ishaan Kulkarni',
        admissionNo: 'PUNE26003',
        attemptId: 'att1',
        submittedAt: '2026-12-14T06:00:00Z',
        marks: null,
        marksSoFar: 2,
        waiting: 1,
        gradedAt: null,
      },
      {
        studentId: 'st2',
        fullName: 'Diya Shah',
        admissionNo: 'PUNE26004',
        attemptId: null,
        submittedAt: null,
        marks: null,
        marksSoFar: null,
        waiting: 0,
        gradedAt: null,
      },
    ]);
    mockAttempt.mockResolvedValue({
      attemptId: 'att1',
      studentId: 'st1',
      fullName: 'Ishaan Kulkarni',
      submittedAt: '2026-12-14T06:00:00Z',
      marks: null,
      reply: null,
      gradedAt: null,
      answers: [
        {
          questionId: 'x2',
          position: 2,
          kind: 'written',
          prompt: 'State Pythagoras theorem.',
          options: [],
          maxMarks: 5,
          correct: null,
          choice: null,
          text: 'a² + b² = c²',
          marks: null,
        },
      ],
    });
    await wrap(<TeacherQuizScreen />);
    expect(await screen.findByLabelText('Took it: 1')).toBeTruthy();
    expect(screen.getByLabelText('To mark: 1')).toBeTruthy();
    expect(screen.getByText('2 + ? / 7')).toBeTruthy();
    expect(screen.getByText('Not taken')).toBeTruthy();
    expect(screen.getByText('Delete quiz')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: '1 written answer to mark' }));
    const field = await screen.findByLabelText('Marks for Q2 (out of 5)');
    await fireEvent.changeText(field, '4');
    await fireEvent.press(screen.getByRole('button', { name: 'Save marks and next' }));
    await waitFor(() =>
      expect(mockGrade.mock.calls[0]?.[0]).toEqual({
        attemptId: 'att1',
        marks: [{ questionId: 'x2', marks: 4 }],
        reply: '',
      }),
    );
  });
});
