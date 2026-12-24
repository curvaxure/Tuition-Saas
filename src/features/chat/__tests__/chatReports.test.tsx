import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import type { ChatReport } from '@/services/chatApi';

import { ChatReportScreen, ChatReportsScreen } from '../ChatReportsScreen';

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
jest.mock('expo-router', () => ({
  get router() {
    return mockRouter;
  },
}));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
let mockRole = 'admin';
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: { status: 'signedIn', user: { userId: 'a1', profile: { role: mockRole } } },
  }),
}));

const mockApi = {
  fetchChatReports: jest.fn<Promise<ChatReport[]>, [string | null, string | null]>(),
  fetchChatReport: jest.fn<Promise<ChatReport | null>, [string]>(),
  setReportClosed: jest.fn().mockResolvedValue(undefined),
};
jest.mock(
  '@/services/chatApi',
  () =>
    new Proxy(
      {},
      {
        get:
          (_target, name: string) =>
          (...args: unknown[]) =>
            (mockApi as unknown as Record<string, (...a: unknown[]) => unknown>)[name]?.(...args),
      },
    ),
);

async function wrap(ui: ReactElement) {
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

const report = (over: Partial<ChatReport> = {}): ChatReport => ({
  id: 'r1',
  status: 'open',
  createdAt: '2026-12-24T10:00:00Z',
  conversationId: 'c1',
  conversationKind: 'direct',
  conversationName: null,
  reporterName: 'Aarav Shah',
  reporterRole: 'student',
  reportedName: 'Mahesh Patil',
  reportedRole: 'teacher',
  messageCount: 2,
  closedByName: null,
  closedAt: null,
  messages: [
    {
      at: '2026-12-24T09:58:00Z',
      sender: 'Mahesh Patil',
      role: 'teacher',
      kind: 'text',
      body: 'Send me your number',
      file: null,
      link: null,
    },
    {
      at: '2026-12-24T09:59:00Z',
      sender: 'Aarav Shah',
      role: 'student',
      kind: 'file',
      body: null,
      file: 'notes.pdf',
      link: null,
    },
  ],
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockRole = 'admin';
});

describe('ChatReportsScreen', () => {
  it('lists open reports and opens one', async () => {
    mockApi.fetchChatReports.mockResolvedValue([report()]);
    await wrap(<ChatReportsScreen />);
    const row = await screen.findByRole('button', {
      name: 'Aarav Shah reported a chat with Mahesh Patil',
    });
    expect(mockApi.fetchChatReports).toHaveBeenCalledWith('open');
    expect(screen.getByText('Document · notes.pdf')).toBeTruthy();
    fireEvent.press(row);
    expect(mockRouter.push).toHaveBeenCalledWith('/staff/chat-reports/r1');
  });

  it('shows an empty state for handled reports', async () => {
    mockApi.fetchChatReports.mockResolvedValue([]);
    await wrap(<ChatReportsScreen />);
    expect(await screen.findByText('No open chat reports.')).toBeTruthy();
  });

  it('tells students they cannot see reports', async () => {
    mockRole = 'student';
    await wrap(<ChatReportsScreen />);
    expect(
      screen.getByText('Only the Centre head and office staff can see chat reports.'),
    ).toBeTruthy();
    expect(mockApi.fetchChatReports).not.toHaveBeenCalled();
  });
});

describe('ChatReportScreen', () => {
  it('shows the copied messages and marks the report handled', async () => {
    mockApi.fetchChatReport.mockResolvedValue(report());
    await wrap(<ChatReportScreen id="r1" />);
    expect(await screen.findByText('Send me your number')).toBeTruthy();
    expect(screen.getByText('Last 2 messages before the report')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Mark handled' }));
    await waitFor(() => expect(mockApi.setReportClosed).toHaveBeenCalledWith('r1', true));
  });

  it('reopens a handled report', async () => {
    mockApi.fetchChatReport.mockResolvedValue(
      report({ status: 'closed', closedByName: 'Priya Admin', closedAt: '2026-12-24T11:00:00Z' }),
    );
    await wrap(<ChatReportScreen id="r1" />);
    fireEvent.press(await screen.findByRole('button', { name: 'Reopen' }));
    await waitFor(() => expect(mockApi.setReportClosed).toHaveBeenCalledWith('r1', false));
  });
});
