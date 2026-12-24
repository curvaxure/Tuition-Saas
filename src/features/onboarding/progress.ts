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
