import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import { addDays, todayIst } from '@/lib/dates';
import type { Enquiry } from '@/services/enquiriesApi';

import { EnquiriesScreen } from '../EnquiriesScreen';
import { addNote, noteRows } from '../EnquiryDetail';
import { checkDraft, isDue } from '../schema';

const mockList = jest.fn<Promise<Enquiry[]>, [string | null]>();
const mockSave = jest.fn().mockResolvedValue('e9');
const mockPush = jest.fn();
let mockEnquiriesLevel = 3;
const mockLevels = () => ({
  ...jest
    .requireActual<typeof import('@/lib/staffLevels')>('@/lib/staffLevels')
    .levelsFromSwitches(['accounts']),
  enquiries: mockEnquiriesLevel,
});

jest.mock('expo-router', () => ({
  router: { push: (to: unknown) => mockPush(to), back: jest.fn(), replace: jest.fn() },
}));
jest.mock('@/lib/clientConfig', () => ({ isFeatureEnabled: () => true }));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/features/setup/parts', () => ({
  useWorkingBranch: () => ({ branchId: 'br1', isSuperAdmin: false, branches: [], loading: false }),
}));
jest.mock('@/features/setup/queries', () => ({
  useClasses: () => ({
    data: [{ id: 'c10', branchId: 'br1', name: 'Class 10', sortOrder: 10, isActive: true }],
  }),
}));
jest.mock('@/services/enquiriesApi', () => ({
  ...jest.requireActual('@/services/enquiriesApi'),
  listEnquiries: (branch: string | null) => mockList(branch),
  saveEnquiry: (input: unknown) => mockSave(input),
  deleteEnquiry: jest.fn(),
}));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: {
      status: 'signedIn',
      user: {
        userId: 'a1',
        profile: {
          role: 'admin',
          permissions: ['enquiries', 'accounts'],
          levels: mockLevels(),
        },
      },
    },
  }),
}));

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

const today = todayIst();
const enquiry = (over: Partial<Enquiry> = {}): Enquiry => ({
  id: 'e1',
  branchId: 'br1',
  branchName: 'Pune Central',
  studentName: 'Kabir Shah',
  parentName: 'Neha Shah',
  phone: '+91 98200 11111',
  email: null,
  classId: 'c10',
  className: 'Class 10',
  schoolName: null,
  source: 'walk_in',
  status: 'contacted',
  followUpOn: addDays(today, -1),
  notes: null,
  convertedStudentId: null,
  convertedStudentName: null,
  createdByName: 'Priya Kulkarni',
  createdAt: '2026-12-01T05:00:00Z',
  updatedAt: '2026-12-01T05:00:00Z',
  ...over,
});

describe('enquiry rules', () => {
  it('knows which follow-ups are due', () => {
    expect(isDue(enquiry(), today)).toBe(true);
    expect(isDue(enquiry({ followUpOn: addDays(today, 2) }), today)).toBe(false);
    expect(isDue(enquiry({ status: 'lost' }), today)).toBe(false);
  });

  it('checks the details', () => {
    const draft = {
      studentName: ' ',
      parentName: '',
      phone: 'call me',
      email: 'nope',
      classId: '',
      schoolName: '',
      source: '',
      status: 'new' as const,
      followUpOn: '',
      notes: '',
    };
    expect(Object.keys(checkDraft(draft)).sort()).toEqual([
      'email',
      'phone',
      'source',
      'studentName',
    ]);
  });

  it('refuses a name made only of zero-width spaces', () => {
    const draft = {
      studentName: '\u200B\u200B\u2060',
      parentName: '',
      phone: '98765 43210',
      email: '',
      classId: '',
      schoolName: '',
      source: 'walk_in',
      status: 'new' as const,
      followUpOn: '',
      notes: '',
    };
    expect(Object.keys(checkDraft(draft))).toEqual(['studentName']);
  });
});

