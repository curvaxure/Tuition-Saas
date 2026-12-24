import { MessageCircleQuestion } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ChoiceChips, PageBody, QueryView, SectionHeader } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import {
  Button,
  Card,
  EmptyState,
  ListItem,
  StatusLabel,
  Text,
  TextField,
  useToast,
} from '@/components/ui';
import { formatMoment } from '@/lib/dates';
import type { SupportTicket, TicketCategory } from '@/services/policiesApi';

import { useCloseTicket, useOpenTicket, useReplyTicket, useTickets } from './queries';

const STATUS = { open: 'pending', answered: 'approved', closed: 'cancelled' } as const;
const CATEGORIES: readonly TicketCategory[] = ['question', 'problem', 'billing', 'feature'];

/**
 * Centre head and office staff write to the platform team (canvas
 * W-P-Tickets is the team's side). One conversation per question; the
 * team replies here and by email.
 */
export function SupportTicketsScreen() {
  const { t } = useTranslation();
  const tickets = useTickets();
  const [writing, setWriting] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const open = tickets.data?.find((ticket) => ticket.id === openId) ?? null;

  return (
    <PageBody>
      <View className="w-full max-w-reading gap-3">
        <SectionHeader
          title={t('policies.tickets.title')}
          pageTitle
          actionLabel={writing || open ? undefined : t('policies.tickets.new')}
          onAction={() => setWriting(true)}
        />
        {writing ? <NewTicket onDone={() => setWriting(false)} /> : null}
        {open ? <TicketThread ticket={open} onBack={() => setOpenId(null)} /> : null}
        {!open ? (
          <QueryView
            pending={tickets.isPending}
            error={tickets.isError}
            onRetry={() => void tickets.refetch()}
          >
            {(tickets.data ?? []).length === 0 ? (
              writing ? null : (
                <EmptyState
                  icon={MessageCircleQuestion}
                  message={t('policies.tickets.none')}
                  actionLabel={t('policies.tickets.new')}
                  onAction={() => setWriting(true)}
                />
              )
            ) : (
              <Card padded={false}>
                {(tickets.data ?? []).map((ticket, index) => (
                  <ListItem
                    key={ticket.id}
                    title={ticket.subject}
                    subtitle={`${t(`policies.tickets.categories.${ticket.category}`)} · ${formatMoment(ticket.updatedAt)}`}
                    onPress={() => setOpenId(ticket.id)}
                    right={
                      <StatusLabel
                        status={STATUS[ticket.status]}
                        label={t(`policies.tickets.status.${ticket.status}`)}
                      />
                    }
                    className={index > 0 ? 'border-t border-default' : undefined}
                  />
                ))}
              </Card>
            )}
          </QueryView>
        ) : null}
      </View>
    </PageBody>
  );
}

function NewTicket({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const openTicket = useOpenTicket();
  const toast = useToast();
  const error = useSaveError(openTicket.error);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<TicketCategory>('question');
  const [checked, setChecked] = useState(false);
  const subjectError =
    checked && subject.trim().length < 3 ? t('policies.tickets.subjectRequired') : undefined;
  const bodyError = checked && !body.trim() ? t('policies.tickets.bodyRequired') : undefined;

  const onSend = () => {
    setChecked(true);
    if (subject.trim().length < 3 || !body.trim()) return;
    openTicket.mutate(
      { subject: subject.trim(), body: body.trim(), category },
      {
        onSuccess: () => {
          toast.show(t('policies.tickets.sent'));
          onDone();
        },
      },
    );
  };

  return (
    <Card className="gap-3">
      <Text variant="heading">{t('policies.tickets.new')}</Text>
      <ChoiceChips<TicketCategory>
        label={t('policies.tickets.category')}
        value={category}
        onChange={setCategory}
        options={CATEGORIES.map((c) => ({
          value: c,
          label: t(`policies.tickets.categories.${c}`),
        }))}
      />
      <TextField
        label={t('policies.tickets.subject')}
        value={subject}
        onChangeText={setSubject}
        maxLength={120}
        error={subjectError}
      />
      <TextField
        label={t('policies.tickets.body')}
        value={body}
        onChangeText={setBody}
        maxLength={4000}
        multiline
        error={bodyError}
      />
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <Button
          label={t('policies.tickets.send')}
          loading={openTicket.isPending}
          onPress={onSend}
        />
        <Button label={t('common.cancel')} variant="outline" onPress={onDone} />
      </View>
    </Card>
  );
}

function TicketThread({ ticket, onBack }: { ticket: SupportTicket; onBack: () => void }) {
  const { t } = useTranslation();
  const reply = useReplyTicket();
  const close = useCloseTicket();
  const toast = useToast();
  const error = useSaveError(reply.error ?? close.error);
  const [body, setBody] = useState('');
  const closed = ticket.status === 'closed';

  return (
    <View className="gap-3">
      <Button label={t('shell.back')} variant="ghost" onPress={onBack} align="start" />
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Text variant="title" className="flex-1">
          {ticket.subject}
        </Text>
        <StatusLabel
          status={STATUS[ticket.status]}
          label={t(`policies.tickets.status.${ticket.status}`)}
        />
      </View>
      {ticket.messages.map((message) => (
        <Card
          key={message.id}
          className={message.fromPlatform ? 'gap-1 border-accent bg-accent-soft' : 'gap-1'}
        >
          <Text variant="small" tone="secondary">
            {message.fromPlatform ? t('policies.tickets.support') : message.authorName} ·{' '}
            {formatMoment(message.createdAt)}
          </Text>
          <Text>{message.body}</Text>
        </Card>
      ))}
      {closed ? null : (
        <Card className="gap-3">
          <TextField
            label={t('policies.tickets.reply')}
            placeholder={t('policies.tickets.replyPlaceholder')}
            value={body}
            onChangeText={setBody}
            maxLength={4000}
            multiline
          />
          {error ? (
            <Text tone="error" accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          <View className="flex-row flex-wrap gap-2">
            <Button
              label={t('policies.tickets.send')}
              loading={reply.isPending}
              disabled={!body.trim()}
              onPress={() =>
                reply.mutate({ id: ticket.id, body: body.trim() }, { onSuccess: () => setBody('') })
              }
            />
            <Button
              label={t('policies.tickets.close')}
              variant="outline"
              loading={close.isPending}
              onPress={() =>
                close.mutate(ticket.id, {
                  onSuccess: () => toast.show(t('policies.tickets.closed')),
                })
              }
            />
          </View>
        </Card>
      )}
    </View>
  );
}
