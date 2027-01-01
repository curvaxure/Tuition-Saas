import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import type { MyDetails } from '@/services/profileApi';

import { ProfileScreen } from '../ProfileScreen';
import { StudentProfileScreen } from '../StudentProfileScreen';

const mockDetails = jest.fn<Promise<MyDetails>, []>();
const mockSetAvatar = jest.fn().mockResolvedValue(undefined);
const mockUpdate = jest.fn().mockResolvedValue(undefined);
const mockSetInfo = jest.fn().mockResolvedValue(undefined);

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), replace: jest.fn(), push: jest.fn(), canGoBack: () => true },
}));
// The Centre head's teaching card has its own test (policies).
jest.mock('@/features/policies/MyTeachingCard', () => ({ MyTeachingCard: () => null }));
jest.mock('@/services/profileApi', () => ({
  getMyDetails: () => mockDetails(),
  setMyAvatar: (id: string | null) => mockSetAvatar(id),
}));
jest.mock('@/services/accountsApi', () => ({
  updatePersonDetails: (id: string, details: unknown) => mockUpdate(id, details),
  setPersonInfo: (id: string, info: unknown) => mockSetInfo(id, info),
}));
jest.mock('@/components/files/PersonAvatar', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    PersonAvatar: ({ fileId }: { fileId: string | null }) => (
      <Text>{fileId ? `[photo ${fileId}]` : '[initials]'}</Text>
    ),
  };
});
jest.mock('@/services/filePicker', () => ({
  pickFile: () => Promise.resolve({ uri: 'file://me.jpg', name: 'me.jpg', size: 2048 }),
}));
jest.mock('@/services/fileService', () => ({
  uploadFile: () => Promise.resolve('new-photo'),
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

const student = (over: Partial<MyDetails> = {}): MyDetails => ({
  id: 'u1',
  role: 'student',
  username: 'PUN26001',
  fullName: 'Aarav Shah',
  contactPhone: null,
  contactEmail: null,
  avatarFileId: null,
  dateOfBirth: null,
  address: null,
  joinedOn: '2026-06-01',
  branches: ['Pune'],
  student: {
    admissionNo: 'PUN26001',
    admittedOn: '2026-06-01',
    dateOfBirth: null,
    schoolName: 'City School',
    studentPhone: null,
    parentName: 'Rohan Shah',
    parentPhone: '9876543210',
    parentEmail: null,
    address: null,
    batch: 'Class 9 · 9 State Evening',
  },
  subjects: null,
  permissions: null,
  parentPhone: null,
  parentEmail: null,
  ...over,
});

beforeEach(() => jest.clearAllMocks());

describe('profile', () => {
  it('shows a student their details, read-only, and who to ask for changes', async () => {
    mockDetails.mockResolvedValue(student());
    await wrap(<ProfileScreen />);
    expect(await screen.findByText('Class 9 · 9 State Evening')).toBeTruthy();
    expect(screen.getByText('Rohan Shah')).toBeTruthy();
    expect(screen.getByText('[initials]')).toBeTruthy();
    expect(
      screen.getByText('To change any of these details, contact your branch admin.'),
    ).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Photo options'));
    expect(screen.queryByText('Remove photo')).toBeNull();
  });

  it('adds a photo', async () => {
    mockDetails.mockResolvedValue(student());
    await wrap(<ProfileScreen />);
    await fireEvent.press(await screen.findByLabelText('Photo options'));
    await fireEvent.press(screen.getByText('Add photo'));
    await waitFor(() => expect(mockSetAvatar).toHaveBeenCalledWith('new-photo'));
  });

  it('removes a photo, back to the default', async () => {
    mockDetails.mockResolvedValue(student({ avatarFileId: 'p1' }));
    await wrap(<ProfileScreen />);
    expect(await screen.findByText('[photo p1]')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Photo options'));
    await fireEvent.press(screen.getByText('Remove photo'));
    await waitFor(() => expect(mockSetAvatar).toHaveBeenCalledWith(null));
  });

  it('shows an Admin who to ask, without their switches', async () => {
    mockDetails.mockResolvedValue(
      student({ role: 'admin', student: null, permissions: ['fees', 'accounts'] }),
    );
    await wrap(<ProfileScreen />);
    expect(await screen.findByText('Admin')).toBeTruthy();
    expect(screen.queryByText('Fees, Accounts')).toBeNull();
    expect(
      screen.getByText('To change any of these details, contact the SuperAdmin.'),
    ).toBeTruthy();
  });

  it('lets the SuperAdmin edit their own details', async () => {
    mockDetails.mockResolvedValue(
      student({ role: 'super_admin', student: null, address: 'Camp, Pune' }),
    );
    await wrap(<ProfileScreen />);
    expect(await screen.findByText('All branches')).toBeTruthy();
    await fireEvent.press(screen.getByText('Edit my details'));
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() =>
      expect(mockSetInfo).toHaveBeenCalledWith('u1', { dateOfBirth: '', address: 'Camp, Pune' }),
    );
    expect(mockUpdate).toHaveBeenCalled();
  });
});

describe('student profile (S-Profile)', () => {
  it('shows studies and the parent as rows, read-only, and who to ask for changes', async () => {
    mockDetails.mockResolvedValue(student());
    await wrap(<StudentProfileScreen />);
    expect(await screen.findByText('Class 9 · 9 State Evening')).toBeTruthy();
    expect(screen.getByText('Aarav Shah')).toBeTruthy();
    expect(screen.getByText('Rohan Shah')).toBeTruthy();
    expect(screen.getByText('City School')).toBeTruthy();
    expect(
      screen.getByText('To change any of these details, contact your branch admin.'),
    ).toBeTruthy();
  });

  it('changes the photo from the camera button', async () => {
    mockDetails.mockResolvedValue(student({ avatarFileId: 'p1' }));
    await wrap(<StudentProfileScreen />);
    await fireEvent.press(await screen.findByLabelText('Photo options'));
    await fireEvent.press(screen.getByText('Remove photo'));
    await waitFor(() => expect(mockSetAvatar).toHaveBeenCalledWith(null));
  });
});
