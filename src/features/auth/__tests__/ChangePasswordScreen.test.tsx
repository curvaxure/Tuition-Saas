import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ToastProvider } from '@/components/ui';
import { AppError } from '@/lib/errors';

import { ChangePasswordScreen } from '../ChangePasswordScreen';

const mockRefresh = jest.fn();
const mockSignOut = jest.fn();
const mockChangePassword = jest.fn();

jest.mock('../SessionProvider', () => ({
  useSession: () => ({ refresh: mockRefresh, signOut: mockSignOut }),
}));
jest.mock('@/services/authService', () => ({
  changePassword: (password: string) => mockChangePassword(password),
}));

async function fillAndSave(password: string, again: string) {
  await fireEvent.changeText(screen.getByLabelText('New password'), password);
  await fireEvent.changeText(screen.getByLabelText('Type the new password again'), again);
  await fireEvent.press(screen.getByRole('button', { name: 'Save password' }));
}

describe('ChangePasswordScreen', () => {
  beforeEach(() => {
    mockRefresh.mockReset().mockResolvedValue(undefined);
    mockSignOut.mockReset().mockResolvedValue(undefined);
    mockChangePassword.mockReset().mockResolvedValue(undefined);
  });

  const renderScreen = () =>
    render(
      <ToastProvider>
        <ChangePasswordScreen />
      </ToastProvider>,
    );

  it('needs at least 8 characters', async () => {
    await renderScreen();
    await fillAndSave('short', 'short');
    expect(await screen.findByText('Use at least 8 characters.')).toBeTruthy();
    expect(mockChangePassword).not.toHaveBeenCalled();
  });

  it('needs letters and numbers', async () => {
    await renderScreen();
    await fillAndSave('lettersonly', 'lettersonly');
    expect(await screen.findByText('Use both letters and numbers.')).toBeTruthy();
    await fillAndSave('12345678', '12345678');
    expect(await screen.findByText('Use both letters and numbers.')).toBeTruthy();
    expect(mockChangePassword).not.toHaveBeenCalled();
  });

  it('ticks each rule as the password meets it', async () => {
    await renderScreen();
    expect(screen.getByLabelText('At least 8 characters: not yet')).toBeTruthy();
    expect(screen.getByLabelText('Contains a letter: not yet')).toBeTruthy();
    expect(screen.getByLabelText('Contains a digit: not yet')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('New password'), 'abc1');
    expect(screen.getByLabelText('At least 8 characters: not yet')).toBeTruthy();
    expect(screen.getByLabelText('Contains a letter: done')).toBeTruthy();
    expect(screen.getByLabelText('Contains a digit: done')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('New password'), 'abcd1234');
    expect(screen.getByLabelText('At least 8 characters: done')).toBeTruthy();
  });

  it('needs both passwords to match', async () => {
    await renderScreen();
    await fillAndSave('long enough 1', 'long enough 2');
    expect(await screen.findByText("The two passwords don't match.")).toBeTruthy();
    expect(mockChangePassword).not.toHaveBeenCalled();
  });

  it('saves the password, then reloads the session to move past the gate', async () => {
    await renderScreen();
    await fillAndSave('a new secret 7', 'a new secret 7');
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
    expect(mockChangePassword).toHaveBeenCalledWith('a new secret 7');
  });

  it('explains a reused password', async () => {
    mockChangePassword.mockRejectedValue(new AppError('same_password'));
    await renderScreen();
    await fillAndSave('the old one 1', 'the old one 1');
    expect(
      await screen.findByText('Choose a password different from your current one.'),
    ).toBeTruthy();
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it('signs out when the session has ended', async () => {
    mockChangePassword.mockRejectedValue(new AppError('session_expired'));
    await renderScreen();
    await fillAndSave('a new secret 7', 'a new secret 7');
    await waitFor(() => expect(mockSignOut).toHaveBeenCalled());
  });
});
