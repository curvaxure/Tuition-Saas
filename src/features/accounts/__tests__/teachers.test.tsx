import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ToastProvider } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { formatRupees, paiseToRupeesText, rupeesToPaise, RUPEES_PATTERN } from '@/lib/money';
import type { NewAccount, TeacherAccount } from '@/services/accountsApi';

import { payMonth, TeachersScreen } from '../TeachersScreen';

const mockList = jest.fn<Promise<TeacherAccount[]>, [string]>();
const mockCreate = jest.fn<Promise<unknown>, [NewAccount]>();
const mockCanManage = jest.fn<Promise<boolean>, [string, string]>();
const mockFind = jest.fn<Promise<{ id: string; fullName: string } | null>, [string]>();
const mockAddBranch = jest.fn<Promise<void>, [string, string]>();
const mockRemoveBranch = jest.fn<Promise<void>, [string, string]>();
const mockCalls: string[] = [];
let mockPermissions: string[] = ['accounts'];
let mockSuper = false;

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/services/accountsApi', () => ({
  ...jest.requireActual('@/services/accountsApi'),
  listTeachers: (branchId: string) => mockList(branchId),
  createAccount: (account: NewAccount) => mockCreate(account),
  canManagePerson: (id: string, action: string) => mockCanManage(id, action),
  findTeacher: (username: string) => mockFind(username),
  addTeacherBranch: (id: string, branchId: string) => {
    mockCalls.push(`add ${branchId}`);
    return mockAddBranch(id, branchId);
  },
  removeTeacherBranch: (id: string, branchId: string) => {
    mockCalls.push(`remove ${branchId}`);
    return mockRemoveBranch(id, branchId);
  },
  updatePersonDetails: () => {
    mockCalls.push('details');
    return Promise.resolve();
  },
  setPayTerms: (input: {
    branchId: string;
    month: string;
    payModel: string;
    ratePaise: number;
  }) => {
    mockCalls.push(`pay ${input.branchId} ${input.month} ${input.payModel} ${input.ratePaise}`);
    return Promise.resolve();
  },
  setTeacherSubjects: (_id: string, current: { id: string }[], next: { id: string }[]) => {
    mockCalls.push(
      `subjects ${current.map((x) => x.id).join(',')} -> ${next.map((x) => x.id).join(',')}`,
    );
    return Promise.resolve();
  },
}));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: {
      status: 'signedIn',
      user: {
        profile: {
          role: mockSuper ? 'super_admin' : 'admin',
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
    branches: [
      { id: 'b1', name: 'Pune' },
      { id: 'b2', name: 'Nashik' },
    ],
    isSuperAdmin: mockSuper,
    loading: false,
  }),
}));
jest.mock('@/features/setup/queries', () => ({
  useSubjects: () => ({
    isPending: false,
    data: [
      { id: 's1', branchId: 'b1', name: 'Maths', isActive: true },
      { id: 's2', branchId: 'b1', name: 'Science', isActive: true },
      { id: 's3', branchId: 'b1', name: 'Old Latin', isActive: false },
      { id: 's4', branchId: 'b2', name: 'Physics', isActive: true },
    ],
  }),
}));

const teacher: TeacherAccount = {
  id: 't1',
  username: 'ravi.joshi',
  fullName: 'Ravi Joshi',
  contactEmail: null,
  contactPhone: null,
  dateOfBirth: null,
  address: null,
  status: 'active',
  payModel: 'per_lecture',
  ratePaise: 60000,
  branchIds: ['b1'],
  subjects: [{ id: 's1', branchId: 'b1' }],
  isCentreHead: false,
};

