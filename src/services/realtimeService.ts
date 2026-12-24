// Realtime behind one small wrapper (architecture.md). Staff screens
// only: students never hold a subscription (invariant 9). Row data is
// not passed on; screens refetch through their own queries, so RLS and
// the database functions stay the only source of what they show.
import { supabase } from './supabaseClient';

export interface TableWatch {
  /** Unique per screen, e.g. 'leave-requests:<branch>'. */
  channel: string;
  table: 'leave_requests' | 'announcements';
  /** A PostgREST-style filter, e.g. 'branch_id=eq.<uuid>'. */
  filter?: string;
  onChange: () => void;
}

/** Calls onChange whenever a visible row of the table changes. Returns the unsubscribe. */
export function watchTable({ channel, table, filter, onChange }: TableWatch): () => void {
  const subscription = supabase
    .channel(channel)
    .on('postgres_changes', { event: '*', schema: 'public', table, filter }, () => onChange())
    .subscribe();
  return () => {
    void supabase.removeChannel(subscription);
  };
}
