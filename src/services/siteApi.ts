// Public website (SaaS unit M1a): book-a-demo and contact requests.
import { z } from 'zod';

import { toAppError } from '@/lib/errors';

import { supabase } from './supabaseClient';

export type CentreKind = 'solo' | 'institute';
export type CentreSize = 'up_to_50' | 'up_to_300' | 'up_to_1000' | 'more';
export type CallTime = 'morning' | 'afternoon' | 'evening';
export type ContactTopic = 'plans' | 'moving_data' | 'account' | 'other';

export type SiteLead =
  | {
      kind: 'demo';
      name: string;
      phone: string;
      centreName?: string;
      centreKind: CentreKind;
      size: CentreSize;
      bestTime: CallTime;
      /** Hidden field; people leave it empty. */
      website?: string;
    }
  | {
      kind: 'contact';
      name: string;
      phone?: string;
      email?: string;
      topic: ContactTopic;
      message: string;
      website?: string;
    };

export async function submitSiteLead(lead: SiteLead): Promise<void> {
  const { error } = await supabase.rpc('submit_site_lead', {
    p_kind: lead.kind,
    p_name: lead.name,
    p_phone: lead.phone,
    p_email: lead.kind === 'contact' ? lead.email : undefined,
    p_centre_name: lead.kind === 'demo' ? lead.centreName : undefined,
    p_centre_kind: lead.kind === 'demo' ? lead.centreKind : undefined,
    p_size: lead.kind === 'demo' ? lead.size : undefined,
    p_best_time: lead.kind === 'demo' ? lead.bestTime : undefined,
    p_topic: lead.kind === 'contact' ? lead.topic : undefined,
    p_message: lead.kind === 'contact' ? lead.message : undefined,
    p_website: lead.website,
  });
  if (error) throw toAppError(error);
}

/** A plan as the billing module's public_plans() gives it (prices in paise, null = not set). */
const publicPlanSchema = z.object({
  code: z.string(),
  name: z.string(),
  audience: z.string(),
  monthly_price_paise: z.number().nullable(),
  yearly_price_paise: z.number().nullable(),
  student_limit: z.number().nullable(),
  branch_limit: z.number().nullable(),
  staff_limit: z.number().nullable(),
  storage_gb: z.number().nullable(),
  is_custom: z.boolean(),
});
export type PublicPlan = z.infer<typeof publicPlanSchema>;

type PlansRpc = (fn: 'public_plans') => PromiseLike<{ data: unknown; error: unknown }>;

/**
 * Plans for the pricing page. Read from public_plans() (unit M2); until that
 * is in the database, or if it fails, the page shows its own placeholder
 * plans, so this returns an empty list instead of throwing.
 */
export async function getPublicPlans(): Promise<PublicPlan[]> {
  // public_plans() arrives with M2; its type is added when types are regenerated.
  const rpc = supabase.rpc.bind(supabase) as unknown as PlansRpc;
  const { data, error } = await rpc('public_plans');
  if (error || !Array.isArray(data)) return [];
  return data.flatMap((row) => {
    const parsed = publicPlanSchema.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });
}
