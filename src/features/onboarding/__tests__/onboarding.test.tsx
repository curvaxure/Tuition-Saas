import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import type { CentreSetup } from '@/services/onboardingApi';

import { OnboardingScreen } from '../OnboardingScreen';
import { firstOpenStep, showsTrial, startsInWizard, trialDaysLeft } from '../progress';
import { timesOk } from '../steps/BatchStep';
import { textOn } from '../steps/BrandStep';
import { suggestUsername } from '../steps/StaffStep';

const mockReplace = jest.fn();
const mockGetSetup = jest.fn();
const mockSaveProfile = jest.fn();
const mockSaveBrand = jest.fn();
const mockSaveBranches = jest.fn();
const mockSaveAcademics = jest.fn();
const mockSaveBatch = jest.fn();
const mockMark = jest.fn();
const mockFinish = jest.fn();
const mockCodeFree = jest.fn();
const mockCreateAccount = jest.fn();
const mockBranches = jest.fn();

jest.mock('expo-router', () => ({
  router: {
    replace: (...a: unknown[]) => mockReplace(...a),
    back: jest.fn(),
    canGoBack: () => true,
  },
}));
jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
jest.mock('@/lib/clientConfig', () => ({ getClientConfig: () => ({ appDomain: 'yourapp.in' }) }));
jest.mock('@/services/onboardingApi', () => ({
  ONBOARDING_STEPS: ['institute', 'brand', 'branches', 'academics', 'batch', 'staff', 'students'],
  getCentreSetup: () => mockGetSetup(),
  saveCentreProfile: (v: unknown) => mockSaveProfile(v),
  saveCentreBrand: (...a: unknown[]) => mockSaveBrand(...a),
  saveOnboardingBranches: (v: unknown) => mockSaveBranches(v),
  saveOnboardingAcademics: (v: unknown) => mockSaveAcademics(v),
  saveOnboardingBatch: (v: unknown) => mockSaveBatch(v),
  markOnboardingStep: (v: unknown) => mockMark(v),
  finishOnboarding: () => mockFinish(),
}));
jest.mock('@/services/centreApi', () => ({
  isCentreCodeAvailable: (c: string) => mockCodeFree(c),
}));
jest.mock('@/features/setup/LogoField', () => ({ LogoField: () => null }));
jest.mock('@/features/setup/queries', () => ({
  setupKeys: { all: ['setup'] },
  useOrgLogo: () => ({ data: null }),
  useSetOrgLogo: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useBranchDetails: () => mockBranches(),
}));
jest.mock('@/services/accountsApi', () => ({
  createAccount: (v: unknown) => mockCreateAccount(v),
  usernameAvailable: () => Promise.resolve(true),
  setPersonInfo: () => Promise.resolve(),
}));
jest.mock('@/services/policiesApi', () => ({
  setStaffLevels: () => Promise.resolve(),
}));

const SETUP: CentreSetup = {
  name: 'Asha Classes',
  code: 'ashaclasses',
  kind: 'institute',
  city: 'Pune',
  gstin: null,
  brandPrimary: null,
  status: 'trial',
  plan: 'trial',
  trialEndsAt: new Date(Date.now() + 10 * 86400000 - 1000).toISOString(),
  branchLimit: 3,
  onboardingStatus: 'pending',
  savedSteps: [],
  codeLocked: false,
  academics: null,
  firstBranchId: 'br1',
};

async function open(setup: Partial<CentreSetup> = {}) {
  mockGetSetup.mockResolvedValue({ ...SETUP, ...setup });
  const client = new QueryClient({
    defaultOptions: {
      queries: { gcTime: Infinity, retry: false },
      mutations: { gcTime: Infinity },
    },
  });
  await render(
    <QueryClientProvider client={client}>
      <OnboardingScreen />
    </QueryClientProvider>,
  );
}

const save = () => fireEvent.press(screen.getByRole('button', { name: 'Save and continue' }));

