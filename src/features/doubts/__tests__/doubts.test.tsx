import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import type { DoubtDetail, DoubtRow } from '@/services/doubtsApi';

import { DoubtScreen } from '../DoubtScreen';
import { DoubtsTab } from '../DoubtsTab';

const mockList = jest.fn<Promise<DoubtRow[]>, [string, string]>();
const mockDetail = jest.fn<Promise<DoubtDetail | null>, [string]>();
const mockAsk = jest.fn().mockResolvedValue('d9');
const mockReply = jest.fn().mockResolvedValue('r9');
const mockHide = jest.fn().mockResolvedValue(undefined);
const mockHideReply = jest.fn().mockResolvedValue(undefined);

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ id: 'd1' }),
}));
jest.mock('@/lib/clientConfig', () => ({ isFeatureEnabled: () => true }));
jest.mock('@/features/shell/useActiveYear', () => ({
  useActiveYear: () => ({ isPastYear: false }),
}));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/openFile', () => ({ openFile: jest.fn().mockResolvedValue(undefined) }));
jest.mock('@/components/files/FileUploader', () => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return {
    FileUploader: ({
      label,
      onUploaded,
    }: {
      label: string;
      onUploaded: (id: string, file: { name: string }) => void;
    }) => (
      <Pressable
        accessibilityRole="button"
        onPress={() => onUploaded('file1', { name: 'sum.jpg' })}
      >
        <Text>{label}</Text>
      </Pressable>
    ),
  };
});
jest.mock('@/services/doubtsApi', () => ({
  listDoubts: (batch: string, subject: string) => mockList(batch, subject),
  getDoubt: (id: string) => mockDetail(id),
  askDoubt: (input: unknown) => mockAsk(input),
  replyDoubt: (input: unknown) => mockReply(input),
  hideDoubt: (input: unknown) => mockHide(input),
  hideReply: (input: unknown) => mockHideReply(input),
  deleteDoubt: jest.fn(),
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

const row = (over: Partial<DoubtRow> = {}): DoubtRow => ({
  id: 'd1',
  body: 'How do I factorise x² − 5x + 6?',
  studentName: 'Diya Shah',
  hasFile: true,
  replies: 1,
  answeredAt: '2026-12-12T10:00:00Z',
  hidden: false,
  mine: false,
  createdAt: '2026-12-12T09:00:00Z',
  lastActivityAt: '2026-12-12T10:00:00Z',
  ...over,
});

const detail = (over: Partial<DoubtDetail> = {}): DoubtDetail => ({
  id: 'd1',
  batchId: 'b1',
  subjectId: 's1',
  branchId: 'br1',
  batchName: '10 CBSE Morning',
  subjectName: 'Mathematics',
  body: 'How do I factorise x² − 5x + 6?',
  fileId: null,
  studentId: 'st1',
  studentName: 'Diya Shah',
  createdAt: '2026-12-12T09:00:00Z',
  answeredAt: '2026-12-12T10:00:00Z',
  hiddenReason: null,
  mine: false,
  canReply: true,
  canModerate: false,
  canDelete: false,
  replies: [
    {
      id: 'r1',
      body: 'Find two numbers that multiply to 6 and add to −5.',
      fileId: null,
      authorId: 't1',
      authorName: 'Rahul Deshmukh',
      authorRole: 'teacher',
      createdAt: '2026-12-12T10:00:00Z',
      hiddenReason: null,
    },
  ],
  ...over,
});

const target = { branchId: 'br1', batchId: 'b1', subjectId: 's1' };

describe('DoubtsTab', () => {
  it('lets a student ask a doubt with a photo', async () => {
    mockList.mockResolvedValue([
      row(),
      row({ id: 'd2', body: 'What is a prime?', answeredAt: null, replies: 0, mine: true }),
    ]);
    await wrap(<DoubtsTab section="student" target={target} readOnly={false} />);
    expect(await screen.findByText('How do I factorise x² − 5x + 6?')).toBeTruthy();
    expect(screen.getByText('Waiting')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Filter: All'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Mine' }));
    expect(screen.queryByText('How do I factorise x² − 5x + 6?')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Ask a doubt' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Post doubt' }));
    expect(screen.getByText('Write your doubt first.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Your doubt'), '  Why is 1 not prime? ');
    await fireEvent.press(screen.getByText('Add a photo'));
    expect(screen.getByText('sum.jpg')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Post doubt' }));
    await waitFor(() =>
      expect(mockAsk.mock.calls[0]?.[0]).toEqual({
        batchId: 'b1',
        subjectId: 's1',
        body: 'Why is 1 not prime?',
        fileId: 'file1',
      }),
    );
  });

  it('gives staff no Ask button', async () => {
    mockList.mockResolvedValue([]);
    await wrap(<DoubtsTab section="teacher" target={target} readOnly={false} />);
    expect(await screen.findByText('No doubts in this subject yet.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ask a doubt' })).toBeNull();
  });
});

describe('DoubtScreen', () => {
  beforeEach(() => {
    mockReply.mockClear();
    mockHide.mockClear();
  });

  it('lets a teacher answer', async () => {
    mockDetail.mockResolvedValue(detail());
    await wrap(<DoubtScreen section="teacher" />);
    expect(await screen.findByText(/^Rahul Deshmukh \(Teacher\) · /)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Hide this doubt' })).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Your answer'), 'Then x = 2 or x = 3.');
    await fireEvent.press(screen.getByRole('button', { name: 'Send answer' }));
    await waitFor(() =>
      expect(mockReply.mock.calls[0]?.[0]).toEqual({
        doubtId: 'd1',
        body: 'Then x = 2 or x = 3.',
        fileId: null,
      }),
    );
  });

  it('lets an Academics Admin hide a doubt with a reason', async () => {
    mockDetail.mockResolvedValue(detail({ canModerate: true }));
    await wrap(<DoubtScreen section="staff" />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Hide this doubt' }));
    await fireEvent.changeText(screen.getByLabelText('Reason'), 'Off topic');
    await fireEvent.press(screen.getByRole('button', { name: 'Hide' }));
    await waitFor(() =>
      expect(mockHide.mock.calls[0]?.[0]).toEqual({ id: 'd1', reason: 'Off topic' }),
    );
  });

  it('tells the student who asked that their doubt was hidden', async () => {
    mockDetail.mockResolvedValue(
      detail({ mine: true, canReply: false, hiddenReason: 'Asked in the wrong subject' }),
    );
    await wrap(<DoubtScreen section="student" />);
    expect(
      await screen.findByText(
        'Hidden by an Admin: Asked in the wrong subject. Only you and the staff can see it.',
      ),
    ).toBeTruthy();
    expect(screen.queryByLabelText('Add to your doubt')).toBeNull();
  });
});
