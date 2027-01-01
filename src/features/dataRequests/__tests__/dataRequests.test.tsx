import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import { AppError } from '@/lib/errors';
import type { DataRequest } from '@/services/dataRequestsApi';

import { ConsentRequestsScreen } from '../ConsentRequestsScreen';
import { MyDataScreen } from '../MyDataScreen';

const mockHandle = jest.fn().mockResolvedValue(undefined);
const mockAsk = jest.fn().mockResolvedValue(undefined);
const mockList = jest.fn<Promise<DataRequest[]>, []>();

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({ state: { status: 'signedIn', user: { profile: { id: 's1' } } } }),
}));
jest.mock('@/services/api', () => ({
  ...jest.requireActual<object>('@/services/api'),
  listBranches: () => Promise.resolve([{ id: 'pune', name: 'Pune Central' }]),
}));
jest.mock('@/services/dataRequestsApi', () => ({
  listDataRequests: () => mockList(),
  studentConsents: () =>
    Promise.resolve([
      {
        id: 'c1',
        method: 'app',
        givenBy: 'Rohan Shah',
        relation: 'father',
        paperFormNo: null,
        givenAt: '2026-06-02T10:00:00Z',
        withdrawnAt: null,
        policyVersion: '1',
      },
    ]),
  handleDataRequest: (input: unknown) => mockHandle(input),
  askDataRequest: (input: unknown) => mockAsk(input),
  logDataRequest: () => Promise.resolve(),
  exportStudentData: () => Promise.resolve('https://example.test/file'),
}));

const request = (over: Partial<DataRequest> = {}): DataRequest => ({
  id: 'r1',
  studentId: 's1',
  studentName: 'Diya Shah',
  admissionNo: 'PUNE26002',
  branchName: 'Pune Central',
  kind: 'delete',
  status: 'open',
  requestedBy: 'Rohan Shah',
  receivedOn: '2026-12-14',
  note: null,
  handledAt: null,
  handledBy: null,
  ...over,
});

function wrap(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => jest.clearAllMocks());

describe('consent and data requests (office)', () => {
  it('shows the consent record and deletes the account when asked', async () => {
    mockList.mockResolvedValue([request()]);
    await wrap(<ConsentRequestsScreen />);
    expect(await screen.findByText('Delete account')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Handle' }));
    expect(await screen.findByText(/In the app by Rohan Shah \(father\)/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Delete account' }));
    await waitFor(() =>
      expect(mockHandle).toHaveBeenCalledWith({ id: 'r1', status: 'done', note: '' }),
    );
  });

  it('declines with a reason', async () => {
    mockList.mockResolvedValue([request({ kind: 'export' })]);
    await wrap(<ConsentRequestsScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Handle' }));
    expect(screen.getByRole('button', { name: 'Download data' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Decline' }));
    await fireEvent.changeText(
      screen.getByLabelText('Reason (the student sees it)'),
      'Please visit the office',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Decline request' }));
    await waitFor(() =>
      expect(mockHandle).toHaveBeenCalledWith({
        id: 'r1',
        status: 'rejected',
        note: 'Please visit the office',
      }),
    );
  });

  it('lists handled requests apart', async () => {
    mockList.mockResolvedValue([request({ status: 'done', handledBy: 'Priya Kulkarni' })]);
    await wrap(<ConsentRequestsScreen />);
    expect(await screen.findByText('No open requests.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('tab', { name: 'Done' }));
    expect(screen.getByText('Handled by Priya Kulkarni')).toBeTruthy();
  });
});

describe('my data (student)', () => {
  it('shows the consent and sends a request in the parent’s name', async () => {
    mockList.mockResolvedValue([]);
    await wrap(<MyDataScreen />);
    expect(await screen.findByText(/Given by Rohan Shah \(father\)/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Ask for a copy of the data'));
    await fireEvent.press(screen.getByRole('button', { name: 'Send request' }));
    await waitFor(() =>
      expect(mockAsk).toHaveBeenCalledWith({
        kind: 'export',
        requestedBy: 'Rohan Shah',
        note: '',
      }),
    );
  });

  it('a quick second press that the server answers "already asked" still reads as sent (R3STAFF-3)', async () => {
    mockList.mockResolvedValue([]);
    mockAsk.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new AppError('request_open'));
    await wrap(<MyDataScreen />);
    expect(await screen.findByText(/Given by Rohan Shah \(father\)/)).toBeTruthy();
    const send = screen.getByRole('button', { name: 'Send request' });
    await fireEvent.press(send);
    await waitFor(() => expect(mockAsk).toHaveBeenCalledTimes(1));
    await fireEvent.press(send);
    await waitFor(() => expect(mockAsk).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByText(/already asked for this/)).toBeNull());
  });

  it('an open request from before still says it was already asked', async () => {
    mockList.mockResolvedValue([]);
    mockAsk.mockRejectedValueOnce(new AppError('request_open'));
    await wrap(<MyDataScreen />);
    expect(await screen.findByText(/Given by Rohan Shah \(father\)/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Send request' }));
    expect(await screen.findByText(/already asked for this/)).toBeTruthy();
  });
});
