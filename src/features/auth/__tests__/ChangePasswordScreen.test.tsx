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

  it('needs a small letter, a capital letter, a digit and a symbol', async () => {
    await renderScreen();
    const needs = 'Use a small letter, a capital letter, a digit and a symbol.';
    // Ticks length, a letter and a digit, as the old rules did, but Auth also wants a capital and a symbol.
    await fillAndSave('qatemp2026x9', 'qatemp2026x9');
    expect(await screen.findByText(needs)).toBeTruthy();
    await fillAndSave('QaTemp2026x9', 'QaTemp2026x9');
    expect(await screen.findByText(needs)).toBeTruthy();
    await fillAndSave('QaTemp!!x!', 'QaTemp!!x!');
    expect(await screen.findByText(needs)).toBeTruthy();
    expect(mockChangePassword).not.toHaveBeenCalled();
  });

  it('ticks each rule as the password meets it', async () => {
    await renderScreen();
    for (const rule of [
      'At least 8 characters',
      'A small letter (a–z)',
      'A capital letter (A–Z)',
      'A digit (0–9)',
      'A symbol, like ! @ # or $',
    ]) {
      expect(screen.getByLabelText(`${rule}: not yet`)).toBeTruthy();
    }

    await fireEvent.changeText(screen.getByLabelText('New password'), 'abc1');
    expect(screen.getByLabelText('At least 8 characters: not yet')).toBeTruthy();
    expect(screen.getByLabelText('A small letter (a–z): done')).toBeTruthy();
    expect(screen.getByLabelText('A capital letter (A–Z): not yet')).toBeTruthy();
    expect(screen.getByLabelText('A digit (0–9): done')).toBeTruthy();
    expect(screen.getByLabelText('A symbol, like ! @ # or $: not yet')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('New password'), 'Abcd123#');
    expect(screen.getByLabelText('At least 8 characters: done')).toBeTruthy();
    expect(screen.getByLabelText('A capital letter (A–Z): done')).toBeTruthy();
    expect(screen.getByLabelText('A symbol, like ! @ # or $: done')).toBeTruthy();
  });

  it('names what Auth found missing', async () => {
    mockChangePassword.mockRejectedValue(new AppError('weak_password_characters'));
    await renderScreen();
    await fillAndSave('A new secret 7!', 'A new secret 7!');
    expect(
      await screen.findByText(
        'Use a small letter, a capital letter, a digit and a symbol (like ! or #).',
      ),
    ).toBeTruthy();
  });

  it('needs both passwords to match', async () => {
    await renderScreen();
    await fillAndSave('Long enough 1!', 'Long enough 2!');
    expect(await screen.findByText("The two passwords don't match.")).toBeTruthy();
    expect(mockChangePassword).not.toHaveBeenCalled();
  });

  it('saves the password, then reloads the session to move past the gate', async () => {
    await renderScreen();
    await fillAndSave('A new secret 7!', 'A new secret 7!');
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
    expect(mockChangePassword).toHaveBeenCalledWith('A new secret 7!');
  });

  it('explains a reused password', async () => {
    mockChangePassword.mockRejectedValue(new AppError('same_password'));
    await renderScreen();
    await fillAndSave('The old one 1!', 'The old one 1!');
    expect(
      await screen.findByText('Choose a password different from your current one.'),
    ).toBeTruthy();
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it('signs out when the session has ended', async () => {
    mockChangePassword.mockRejectedValue(new AppError('session_expired'));
    await renderScreen();
    await fillAndSave('A new secret 7!', 'A new secret 7!');
    await waitFor(() => expect(mockSignOut).toHaveBeenCalled());
  });
});
