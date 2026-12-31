import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ToastProvider } from '@/components/ui';
import type { CentreDetail, Coupon, PlatformPlan } from '@/services/platformApi';

import { couponInput, CouponsScreen, discountText } from '../CouponsScreen';
import { compactRupees } from '../format';
import { activityText, InstituteScreen } from '../InstituteScreen';
import { inputOf, numberProblem, PlansScreen, wholeOrNull, draftOf } from '../PlansScreen';
import { SupportScreen } from '../SupportScreen';
import { TeamScreen } from '../TeamScreen';
import { authorRole } from '../TicketsScreen';

let mockRole = 'owner';
const mockScheduleDelete = jest.fn().mockResolvedValue('2027-01-23T00:00:00Z');
const mockSaveCoupon = jest.fn().mockResolvedValue('k2');
const mockStartSupport = jest.fn().mockResolvedValue({ id: 's1', ends_at: '2026-12-24T12:00:00Z' });
let mockCentre: CentreDetail;
const mockAddStaff = jest.fn();

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
}));
jest.mock('@/lib/useBreakpoint', () => ({ useBreakpoint: () => 'desktop' }));
jest.mock('@/lib/clientConfig', () => ({ getClientConfig: () => ({ appDomain: 'tuition.test' }) }));
jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => ({
    state: {
      status: 'signedIn',
      user: { userId: 'p1', profile: { id: 'p1', role: 'platform', platformRole: mockRole } },
    },
    signOut: jest.fn(),
    refresh: jest.fn(),
  }),
}));

const plan = (code: string, name: string, centres = 0): PlatformPlan => ({
  code,
  name,
  audience: `For ${name}`,
  sort: 1,
  monthly_price_paise: null,
  yearly_price_paise: null,
  student_limit: 300,
  branch_limit: 3,
  staff_limit: 15,
  storage_gb: 50,
  features: ['attendance', 'fees'],
  show_on_website: true,
  is_custom: false,
  razorpay_plan_monthly: null,
  razorpay_plan_yearly: null,
  centres,
});

const coupon: Coupon = {
  id: 'k1',
  code: 'LAUNCH20',
  kind: 'percent',
  value: 20,
  plans: [],
  valid_until: null,
  max_uses: 100,
  uses: 12,
  is_live: true,
  razorpay_offer_id: null,
};

const centre = (over: Partial<CentreDetail> = {}): CentreDetail => ({
  id: 'c1',
  name: 'Demo Tuition Classes',
  code: 'demotuition',
  kind: 'institute',
  city: 'Mumbai',
  created_at: '2026-12-02T10:00:00Z',
  state: 'active',
  plan: 'growth',
  plan_name: 'Institute',
  cycle: 'monthly',
  trial_ends_at: null,
  current_period_end: '2027-01-19T00:00:00Z',
  cancel_at: null,
  payment_method: 'UPI autopay',
  delete_after: null,
  brand_primary: null,
  owner: { name: 'Kavita Rao', phone: '+91 90000 00031', email: null },
  limits: { students: 300, branches: 3, staff: 15, storage_gb: 50 },
  usage: { students: 142, branches: 2, staff: 9, storage_bytes: 0 },
  activity_stats: {
    staff_active_7d: 8,
    students_active_7d: 121,
    attendance_marked_pct: 96,
    receipts_this_year: 214,
  },
  invoices: [],
  activity: [],
  note: null,
  grant: null,
  ...over,
});

jest.mock('@/services/platformApi', () => ({
  TICKET_STATUSES: ['open', 'waiting', 'solved'],
  getCentre: () => Promise.resolve(mockCentre),
  listPlatformPlans: () =>
    Promise.resolve([plan('starter', 'Solo'), plan('growth', 'Institute', 3)]),
  listCoupons: () => Promise.resolve([coupon]),
  listCentres: () => Promise.resolve([]),
  scheduleDelete: (_id: string, confirm: string) => mockScheduleDelete(confirm),
  saveCoupon: (input: unknown) => mockSaveCoupon(input),
  startSupport: (...args: unknown[]) => mockStartSupport(...args),
  getSupportView: () => new Promise(() => undefined),
  listTeam: () => Promise.resolve([]),
  addStaff: (input: unknown) => mockAddStaff(input),
}));