function renderScreen() {
  const client = new QueryClient({
    // gcTime Infinity: no cache timers left to keep Jest from exiting.
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <TeachersScreen />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  mockCalls.length = 0;
  mockSuper = false;
  mockPermissions = ['accounts'];
  mockAddBranch.mockResolvedValue();
  mockRemoveBranch.mockResolvedValue();
  mockList.mockResolvedValue([teacher]);
  mockCanManage.mockResolvedValue(true);
});

describe('money', () => {
  it('converts rupees and paise both ways', () => {
    expect(rupeesToPaise('600')).toBe(60000);
    expect(rupeesToPaise('600.5')).toBe(60050);
    expect(rupeesToPaise('0.05')).toBe(5);
    expect(paiseToRupeesText(60050)).toBe('600.50');
    expect(paiseToRupeesText(60000)).toBe('600');
    expect(formatRupees(12500000)).toBe('₹1,25,000');
    expect(RUPEES_PATTERN.test('600.505')).toBe(false);
    expect(RUPEES_PATTERN.test('-5')).toBe(false);
  });
});

describe('TeachersScreen', () => {
  it('lists teachers with subjects and pay', async () => {
    await renderScreen();
    expect(await screen.findByText('Ravi Joshi')).toBeTruthy();
    expect(screen.getByText('Maths · Pune')).toBeTruthy();
    expect(mockList).toHaveBeenCalledWith('b1');
  });

  it('creates a teacher in the branch with the rate in paise', async () => {
    mockCreate.mockResolvedValue({
      user_id: 'new',
      username: 'meena.rao',
      admission_no: null,
      temporary_password: 'abcDEF234xyz',
    });
    await renderScreen();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add teacher' }));
    // Inactive subjects are not offered to a new teacher.
    expect(screen.queryByText('Old Latin')).toBeNull();

    await fireEvent.changeText(screen.getByLabelText('Full name'), 'Meena Rao');
    await fireEvent.changeText(screen.getByLabelText('Username'), 'meena.rao');
    await fireEvent.press(screen.getByRole('radio', { name: 'Per hour' }));
    await fireEvent.changeText(screen.getByLabelText('Rate (₹)'), '450.5');
    await fireEvent.press(screen.getByRole('button', { name: 'Science' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    expect(mockCreate.mock.calls[0]?.[0]).toEqual({
      role: 'teacher',
      username: 'meena.rao',
      full_name: 'Meena Rao',
      branch_ids: ['b1'],
      pay_model: 'per_hour',
      rate_paise: 45050,
      subject_ids: ['s2'],
      contact_email: '',
      contact_phone: '',
    });
    expect(await screen.findByText('Temporary password for Meena Rao')).toBeTruthy();
  });

  it('refuses a rate that is not rupees', async () => {
    await renderScreen();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add teacher' }));
    await fireEvent.changeText(screen.getByLabelText('Rate (₹)'), '12.345');
    await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Enter an amount in rupees, like 600 or 600.50.')).toBeTruthy();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('offers Remove from the branch instead of Delete when they work elsewhere too', async () => {
    mockCanManage.mockResolvedValue(false);
    await renderScreen();
    await fireEvent.press(await screen.findByText('Ravi Joshi'));
    expect(
      await screen.findByText(
        'Also works in another branch, so only the Centre head can delete this account. You can take them off Pune.',
      ),
    ).toBeTruthy();
    expect(mockCanManage).toHaveBeenCalledWith('t1', 'delete');
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Remove from Pune' }));
    expect(screen.getByText('Remove Ravi Joshi from Pune?')).toBeTruthy();
    // The confirm card has its own "Remove from Pune" button (the second one).
    const buttons = screen.getAllByRole('button', { name: 'Remove from Pune' });
    await fireEvent.press(buttons[buttons.length - 1]!);
    await waitFor(() => expect(mockRemoveBranch).toHaveBeenCalledWith('t1', 'b1'));
  });

  it('saves subjects of the branch for an Admin without touching branches', async () => {
    await renderScreen();
    await fireEvent.press(await screen.findByText('Ravi Joshi'));
    await fireEvent.press(screen.getByRole('button', { name: 'Edit' }));
    // An Admin sees only their branch's subjects.
    expect(screen.queryByText('Physics')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Science' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(mockCalls).toContain('subjects s1 -> s1,s2'));
    // Unchanged details and pay are not saved again.
    expect(mockCalls).toEqual(['subjects s1 -> s1,s2']);
  });

  it('saves a pay change for this branch from the month picked', async () => {
    await renderScreen();
    await fireEvent.press(await screen.findByText('Ravi Joshi'));
    await fireEvent.press(screen.getByRole('button', { name: 'Edit' }));
    await fireEvent.changeText(screen.getByLabelText('Rate (₹)'), '700');
    await fireEvent.press(screen.getByRole('button', { name: /^From: / }));
    await fireEvent.press(screen.getByRole('radio', { name: formatDate(payMonth('next')) }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(mockCalls.some((c) => c.startsWith('pay b1 '))).toBe(true));
    expect(mockCalls[0]).toBe(`pay b1 ${payMonth('next')} per_lecture 70000`);
  });

  it('adds a teacher from another branch by username', async () => {
    mockFind.mockResolvedValue({ id: 't9', fullName: 'Sana Iyer' });
    await renderScreen();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add from another branch' }));
    await fireEvent.changeText(screen.getByLabelText('Username'), 'sana.iyer');
    await fireEvent.press(screen.getByRole('button', { name: 'Find' }));
    expect(
      await screen.findByText('Add Sana Iyer to Pune. Then tap them to tick their subjects here.'),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(mockAddBranch).toHaveBeenCalledWith('t9', 'b1'));
  });

  it('says so when the teacher already works in the branch', async () => {
    mockFind.mockResolvedValue({ id: 't1', fullName: 'Ravi Joshi' });
    await renderScreen();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add from another branch' }));
    await fireEvent.changeText(screen.getByLabelText('Username'), 'RAVI.JOSHI');
    await fireEvent.press(screen.getByRole('button', { name: 'Find' }));
    expect(await screen.findByText('Ravi Joshi already works in Pune.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(mockAddBranch).not.toHaveBeenCalled();
  });

  it('SuperAdmin ticks branches: adds first, then subjects, then removes', async () => {
    mockSuper = true;
    await renderScreen();
    expect(screen.queryByRole('button', { name: 'Add from another branch' })).toBeNull();
    await fireEvent.press(await screen.findByText('Ravi Joshi'));
    await fireEvent.press(screen.getByRole('button', { name: 'Edit' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Nashik' }));
    // With two branches ticked, each subject chip names its branch.
    await fireEvent.press(await screen.findByRole('button', { name: 'Physics · Nashik' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Pune' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(mockCalls).toContain('remove b1'));
    expect(mockCalls).toEqual([
      'add b2',
      // Pune's subjects go with the branch, so only Nashik's are compared.
      'subjects  -> s4',
      'remove b1',
    ]);
  });

  it('SuperAdmin cannot untick every branch', async () => {
    mockSuper = true;
    await renderScreen();
    await fireEvent.press(await screen.findByText('Ravi Joshi'));
    await fireEvent.press(screen.getByRole('button', { name: 'Edit' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Pune' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Pick at least one branch.')).toBeTruthy();
    expect(mockCalls).toEqual([]);
  });

  it('is read-only without the Accounts switch', async () => {
    mockPermissions = ['teacher_pay'];
    await renderScreen();
    expect(await screen.findByText('Ravi Joshi')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add teacher' })).toBeNull();
    expect(
      screen.getByText(
        'You can see teachers here. Adding and changing them needs the Accounts switch.',
      ),
    ).toBeTruthy();
  });
});
