import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import type { ReactElement } from 'react';
import { Linking } from 'react-native';

import { ToastProvider } from '@/components/ui';
import type { Billing, CentreStateInfo, Invoice, MyPlan, Plan, Quote } from '@/services/billingApi';

import { BillingScreen } from '../BillingScreen';
import { ChangePlanScreen } from '../ChangePlanScreen';
import { LockedFeature, PausedScreen } from '../PlanStates';

let mockBreakpoint: 'phone' | 'desktop' = 'phone';
let mockRole = 'super_admin';
const mockCancel = jest.fn().mockResolvedValue({ cancel_at: '2027-01-18T18:30:00Z' });
const mockQuote = jest.fn<Promise<Quote>, [string, string]>();
const mockBilling = jest.fn<Promise<Billing>, []>();
const mockCentreState = jest.fn<Promise<CentreStateInfo | null>, []>();
let mockShowsWebsite = false;

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
}));
jest.mock('@/lib/useBreakpoint', () => ({ useBreakpoint: () => mockBreakpoint }));
jest.mock('@/features/site/showLanding', () => ({ showsWebsite: () => mockShowsWebsite }));
jest.mock('@/lib/clientConfig', () => ({ getClientConfig: () => ({ appDomain: 'tuition.test' }) }));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: { status: 'signedIn', user: { profile: { id: 'u1', role: mockRole } } },
    signOut: jest.fn(),
    refresh: jest.fn(),
  }),
}));

const billing = (over: Partial<Billing> = {}): Billing => ({
  centre: { name: 'Demo Tuition', code: 'demo', kind: 'institute' },
  plan: {
    code: 'growth',
    name: 'Institute',
    is_internal: false,
    is_custom: false,
    monthly_price_paise: null,
    yearly_price_paise: null,
  },
  state: 'active',
  cycle: 'monthly',
  trial_ends_at: null,
  current_period_end: '2027-01-18T18:30:00Z',
  cancel_at: null,
  pending_plan: null,
  pending_cycle: null,
  payment_method: 'UPI autopay · demo@okbank',
  has_subscription: true,
  billing: {
    name: 'Demo Tuition Classes',
    address: 'Link Road, Mumbai',
    state: 'Maharashtra',
    gstin: '27AAAAA0000A1Z5',
  },
  limits: { students: 300, branches: 3, staff: 15, storage_gb: 50 },
  usage: { students: 142, branches: 2, staff: 9, storage_bytes: 12.4 * 1024 ** 3 },
  yearly_saving_pct: null,
  paused_data_days: 60,
  ...over,
});

const invoice: Invoice = {
  id: 'i1',
  number: 'INV-2026-0012',
  issued_on: '2026-12-19',
  period_start: '2026-12-19',
  period_end: '2027-01-18',
  plan_code: 'growth',
  cycle: 'monthly',
  description: 'Institute plan, monthly',
  taxable_paise: 100000,
  cgst_paise: 9000,
  sgst_paise: 9000,
  igst_paise: 0,
  total_paise: 118000,
  status: 'paid',
  paid_via: 'UPI autopay',
  billed_to: {},
  supplier: {},
};

const plan = (
  code: string,
  name: string,
  sort: number,
  students: number | null,
  branches: number | null,
  custom = false,
): Plan => ({
  code,
  name,
  audience: `For ${name}`,
  sort,
  monthly_price_paise: null,
  yearly_price_paise: null,
  student_limit: students,
  branch_limit: branches,
  staff_limit: null,
  storage_gb: null,
  features: [],
  is_custom: custom,
});

const myPlan: MyPlan = {
  plan: 'starter',
  plan_name: 'Solo',
  state: 'active',
  features: ['attendance', 'fees', 'content', 'chat'],
  trial_ends_at: null,
  limits: { students: 50, branches: 1, staff: 2 },
  usage: { students: 10, branches: 1, staff: 1 },
  next_plan: { code: 'growth', name: 'Institute' },
  feature_plans: { exams: 'Institute' },
};

jest.mock('@/services/billingApi', () => ({
  getBilling: () => mockBilling(),
  listInvoices: () => Promise.resolve([invoice]),
  listPlans: () =>
    Promise.resolve([
      plan('starter', 'Solo', 1, 50, 1),
      plan('growth', 'Institute', 2, 300, 3),
      plan('pro', 'Pro', 3, 1000, null),
      plan('enterprise', 'Enterprise', 4, null, null, true),
    ]),
  getQuote: (code: string, cycle: string) => mockQuote(code, cycle),
  cancelPlan: () => mockCancel(),
  keepPlan: () => Promise.resolve({ payment_url: null }),
  getMyPlan: () => Promise.resolve(myPlan),
  getMyCentreState: () => mockCentreState(),
}));