describe('wizard helpers', () => {
  it('counts trial days and finds the first open step', () => {
    const now = new Date('2026-12-24T10:00:00Z');
    expect(trialDaysLeft('2027-01-07T10:00:00Z', now)).toBe(14);
    expect(trialDaysLeft('2026-12-01T00:00:00Z', now)).toBe(0);
    expect(trialDaysLeft(null, now)).toBe(0);
    expect(firstOpenStep({ ...SETUP, savedSteps: ['institute', 'brand'] })).toBe(2);
    expect(
      firstOpenStep({
        ...SETUP,
        savedSteps: ['institute', 'brand', 'branches', 'academics', 'batch', 'staff', 'students'],
      }),
    ).toBe(7);
  });

  it('starts in the wizard only for a trial centre with setup still open', () => {
    expect(startsInWizard(SETUP)).toBe(true);
    // An active paying centre whose status was never marked done goes home.
    expect(startsInWizard({ ...SETUP, status: 'active' })).toBe(false);
    expect(startsInWizard({ ...SETUP, status: 'past_due' })).toBe(false);
    expect(startsInWizard({ ...SETUP, onboardingStatus: 'skipped' })).toBe(false);
    expect(startsInWizard({ ...SETUP, onboardingStatus: 'done' })).toBe(false);
    expect(
      startsInWizard({
        ...SETUP,
        savedSteps: ['institute', 'brand', 'branches', 'academics', 'batch', 'staff', 'students'],
      }),
    ).toBe(false);
    expect(startsInWizard(null)).toBe(false);
    expect(showsTrial(SETUP)).toBe(true);
    expect(showsTrial({ status: 'active' })).toBe(false);
  });

  it('checks times, picks text colours and suggests usernames', () => {
    expect(timesOk('07:00', '09:00')).toBe(true);
    expect(timesOk('09:00', '07:00')).toBe(false);
    expect(timesOk('7:00', '9:00')).toBe(false);
    expect(timesOk('07:00', '11:30')).toBe(false);
    expect(textOn('#ffda08')).toBe('#1C1A17');
    expect(textOn('#2F4FD8')).toBe('#FFFFFF');
    expect(suggestUsername('Asha  Patil Rao')).toBe('asha.patil');
    expect(suggestUsername('Al')).toBe('');
  });
});

