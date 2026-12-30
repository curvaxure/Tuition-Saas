import { ONBOARDING_STEPS, type CentreSetup } from '@/services/onboardingApi';

export const STEP_KEYS = [...ONBOARDING_STEPS, 'done'] as const;
export type StepKey = (typeof STEP_KEYS)[number];
export const LAST = STEP_KEYS.length - 1;

/** Whole days left in the trial (at least 0). */
export function trialDaysLeft(trialEndsAt: string | null, now: Date = new Date()): number {
  if (!trialEndsAt) return 0;
  return Math.max(0, Math.ceil((new Date(trialEndsAt).getTime() - now.getTime()) / 86400000));
}

/** Where the wizard opens: the first step not saved yet. */
export function firstOpenStep(setup: CentreSetup): number {
  const index = ONBOARDING_STEPS.findIndex((key) => !setup.savedSteps.includes(key));
  return index === -1 ? LAST : index;
}

/** The trial line shows only while the centre is on the free trial. */
export function showsTrial(setup: Pick<CentreSetup, 'status'>): boolean {
  return setup.status === 'trial';
}

/**
 * Whether `/` opens the wizard for the Centre head (M1c). Only a centre on
 * the trial whose wizard is still pending and not yet fully saved starts
 * there; a paying centre (active, past due, ...) or one that saved every
 * step goes to the dashboard even if its status was never marked done.
 */
export function startsInWizard(
  setup: Pick<CentreSetup, 'status' | 'onboardingStatus' | 'savedSteps'> | null | undefined,
): boolean {
  if (!setup || setup.onboardingStatus !== 'pending' || setup.status !== 'trial') return false;
  return ONBOARDING_STEPS.some((key) => !setup.savedSteps.includes(key));
}
