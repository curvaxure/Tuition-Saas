import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { AppError } from '@/lib/errors';
import { useCentre } from '@/stores/centre';

import { SignInScreen } from '../SignInScreen';

const mockSignIn = jest.fn();

jest.mock('@/lib/clientConfig', () => ({ getClientConfig: () => ({ appDomain: 'yourapp.in' }) }));
jest.mock('@/services/centreApi', () => ({ lookupCentre: jest.fn() }));
jest.mock('../SessionProvider', () => ({
  useSession: () => ({ state: { status: 'signedOut' }, signIn: mockSignIn }),
}));

async function fillAndSubmit(username: string, password: string) {
  await fireEvent.changeText(screen.getByLabelText('Username'), username);
  await fireEvent.changeText(screen.getByLabelText('Password'), password);
  await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
}

const DEMO = {
  code: 'demo',
  name: 'Demo Tuition',
  brandPrimary: null,
  brandAccent: null,
  status: 'active',
};

describe('SignInScreen', () => {
  beforeEach(() => {
    mockSignIn.mockReset();
    useCentre.getState().setCentre(DEMO);
  });

  it("shows the centre's name and no sign-up link", async () => {
    await render(<SignInScreen />);
    expect(screen.queryByText(/sign up/i)).toBeNull();
    expect(screen.getByRole('header')).toBeTruthy();
    expect(screen.getByText('Demo Tuition')).toBeTruthy();
  });

  it('asks for the centre first on a new device', async () => {
    useCentre.getState().clearCentre();
    await render(<SignInScreen />);
    expect(screen.getByText('Find your centre')).toBeTruthy();
    expect(screen.queryByLabelText('Password')).toBeNull();
  });

  it('lets a Centre head sign in with their email without a centre', async () => {
    useCentre.getState().clearCentre();
    mockSignIn.mockResolvedValueOnce(undefined);
    await render(<SignInScreen />);
    await fireEvent.press(screen.getByText('Centre head? Sign in with your email'));
    await fireEvent.changeText(screen.getByLabelText('Email'), 'Asha@Example.com');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'secret');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(mockSignIn).toHaveBeenCalledWith('asha@example.com', 'secret'));
  });

  it('asks for both fields before calling the server', async () => {
    await render(<SignInScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Enter your username.')).toBeTruthy();
    expect(screen.getByText('Enter your password.')).toBeTruthy();
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it('rejects a username with spaces', async () => {
    await render(<SignInScreen />);
    await fillAndSubmit('pun 0001', 'secret');
    expect(
      await screen.findByText('Check your username: letters, numbers, dots or dashes, no spaces.'),
    ).toBeTruthy();
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it('signs in with the normalised username', async () => {
    mockSignIn.mockResolvedValue(undefined);
    await render(<SignInScreen />);
    await fillAndSubmit(' PUN0001 ', 'secret');
    await waitFor(() => expect(mockSignIn).toHaveBeenCalledWith('pun0001', 'secret'));
  });

  it('shows a friendly message for wrong credentials', async () => {
    mockSignIn.mockRejectedValue(new AppError('invalid_credentials'));
    await render(<SignInScreen />);
    await fillAndSubmit('pun0001', 'wrong');
    expect(await screen.findByText('Wrong username or password.')).toBeTruthy();
  });
});