describe('OnboardingScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockBranches.mockReturnValue({ isPending: true, isError: false, data: undefined });
  });

  it('opens on the first step and saves the institute', async () => {
    mockSaveProfile.mockResolvedValue(undefined);
    await open();
    expect(await screen.findByText('Step 1 of 8')).toBeTruthy();
    expect(screen.getByText('Trial: 10 days left')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Institute name'), ' ');
    await save();
    expect(await screen.findByText("Enter your institute's name.")).toBeTruthy();
    expect(mockSaveProfile).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Institute name'), 'Asha Classes Pune');
    await fireEvent.press(screen.getByRole('button', { name: 'Solo tutor' }));
    await fireEvent.changeText(screen.getByLabelText('GSTIN (optional)'), '27ABCDE1234F1Z5');
    await save();
    await waitFor(() =>
      expect(mockSaveProfile).toHaveBeenCalledWith({
        name: 'Asha Classes Pune',
        kind: 'solo',
        city: 'Pune',
        gstin: '27ABCDE1234F1Z5',
      }),
    );
    expect(await screen.findByText('Step 2 of 8')).toBeTruthy();
  });

  it('shows no trial line for a centre that is not on the trial', async () => {
    await open({ status: 'active', plan: 'enterprise', trialEndsAt: null });
    expect(await screen.findByText('Step 1 of 8')).toBeTruthy();
    expect(screen.queryByText(/Trial:/)).toBeNull();
    expect(screen.queryByText(/Free trial:/)).toBeNull();
  });

  it('checks the web address and saves the brand', async () => {
    mockCodeFree.mockResolvedValue(false);
    mockSaveBrand.mockResolvedValue(undefined);
    await open({ savedSteps: ['institute'] });
    expect(await screen.findByText('ashaclasses.yourapp.in is free')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Web address'), 'Taken-One');
    expect(
      await screen.findByText('taken-one.yourapp.in is taken. Try another.', {}, { timeout: 2000 }),
    ).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Web address'), 'a');
    expect(screen.getByText('Use 3 to 30 letters, numbers or dashes.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Web address'), 'ashaclasses');
    await fireEvent.press(screen.getByRole('radio', { name: 'Colour #2F4FD8' }));
    await save();
    await waitFor(() => expect(mockSaveBrand).toHaveBeenCalledWith('#2F4FD8', 'ashaclasses'));
  });

  it('keeps the address fixed once others have logins', async () => {
    await open({ savedSteps: ['institute'], codeLocked: true });
    expect(
      await screen.findByText(
        'Your web address is fixed now that your staff or students have logins.',
      ),
    ).toBeTruthy();
  });

  it('adds branches up to the limit and saves them', async () => {
    mockBranches.mockReturnValue({
      isPending: false,
      isError: false,
      data: [{ id: 'br1', name: 'Andheri', address: 'Link Road', isActive: true }],
    });
    mockSaveBranches.mockResolvedValue(undefined);
    await open({ savedSteps: ['institute', 'brand'], branchLimit: 2 });
    expect(await screen.findByText('Andheri')).toBeTruthy();
    expect(screen.getByText(/^Your trial allows 2 branches\./)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Add branch' }));
    expect(screen.getByRole('button', { name: 'Add branch' })).toBeDisabled();
    await save();
    expect(await screen.findByText('Enter the branch name.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Branch name'), 'Bandra');
    await save();
    await waitFor(() =>
      expect(mockSaveBranches).toHaveBeenCalledWith([
        { id: 'br1', name: 'Andheri', address: 'Link Road' },
        { id: undefined, name: 'Bandra', address: '' },
      ]),
    );
  });

  it('says "Your plan allows" on the Branches step of a paid centre', async () => {
    mockBranches.mockReturnValue({ isPending: false, isError: false, data: [] });
    await open({
      status: 'active',
      plan: 'enterprise',
      trialEndsAt: null,
      savedSteps: ['institute', 'brand'],
      branchLimit: 3,
    });
    expect(await screen.findByText('Your plan allows 3 branches.')).toBeTruthy();
    expect(screen.queryByText(/Your trial allows/)).toBeNull();
  });

  it('saves board, mediums and classes in list order', async () => {
    mockSaveAcademics.mockResolvedValue(undefined);
    await open({ savedSteps: ['institute', 'brand', 'branches'] });
    expect(
      await screen.findByText(
        '3 classes picked. We add the usual subjects for each class; you can change them in Setup.',
      ),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'ICSE' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Marathi' }));
    await fireEvent.press(screen.getByRole('button', { name: 'JEE' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Class 8' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Class 1' }));
    await save();
    await waitFor(() =>
      expect(mockSaveAcademics).toHaveBeenCalledWith({
        board: 'ICSE',
        mediums: ['English', 'Marathi'],
        classes: ['Class 1', 'Class 9', 'Class 10', 'JEE'],
      }),
    );
  });

  it('checks and saves the first batch', async () => {
    mockSaveBatch.mockResolvedValue(undefined);
    await open({
      savedSteps: ['institute', 'brand', 'branches', 'academics'],
      academics: { board: 'CBSE', mediums: ['English'], classes: ['Class 9', 'Class 10'] },
    });
    expect(await screen.findByText('Step 5 of 8')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Batch name'), '9 Morning');
    await fireEvent.changeText(screen.getByLabelText('Ends'), '06:00');
    await save();
    expect(await screen.findByText(/Use 24-hour times/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Ends'), '08:30');
    await fireEvent.press(screen.getByRole('button', { name: 'Sat' }));
    await save();
    await waitFor(() =>
      expect(mockSaveBatch).toHaveBeenCalledWith({
        name: '9 Morning',
        className: 'Class 9',
        days: [1, 2, 3, 4, 5],
        starts: '07:00',
        ends: '08:30',
        room: 'Room 1',
      }),
    );
  });

  it('adds a teacher and shows the login once', async () => {
    mockCreateAccount.mockResolvedValue({
      user_id: 'u1',
      username: 'asha.patil',
      admission_no: null,
      temporary_password: 'Pw3kd9sLm2aQ',
      emailed_to: null,
    });
    mockMark.mockResolvedValue(undefined);
    await open({ savedSteps: ['institute', 'brand', 'branches', 'academics', 'batch'] });
    expect(await screen.findByText('Step 6 of 8')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Full name'), 'Asha Patil');
    expect(screen.getByDisplayValue('asha.patil')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Add person' }));
    await waitFor(() =>
      expect(mockCreateAccount).toHaveBeenCalledWith(
        expect.objectContaining({
          role: 'teacher',
          username: 'asha.patil',
          full_name: 'Asha Patil',
          branch_ids: ['br1'],
          rate_paise: 0,
        }),
      ),
    );
    expect(await screen.findByText('Login for Asha Patil')).toBeTruthy();
    expect(screen.getByText(/Pw3kd9sLm2aQ/)).toBeTruthy();
    await save();
    await waitFor(() => expect(mockMark).toHaveBeenCalledWith('staff'));
  });

  it('lists skipped steps and finishes', async () => {
    mockFinish.mockResolvedValue(undefined);
    await open({
      savedSteps: ['institute', 'brand', 'branches', 'academics', 'batch', 'staff', 'students'],
    });
    expect(await screen.findByText('Your institute is ready')).toBeTruthy();
    expect(screen.queryByText('Skipped')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Go to my dashboard' }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/staff'));
  });

  it('can skip later steps', async () => {
    await open({ savedSteps: ['institute', 'brand', 'branches', 'academics', 'batch', 'staff'] });
    expect(await screen.findByText('Step 7 of 8')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Skip' }));
    expect(await screen.findByText('Your institute is ready')).toBeTruthy();
    expect(screen.getByText('Skipped')).toBeTruthy();
  });
});
