import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react-native';

import { StudentHomeScreen } from '../StudentHomeScreen';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/lib/useFeature', () => ({ useFeature: () => true }));
const mockSelfAbsence = { value: 'approval' };
jest.mock('@/services/policiesApi', () => ({
  getCentrePolicies: () => Promise.resolve({ student_self_absence: mockSelfAbsence.value }),
}));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: {
      status: 'signedIn',
      user: { userId: 'u1', profile: { id: 'u1', role: 'student', fullName: 'Aarav Shah' } },
    },
  }),
}));
jest.mock('@/features/profile/queries', () => ({
  useMyDetails: () => ({ data: { student: { batch: 'Class 9 · State Evening' } } }),
}));
jest.mock('@/features/shell/queries', () => ({ useAcademicYears: () => ({ data: [] }) }));
jest.mock('@/features/timetable/queries', () => ({
  useLectures: () => ({ data: [], isPending: false, isError: false }),
}));
jest.mock('@/features/attendance/queries', () => ({
  useStudentAttendance: () => ({
    data: [
      { subjectName: 'Maths', status: 'present' },
      { subjectName: 'Maths', status: 'absent' },
    ],
  }),
}));
jest.mock('@/features/assignments/queries', () => ({
  useDueWork: () => ({
    data: [{ id: 'a1', title: 'Worksheet 1', subjectName: 'Maths', dueAt: '2026-12-20T14:30:00Z' }],
    isPending: false,
    isError: false,
  }),
}));
jest.mock('@/features/announcements/queries', () => ({
  useAnnouncements: () => ({
    data: [{ id: 'n1', title: 'Holiday on 25 Dec', publishedAt: '2026-12-10T04:00:00Z' }],
    isPending: false,
    isError: false,
  }),
}));

async function open() {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  await render(
    <QueryClientProvider client={client}>
      <StudentHomeScreen />
    </QueryClientProvider>,
  );
}

describe('student home', () => {
  it('shows attendance, work due, updates and the absence button, and no fees', async () => {
    await open();
    expect(screen.getByText('Hi, Aarav')).toBeTruthy();
    expect(screen.getByText('50%')).toBeTruthy();
    expect(screen.getByText('Worksheet 1')).toBeTruthy();
    expect(screen.getByText('Holiday on 25 Dec')).toBeTruthy();
    expect(await screen.findByText('I will be absent')).toBeTruthy();
    expect(screen.queryByText(/fee|₹/i)).toBeNull();
  });

  it('hides the absence button while the centre policy turns student absence off (R3L-9)', async () => {
    mockSelfAbsence.value = 'off';
    await open();
    expect(await screen.findByText('Hi, Aarav')).toBeTruthy();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByText('I will be absent')).toBeNull();
    mockSelfAbsence.value = 'approval';
  });
});
