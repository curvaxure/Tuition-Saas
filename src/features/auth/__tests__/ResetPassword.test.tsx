import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import { ToastProvider } from '@/components/ui';
import { AppError } from '@/lib/errors';

import { ForgotPasswordScreen } from '../ForgotPasswordScreen';
import { ResetPasswordScreen } from '../ResetPasswordScreen';

const mockRequest = jest.fn();
const mockOpen = jest.fn();
const mockChange = jest.fn();
const mockRefresh = jest.fn();

jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), back: jest.fn(), canGoBack: () => false, push: jest.fn() },
}));
jest.mock('../SessionProvider', () => ({
  useSession: () => ({ refresh: mockRefresh, signOut: jest.fn() }),
}));
jest.mock('@/services/authService', () => ({
  requestPasswordReset: (u: string) => mockRequest(u),
  openResetLink: (t: string) => mockOpen(t),
  changePassword: (p: string) => mockChange(p),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockRefresh.mockResolvedValue(undefined);
  mockChange.mockResolvedValue(undefined);
});

const wrap = (ui: React.ReactElement) => render(<ToastProvider>{ui}</ToastProvider>);

describe('ForgotPasswordScreen', () => {
  it('sends the link and gives the same answer whatever happens next', async () => {
    mockRequest.mockResolvedValue(undefined);
    await wrap(<ForgotPasswordScreen />);
    await fireEvent.changeText(screen.getByLabelText('Username'), ' Riya.S ');
    await fireEvent.press(screen.getByRole('button', { name: 'Send link' }));
    expect(await screen.findByText('Check your email')).toBeTruthy();
    expect(mockRequest).toHaveBeenCalledWith('Riya.S');
    await fireEvent.press(screen.getByRole('button', { name: 'Back to sign in' }));
    expect(router.replace).toHaveBeenCalledWith('/sign-in');
  });

  it('checks the username first', async () => {
    await wrap(<ForgotPasswordScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Send link' }));
    expect(await screen.findByText('Enter your username.')).toBeTruthy();
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('says when there were too many requests', async () => {
    mockRequest.mockRejectedValue(new AppError('rate_limited'));
    await wrap(<ForgotPasswordScreen />);
    await fireEvent.changeText(screen.getByLabelText('Username'), 'riya.s');
    await fireEvent.press(screen.getByRole('button', { name: 'Send link' }));
    expect(await screen.findByText(/Too many attempts/)).toBeTruthy();
  });
});

describe('ResetPasswordScreen', () => {
  it('opens the link, then asks for the new password and goes home', async () => {
    mockOpen.mockResolvedValue(undefined);
    await wrap(<ResetPasswordScreen tokenHash="abc" />);
    expect(await screen.findByText(/Choose a new password for your account/)).toBeTruthy();
    expect(mockOpen).toHaveBeenCalledWith('abc');
    await fireEvent.changeText(screen.getByLabelText('New password'), 'NewPass123!');
    await fireEvent.changeText(screen.getByLabelText('Type the new password again'), 'NewPass123!');
    await fireEvent.press(screen.getByRole('button', { name: 'Save password' }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    expect(mockChange).toHaveBeenCalledWith('NewPass123!');
  });

  it('explains an expired or used link', async () => {
    mockOpen.mockRejectedValue(new AppError('session_expired'));
    await wrap(<ResetPasswordScreen tokenHash="old" />);
    expect(await screen.findByText(/expired or was already used/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Ask for a new link' }));
    expect(router.replace).toHaveBeenCalledWith('/forgot-password');
  });

  it('needs a token', async () => {
    await wrap(<ResetPasswordScreen tokenHash={undefined} />);
    expect(screen.getByText(/expired or was already used/)).toBeTruthy();
    expect(mockOpen).not.toHaveBeenCalled();
  });
});
