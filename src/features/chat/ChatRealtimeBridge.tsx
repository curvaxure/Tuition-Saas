import { useEffect } from 'react';

import { useSession } from '@/features/auth/SessionProvider';
import { watchChat } from '@/services/realtimeService';
import { useChatPresence } from '@/stores/chatPresence';

import { useInvalidateChat } from './queries';

const ALWAYS_ON = new Set(['super_admin', 'admin', 'teacher']);

/**
 * Keeps chat data fresh from the database's Broadcast events (M4). Staff
 * and teachers listen while signed in; students and parents only while a
 * chat screen is open. Rendered once, in the root layout.
 */
export function ChatRealtimeBridge() {
  const { state } = useSession();
  const open = useChatPresence((s) => s.open);
  const invalidate = useInvalidateChat();
  const user =
    state.status === 'signedIn' && state.user.profile.gate === 'ok' ? state.user.profile : null;
  const listen = user !== null && (ALWAYS_ON.has(user.role) || open > 0);
  const userId = user?.id ?? null;

  useEffect(() => {
    if (!listen || !userId) return undefined;
    return watchChat(userId, (_event, conversationId) => invalidate(conversationId));
    // invalidate is stable enough: it only closes over the query client.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listen, userId]);

  return null;
}

/** Call in every chat screen: counts it as open while mounted. */
export function useChatScreenOpen() {
  const enter = useChatPresence((s) => s.enter);
  const leave = useChatPresence((s) => s.leave);
  useEffect(() => {
    enter();
    return leave;
  }, [enter, leave]);
}
