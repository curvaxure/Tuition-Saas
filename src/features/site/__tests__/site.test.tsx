import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';

import { DemoScreen, ContactScreen } from '../DemoContactScreens';
import { LandingScreen } from '../LandingScreen';
import { LegalScreen } from '../LegalScreen';
import { splitReach } from '../leadSchema';
import { PricingScreen } from '../PricingScreen';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockSubmit = jest.fn();
const mockPlans = jest.fn();

jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react') as typeof import('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text: RNText } = require('react-native') as typeof import('react-native');
  return {
    router: {
      push: (...args: unknown[]) => mockPush(...args),
      replace: (...args: unknown[]) => mockReplace(...args),
      back: jest.fn(),
      canGoBack: () => true,
    },
    Link: ({
      href,
      asChild,
      children,
    }: {
      href: string;
      asChild?: boolean;
      children: ReactNode;
    }) =>
      asChild && React.isValidElement(children)
        ? React.cloneElement(children as ReactElement<{ onPress: () => void }>, {
            onPress: () => mockPush(href),
          })
        : React.createElement(
            RNText,
            { accessibilityRole: 'link', onPress: () => mockPush(href) },
            children,
          ),
  };
});
jest.mock('@/lib/clientConfig', () => ({ getClientConfig: () => ({ appDomain: 'yourapp.in' }) }));
jest.mock('@/services/siteApi', () => ({
  submitSiteLead: (...args: unknown[]) => mockSubmit(...args),
  getPublicPlans: () => mockPlans(),
}));

function wrap(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  mockPush.mockReset();
  mockReplace.mockReset();
  mockSubmit.mockReset();
  mockPlans.mockReset();
  mockPlans.mockResolvedValue([]);
});

