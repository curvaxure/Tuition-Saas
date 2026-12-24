// Support tickets (canvas board W-P-Tickets): the list on the left, the
// picked ticket on the right with status chips, the thread, a reply or a
// private note.
import { router } from 'expo-router';
import { KeyRound } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import { Button, Text, TextField, useToast } from '@/components/ui';
import { formatMomentDate, Tile } from '@/features/billing/parts';
import { cn } from '@/lib/cn';
import { useBreakpoint } from '@/lib/useBreakpoint';
import * as api from '@/services/platformApi';
import { TICKET_STATUSES, type Ticket, type TicketRow } from '@/services/platformApi';

import { ConsolePage, FilterChip } from './parts';
import { usePlatformRole } from './RequirePlatformRole';
import { usePlatformMutation, useTicket, useTickets } from './queries';

const STATUS_TONE = { open: 'info', waiting: 'warning', solved: 'success' } as const;

function timeText(value: string): string {
  const d = new Date(value);
  return `${formatMomentDate(value)}, ${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`;
}

export function TicketsScreen() {
  const { t } = useTranslation();
  const tickets = useTickets();
  const desktop = useBreakpoint() !== 'phone';
  const [picked, setPicked] = useState<string | null>(null);
  const current = picked ?? tickets.data?.[0]?.id ?? null;

  return (
    <ConsolePage title={t('platform.tickets.title')} subtitle={t('platform.tickets.subtitle')}>
      <QueryView
        pending={tickets.isPending}
        error={tickets.isError}
        onRetry={() => void tickets.refetch()}
      >
        {tickets.data ? (
          tickets.data.length === 0 ? (
            <Tile>
              <Text variant="small" tone="muted" className="text-center">
                {t('platform.tickets.none')}
              </Text>
            </Tile>
          ) : (
            <View className={desktop ? 'flex-row items-start gap-[18px]' : 'gap-[18px]'}>
              <View className={desktop ? 'w-[340px]' : undefined}>
                <TicketList tickets={tickets.data} picked={current} onPick={setPicked} />
              </View>
              <View className="min-w-0 flex-1">
                {current ? <TicketDetail key={current} id={current} /> : null}
              </View>
            </View>
          )
        ) : null}
      </QueryView>
    </ConsolePage>
  );
}

function TicketList({
  tickets,
  picked,
  onPick,
}: {
  tickets: TicketRow[];
  picked: string | null;
  onPick: (id: string) => void;
}) {
  const { t } = useTranslation();
  const now = new Date();
  return (
    <Tile gap={0} className="overflow-hidden">
      {tickets.map((ticket, index) => {
        const on = ticket.id === picked;
        const waited = ticket.waiting_since
          ? Math.floor((now.getTime() - new Date(ticket.waiting_since).getTime()) / 86_400_000)
          : 0;
        const state =
          ticket.status === 'open' && waited < 1
            ? t('platform.tickets.new')
            : ticket.status === 'open'
              ? t('platform.tickets.waitingDays', { count: waited })
              : t(`platform.tickets.states.${ticket.status}`);
        return (
          <Pressable
            key={ticket.id}
            accessibilityRole="button"
            aria-pressed={on}
            onPress={() => onPick(ticket.id)}
            className={cn(
              'flex-row items-start gap-3 px-4 py-3 hover:bg-subtle',
              index > 0 && 'border-t border-default',
              on && 'bg-accent-soft hover:bg-accent-soft',
            )}
          >
            <View className="min-w-0 flex-1 gap-0.5">
              <Text numberOfLines={1} className="font-semibold">
                {ticket.subject}
              </Text>
              <Text variant="small" tone="muted" numberOfLines={1}>
                {ticket.centre_name}
              </Text>
              <Text variant="small" tone={STATUS_TONE[ticket.status]} className="font-semibold">
                {state}
              </Text>
            </View>
            <Text variant="caption" tone="muted">
              {t(`platform.tickets.priority.${ticket.priority}`)}
            </Text>
          </Pressable>
        );
      })}
    </Tile>
  );
}