const centreState = (over: Partial<CentreStateInfo> = {}): CentreStateInfo => ({
  centre_id: 'c1',
  code: 'demo',
  name: 'Demo Tuition Classes',
  state: 'paused',
  trial_ends_at: '2027-01-02T00:00:00Z',
  cancel_at: null,
  paused_reason: 'trial_ended',
  data_kept_until: '2027-02-03T00:00:00Z',
  ...over,
});

const quote = (over: Partial<Quote> = {}): Quote => ({
  kind: 'upgrade',
  fits: true,
  students: 142,
  branches: 2,
  staff: 9,
  plan: { code: 'pro', name: 'Pro', student_limit: 1000, branch_limit: null, staff_limit: null },
  price_paise: null,
  renews_on: '2027-01-18T18:30:00Z',
  can_buy: false,
  ...over,
});

function wrap(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  mockBreakpoint = 'phone';
  mockRole = 'super_admin';
  mockBilling.mockResolvedValue(billing());
  mockQuote.mockResolvedValue(quote());
  mockCentreState.mockResolvedValue(centreState());
  mockShowsWebsite = false;
});

describe('Plan and billing', () => {
  it('shows the plan, usage, payment and invoices on a phone', async () => {
    await wrap(<BillingScreen />);
    expect(await screen.findByText('Institute')).toBeTruthy();
    expect(screen.getByText('Next payment 19 Jan 2027 · UPI autopay · demo@okbank')).toBeTruthy();
    expect(screen.getByText('142 of 300')).toBeTruthy();
    expect(screen.getByText('12.4 of 50 GB')).toBeTruthy();
    expect(screen.getByText('Switch to yearly, save [X]%')).toBeTruthy();
    expect(screen.getByText('INV-2026-0012')).toBeTruthy();
    expect(screen.getByText('27AAAAA0000A1Z5')).toBeTruthy();
  });

  it('cancels at the end of the period after asking', async () => {
    await wrap(<BillingScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Cancel plan' }));
    expect(screen.getByText('Cancel the Institute plan?')).toBeTruthy();
    const buttons = screen.getAllByRole('button', { name: 'Cancel plan' });
    await fireEvent.press(buttons[buttons.length - 1]);
    await waitFor(() => expect(mockCancel).toHaveBeenCalled());
  });

  it('shows the end date and Keep my plan once cancelled (desktop)', async () => {
    mockBreakpoint = 'desktop';
    mockBilling.mockResolvedValue(
      billing({ state: 'cancelled', cancel_at: '2027-01-18T18:30:00Z' }),
    );
    await wrap(<BillingScreen />);
    expect(await screen.findByText('Your plan ends on 19 Jan 2027')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Keep my plan' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cancel plan' })).toBeNull();
    expect(screen.getByText('18% GST incl.')).toBeTruthy();
  });
});