describe('Landing page', () => {
  it('speaks to tuitions only and links to sign up and the demo', async () => {
    await wrap(<LandingScreen />);
    expect(screen.getByText('Run your classes from one simple app')).toBeTruthy();
    expect(screen.getByText('Coaching chains')).toBeTruthy();
    expect(screen.queryByText(/schools/i)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Start 14-day free trial' }));
    expect(mockPush).toHaveBeenCalledWith('/signup');
    await fireEvent.press(screen.getAllByRole('button', { name: 'Book a demo' })[0]!);
    expect(mockPush).toHaveBeenCalledWith('/demo');
  });

  it('opens a question to show its answer', async () => {
    await wrap(<LandingScreen />);
    expect(screen.queryByText(/No. You only add a payment method/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Do I need a card to start?' }));
    expect(screen.getByText(/No. You only add a payment method/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Do I need a card to start?' })).toBeExpanded();
  });

  it('has the header and footer links', async () => {
    await wrap(<LandingScreen />);
    await fireEvent.press(screen.getAllByRole('link', { name: 'Pricing' })[0]!);
    expect(mockPush).toHaveBeenCalledWith('/pricing');
    await fireEvent.press(screen.getByRole('link', { name: 'Refund policy' }));
    expect(mockPush).toHaveBeenCalledWith('/refund');
  });
});

describe('Pricing', () => {
  it('switches between monthly and yearly prices', async () => {
    await wrap(<PricingScreen />);
    expect(screen.getAllByText('per student a month')).toHaveLength(3);
    // No prices yet: no saving is named.
    expect(screen.queryByText(/save/i)).toBeNull();
    expect(screen.getByText('Prices exclude 18% GST.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Yearly' }));
    expect(screen.getAllByText('per student a year')).toHaveLength(3);
    expect(
      screen.getAllByText('Billed once a year for your active students, plus GST'),
    ).toHaveLength(3);
  });

  it('shows four plans, Enterprise without a price', async () => {
    await wrap(<PricingScreen />);
    for (const name of ['Solo', 'Institute', 'Pro', 'Enterprise']) {
      expect(screen.getAllByText(name).length).toBeGreaterThan(0);
    }
    expect(screen.getByText('Talk to us')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Talk to sales' }));
    expect(mockPush).toHaveBeenCalledWith('/demo');
    expect(screen.getByText('Most popular')).toBeTruthy();
  });

  it('uses the plan list from billing where it has names, prices and limits', async () => {
    const plan = (code: string, extra: object) => ({
      code,
      name: '',
      audience: '',
      monthly_price_paise: null,
      yearly_price_paise: null,
      student_limit: null,
      branch_limit: null,
      staff_limit: null,
      storage_gb: null,
      is_custom: false,
      ...extra,
    });
    mockPlans.mockResolvedValue([
      plan('starter', {
        name: 'Solo',
        monthly_price_paise: 49900,
        yearly_price_paise: 499000,
        student_limit: 60,
        branch_limit: 1,
        staff_limit: 3,
        storage_gb: 5,
      }),
      plan('growth', { name: 'Coaching', student_limit: 300, branch_limit: 3, staff_limit: 15 }),
    ]);
    await wrap(<PricingScreen />);
    expect(await screen.findByText('₹499')).toBeTruthy();
    expect(screen.getByText('Up to 60 students')).toBeTruthy();
    expect(screen.getByText('1 branch · 3 staff logins')).toBeTruthy();
    expect(screen.getAllByText('Coaching').length).toBeGreaterThan(0);
    expect(screen.getByText('Up to 3 branches · 15 staff logins')).toBeTruthy();
    // Plans the list doesn't have keep the placeholder copy.
    expect(screen.getByText('Any number of students')).toBeTruthy();
    expect(screen.getAllByText('[YOUR PRICE]')).toHaveLength(2);
    // ₹499 a month against ₹4,990 a year saves 17%.
    expect(
      screen.getByText('Yearly saves 17% compared with paying monthly. Prices exclude 18% GST.'),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Yearly, save 17%' }));
    expect(screen.getByText('₹4,990')).toBeTruthy();
  });
});

describe('Book a demo', () => {
  it('checks the form, sends the lead and thanks', async () => {
    mockSubmit.mockResolvedValue(undefined);
    await wrap(<DemoScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Book my demo' }));
    expect(await screen.findByText('Enter your name.')).toBeTruthy();
    expect(screen.getByText('Enter a phone number.')).toBeTruthy();
    expect(mockSubmit).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Your name'), 'Ravi Kumar');
    await fireEvent.changeText(screen.getByLabelText('Phone number'), '+91 98765 43210');
    await fireEvent.press(screen.getByRole('button', { name: 'Solo tutor' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Evening' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Book my demo' }));
    await waitFor(() =>
      expect(mockSubmit).toHaveBeenCalledWith({
        kind: 'demo',
        name: 'Ravi Kumar',
        phone: '+91 98765 43210',
        centreName: undefined,
        centreKind: 'solo',
        size: 'up_to_300',
        bestTime: 'evening',
        website: '',
      }),
    );
    expect(await screen.findByText('Thanks, your request is in')).toBeTruthy();
    expect(
      screen.getByText('We will call you in the evening to fix a time for your demo.'),
    ).toBeTruthy();
  });
});

describe('Contact', () => {
  it('takes a phone or an email', async () => {
    expect(splitReach(' A@Example.com ')).toEqual({ email: 'a@example.com' });
    expect(splitReach('98765 43210')).toEqual({ phone: '98765 43210' });

    mockSubmit.mockResolvedValue(undefined);
    await wrap(<ContactScreen />);
    await fireEvent.changeText(screen.getByLabelText('Your name'), 'Asha');
    await fireEvent.changeText(screen.getByLabelText('Phone or email'), 'not an address');
    await fireEvent.changeText(screen.getByLabelText('Message'), 'Price for 200 students?');
    await fireEvent.press(screen.getByRole('button', { name: 'Send message' }));
    expect(await screen.findByText('Enter a phone number or an email address.')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Phone or email'), 'asha@example.com');
    await fireEvent.press(screen.getByRole('button', { name: 'Moving my data' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Send message' }));
    await waitFor(() =>
      expect(mockSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: 'contact',
          email: 'asha@example.com',
          topic: 'moving_data',
          message: 'Price for 200 students?',
        }),
      ),
    );
    expect(await screen.findByText('Message sent')).toBeTruthy();
  });
});

describe('Legal', () => {
  it('shows the picked policy and switches by address', async () => {
    await wrap(<LegalScreen tab="privacy" />);
    expect(screen.getByText('Children’s data')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Privacy policy' })).toBeSelected();
    await fireEvent.press(screen.getByRole('tab', { name: 'Refund policy' }));
    expect(mockReplace).toHaveBeenCalledWith('/refund');
  });
});
