import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import type { Problem } from '@/services/problemsApi';

import { ProblemsScreen } from '../ProblemsScreen';
import { ReportProblemScreen } from '../ReportProblemScreen';

const mockReport = jest.fn().mockResolvedValue('p1');
const mockList = jest.fn<Promise<Problem[]>, [string]>();
const mockResolve = jest.fn().mockResolvedValue(undefined);
const mockBack = jest.fn();
const mockRole = { role: 'super_admin' };

jest.mock('expo-router', () => ({
  router: { back: () => mockBack(), canGoBack: () => true, push: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: () => ({ from: '/student/timetable' }),
}));
jest.mock('expo-constants', () => ({ expoConfig: { version: '1.0.0', name: 'Demo' } }));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/problemsApi', () => ({
  reportProblem: (input: unknown) => mockReport(input),
  listProblems: (status: string) => mockList(status),
  resolveProblem: (id: string, resolved: boolean) => mockResolve(id, resolved),
}));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: {
      status: 'signedIn',
      user: { userId: 'u1', profile: { id: 'u1', role: mockRole.role } },
    },
  }),
}));
jest.mock('@/features/shell/StandaloneScreen', () => ({
  StandaloneScreen: ({ children }: { children: ReactElement }) => children,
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

beforeEach(() => {
  jest.clearAllMocks();
  mockRole.role = 'super_admin';
});

test('a report needs 10 characters and goes with the screen, platform and version', async () => {
  await wrap(<ReportProblemScreen />);
  expect(screen.getByText(/screen \/student\/timetable/)).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('What happened?'), 'Broken');
  await fireEvent.press(screen.getByText('Send report'));
  expect(await screen.findByText('Write 10 to 1000 characters.')).toBeTruthy();
  expect(mockReport).not.toHaveBeenCalled();
  await fireEvent.changeText(
    screen.getByLabelText('What happened?'),
    'The timetable is empty on Monday.',
  );
  await fireEvent.press(screen.getByText('Send report'));
  await waitFor(() =>
    expect(mockReport).toHaveBeenCalledWith({
      message: 'The timetable is empty on Monday.',
      screen: '/student/timetable',
      platform: 'ios',
      appVersion: '1.0.0',
    }),
  );
  // Canvas X-ReportProblem: a "Thanks, it's sent" page, then Done goes back.
  expect(await screen.findByText("Thanks, it's sent")).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
  await waitFor(() => expect(mockBack).toHaveBeenCalled());
});

test('the SuperAdmin lists open reports and resolves one', async () => {
  mockList.mockResolvedValue([
    {
      id: 'p1',
      reporterName: 'Ishaan Patil',
      reporterUsername: 'PUNE26003',
      role: 'student',
      branchName: 'Pune Central',
      message: 'The timetable is empty on Monday.',
      screen: '/student/timetable',
      platform: 'android',
      appVersion: '1.0.0',
      status: 'open',
      createdAt: '2026-12-11T05:00:00Z',
      resolvedAt: null,
    },
  ]);
  await wrap(<ProblemsScreen />);
  // Canvas A-Problems: the problem is the card's title, the person under it.
  expect(await screen.findByText('The timetable is empty on Monday.')).toBeTruthy();
  expect(screen.getByText(/^Ishaan Patil \(PUNE26003\) · Student/)).toBeTruthy();
  expect(screen.getByText('From /student/timetable · android · 1.0.0')).toBeTruthy();
  await fireEvent.press(screen.getByText('Mark fixed'));
  await waitFor(() => expect(mockResolve).toHaveBeenCalledWith('p1', true));
});

test('the search narrows reports by person or message', async () => {
  const base = {
    role: 'student',
    branchName: 'Pune Central',
    screen: null,
    platform: 'web',
    appVersion: '1.0.0',
    status: 'open' as const,
    createdAt: '2026-12-11T05:00:00Z',
    resolvedAt: null,
  };
  mockList.mockResolvedValue([
    {
      ...base,
      id: 'p1',
      reporterName: 'Ishaan Patil',
      reporterUsername: 'PUNE26003',
      message: 'The timetable is empty on Monday.',
    },
    {
      ...base,
      id: 'p2',
      reporterName: 'Aarav Shah',
      reporterUsername: 'PUNE26001',
      message: 'The receipt will not open.',
    },
  ]);
  await wrap(<ProblemsScreen />);
  expect(await screen.findByText('The receipt will not open.')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Search'), 'receipt');
  expect(screen.queryByText('The timetable is empty on Monday.')).toBeNull();
  expect(screen.getByText('The receipt will not open.')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Search'), 'nobody');
  expect(screen.getByText('Nothing matches. Try other words or change the filters.')).toBeTruthy();
});

test('others are told only the owner reads reports', async () => {
  mockRole.role = 'admin';
  await wrap(<ProblemsScreen />);
  expect(screen.getByText('Only the Centre head reads problem reports.')).toBeTruthy();
  expect(mockList).not.toHaveBeenCalled();
});