function TicketDetail({ id }: { id: string }) {
  const ticket = useTicket(id);
  return (
    <QueryView
      pending={ticket.isPending}
      error={ticket.isError}
      onRetry={() => void ticket.refetch()}
    >
      {ticket.data ? <TicketThread ticket={ticket.data} /> : null}
    </QueryView>
  );
}

function TicketThread({ ticket }: { ticket: Ticket }) {
  const { t } = useTranslation();
  const toast = useToast();
  const role = usePlatformRole();
  const [body, setBody] = useState('');
  const setStatus = usePlatformMutation((status: Ticket['status']) =>
    api.setTicket(ticket.id, status),
  );
  const reply = usePlatformMutation((args: { text: string; isPrivate: boolean }) =>
    api.replyTicket(ticket.id, args.text, args.isPrivate),
  );
  const error = useSaveError(reply.error ?? setStatus.error);
  const send = (isPrivate: boolean) =>
    reply.mutate(
      { text: body.trim(), isPrivate },
      {
        onSuccess: () => {
          setBody('');
          toast.show(t(isPrivate ? 'platform.tickets.noteAdded' : 'platform.tickets.sent'));
        },
      },
    );

  return (
    <Tile gap={3.5}>
      <View className="flex-row flex-wrap items-start justify-between gap-3">
        <View className="min-w-0 flex-1">
          <Text accessibilityRole="header" className="font-bold text-[18px] leading-[24px]">
            {ticket.subject}
          </Text>
          <Text variant="small" tone="muted">
            {t('platform.tickets.header', {
              centre: ticket.centre_name,
              priority: t(`platform.tickets.priority.${ticket.priority}`).toLowerCase(),
            })}
          </Text>
        </View>
        {role === 'owner' || role === 'support' ? (
          <Button
            size="sm"
            variant="ink"
            icon={KeyRound}
            label={t('platform.tickets.signInAs')}
            onPress={() => router.push(`/platform/support?centre=${ticket.centre_id}`)}
          />
        ) : null}
      </View>
      <View className="flex-row flex-wrap items-center gap-2">
        <Text variant="caption" tone="muted">
          {t('platform.tickets.status')}
        </Text>
        {TICKET_STATUSES.map((status) => (
          <FilterChip
            key={status}
            label={t(`platform.tickets.states.${status}`)}
            on={ticket.status === status}
            onPress={() => setStatus.mutate(status)}
          />
        ))}
      </View>
      <View className="gap-2.5">
        {ticket.messages.map((message) => (
          <Tile
            key={message.id}
            gap={1}
            tone={message.is_private ? 'subtle' : message.from_centre ? 'plain' : 'soft'}
          >
            <Text variant="caption" tone="muted">
              {`${
                message.from_centre
                  ? [message.author_name, message.author_role].filter(Boolean).join(', ')
                  : message.is_private
                    ? `${t('platform.tickets.privateNote')} · ${t('platform.tickets.fromTeam', { name: message.author_name })}`
                    : t('platform.tickets.fromTeam', { name: message.author_name })
              } · ${timeText(message.created_at)}`}
            </Text>
            <Text>{message.body}</Text>
          </Tile>
        ))}
      </View>
      <TextField
        label={t('platform.tickets.reply')}
        placeholder={t('platform.tickets.replyPlaceholder')}
        value={body}
        onChangeText={setBody}
        multiline
        numberOfLines={4}
        className="min-h-[96px]"
        error={error ?? undefined}
      />
      <View className="flex-row items-center gap-2">
        <Button
          size="sm"
          variant="ghost"
          label={t('platform.tickets.addNote')}
          disabled={!body.trim() || reply.isPending}
          onPress={() => send(true)}
        />
        <View className="flex-1" />
        <Button
          label={t('platform.tickets.send')}
          disabled={!body.trim()}
          loading={reply.isPending}
          onPress={() => send(false)}
        />
      </View>
    </Tile>
  );
}
