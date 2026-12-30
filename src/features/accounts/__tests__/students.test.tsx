import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import type { NewAccount, StudentAccount } from '@/services/accountsApi';

import { AdmitStudentScreen } from '../AdmitStudentScreen';
import { StudentProfileScreen } from '../StudentProfileScreen';
import { matchesStudent, StudentsScreen } from '../StudentsScreen';

const mockList = jest.fn<Promise<StudentAccount[]>, [string]>();
const mockGet = jest.fn<Promise<StudentAccount | null>, [string]>();
const mockCreate = jest.fn<Promise<unknown>, [NewAccount]>();
const mockCreatePlan = jest.fn();
const mockPush = jest.fn();
const mockReplace = jest.fn();
let mockPermissions: string[] = ['accounts'];
let mockPastYear = false;

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('@/features/enquiries/queries', () => ({
  useCanHandleEnquiries: () => false,
  useEnquiry: () => ({ data: undefined }),
  useLinkEnquiryStudent: () => ({ mutate: jest.fn() }),
}));
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({}),
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: (...args: unknown[]) => mockReplace(...args),
    back: jest.fn(),
    canGoBack: () => false,
  },
}));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/accountsApi', () => ({
  ...jest.requireActual('@/services/accountsApi'),
  listStudents: (branchId: string) => mockList(branchId),
  getStudent: (id: string) => mockGet(id),
  createAccount: (account: NewAccount) => mockCreate(account),
  usernameAvailable: () => Promise.resolve(true),
  canManagePerson: () => Promise.resolve(true),
  batchHeadcounts: () => Promise.resolve({ bt1: 12 }),
}));
jest.mock('@/services/feesApi', () => ({
  listBatchFees: () =>
    Promise.resolve([
      {
        batchId: 'bt2',
        batchName: '10A Morning',
        className: '10',
        installment1Paise: 2500000,
        installment1DueOn: '2026-06-15',
        installment2Paise: 2000000,
        installment2DueOn: '2026-11-15',
      },
    ]),
  createFeePlan: (input: unknown) => mockCreatePlan(input),
  getStudentFees: () => Promise.resolve(null),
}));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: {
      status: 'signedIn',
      user: {
        profile: {
          role: 'admin',
          permissions: mockPermissions,
          levels: jest.requireActual('@/lib/staffLevels').levelsFromSwitches(mockPermissions),
        },
      },
    },
  }),
}));
jest.mock('@/features/setup/parts', () => ({
  useWorkingBranch: () => ({
    branchId: 'b1',
    branches: [{ id: 'b1', name: 'Pune' }],
    isSuperAdmin: false,
    loading: false,
  }),
}));
jest.mock('@/features/shell/useActiveYear', () => ({
  useActiveYear: () => ({
    year: { id: 'y1', label: '2026-27', isCurrent: !mockPastYear },
    years: [],
    isPastYear: mockPastYear,
  }),
}));
const batch = (id: string, name: string, className: string, isActive = true) => ({
  id,
  branchId: 'b1',
  yearId: 'y1',
  name,
  classId: className,
  className,
  classSortOrder: className === 'Class 9' ? 9 : 10,
  boardId: 'cbse',
  boardName: 'CBSE',
  mediumId: 'en',
  mediumName: 'English',
  shift: 'morning',
  isActive,
  subjectIds: [],
});
jest.mock('@/features/setup/queries', () => ({
  useBatches: () => ({
    isPending: false,
    isError: false,
    data: [
      batch('bt1', '9A Morning', 'Class 9'),
      batch('bt2', '10A Morning', 'Class 10'),
      batch('bt3', 'Old batch', 'Class 10', false),
    ],
  }),
}));

const student = (over: Partial<StudentAccount>): StudentAccount => ({
  id: 's1',
  username: 'aarav.patil',
  fullName: 'Aarav Patil',
  status: 'active',
  admissionNo: 'PUNE26001',
  admittedOn: '2026-06-10',
  avatarFileId: null,
  parentName: 'Sunita Patil',
  parentPhone: '98220 11111',
  parentEmail: '',
  studentPhone: '',
  dateOfBirth: '',
  address: '',
  schoolName: '',
  batch: { id: 'bt1', name: '9A Morning' },
  ...over,
});

