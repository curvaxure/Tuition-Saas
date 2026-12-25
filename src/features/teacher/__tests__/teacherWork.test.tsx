import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import type { AssignmentRow } from '@/services/assignmentsApi';
import type { ContentSubject } from '@/services/contentApi';

import { TeacherAssignmentsScreen } from '../TeacherWorkScreen';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  },
}));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/lib/useBreakpoint', () => ({ useBreakpoint: () => 'phone' }));
jest.mock('@/components/files/FileUploader', () => ({ FileUploader: () => null }));

const subject = (batchId: string, batchName: string): ContentSubject => ({
  branchId: 'br1',
  batchId,
  batchName,
  subjectId: 'm',
  subjectName: 'Maths',
  notes: 0,
  recordings: 0,
  classNotes: 0,
  assignments: 1,
  lastPostedAt: null,
  canPost: true,
});

const assignment = (id: string, title: string, dueAt: string): AssignmentRow => ({
  id,
  title,
  instructions: null,
  dueAt,
  closesAt: null,
  maxMarks: 20,
  fileId: null,
  fileName: null,
  fileMime: null,
  fileSize: null,
  authorName: 'Rahul Deshmukh',
  createdAt: '2026-12-10T05:00:00Z',
  canEdit: true,
  students: 30,
  submitted: 10,
  graded: 5,
  mySubmittedAt: null,
  myMarks: null,
});

jest.mock('@/services/contentApi', () => ({
  listContentSubjects: () => Promise.resolve([subject('b1', '9A'), subject('b2', '10B')]),
}));
jest.mock('@/services/assignmentsApi', () => ({
  listAssignments: (batchId: string) =>
    Promise.resolve(
      batchId === 'b1'
        ? [assignment('a1', 'Worksheet 4', '2026-12-20T15:30:00Z')]
        : [assignment('a2', 'Light worksheet', '2026-12-23T15:30:00Z')],
    ),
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

describe('TeacherAssignmentsScreen (canvas T-Assignments)', () => {
  it('lists every class, newest due first, searches and opens one', async () => {
    await wrap(<TeacherAssignmentsScreen />);
    expect(await screen.findByText('2 assignments')).toBeTruthy();
    expect(await screen.findByText('Light worksheet')).toBeTruthy();
    expect(screen.getByText('Worksheet 4')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Search assignments'), 'light');
    expect(screen.queryByText('Worksheet 4')).toBeNull();
    await fireEvent.press(screen.getByText('Light worksheet'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/teacher/classes/assignment/[id]',
      params: { id: 'a2' },
    });
  });

  it('asks for the class before the form when adding', async () => {
    await wrap(<TeacherAssignmentsScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Add assignment' }));
    expect(screen.getAllByText('For which class?').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByRole('tab', { name: '10B · Maths' }));
    expect(await screen.findByLabelText('Title')).toBeTruthy();
  });
});
