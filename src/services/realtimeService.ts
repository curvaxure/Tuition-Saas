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

export type ChatEvent = 'message' | 'read' | 'conversation';

/**
 * Chat (M4): the caller's private Broadcast topic `chat:<user id>`. The
 * database sends ids only; screens refetch. Returns the unsubscribe.
 */
export function watchChat(
  userId: string,
  onEvent: (event: ChatEvent, conversationId: string | null) => void,
): () => void {
  const subscription = supabase
    .channel(`chat:${userId}`, { config: { private: true } })
    .on('broadcast', { event: '*' }, (message) => {
      const payload = message.payload as { conversationId?: unknown } | undefined;
      const id = typeof payload?.conversationId === 'string' ? payload.conversationId : null;
      onEvent(message.event as ChatEvent, id);
    })
    .subscribe();
  return () => {
    void supabase.removeChannel(subscription);
  };
}
