import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import { fullLevels, noLevels } from '@/lib/staffLevels';
import type { Announcement } from '@/services/announcementsApi';

import {
  StaffAnnouncementsScreen,
  StudentAnnouncementsScreen,
  TeacherAnnouncementsScreen,
} from '../AnnouncementsScreens';

const mockList = jest.fn<Promise<Announcement[]>, [string | null, string | null]>();
const mockCount = jest.fn().mockResolvedValue(42);
const mockSave = jest.fn().mockResolvedValue('n1');
const mockDecide = jest.fn().mockResolvedValue(undefined);
const mockParams: { tab?: string } = {};
const mockProfile = {
  id: 'u1',
  role: 'admin',
  permissions: ['announcements'],
  levels: fullLevels(),
};

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/realtimeService', () => ({ watchTable: () => () => undefined }));
jest.mock('@/services/announcementsApi', () => ({
  listAnnouncements: (status: string | null, branch: string | null) => mockList(status, branch),
  audienceCount: (audience: unknown) => mockCount(audience),
  saveAnnouncement: (input: unknown) => mockSave(input),
  decideAnnouncement: (decision: unknown) => mockDecide(decision),
  deleteAnnouncement: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('@/services/contentApi', () => ({
  listContentSubjects: () =>
    Promise.resolve([
      { branchId: 'br1', batchId: 'b1', batchName: '9 State Evening', subjectId: 's1' },
      { branchId: 'br1', batchId: 'b1', batchName: '9 State Evening', subjectId: 's2' },
    ]),
}));
jest.mock('@/features/setup/queries', () => ({
  useClasses: () => ({ data: [{ id: 'c1', name: 'Class 9', isActive: true }] }),
  useBatches: () => ({ data: [{ id: 'b1', name: '9 State Evening', isActive: true }] }),
}));
jest.mock('@/features/shell/useActiveYear', () => ({
  useActiveYear: () => ({ year: { id: 'y1', isCurrent: true }, years: [], isPastYear: false }),
}));
jest.mock('@/features/setup/parts', () => ({
  useWorkingBranch: () => ({ branchId: 'br1', branches: [], isSuperAdmin: false, loading: false }),
}));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: { status: 'signedIn', user: { userId: mockProfile.id, profile: mockProfile } },
  }),
}));
jest.mock('@/components/files/FileUploader', () => ({ FileUploader: () => null }));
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

const post = (over: Partial<Announcement> = {}): Announcement => ({
  id: 'p1',
  branchId: 'br1',
  branchName: 'Pune',
  classId: null,
  className: null,
  batchId: null,
  batchName: null,
  audienceRole: 'everyone',
  title: 'Diwali holidays',
  body: 'Classes are closed from 1 to 5 November.',
  fileId: null,
  fileName: null,
  fileSize: null,
  status: 'published',
  publishAt: null,
  publishedAt: '2026-12-10T05:00:00Z',
  rejectReason: null,
  authorId: 'a9',
  authorName: 'Meera Admin',
  createdAt: '2026-12-10T04:00:00Z',
  canEdit: false,
  canDecide: false,
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  delete mockParams.tab;
  Object.assign(mockProfile, {
    id: 'u1',
    role: 'admin',
    permissions: ['announcements'],
    levels: fullLevels(),
  });
});

test('students see published posts without the audience line', async () => {
  Object.assign(mockProfile, { id: 's1', role: 'student', permissions: [], levels: noLevels() });
  mockList.mockResolvedValue([post()]);
  await wrap(<StudentAnnouncementsScreen />);
  expect(await screen.findByText('Diwali holidays')).toBeTruthy();
  expect(screen.getByText('Classes are closed from 1 to 5 November.')).toBeTruthy();
  expect(screen.queryByText(/^To /)).toBeNull();
  expect(mockList).toHaveBeenCalledWith('published', null);
});

test('an Admin approves a waiting post, and rejecting needs a reason', async () => {
  mockParams.tab = 'approvals';
  mockList.mockResolvedValue([
    post({
      id: 'p2',
      status: 'pending',
      batchId: 'b1',
      batchName: '9 State Evening',
      audienceRole: 'students',
      authorId: 't1',
      authorName: 'Rahul Deshmukh',
      publishedAt: null,
      canEdit: true,
      canDecide: true,
    }),
  ]);
  await wrap(<StaffAnnouncementsScreen />);
  expect(await screen.findByText('9 State Evening · Students · Waiting for approval')).toBeTruthy();
  expect(mockList).toHaveBeenCalledWith('pending', 'br1');

  // The post opens in place, with the approval buttons in its details.
  await fireEvent.press(screen.getByText('9 State Evening · Students · Waiting for approval'));
  await fireEvent.press(await screen.findByText('Reject'));
  await fireEvent.press(screen.getByText('Reject post'));
  expect(await screen.findByText('Write a reason of 3 to 300 characters.')).toBeTruthy();
  expect(mockDecide).not.toHaveBeenCalled();
  await fireEvent.changeText(
    screen.getByLabelText('Reason for the teacher'),
    'Please add the date.',
  );
  await fireEvent.press(screen.getByText('Reject post'));
  await waitFor(() =>
    expect(mockDecide).toHaveBeenCalledWith({
      id: 'p2',
      approve: false,
      reason: 'Please add the date.',
    }),
  );

  await fireEvent.press(screen.getByText('Cancel'));
  await fireEvent.press(screen.getByText('Approve and send'));
  await waitFor(() =>
    expect(mockDecide).toHaveBeenLastCalledWith({ id: 'p2', approve: true, reason: '' }),
  );
});

test('an Admin sends a post to the whole branch now', async () => {
  mockList.mockResolvedValue([]);
  await wrap(<StaffAnnouncementsScreen />);
  await fireEvent.press(await screen.findByRole('button', { name: 'Add announcement' }));
  expect(await screen.findByText('Reaches 42 people now')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Title'), 'Parents meeting');
  await fireEvent.changeText(screen.getByLabelText('Message'), 'Saturday at 10 am.');
  await fireEvent.press(screen.getByText('Send now', { exact: true }));
  await waitFor(() => expect(mockSave).toHaveBeenCalled());
  expect(mockSave.mock.calls[0]?.[0]).toMatchObject({
    id: null,
    branchId: 'br1',
    classId: null,
    batchId: null,
    role: 'everyone',
    title: 'Parents meeting',
    action: 'publish',
    publishAt: null,
  });
});

test('a teacher with one batch sends a post for approval', async () => {
  Object.assign(mockProfile, { id: 't1', role: 'teacher', permissions: [], levels: noLevels() });
  mockList.mockResolvedValue([
    post({
      id: 'p3',
      status: 'rejected',
      authorId: 't1',
      rejectReason: 'Add the date.',
      canEdit: true,
    }),
  ]);
  await wrap(<TeacherAnnouncementsScreen />);
  // Canvas T-Announcements: the composer is open, the post sent back shows why.
  expect(await screen.findByText('Office: “Add the date.”')).toBeTruthy();
  expect(screen.getByText('Fix and send again')).toBeTruthy();
  expect(await screen.findByText('Reaches 42 people now')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Title'), 'Test on Monday');
  await fireEvent.changeText(screen.getByLabelText('Message'), 'Chapter 3 and 4.');
  await fireEvent.press(screen.getByText('Send for approval'));
  await waitFor(() => expect(mockSave).toHaveBeenCalled());
  expect(mockSave.mock.calls[0]?.[0]).toMatchObject({
    branchId: 'br1',
    batchId: 'b1',
    classId: null,
    role: 'students',
    action: 'submit',
  });
});