describe('price per student', () => {
  it('shows the price per student and the bill for the active students', async () => {
    mockBilling.mockResolvedValue(
      billing({
        plan: {
          code: 'growth',
          name: 'Institute',
          is_internal: false,
          is_custom: false,
          monthly_price_paise: 4000,
          yearly_price_paise: 40000,
        },
        billed_students: 142,
        next_amount_paise: 568000,
      }),
    );
    await wrap(<BillingScreen />);
    expect(await screen.findByText('₹40 per student a month')).toBeTruthy();
    expect(screen.getByText('₹5,680 a month for your 142 students')).toBeTruthy();
  });

  it('breaks the change total down per student', async () => {
    mockQuote.mockResolvedValue(
      quote({ price_paise: 568000, price_per_student_paise: 4000, billed_students: 142 }),
    );
    await wrap(<ChangePlanScreen />);
    expect(
      await screen.findByText(
        '₹40 per student, for your 142 active students. The bill follows your student count.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('₹5,680 a month from 19 Jan 2027')).toBeTruthy();
  });
});

describe('Change plan', () => {
  it('opens on the next plan up and marks plans that are too small', async () => {
    await wrap(<ChangePlanScreen />);
    expect(await screen.findByText('Change to Pro')).toBeTruthy();
    expect(screen.getByText('Your plan')).toBeTruthy();
    expect(screen.getByText('Too small for you now')).toBeTruthy();
    expect(
      screen.getByText(
        'Upgrade starts today. You pay the difference for the days left in this period.',
      ),
    ).toBeTruthy();
    // Phones buy on the website.
    expect(screen.getByText('Plans are bought on the website')).toBeTruthy();
  });

  it('explains why a smaller plan cannot be picked', async () => {
    mockQuote.mockResolvedValue(
      quote({
        kind: 'downgrade',
        fits: false,
        plan: { code: 'starter', name: 'Solo', student_limit: 50, branch_limit: 1, staff_limit: 2 },
      }),
    );
    await wrap(<ChangePlanScreen />);
    expect(
      await screen.findByText(
        'You have 142 students and 2 branches. Solo allows 50 students and 1 branch. Remove some first, or pick a bigger plan.',
      ),
    ).toBeTruthy();
  });

  it('sends custom plans to a call', async () => {
    mockQuote.mockResolvedValue(
      quote({
        kind: 'custom',
        plan: {
          code: 'enterprise',
          name: 'Enterprise',
          student_limit: null,
          branch_limit: null,
          staff_limit: null,
        },
      }),
    );
    await wrap(<ChangePlanScreen />);
    expect(
      await screen.findByText(
        'Enterprise plans are priced for you. We call you within one working day.',
      ),
    ).toBeTruthy();
  });
});

describe('plan states', () => {
  it('lets the Centre head of a paused centre pick a plan', async () => {
    await wrap(<PausedScreen />);
    expect(await screen.findByText('Your account is paused')).toBeTruthy();
    expect(
      await screen.findByText(
        /^The free trial ended on 2.Jan.2027\..*Your data is safe until 3.Feb.2027\.$/,
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pick a plan and continue' })).toBeTruthy();
  });

  it('says the team paused it, with no plan picker, and Talk to us opens the contact page', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    mockCentreState.mockResolvedValue(centreState({ paused_reason: 'platform' }));
    await wrap(<PausedScreen />);
    expect(
      await screen.findByText(
        /^Your account was paused by our team\. Talk to us to turn it back on\./,
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/free trial/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pick a plan and continue' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Talk to us' }));
    expect(open).toHaveBeenCalledWith('https://tuition.test/contact');
    mockShowsWebsite = true;
    await fireEvent.press(screen.getByRole('button', { name: 'Talk to us' }));
    expect(router.push).toHaveBeenCalledWith('/contact');
  });

  it('gives the date for a cancelled plan and the reason for a failed payment', async () => {
    mockCentreState.mockResolvedValue(
      centreState({ paused_reason: 'cancelled', cancel_at: '2027-01-18T18:30:00Z' }),
    );
    await wrap(<PausedScreen />);
    expect(await screen.findByText(/^Your plan ended on 19.Jan.2027\./)).toBeTruthy();
    mockCentreState.mockResolvedValue(centreState({ paused_reason: 'unpaid' }));
    await wrap(<PausedScreen />);
    expect(await screen.findByText(/^Your plan payment did not go through\./)).toBeTruthy();
  });

  it('never shows blank dates or a reason it could not read', async () => {
    mockCentreState.mockRejectedValue(new Error('gate'));
    await wrap(<PausedScreen />);
    expect(
      await screen.findByText(/^Staff, students and parents can’t sign in right now\./),
    ).toBeTruthy();
    expect(screen.queryByText(/ on \.|until \./)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pick a plan and continue' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Talk to us' })).toBeTruthy();
  });

  it('tells everyone else the centre is not available', async () => {
    mockRole = 'teacher';
    await wrap(<PausedScreen />);
    expect(await screen.findByText('Demo Tuition Classes is not available right now')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pick a plan and continue' })).toBeNull();
  });

  it('locks a feature with an upgrade for the owner and a note for staff', async () => {
    await wrap(<LockedFeature feature="exams" />);
    expect(await screen.findByRole('button', { name: 'Upgrade to Institute' })).toBeTruthy();
    expect(
      screen.getByText(/This is part of the Institute plan and above. You are on Solo./),
    ).toBeTruthy();
    mockRole = 'admin';
    await wrap(<LockedFeature feature="exams" />);
    expect(await screen.findByText('Ask the owner to upgrade')).toBeTruthy();
  });
});