describe('EnquiriesScreen', () => {
  beforeEach(() => {
    mockEnquiriesLevel = 3;
    mockSave.mockClear();
    mockList.mockResolvedValue([
      enquiry(),
      enquiry({ id: 'e2', studentName: 'Ria Kulkarni', status: 'lost', followUpOn: null }),
      enquiry({ id: 'e3', studentName: 'Om Patil', status: 'new', followUpOn: addDays(today, 3) }),
    ]);
  });

  it('lists open enquiries with counts and filters to follow-ups due', async () => {
    await wrap(<EnquiriesScreen />);
    expect(await screen.findByText('Kabir Shah')).toBeTruthy();
    expect(screen.getByText('Om Patil')).toBeTruthy();
    expect(screen.queryByText('Ria Kulkarni')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Filter: Open (2)'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Follow up now (1)' }));
    expect(screen.queryByText('Om Patil')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Filter: Follow up now (1)'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Lost (1)' }));
    expect(screen.getByText('Ria Kulkarni')).toBeTruthy();
  });

  it('shows enquiries read only at View and hides them at None', async () => {
    mockEnquiriesLevel = 1;
    await wrap(<EnquiriesScreen />);
    expect(await screen.findByText('Kabir Shah')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'New enquiry' })).toBeNull();
    expect(
      screen.getByText(/Adding and changing them needs Enquiries and admissions at Edit/),
    ).toBeTruthy();
    await fireEvent.press(screen.getByText('Kabir Shah'));
    expect(screen.queryByRole('tab', { name: 'Lost' })).toBeNull();
    expect(screen.queryByLabelText('Add a note')).toBeNull();
    expect(screen.queryByText('Edit details')).toBeNull();
    expect(screen.getByText('Contacted')).toBeTruthy();
    mockEnquiriesLevel = 0;
    await wrap(<EnquiriesScreen />);
    expect(
      await screen.findByText(
        'Enquiries need Enquiries and admissions at View or more. Ask the Centre head.',
      ),
    ).toBeTruthy();
  });

  it('adds an enquiry after checking it', async () => {
    await wrap(<EnquiriesScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'New enquiry' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save enquiry' }));
    expect(screen.getByText('Write a name (up to 120 characters).')).toBeTruthy();
    expect(mockSave).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText("Student's name"), ' Aditi Rao ');
    await fireEvent.changeText(screen.getByLabelText('Phone'), '98201 33333');
    await fireEvent.press(screen.getByRole('button', { name: 'How they heard of us: Choose one' }));
    await fireEvent.press(await screen.findByText('Referral'));
    await fireEvent.press(screen.getByRole('button', { name: 'Save enquiry' }));
    await waitFor(() =>
      expect(mockSave.mock.calls[0]?.[0]).toEqual({
        id: null,
        branchId: 'br1',
        studentName: 'Aditi Rao',
        parentName: '',
        phone: '98201 33333',
        email: '',
        classId: null,
        schoolName: '',
        source: 'referral',
        status: 'new',
        followUpOn: addDays(today, 1),
        notes: '',
      }),
    );
  });

  it('opens the admission form from an enquiry', async () => {
    await wrap(<EnquiriesScreen />);
    await fireEvent.press(await screen.findByText('Kabir Shah'));
    await fireEvent.press(screen.getByRole('button', { name: 'Admit as student' }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/staff/students/admit',
      params: { enquiry: 'e1' },
    });
  });

  it('changes the status from the details at once and adds a dated note', async () => {
    await wrap(<EnquiriesScreen />);
    await fireEvent.press(await screen.findByText('Kabir Shah'));
    await fireEvent.press(screen.getByRole('tab', { name: 'Lost' }));
    await waitFor(() =>
      expect(mockSave.mock.calls[0]?.[0]).toMatchObject({
        id: 'e1',
        status: 'lost',
        followUpOn: null,
      }),
    );
    await fireEvent.changeText(screen.getByLabelText('Add a note'), 'Asked about a trial');
    await fireEvent.press(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(2));
    expect(mockSave.mock.calls[1]?.[0].notes).toMatch(
      /^\d{1,2} [A-Za-z]{3} \d{4}(, [^:]+)?: Asked about a trial$/,
    );
  });
});

describe('enquiry notes', () => {
  it('reads dated lines and keeps older free text', () => {
    const notes = addNote('Walked in with parent', 'Asked about a trial', '2026-12-12', 'Priya K');
    expect(noteRows(notes)).toEqual([
      { text: 'Asked about a trial', meta: '12 Dec 2026 · Priya K' },
      { text: 'Walked in with parent', meta: null },
    ]);
  });
});
