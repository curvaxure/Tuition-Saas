// Onboarding wizard (SaaS unit M1c). Each step is saved by one database
// function as the Centre head; my_centre_setup() returns what it shows.
import { z } from 'zod';

import { AppError, toAppError } from '@/lib/errors';

import { supabase } from './supabaseClient';

export const ONBOARDING_STEPS = [
  'institute',
  'brand',
  'branches',
  'academics',
  'batch',
  'staff',
  'students',
] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

const setupSchema = z.object({
  name: z.string(),
  code: z.string(),
  kind: z.enum(['solo', 'institute']),
  city: z.string().nullable(),
  gstin: z.string().nullable(),
  brand_primary: z.string().nullable(),
  status: z.string(),
  plan: z.string(),
  trial_ends_at: z.string().nullable(),
  branch_limit: z.number().nullable(),
  onboarding_status: z.enum(['pending', 'skipped', 'done']),
  onboarding_steps: z.array(z.string()),
  code_locked: z.boolean(),
  academics: z
    .object({
      board: z.string(),
      mediums: z.array(z.string()),
      classes: z.array(z.string()),
    })
    .nullable(),
  first_branch_id: z.string().nullable(),
});

export interface CentreSetup {
  name: string;
  code: string;
  kind: 'solo' | 'institute';
  city: string | null;
  gstin: string | null;
  brandPrimary: string | null;
  status: string;
  plan: string;
  trialEndsAt: string | null;
  branchLimit: number | null;
  onboardingStatus: 'pending' | 'skipped' | 'done';
  savedSteps: OnboardingStep[];
  /** True once anyone but the owner has a login: the web address is fixed. */
  codeLocked: boolean;
  academics: { board: string; mediums: string[]; classes: string[] } | null;
  firstBranchId: string | null;
}

/** The wizard's data for the Centre head; null for anyone else. */
export async function getCentreSetup(): Promise<CentreSetup | null> {
  const { data, error } = await supabase.rpc('my_centre_setup');
  if (error) throw toAppError(error);
  if (data === null) return null;
  const parsed = setupSchema.safeParse(data);
  if (!parsed.success) throw new AppError('unknown');
  const s = parsed.data;
  return {
    name: s.name,
    code: s.code,
    kind: s.kind,
    city: s.city,
    gstin: s.gstin,
    brandPrimary: s.brand_primary,
    status: s.status,
    plan: s.plan,
    trialEndsAt: s.trial_ends_at,
    branchLimit: s.branch_limit,
    onboardingStatus: s.onboarding_status,
    savedSteps: s.onboarding_steps.filter((x): x is OnboardingStep =>
      (ONBOARDING_STEPS as readonly string[]).includes(x),
    ),
    codeLocked: s.code_locked,
    academics: s.academics,
    firstBranchId: s.first_branch_id,
  };
}

async function call(fn: PromiseLike<{ error: unknown }>): Promise<void> {
  const { error } = await fn;
  if (error) throw toAppError(error);
}

export function saveCentreProfile(input: {
  name: string;
  kind: 'solo' | 'institute';
  city: string;
  gstin: string;
}): Promise<void> {
  return call(
    supabase.rpc('save_centre_profile', {
      p_name: input.name,
      p_kind: input.kind,
      p_city: input.city,
      p_gstin: input.gstin,
    }),
  );
}

export function saveCentreBrand(colour: string, code: string): Promise<void> {
  return call(supabase.rpc('save_centre_brand', { p_colour: colour, p_code: code }));
}

export interface OnboardingBranch {
  id?: string;
  name: string;
  address: string;
}

export function saveOnboardingBranches(branches: OnboardingBranch[]): Promise<void> {
  return call(
    supabase.rpc('save_onboarding_branches', {
      p_branches: branches.map((b) => ({ id: b.id ?? null, name: b.name, address: b.address })),
    }),
  );
}

export function saveOnboardingAcademics(input: {
  board: string;
  mediums: string[];
  classes: string[];
}): Promise<void> {
  return call(
    supabase.rpc('save_onboarding_academics', {
      p_board: input.board,
      p_mediums: input.mediums,
      p_classes: input.classes,
    }),
  );
}

export interface FirstBatchInput {
  name: string;
  className: string;
  /** ISO weekdays, 1 = Monday. */
  days: number[];
  /** "HH:MM" */
  starts: string;
  ends: string;
  room: string;
}

export function saveOnboardingBatch(input: FirstBatchInput): Promise<void> {
  return call(
    supabase.rpc('save_onboarding_batch', {
      p_name: input.name,
      p_class: input.className,
      p_days: input.days,
      p_starts: input.starts,
      p_ends: input.ends,
      p_room: input.room,
    }),
  );
}

export function markOnboardingStep(step: 'staff' | 'students'): Promise<void> {
  return call(supabase.rpc('mark_onboarding_step', { p_step: step }));
}

export function finishOnboarding(): Promise<void> {
  return call(supabase.rpc('finish_onboarding'));
}
