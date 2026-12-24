import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import type { ContentItem, ContentSubject } from '@/services/contentApi';

import { ContentHomeScreen } from '../ContentHomeScreen';
import { SubjectContentScreen } from '../SubjectContentScreen';

const mockPush = jest.fn();
const mockSubjects = jest.fn<Promise<ContentSubject[]>, unknown[]>();
const mockList = jest.fn<Promise<ContentItem[]>, unknown[]>();
const mockSaveRecording = jest.fn().mockResolvedValue('r2');
const mockOpen = jest.fn().mockResolvedValue(undefined);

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
jest.mock('@/services/openFile', () => ({ openFile: (id: string) => mockOpen(id) }));
jest.mock('@/services/contentApi', () => ({
  listContentSubjects: (...args: unknown[]) => mockSubjects(...args),
  listContent: (...args: unknown[]) => mockList(...args),
  saveRecording: (input: unknown) => mockSaveRecording(input),
}));
jest.mock('@/features/setup/parts', () => ({
  useWorkingBranch: () => ({ branchId: null, branches: [], isSuperAdmin: false, loading: false }),
}));
jest.mock('@/features/shell/useActiveYear', () => ({
  useActiveYear: () => ({ year: undefined, years: [], isPastYear: false }),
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

const subject = (canPost: boolean): ContentSubject => ({
  branchId: 'br1',
  batchId: 'b1',
  batchName: '10 CBSE Morning',
  subjectId: 's1',
  subjectName: 'Maths',
  notes: 1,
  recordings: 1,
  classNotes: 0,
  assignments: 0,
  lastPostedAt: '2026-12-10T05:00:00Z',
  canPost,
});

const items = (canEdit: boolean): ContentItem[] => [
  {
    kind: 'note',
    id: 'n1',
    title: 'Chapter 1',
    body: 'Read before Monday',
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
    canEdit,
  },
  {
    kind: 'recording',
    id: 'r1',
    title: 'Lecture 1',
    body: null,
    youtubeId: 'dQw4w9WgXcQ',
    fileId: null,
    fileName: null,
    fileMime: null,
    fileSize: null,
    lectureId: null,
    lectureStartsAt: null,
    authorName: 'Rahul Deshmukh',
    createdAt: '2026-12-09T05:00:00Z',
    updatedAt: '2026-12-09T05:00:00Z',
    canEdit,
  },
];

beforeEach(() => jest.clearAllMocks());

describe('content screens', () => {
  it('lists a teacher’s batches and subjects and opens one', async () => {
    mockSubjects.mockResolvedValue([subject(true)]);
    await wrap(<ContentHomeScreen section="teacher" />);
    expect(await screen.findByText('10 CBSE Morning')).toBeTruthy();
    expect(screen.getByText('Maths')).toBeTruthy();
    expect(screen.getByText('Notes 1 · Recordings 1 · Class notes 0')).toBeTruthy();
    await fireEvent.press(
      screen.getByRole('button', {
        name: 'Maths · 10 CBSE Morning. Notes 1 · Recordings 1 · Class notes 0',
      }),
    );
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/teacher/classes/[batchId]/[subjectId]',
      params: { batchId: 'b1', subjectId: 's1' },
    });
  });

  it('lets a teacher add a recording and checks the link first', async () => {
    mockSubjects.mockResolvedValue([subject(true)]);
    mockList.mockResolvedValue(items(true));
    await wrap(<SubjectContentScreen section="teacher" />);
    expect(await screen.findByText('Chapter 1')).toBeTruthy();
    expect(await screen.findByText('Add note')).toBeTruthy();

    await fireEvent.press(screen.getByText('Recordings (1)'));
    await fireEvent.press(screen.getByText('Add recording'));
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Lecture 2');
    await fireEvent.changeText(screen.getByLabelText('YouTube link'), 'https://vimeo.com/1');
    await fireEvent.press(screen.getByText('Save'));
    expect(
      await screen.findByText('Paste a YouTube video link, like https://youtu.be/…'),
    ).toBeTruthy();
    expect(mockSaveRecording).not.toHaveBeenCalled();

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

  it('shows a student notes and the player, never the link, and no editing', async () => {
    mockSubjects.mockResolvedValue([subject(false)]);
    mockList.mockResolvedValue(items(false));
    await wrap(<SubjectContentScreen section="student" />);
    expect(await screen.findByText('Chapter 1')).toBeTruthy();
    expect(screen.getByText('Read before Monday')).toBeTruthy();
    expect(screen.queryByText('Add note')).toBeNull();
    expect(screen.queryByLabelText(/^Change /)).toBeNull();

    await fireEvent.press(screen.getByText('Chapter 1'));
    await waitFor(() => expect(mockOpen).toHaveBeenCalledWith('f1'));

    await fireEvent.press(screen.getByText('Recordings (1)'));
    await fireEvent.press(screen.getByText('Lecture 1'));
    expect(screen.getByLabelText('Player: Lecture 1')).toBeTruthy();
    expect(screen.queryByText(/dQw4w9WgXcQ|youtu/)).toBeNull();
  });
});
