import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { AppError } from '@/lib/errors';

import { SignupScreen, trialEndLabel } from '../SignupScreen';

const mockReplace = jest.fn();
const mockStart = jest.fn();
const mockSend = jest.fn();
const mockVerify = jest.fn();
const mockSuggest = jest.fn();
const mockSkip = jest.fn();
const mockCreate = jest.fn();
const mockRefresh = jest.fn();

jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react') as typeof import('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native') as typeof import('react-native');
  return {
    router: {
      replace: (...args: unknown[]) => mockReplace(...args),
      back: jest.fn(),
      canGoBack: () => false,
    },
    Link: ({ children }: { children: ReactNode }) => React.createElement(Text, null, children),
  };
});
jest.mock('@/lib/clientConfig', () => ({ getClientConfig: () => ({ appDomain: 'yourapp.in' }) }));
jest.mock('@/services/signupApi', () => ({
  startSignup: (...a: unknown[]) => mockStart(...a),
  sendSignupCode: (...a: unknown[]) => mockSend(...a),
  verifySignupCode: (...a: unknown[]) => mockVerify(...a),
  suggestCentreCode: (...a: unknown[]) => mockSuggest(...a),
  skipOnboarding: (...a: unknown[]) => mockSkip(...a),
}));
jest.mock('@/services/centreApi', () => ({ createCentre: (...a: unknown[]) => mockCreate(...a) }));
jest.mock('../../auth/SessionProvider', () => ({
  useSession: () => ({ refresh: mockRefresh }),
}));

async function toStep3() {
  mockStart.mockResolvedValue(undefined);
  mockVerify.mockResolvedValue(undefined);
  await render(<SignupScreen />);
  await fireEvent.changeText(screen.getByLabelText('Email'), ' Asha@Example.com ');
  await fireEvent.press(screen.getByRole('button', { name: 'Send code' }));
  expect(await screen.findByText('Enter the code')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('6-digit code'), '12 34 56');
  await fireEvent.press(screen.getByRole('button', { name: 'Verify' }));
  expect(await screen.findByText('About your institute')).toBeTruthy();
}

describe('Sign up', () => {
  beforeEach(() => jest.clearAllMocks());

  it('works out the trial end date', () => {
    expect(trialEndLabel('2026-12-19')).toBe('Sat, 2 Jan 2027');
  });

  it('asks for a real email first and says why an email is refused', async () => {
    await render(<SignupScreen />);
    expect(screen.getByText('Start your 14-day free trial')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Email'), 'asha');
    await fireEvent.press(screen.getByRole('button', { name: 'Send code' }));
    expect(screen.getByText('Enter your email address, like you@example.com.')).toBeTruthy();
    expect(mockStart).not.toHaveBeenCalled();

    mockStart.mockRejectedValueOnce(new AppError('email_in_use'));
    await fireEvent.changeText(screen.getByLabelText('Email'), 'asha@example.com');
    await fireEvent.press(screen.getByRole('button', { name: 'Send code' }));
    expect(
      await screen.findByText('This email already has an account. Sign in instead.'),
    ).toBeTruthy();
  });

  it('checks the code length and the code', async () => {
    mockStart.mockResolvedValue(undefined);
    await render(<SignupScreen />);
    await fireEvent.changeText(screen.getByLabelText('Email'), 'asha@example.com');
    await fireEvent.press(screen.getByRole('button', { name: 'Send code' }));
    expect(await screen.findByText('We sent a 6-digit code to asha@example.com.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('6-digit code'), '123');
    await fireEvent.press(screen.getByRole('button', { name: 'Verify' }));
    expect(screen.getByText('Enter all 6 digits.')).toBeTruthy();

    mockVerify.mockRejectedValueOnce(new AppError('code_invalid'));
    await fireEvent.changeText(screen.getByLabelText('6-digit code'), '123456');
    await fireEvent.press(screen.getByRole('button', { name: 'Verify' }));
    expect(await screen.findByText(/That code is wrong or has expired/)).toBeTruthy();
    expect(mockVerify).toHaveBeenCalledWith('asha@example.com', '123456');
  });

  it('makes the centre with a web address from its name', async () => {
    await toStep3();
    expect(mockStart).toHaveBeenCalledWith('asha@example.com');
    expect(mockVerify).toHaveBeenCalledWith('asha@example.com', '123456');

    await fireEvent.press(screen.getByRole('button', { name: 'Create my institute' }));
    expect(screen.getByText('Enter your name.')).toBeTruthy();
    expect(screen.getByText("Enter your institute's name.")).toBeTruthy();

    mockSuggest.mockResolvedValue('ashaclasses');
    mockCreate.mockResolvedValue({ centre_id: 'c1', code: 'ashaclasses' });
    mockRefresh.mockResolvedValue(undefined);
    await fireEvent.changeText(screen.getByLabelText('Your name'), 'Asha Patil');
    await fireEvent.changeText(screen.getByLabelText('Institute name'), 'Asha Classes');
    await fireEvent.press(screen.getByRole('button', { name: 'Solo tutor' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Under 50' }));
    await fireEvent.changeText(screen.getByLabelText('City'), 'Pune');
    await fireEvent.press(screen.getByRole('button', { name: 'Create my institute' }));

    expect(await screen.findByText('Your free trial has started')).toBeTruthy();
    expect(mockSuggest).toHaveBeenCalledWith('Asha Classes');
    expect(mockCreate).toHaveBeenCalledWith({
      code: 'ashaclasses',
      name: 'Asha Classes',
      kind: 'solo',
      owner_name: 'Asha Patil',
      city: 'Pune',
      students: 'up_to_50',
    });
    expect(mockRefresh).toHaveBeenCalled();
    expect(screen.getByText('ashaclasses.yourapp.in')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Set up my institute' }));
    expect(mockReplace).toHaveBeenCalledWith('/');
  });

  it('skips the wizard from the done screen', async () => {
    await toStep3();
    mockSuggest.mockResolvedValue('asha');
    mockCreate.mockResolvedValue({ centre_id: 'c1', code: 'asha' });
    mockSkip.mockResolvedValue(undefined);
    await fireEvent.changeText(screen.getByLabelText('Your name'), 'Asha');
    await fireEvent.changeText(screen.getByLabelText('Institute name'), 'Asha');
    await fireEvent.press(screen.getByRole('button', { name: 'Create my institute' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Skip for now' }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/'));
    expect(mockSkip).toHaveBeenCalled();
  });
});
