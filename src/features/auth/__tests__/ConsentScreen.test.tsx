import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { AppError } from '@/lib/errors';

import { ConsentScreen } from '../ConsentScreen';

const mockRefresh = jest.fn();
const mockGiveConsent = jest.fn();
const mockRefetch = jest.fn();

jest.mock('../SessionProvider', () => ({
  useSession: () => ({ refresh: mockRefresh, signOut: jest.fn() }),
}));
jest.mock('../queries', () => ({
  useCurrentPolicy: () => ({
    data: {
      id: 'policy-1',
      version: 1,
      title: 'How {centre} uses your child’s data',
      sections: [
        { heading: 'What we collect', body: 'Names and marks.' },
        { heading: 'Your choices', body: 'Ask {centre} to delete.' },
      ],
      publishedAt: '2026-12-09T10:00:00Z',
    },
    isError: false,
    refetch: mockRefetch,
  }),
}));
jest.mock('@/services/api', () => ({
  ...jest.requireActual<typeof import('@/services/api')>('@/services/api'),
  giveConsent: (input: unknown) => mockGiveConsent(input),
}));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('expo-constants', () => ({ expoConfig: { name: 'Demo Tuition' } }));

describe('ConsentScreen', () => {
  beforeEach(() => {
    mockRefresh.mockReset().mockResolvedValue(undefined);
    mockGiveConsent.mockReset().mockResolvedValue(undefined);
    mockRefetch.mockReset();
  });

  it('shows the policy with the version, first section open', async () => {
    await render(<ConsentScreen />);
    expect(screen.getByText('How Demo Tuition uses your child’s data')).toBeTruthy();
    expect(screen.getByText('Version 1 · 9 Dec 2026')).toBeTruthy();
    expect(screen.getByText('Names and marks.')).toBeTruthy();
    expect(screen.queryByText('Ask Demo Tuition to delete.')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Your choices' }));
    expect(screen.getByText('Ask Demo Tuition to delete.')).toBeTruthy();
  });

  it('cannot be passed without name, relation and agreement', async () => {
    await render(<ConsentScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'I agree' }));
    expect(await screen.findByText("Enter the parent's or guardian's full name.")).toBeTruthy();
    expect(screen.getByText('Choose the relation.')).toBeTruthy();
    expect(screen.getByText('Tick the box to agree.')).toBeTruthy();
    expect(mockGiveConsent).not.toHaveBeenCalled();
  });

  it('records consent and moves on', async () => {
    await render(<ConsentScreen />);
    await fireEvent.changeText(screen.getByLabelText('Parent / guardian name'), '  Meera Shah ');
    await fireEvent.press(screen.getByRole('radio', { name: 'Mother' }));
    await fireEvent.press(
      screen.getByRole('checkbox', { name: 'I am the parent or guardian and I agree' }),
    );
    await fireEvent.press(screen.getByRole('button', { name: 'I agree' }));
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
    expect(mockGiveConsent).toHaveBeenCalledWith({
      policyVersionId: 'policy-1',
      givenByName: 'Meera Shah',
      relation: 'mother',
      device: expect.any(String),
    });
  });

  it('reloads the policy if it changed meanwhile', async () => {
    mockGiveConsent.mockRejectedValue(new AppError('validation'));
    await render(<ConsentScreen />);
    await fireEvent.changeText(screen.getByLabelText('Parent / guardian name'), 'Meera Shah');
    await fireEvent.press(screen.getByRole('radio', { name: 'Father' }));
    await fireEvent.press(
      screen.getByRole('checkbox', { name: 'I am the parent or guardian and I agree' }),
    );
    await fireEvent.press(screen.getByRole('button', { name: 'I agree' }));
    expect(
      await screen.findByText('Some details are not valid. Check them and try again.'),
    ).toBeTruthy();
    expect(mockRefetch).toHaveBeenCalled();
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});
