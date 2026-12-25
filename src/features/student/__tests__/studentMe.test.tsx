import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { useBreakpoint } from '@/lib/useBreakpoint';

import { StudentMeScreen } from '../StudentMeScreen';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/lib/useFeature', () => ({ useFeature: () => true }));
jest.mock('@/lib/useBreakpoint', () => ({ useBreakpoint: jest.fn(() => 'phone') }));
jest.mock('@/components/files/PersonAvatar', () => ({ PersonAvatar: () => null }));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: {
      status: 'signedIn',
      user: { userId: 'u1', profile: { id: 'u1', role: 'student', fullName: 'Aarav Shah' } },
    },
  }),
}));
jest.mock('@/features/profile/queries', () => ({
  useMyDetails: () => ({
    data: {
      fullName: 'Aarav Shah',
      avatarFileId: null,
      branches: ['Andheri'],
      student: {
        admissionNo: 'ADM-2026-0142',
        batch: 'Class 9 · Morning',
        parentName: 'Meera Shah',
        parentPhone: '9820012345',
        parentEmail: 'm.shah@example.com',
      },
    },
  }),
}));
jest.mock('@/features/shell/queries', () => ({ useAcademicYears: () => ({ data: [] }) }));
jest.mock('@/features/attendance/queries', () => ({
  useStudentAttendance: () => ({
    data: [
      { lectureId: 'l1', subjectName: 'Maths', status: 'present' },
      { lectureId: 'l2', subjectName: 'Maths', status: 'present' },
      { lectureId: 'l3', subjectName: 'Maths', status: 'present' },
      { lectureId: 'l4', subjectName: 'Science', status: 'absent' },
    ],
    isPending: false,
    isError: false,
  }),
}));
jest.mock('@/features/exams/queries', () => ({
  useExamResults: () => ({
    data: [
      {
        examId: 'e1',
        name: 'Unit test 2',
        subjects: [{ subjectName: 'Maths', maxMarks: 50, marks: 42, absent: false, entered: true }],
      },
    ],
    isPending: false,
    isError: false,
  }),
}));
jest.mock('@/features/fees/queries', () => ({
  useStudentFees: () => ({
    data: {
      yearLabel: '2026-27',
      totals: {
        installmentsPaise: 4800000,
        openingPaise: 0,
        finesPaise: 0,
        discountsPaise: 0,
        scholarshipsPaise: 0,
        waiversPaise: 0,
        paidPaise: 2400000,
        refundedPaise: 0,
      },
      installments: [],
    },
    isPending: false,
    isError: false,
  }),
}));
jest.mock('@/features/leave/queries', () => ({
  useMyLeave: () => ({ data: [], isPending: false, isError: false }),
}));
jest.mock('@/features/announcements/queries', () => ({
  useAnnouncements: () => ({ data: [], isPending: false, isError: false }),
}));

async function open() {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  await render(
    <QueryClientProvider client={client}>
      <StudentMeScreen />
    </QueryClientProvider>,
  );
}

describe('student Me', () => {
  it('shows the identity card and the pages with a line each (S-Me)', async () => {
    await open();
    expect(screen.getByText('Aarav Shah')).toBeTruthy();
    expect(screen.getByText('ADM-2026-0142')).toBeTruthy();
    expect(screen.getByText('75% this year')).toBeTruthy();
    expect(screen.getByText('Unit test 2 · 84%')).toBeTruthy();
    await fireEvent.press(screen.getByText('My fees'));
    expect(router.push).toHaveBeenCalledWith('/student/me/fees');
  });

  it('shows sections beside the identity card on wide screens (W-S-Me)', async () => {
    jest.mocked(useBreakpoint).mockReturnValue('desktop');
    await open();
    expect(screen.getByText('ADM-2026-0142 · Class 9 · Morning')).toBeTruthy();
    expect(screen.getByText('This year')).toBeTruthy();
    expect(screen.getByText('3 of 3')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'My fees' }));
    expect(screen.getByText('₹24,000')).toBeTruthy();
    expect(screen.getByText('of ₹48,000 for 2026-27')).toBeTruthy();
  });
});
