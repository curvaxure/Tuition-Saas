import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react-native';

import { ToastProvider } from '@/components/ui';
import type { MyDetails } from '@/services/profileApi';

import { ParentProfileScreen } from '../ParentProfileScreen';

const mockDetails = jest.fn<Promise<MyDetails>, []>();

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/lib/useBreakpoint', () => ({ useBreakpoint: () => 'phone' }));
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), replace: jest.fn(), push: jest.fn(), canGoBack: () => true },
}));
jest.mock('@/features/policies/MyTeachingCard', () => ({ MyTeachingCard: () => null }));
jest.mock('@/components/files/PersonAvatar', () => ({ PersonAvatar: () => null }));
jest.mock('@/services/profileApi', () => ({ getMyDetails: () => mockDetails() }));
jest.mock('@/services/parentApi', () => ({
  listMyChildren: () =>
    Promise.resolve([
      {
        studentId: 's1',
        fullName: 'QA Test Student One',
        admissionNo: 'A1',
        relation: 'mother',
        branchName: 'Pune Central',
        className: 'Class 10',
        batchName: '10 CBSE Morning',
      },
    ]),
}));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: { status: 'signedIn', user: { profile: { id: 'p1', role: 'parent' } } },
  }),
}));

describe('parent My profile (R3L-11)', () => {
  it('shows a parent layout: title, phone, children, no Work rows', async () => {
    mockDetails.mockResolvedValue({
      id: 'p1',
      role: 'parent',
      username: 'qa.parent26',
      fullName: 'QA Test Parent',
      contactPhone: null,
      contactEmail: null,
      avatarFileId: null,
      dateOfBirth: null,
      address: null,
      joinedOn: '2026-12-31',
      branches: [],
      student: null,
      subjects: null,
      permissions: null,
      parentPhone: '9876500001',
      parentEmail: null,
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await render(
      <QueryClientProvider client={client}>
        <ToastProvider>
          <ParentProfileScreen />
        </ToastProvider>
      </QueryClientProvider>,
    );
    expect(await screen.findByText('9876500001')).toBeTruthy();
    expect(screen.getByText('My profile')).toBeTruthy();
    expect(await screen.findByText('QA Test Student One')).toBeTruthy();
    expect(screen.getByText('Mother · 10 CBSE Morning · Pune Central')).toBeTruthy();
    expect(screen.queryByText('Work')).toBeNull();
    expect(screen.queryByText('Joined on')).toBeNull();
  });
});