const students = [
  student({}),
  student({
    id: 's2',
    username: 'diya.shah',
    fullName: 'Diya Shah',
    admissionNo: 'PUNE26002',
    parentPhone: '98220 22222',
    batch: { id: 'bt2', name: '10A Morning' },
  }),
  student({
    id: 's3',
    username: 'old.kid',
    fullName: 'Kabir Old',
    admissionNo: 'PUNE26003',
    status: 'inactive',
  }),
];

function renderWith(ui: ReactElement) {
  const client = new QueryClient({
    // gcTime Infinity: no cache timers left to keep Jest from exiting.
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

beforeEach(() => {
  jest.clearAllMocks();
  mockPermissions = ['accounts'];
  mockPastYear = false;
  mockList.mockResolvedValue(students);
});

describe('matchesStudent', () => {
  it('finds by name, username, admission number or parent phone digits', () => {
    const s = student({});
    expect(matchesStudent(s, 'aarav')).toBe(true);
    expect(matchesStudent(s, 'PUNE26001')).toBe(true);
    expect(matchesStudent(s, 'pune26')).toBe(true);
    expect(matchesStudent(s, '9822011111')).toBe(true);
    expect(matchesStudent(s, '11 111')).toBe(true);
    expect(matchesStudent(s, 'diya')).toBe(false);
    // Two digits are too few to search phones (they'd match everyone).
    expect(matchesStudent(s, '98')).toBe(false);
  });
});

describe('StudentsScreen', () => {
  it('shows active students; filters by status, batch and search', async () => {
    await renderWith(<StudentsScreen />);
    expect(await screen.findByText('Aarav Patil')).toBeTruthy();
    expect(screen.getByText('Diya Shah')).toBeTruthy();
    expect(screen.queryByText('Kabir Old')).toBeNull();
    expect(screen.getByText('PUNE26001 · 9A Morning')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Filter: Active'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Deactivated' }));
    expect(screen.getByText('Kabir Old')).toBeTruthy();
    expect(screen.queryByText('Aarav Patil')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Filter: Deactivated'));
    await fireEvent.press(screen.getByRole('radio', { name: 'All' }));
    await fireEvent.changeText(screen.getByLabelText('Search'), 'PUNE26002');
    expect(screen.getByText('Diya Shah')).toBeTruthy();
    expect(screen.queryByText('Aarav Patil')).toBeNull();
    expect(screen.getByText('1 student')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Search'), 'nobody');
    expect(screen.getByText('No students match. Try another name or number.')).toBeTruthy();
  });

  it('opens the profile and the admission', async () => {
    await renderWith(<StudentsScreen />);
    await fireEvent.press(await screen.findByText('Aarav Patil'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/staff/students/[id]',
      params: { id: 's1' },
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Admit student' }));
    expect(mockPush).toHaveBeenCalledWith('/staff/students/admit');
  });

  it('is read-only without the Accounts switch', async () => {
    mockPermissions = [];
    await renderWith(<StudentsScreen />);
    expect(await screen.findByText('Aarav Patil')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Admit student' })).toBeNull();
  });
});

describe('StudentProfileScreen', () => {
  it('shows the header, details and account actions', async () => {
    mockGet.mockResolvedValue(student({ schoolName: 'City School' }));
    await renderWith(<StudentProfileScreen id="s1" />);
    expect(await screen.findByText('Aarav Patil')).toBeTruthy();
    expect(screen.getByText('PUNE26001')).toBeTruthy();
    expect(screen.getByText('City School')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Call parent Sunita Patil on 98220 11111' }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reset password' })).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Delete' })).toBeTruthy();
  });

  it('says so when the student is not visible', async () => {
    mockGet.mockResolvedValue(null);
    await renderWith(<StudentProfileScreen id="nope" />);
    expect(
      await screen.findByText(
        "This student isn't here. They may have been removed, or belong to another branch.",
      ),
    ).toBeTruthy();
  });

  it('hides Edit and the actions without the Accounts switch', async () => {
    mockPermissions = [];
    mockGet.mockResolvedValue(student({}));
    await renderWith(<StudentProfileScreen id="s1" />);
    expect(await screen.findByText('Aarav Patil')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Edit details' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reset password' })).toBeNull();
  });
});

describe('AdmitStudentScreen', () => {
  it('checks each step, then creates the account with the right body', async () => {
    mockPermissions = ['accounts', 'fees'];
    mockCreatePlan.mockReset().mockResolvedValue('plan1');
    mockCreate.mockResolvedValue({
      user_id: 'new-id',
      username: 'riya.s',
      admission_no: 'PUNE26004',
      temporary_password: 'abcDEF234xyz',
    });
    await renderWith(<AdmitStudentScreen />);
    expect(screen.getByLabelText('Step 1 of 5: Student and parent')).toBeTruthy();

    // Step 1: required fields
    await fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    expect((await screen.findAllByText('Enter this.')).length).toBeGreaterThan(0);
    expect(screen.getByText('Choose one.')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Username'), 'riya.s');
    await fireEvent.changeText(screen.getByLabelText('Full name'), 'Riya Sharma');
    await fireEvent.press(screen.getByRole('radio', { name: 'Mother' }));
    await fireEvent.changeText(screen.getByLabelText("Parent's name"), 'Neha Sharma');
    await fireEvent.changeText(screen.getByLabelText("Parent's phone"), '98220 33333');
    await fireEvent.press(screen.getByRole('button', { name: 'Next' }));

    // Step 2: batch (inactive batches are not offered)
    expect(await screen.findByLabelText('Step 2 of 5: Batch')).toBeTruthy();
    expect(screen.queryByText('Old batch')).toBeNull();
    expect(await screen.findByText('Class 9 · CBSE · English · Morning')).toBeTruthy();
    expect(await screen.findByText('12 students')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Choose a batch.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('tab', { name: 'Class 10' }));
    expect(screen.queryByText('9A Morning')).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: '10A Morning' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Next' }));

    // Step 3: paper consent needs a form number; signed-by is pre-filled
    expect(await screen.findByLabelText('Step 3 of 5: Consent')).toBeTruthy();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Paper consent received' }));
    expect(screen.getByDisplayValue('Neha Sharma')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Enter this.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Form number'), 'F-101');
    await fireEvent.press(screen.getByRole('button', { name: 'Next' }));

    // Step 4: fee from the batch, a discount needs a reason
    expect(await screen.findByLabelText('Step 4 of 5: Fee')).toBeTruthy();
    expect(await screen.findByText('10A Morning: ₹45,000 for the year')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Discount (₹, optional)'), '2000');
    await fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Write a reason (3 to 300 characters).')).toBeTruthy();
    await fireEvent.changeText(
      screen.getByLabelText('Reason for the discount or scholarship'),
      'Sibling discount',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Next' }));

    // Step 5: review and create
    expect(await screen.findByLabelText('Step 5 of 5: Review')).toBeTruthy();
    expect(screen.getByText('₹2,000')).toBeTruthy();
    expect(screen.getByText('Neha Sharma, Mother')).toBeTruthy();
    expect(screen.getByText('Paper form F-101, signed by Neha Sharma (Mother)')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    expect(mockCreate.mock.calls[0]?.[0]).toEqual({
      role: 'student',
      username: 'riya.s',
      full_name: 'Riya Sharma',
      branch_id: 'b1',
      batch_id: 'bt2',
      parent_name: 'Neha Sharma',
      parent_phone: '98220 33333',
      parent_email: '',
      student_phone: '',
      date_of_birth: '',
      address: '',
      school_name: '',
      paper_consent: { given_by_name: 'Neha Sharma', relation: 'mother', form_no: 'F-101' },
    });
    expect(await screen.findByText('Admission number: PUNE26004')).toBeTruthy();
    expect(await screen.findByText('Fee plan set up from the batch fee.')).toBeTruthy();
    expect(mockCreatePlan).toHaveBeenCalledWith({
      studentId: 'new-id',
      discountPaise: 200000,
      scholarshipPaise: 0,
      openingDuePaise: 0,
      note: 'Sibling discount',
    });
    await fireEvent.press(screen.getByRole('button', { name: 'View profile' }));
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/staff/students/[id]',
      params: { id: 'new-id' },
    });
  });

  it('refuses admission into a past year', async () => {
    mockPastYear = true;
    await renderWith(<AdmitStudentScreen />);
    expect(
      screen.getByText('Admission is only into the current year. Pick it in the top bar.'),
    ).toBeTruthy();
  });
});
