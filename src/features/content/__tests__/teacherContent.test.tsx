import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import type { ContentItem, ContentSubject } from '@/services/contentApi';

import { TeacherClassesScreen } from '../TeacherClassesScreen';
import { TeacherSubjectScreen } from '../TeacherSubjectScreen';

const mockPush = jest.fn();
const mockSubjects = jest.fn<Promise<ContentSubject[]>, unknown[]>();
const mockList = jest.fn<Promise<ContentItem[]>, unknown[]>();
const mockLibrary = jest.fn<Promise<ContentSubject[]>, unknown[]>().mockResolvedValue([]);
const mockSaveRecording = jest.fn().mockResolvedValue('r2');

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  },
  useLocalSearchParams: () => ({ batchId: 'b1', subjectId: 's1' }),
}));
jest.mock('@/lib/clientConfig', () => ({ isFeatureEnabled: () => false }));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/openFile', () => ({ openFile: jest.fn() }));
jest.mock('@/services/contentApi', () => ({
  listContentSubjects: (...args: unknown[]) => mockSubjects(...args),
  listContent: (...args: unknown[]) => mockList(...args),
  listLibrarySubjects: (...args: unknown[]) => mockLibrary(...args),
  saveRecording: (input: unknown) => mockSaveRecording(input),
}));
jest.mock('@/services/assignmentsApi', () => ({
  listToGrade: () =>
    Promise.resolve([
      {
        assignmentId: 'a1',
        title: 'Worksheet 4',
        batchName: '10 CBSE Morning',
        subjectName: 'Maths',
        waiting: 5,
      },
    ]),
}));
jest.mock('@/services/api', () => ({ listBranches: () => Promise.resolve([]) }));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: {
      status: 'signedIn',
      user: { userId: 't1', profile: { role: 'teacher', fullName: 'Rahul Deshmukh' } },
    },
  }),
}));
jest.mock('../RecordingPlayer', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    RecordingPlayer: ({ title }: { title: string }) => (
      <View accessibilityLabel={`Player: ${title}`} />
    ),
  };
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

const subject: ContentSubject = {
  branchId: 'br1',
  batchId: 'b1',
  batchName: '10 CBSE Morning',
  subjectId: 's1',
  subjectName: 'Maths',
  notes: 1,
  recordings: 0,
  classNotes: 0,
  assignments: 0,
  lastPostedAt: null,
  canPost: true,
};

const note: ContentItem = {
  kind: 'note',
  id: 'n1',
  title: 'Chapter 1',
  body: null,
  youtubeId: null,
  fileId: 'f1',
  fileName: 'Chapter 1.pdf',
  fileMime: 'application/pdf',
  fileSize: 2048,
  lectureId: null,
  lectureStartsAt: null,
  authorName: 'Rahul Deshmukh',
  createdAt: '2026-12-10T05:00:00Z',
  updatedAt: '2026-12-10T05:00:00Z',
  canEdit: true,
};

beforeEach(() => {
  jest.clearAllMocks();
  mockLibrary.mockResolvedValue([]);
});

describe('teacher Classes (canvas T-Classes, T-Subject)', () => {
  it('shows a card per class with answers to grade, and opens it', async () => {
    mockSubjects.mockResolvedValue([subject]);
    await wrap(<TeacherClassesScreen />);
    expect(await screen.findByText('10 CBSE Morning')).toBeTruthy();
    expect(await screen.findByText('5 to grade')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /^10 CBSE Morning · Maths\./ }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/teacher/classes/[batchId]/[subjectId]',
      params: { batchId: 'b1', subjectId: 's1' },
    });
  });

  it('groups the content by type and adds a YouTube link in place', async () => {
    mockSubjects.mockResolvedValue([subject]);
    mockList.mockResolvedValue([note]);
    await wrap(<TeacherSubjectScreen />);
    expect(await screen.findByText('Chapter 1')).toBeTruthy();
    expect(screen.getByText('You')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Add YouTube link' }));
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Lecture 2');
    await fireEvent.changeText(
      screen.getByLabelText('YouTube link'),
      'https://youtu.be/abcdefghijk',
    );
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() =>
      expect(mockSaveRecording).toHaveBeenCalledWith({
        id: null,
        branchId: 'br1',
        batchId: 'b1',
        subjectId: 's1',
        lectureId: null,
        title: 'Lecture 2',
        link: 'https://youtu.be/abcdefghijk',
      }),
    );
  });

  it('lists other batches of the branch read only, and opens one without edit tools', async () => {
    mockSubjects.mockResolvedValue([subject]);
    const other: ContentSubject = {
      ...subject,
      batchId: 'b1',
      batchName: '9 CBSE Evening',
      subjectId: 's1',
      canPost: false,
      library: true,
      notes: 2,
    };
    mockLibrary.mockResolvedValue([other]);
    await wrap(<TeacherClassesScreen />);
    expect(await screen.findByText('Other batches in your branch')).toBeTruthy();
    expect(screen.getByText('9 CBSE Evening')).toBeTruthy();
    expect(screen.getByText('2 notes · 0 videos · read only')).toBeTruthy();

    mockSubjects.mockResolvedValue([]);
    mockList.mockResolvedValue([{ ...note, canEdit: false, authorName: 'Neha Joshi' }]);
    await wrap(<TeacherSubjectScreen />);
    expect(
      await screen.findByText('From another batch. You can read and download, but not change it.'),
    ).toBeTruthy();
    expect(await screen.findByText('Chapter 1')).toBeTruthy();
    expect(screen.queryByText('Add YouTube link')).toBeNull();
    expect(screen.queryByText('Class notes')).toBeNull();
    expect(screen.queryByText('Assignments and quizzes')).toBeNull();
  });
});