function renderWith(ui: ReactElement) {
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

const t = ((key: string, values?: Record<string, unknown>) =>
  `${key} ${JSON.stringify(values ?? {})}`) as never;

beforeEach(() => {
  jest.clearAllMocks();
  mockRole = 'owner';
});

describe('console helpers', () => {
  it('reads whole numbers or empty for unlimited', () => {
    expect(wholeOrNull('')).toBeNull();
    expect(wholeOrNull('1,000')).toBe(1000);
    expect(wholeOrNull('12.5')).toBeUndefined();
  });

  it('turns a plan draft into rupee paise and refuses bad numbers', () => {
    const draft = { ...draftOf(plan('growth', 'Institute'), 'New'), monthly: '999', students: '' };
    expect(inputOf('growth', draft)).toMatchObject({
      monthly_price_paise: 99900,
      student_limit: null,
    });
    expect(inputOf('growth', { ...draft, staff: 'ten' })).toBeNull();
  });

  it('refuses a price too large to save instead of failing on save', () => {
    const draft = draftOf(plan('growth', 'Institute'), 'New');
    expect(numberProblem('monthly', '99999999999')).toBe('tooLarge');
    expect(numberProblem('monthly', '2,00,00,000')).toBeNull();
    expect(numberProblem('students', '12.5')).toBe('invalid');
    expect(inputOf('growth', { ...draft, monthly: '99999999999' })).toBeNull();
    expect(inputOf('growth', { ...draft, monthly: '20000000' })).toMatchObject({
      monthly_price_paise: 2_000_000_000,
    });
  });

  it('checks coupon codes and ranges', () => {
    const base = {
      code: 'launch20',
      kind: 'percent' as const,
      value: '20',
      maxUses: '',
      plans: [],
      validUntil: '',
      offer: '',
    };
    expect(couponInput(null, base)).toMatchObject({ code: 'LAUNCH20', value: 20, max_uses: null });
    expect(couponInput(null, { ...base, code: 'x' })).toBe('code');
    expect(couponInput(null, { ...base, value: '120' })).toBe('value');
    expect(couponInput(null, { ...base, kind: 'free_months', value: '30' })).toBe('value');
  });

  it('names the role of a ticket author in words, not the database code', () => {
    expect(authorRole('super_admin', t)).toContain('platform.tickets.authorRoles.super_admin');
    expect(authorRole('owner', t)).toBeNull();
    expect(authorRole(null, t)).toBeNull();
  });

  it('words discounts, money and activity', () => {
    expect(discountText({ kind: 'percent', value: 20 }, t)).toContain('platform.coupons.percent');
    expect(compactRupees(46_00_000_00)).toBe('₹46.0L');
    expect(compactRupees(1_20_00_000_00)).toBe('₹1.2Cr');
    expect(
      activityText({ kind: 'paid', at: '2026-12-19', by: null, detail: { invoice: 'INV-1' } }, t),
    ).toContain('INV-1');
  });
});

describe('Institute detail', () => {
  it('deletes only after the web address is typed', async () => {
    mockCentre = centre();
    await renderWith(<InstituteScreen id="c1" />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Delete' }));
    const button = screen.getByRole('button', { name: 'Delete after 30 days' });
    expect(button).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Type demotuition to confirm'), 'demotuition');
    await fireEvent.press(screen.getByRole('button', { name: 'Delete after 30 days' }));
    await waitFor(() => expect(mockScheduleDelete).toHaveBeenCalledWith('demotuition'));
  });

  it('hides owner-only actions from sales', async () => {
    mockRole = 'sales';
    mockCentre = centre({ state: 'trial', trial_ends_at: '2027-01-02T00:00:00Z' });
    await renderWith(<InstituteScreen id="c1" />);
    expect(await screen.findByRole('button', { name: 'Extend trial' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Sign in as owner' })).toBeNull();
    mockRole = 'owner';
  });
});

describe('Coupons', () => {
  it('adds a coupon from the form beside the table', async () => {
    await renderWith(<CouponsScreen />);
    expect(await screen.findByText('LAUNCH20')).toBeTruthy();
    await fireEvent.press(screen.getAllByRole('button', { name: 'New coupon' })[0]);
    await fireEvent.changeText(screen.getByLabelText('Code'), 'diwali10');
    await fireEvent.changeText(screen.getByLabelText('Value'), '10');
    await fireEvent.press(screen.getByRole('button', { name: 'Save coupon' }));
    await waitFor(() =>
      expect(mockSaveCoupon).toHaveBeenCalledWith(
        expect.objectContaining({ code: 'DIWALI10', value: 10, kind: 'percent' }),
      ),
    );
  });
});

describe('Plans', () => {
  it('is read-only for anyone but the owner', async () => {
    mockRole = 'billing';
    await renderWith(<PlansScreen />);
    expect(
      await screen.findByText('Only the platform owner changes plans and prices.'),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save plan' })).toBeNull();
    mockRole = 'owner';
  });
});

describe('Support sign-in', () => {
  it('needs the owner’s grant', async () => {
    mockCentre = centre();
    await renderWith(<SupportScreen centreId="c1" />);
    expect(
      await screen.findByText(/^Demo Tuition Classes has not allowed support access right now/),
    ).toBeTruthy();
  });

  it('needs a reason, then starts a logged session', async () => {
    mockCentre = centre({ grant: { id: 'g1', ends_at: '2026-12-25T00:00:00Z' } });
    await renderWith(<SupportScreen centreId="c1" />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Start support session' }));
    expect(await screen.findByText(/A reason is needed/)).toBeTruthy();
    // The grant's end time, not a raw placeholder.
    expect(screen.queryByText(/\{\{time\}\}/)).toBeNull();
    expect(screen.getByText(/The owner allowed access until \S/)).toBeTruthy();
    await fireEvent.changeText(
      screen.getByLabelText('Why do you need access? *'),
      'Ticket: fee import',
    );
    await fireEvent.press(screen.getByRole('button', { name: '1 hour' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Start support session' }));
    await waitFor(() =>
      expect(mockStartSupport).toHaveBeenCalledWith('c1', 'Ticket: fee import', 60),
    );
  });
});

describe('Your team', () => {
  it('shows an address the mail service refuses on the email field', async () => {
    const { AppError } = jest.requireActual<typeof import('@/lib/errors')>('@/lib/errors');
    mockAddStaff.mockRejectedValueOnce(new AppError('email_undeliverable'));
    await renderWith(<TeamScreen />);
    await fireEvent.changeText(await screen.findByLabelText('Full name'), 'QA Support');
    await fireEvent.changeText(screen.getByLabelText('Email'), 'qa.support@example.com');
    await fireEvent.press(screen.getByRole('button', { name: 'Send invite' }));
    expect(
      await screen.findByText(
        "That email address can't receive mail. Check it or use another address.",
      ),
    ).toBeTruthy();
    expect(screen.queryByText('Something went wrong. Try again.')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Email'), 'qa.support@centre.in');
    expect(screen.queryByText(/can't receive mail/)).toBeNull();
  });
});
