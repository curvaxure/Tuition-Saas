import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';

import { ToastProvider } from '@/components/ui';
import {
  legacySwitches,
  levelsFromSwitches,
  noLevels,
  presetLevels,
  presetOf,
} from '@/lib/staffLevels';

import { ChooseCentreScreen } from '../ChooseCentreScreen';
import { MyTeachingCard } from '../MyTeachingCard';

const mockGetTeaching = jest.fn();
const mockSetTeaching = jest.fn();
const mockRefresh = jest.fn().mockResolvedValue(undefined);
const mockSwitch = jest.fn();
const mockAddCentre = jest.fn();
const mockLookup = jest.fn();
const mockReplace = jest.fn();

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/lib/clientConfig', () => ({ getClientConfig: () => ({ appDomain: 'yourapp.in' }) }));
jest.mock('expo-router', () => ({ router: { replace: (to: unknown) => mockReplace(to) } }));
jest.mock('@/services/policiesApi', () => ({
  getMyTeaching: () => mockGetTeaching(),
  setMyTeaching: (ids: string[]) => mockSetTeaching(ids),
}));
jest.mock('@/services/setupApi', () => ({
  listSubjects: () =>
    Promise.resolve([
      { id: 's-math', branchId: 'b1', name: 'Maths', isActive: true },
      { id: 's-sci', branchId: 'b1', name: 'Science', isActive: true },
    ]),
}));
jest.mock('@/features/shell/queries', () => ({
  useBranches: () => ({ data: [{ id: 'b1', name: 'Pune' }], isPending: false }),
}));
jest.mock('@/services/centreApi', () => ({ lookupCentre: (code: string) => mockLookup(code) }));
jest.mock('@/features/shell/StandaloneScreen', () => ({
  StandaloneScreen: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: {
      status: 'signedIn',
      user: { userId: 'u-me', profile: { role: 'teacher', fullName: 'Ravi Joshi' } },
    },
    otherAccounts: [
      {
        userId: 'u-other',
        username: 'ravi',
        fullName: 'Ravi Joshi',
        role: 'teacher',
        centre: {
          code: 'bright',
          name: 'Bright Classes',
          brandPrimary: null,
          brandAccent: null,
          status: 'active',
        },
      },
      { userId: 'u-child', username: 'PUN1', fullName: 'Child', role: 'student' },
    ],
    refresh: () => mockRefresh(),
    switchAccount: (id: string) => mockSwitch(id),
    addCentreAccount: (...args: unknown[]) => mockAddCentre(...args),
  }),
}));
jest.mock('@/stores/centre', () => {
  const centre = {
    code: 'sunrise',
    name: 'Sunrise Tuition',
    brandPrimary: null,
    brandAccent: null,
    status: 'active',
  };
  const useCentre = (pick: (s: { centre: typeof centre }) => unknown) => pick({ centre });
  useCentre.getState = () => ({ centre });
  return { useCentre };
});

async function wrap(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  return await render(
    <QueryClientProvider client={client}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => jest.clearAllMocks());

describe('staff levels', () => {
  it('names a preset and calls anything else custom', () => {
    expect(presetOf(presetLevels('accountant'))).toBe('accountant');
    const changed = { ...presetLevels('frontDesk'), teacher_pay: 3 as const };
    expect(presetOf(changed)).toBe('custom');
    expect(presetOf(noLevels())).toBe('custom');
  });

  it('turns old switches into Full and back', () => {
    const levels = levelsFromSwitches(['academics']);
    expect(levels.attendance).toBe(3);
    expect(levels.fees_record).toBe(0);
    expect(legacySwitches(levels)).toContain('academics');
  });
});

describe('I teach too', () => {
  it('saves the ticked subjects and refreshes the session', async () => {
    mockGetTeaching.mockResolvedValue({ teaching: false, subjectIds: [] });
    mockSetTeaching.mockResolvedValue({ teaching: true, subjectIds: ['s-math'] });
    await wrap(<MyTeachingCard />);
    await fireEvent.press(await screen.findByText('Maths'));
    await fireEvent.press(screen.getByText('Save subjects'));
    await waitFor(() => expect(mockSetTeaching).toHaveBeenCalledWith(['s-math']));
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
  });
});

describe('Choose centre', () => {
  it('lists staff logins at other centres and opens one', async () => {
    mockSwitch.mockResolvedValue({ profile: { role: 'teacher' } });
    await wrap(<ChooseCentreScreen />);
    expect(screen.getByText('Sunrise Tuition')).toBeTruthy();
    expect(screen.queryByText('Child')).toBeNull();
    await fireEvent.press(screen.getByText('Bright Classes'));
    await waitFor(() => expect(mockSwitch).toHaveBeenCalledWith('u-other'));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/teacher'));
  });

  it('finds another centre and signs in there', async () => {
    const found = {
      code: 'star',
      name: 'Star Academy',
      brandPrimary: null,
      brandAccent: null,
      status: 'active',
    };
    mockLookup.mockResolvedValue(found);
    mockAddCentre.mockResolvedValue({ profile: { role: 'teacher' } });
    await wrap(<ChooseCentreScreen />);
    await fireEvent.changeText(screen.getByLabelText('Centre code or web address'), 'star');
    await fireEvent.press(screen.getByText('Continue'));
    expect(await screen.findByText(/Sign in to Star Academy/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Username'), 'ravi.j');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'secret-pass');
    await fireEvent.press(screen.getByText('Sign in'));
    await waitFor(() => expect(mockAddCentre).toHaveBeenCalledWith(found, 'ravi.j', 'secret-pass'));
  });
});
