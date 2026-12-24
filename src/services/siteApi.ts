// Public website (SaaS unit M1a): book-a-demo and contact requests.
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
