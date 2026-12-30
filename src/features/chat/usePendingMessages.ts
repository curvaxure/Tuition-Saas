// Messages this device has sent and the server list does not show yet
// (SaaS M4 chat). A message that could not go because of the network is
// sent again when the connection returns (web "online" event), when the app
// comes back to the front, and every half minute; any other failure waits
// for a tap ("Not sent. Tap to try again."). The client id keeps a resend
// from making a second message.
import { onlineManager } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';

import { useToast } from '@/components/ui';
import { newClientId } from '@/lib/clientId';
import { toAppError } from '@/lib/errors';
import type { NewMessage } from '@/services/chatApi';

import type { SendState } from './MessageBubble';
import { useSendMessage } from './queries';

const RETRY_EVERY_MS = 30_000;

export interface PendingMessage {
  clientId: string;
  message: NewMessage;
  state: SendState;
  at: string;
  /** The server's id once sent; the row goes when the list shows it. */
  serverId: string | null;
  /** Failed because the network was down: sent again automatically. */
  network: boolean;
}

/** Network failures are retried on their own; the rest wait for a tap. */
export function retriesItself(item: PendingMessage): boolean {
  return item.state === 'failed' && item.network;
}

export function usePendingMessages(
  conversationId: string,
  loadedIds: ReadonlySet<string>,
  refetch: () => Promise<{ isError: boolean }>,
) {
  const { t } = useTranslation();
  const toast = useToast();
  const { mutateAsync } = useSendMessage();
  const [pending, setPending] = useState<PendingMessage[]>([]);
  const inFlight = useRef(new Set<string>());

  const patch = (clientId: string, change: Partial<PendingMessage>) =>
    setPending((list) => list.map((p) => (p.clientId === clientId ? { ...p, ...change } : p)));

  const deliver = useCallback(
    async (item: PendingMessage) => {
      // One send at a time per message, so a retry never races the first try.
      if (inFlight.current.has(item.clientId)) return;
      inFlight.current.add(item.clientId);
      setPending((list) => {
        const next = { ...item, state: 'sending' as const, network: false };
        return list.some((p) => p.clientId === item.clientId)
          ? list.map((p) => (p.clientId === item.clientId ? next : p))
          : [...list, next];
      });
      try {
        const serverId = await mutateAsync({
          id: conversationId,
          message: item.message,
          clientId: item.clientId,
        });
        patch(item.clientId, { state: 'sent', serverId });
        // Once the list shows it, its local copy goes (kept, shown as sent,
        // if the list cannot be read just now; hidden when it arrives).
        const shown = await refetch().then(
          (result) => !result.isError,
          () => false,
        );
        if (shown) setPending((list) => list.filter((p) => p.clientId !== item.clientId));
      } catch (error) {
        const appError = toAppError(error);
        const network = appError.code === 'network';
        patch(item.clientId, { state: 'failed', network });
        if (!network) toast.show(t(appError.messageKey), 'error');
      } finally {
        inFlight.current.delete(item.clientId);
      }
    },
    [conversationId, mutateAsync, refetch, t, toast],
  );

  const send = (message: NewMessage) =>
    void deliver({
      clientId: newClientId(),
      message,
      state: 'sending',
      at: new Date().toISOString(),
      serverId: null,
      network: false,
    });

  // Send network failures again when the connection is back.
  const latest = useRef({ pending, deliver });
  useEffect(() => {
    latest.current = { pending, deliver };
  });
  const waitingForNetwork = pending.some(retriesItself);
  useEffect(() => {
    if (!waitingForNetwork) return;
    const retryAll = () => {
      for (const item of latest.current.pending.filter(retriesItself)) {
        void latest.current.deliver(item);
      }
    };
    const offOnline = onlineManager.subscribe((online) => {
      if (online) retryAll();
    });
    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') retryAll();
    });
    const timer = setInterval(retryAll, RETRY_EVERY_MS);
    return () => {
      offOnline();
      appState.remove();
      clearInterval(timer);
    };
  }, [waitingForNetwork]);

  /** Local rows still to show (not yet in the server list). */
  const visible = useMemo(
    () => pending.filter((p) => !(p.serverId && loadedIds.has(p.serverId))),
    [pending, loadedIds],
  );

  return { pending: visible, send, retry: (item: PendingMessage) => void deliver(item) };
}
