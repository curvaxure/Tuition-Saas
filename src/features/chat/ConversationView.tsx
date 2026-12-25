import { ChevronLeft, EllipsisVertical } from 'lucide-react-native';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, ErrorState, Icon, Skeleton, Text, useToast } from '@/components/ui';
import { cn } from '@/lib/cn';
import { newClientId } from '@/lib/clientId';
import { toAppError } from '@/lib/errors';
import type { ChatConversation, ChatMessage, NewMessage } from '@/services/chatApi';

import { ChatAvatar } from './ChatAvatar';
import { ChatMenu } from './ChatMenu';
import { Composer } from './Composer';
import { ConfirmSheet } from './ConfirmSheet';
import { conversationRows, type ConversationRow } from './format';
import { MessageBubble, type SendState } from './MessageBubble';
import { useConversation, useMarkRead, useMessages, useSendMessage } from './queries';
import { useChatActions } from './useChatActions';

interface Pending {
  clientId: string;
  message: NewMessage;
  state: Exclude<SendState, 'sent'>;
  at: string;
}

/**
 * One chat (canvas "CONVERSATION"): header with the other person or the
 * group, messages with day dividers and ticks, and the composer (or why
 * the person cannot send). `onBack` is left out beside the list on wide
 * screens.
 */
export function ConversationView({
  id,
  meId,
  meName,
  onBack,
  insetTop = true,
}: {
  id: string;
  meId: string;
  meName: string;
  onBack?: () => void;
  insetTop?: boolean;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const conversation = useConversation(id);
  const messages = useMessages(id);
  const send = useSendMessage();
  const markRead = useMarkRead();
  const [pending, setPending] = useState<Pending[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const actions = useChatActions(conversation.data, meId, onBack);
  const c = conversation.data;

  const loaded = useMemo(() => (messages.data?.pages ?? []).flat(), [messages.data]);
  const newestId = loaded[0]?.id;
  const lastRead = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!newestId || lastRead.current === newestId) return;
    lastRead.current = newestId;
    markRead.mutate(id);
    // markRead is a fresh object each render; the message id decides.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newestId, id]);

  const rows = useMemo(() => {
    const oldestFirst = [...loaded].reverse();
    const known = new Set(loaded.map((m) => m.id));
    const local: ChatMessage[] = pending
      .filter((p) => !known.has(p.clientId))
      .map((p) => ({
        id: p.clientId,
        kind: p.message.kind,
        senderId: meId,
        senderName: meName,
        senderRole: null,
        body: p.message.kind === 'file' ? null : (p.message.body ?? null),
        fileId: p.message.kind === 'image' || p.message.kind === 'file' ? p.message.fileId : null,
        fileName: null,
        fileMime: null,
        fileSize: null,
        linkUrl: p.message.kind === 'link' ? p.message.url : null,
        event: null,
        targetName: null,
        createdAt: p.at,
        mine: true,
        readByAll: false,
      }));
    return conversationRows([...oldestFirst, ...local], {
      isGroup: c?.kind === 'group',
      meId,
      meName,
      t,
    }).reverse();
  }, [loaded, pending, c?.kind, meId, meName, t]);

  const deliver = (item: Pending) => {
    setPending((list) => [
      ...list.filter((p) => p.clientId !== item.clientId),
      { ...item, state: 'sending' },
    ]);
    send.mutate(
      { id, message: item.message, clientId: item.clientId },
      {
        onSuccess: async () => {
          await messages.refetch();
          setPending((list) => list.filter((p) => p.clientId !== item.clientId));
        },
        onError: (error) => {
          setPending((list) =>
            list.map((p) => (p.clientId === item.clientId ? { ...p, state: 'failed' } : p)),
          );
          toast.show(t(toAppError(error).messageKey), 'error');
        },
      },
    );
  };

  const onSend = (message: NewMessage) =>
    deliver({ clientId: newClientId(), message, state: 'sending', at: new Date().toISOString() });

  if (conversation.isError) {
    return (
      <View className="flex-1 bg-surface" style={insetTop ? { paddingTop: insets.top } : undefined}>
        <ErrorState
          message={t(toAppError(conversation.error).messageKey)}
          onRetry={() => void conversation.refetch()}
        />
      </View>
    );
  }

  const stateOf = (rowId: string): SendState =>
    pending.find((p) => p.clientId === rowId)?.state ?? 'sent';
  const renderRow = ({ item }: { item: ConversationRow }) => {
    if (item.type === 'day') {
      return (
        <Text
          variant="caption"
          tone="muted"
          className="my-1 self-center rounded-md border border-default bg-surface px-2.5 py-0.5 font-semibold"
        >
          {item.label}
        </Text>
      );
    }
    if (item.type === 'system') {
      return (
        <Text
          variant="caption"
          className="my-1 self-center rounded-lg bg-accent-soft px-3 py-1 text-center font-semibold text-accent"
        >
          {item.text}
        </Text>
      );
    }
    const state = stateOf(item.key);
    const retry = pending.find((p) => p.clientId === item.key);
    return (
      <MessageBubble
        message={item.message}
        showName={item.showName}
        state={state}
        onRetry={retry ? () => deliver(retry) : undefined}
      />
    );
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-surface"
    >
      <Header
        conversation={c}
        onBack={onBack}
        onMenu={() => setMenuOpen(true)}
        insetTop={insetTop}
      />
      <View className="flex-1 bg-subtle">
        {messages.isPending || conversation.isPending ? (
          <View className="gap-3 p-4">
            <Skeleton className="h-10 w-64" />
            <Skeleton className="w-48 h-10 self-end" />
            <Skeleton className="h-10 w-64" />
          </View>
        ) : (
          <FlatList
            inverted
            data={rows}
            keyExtractor={(row) => row.key}
            renderItem={renderRow}
            contentContainerClassName="gap-1.5 px-3 pb-3 pt-4"
            onEndReached={() => messages.hasNextPage && void messages.fetchNextPage()}
            onEndReachedThreshold={0.3}
            ListFooterComponent={
              messages.isFetchingNextPage ? <ActivityIndicator className="py-2" /> : undefined
            }
            ListEmptyComponent={
              <Text
                tone="muted"
                className="py-10 text-center"
                style={{ transform: [{ scaleY: -1 }] }}
              >
                {t('chat.noMessagesHere')}
              </Text>
            }
          />
        )}
      </View>
      {c ? <Footer conversation={c} onSend={onSend} onUnblock={actions.unblock} /> : null}
      <ChatMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        conversation={c}
        danger={actions.danger}
        onToggle={actions.toggle}
        onDanger={actions.run}
      />
      <ConfirmSheet {...actions.confirm} />
    </KeyboardAvoidingView>
  );
}

function Header({
  conversation: c,
  onBack,
  onMenu,
  insetTop,
}: {
  conversation: ChatConversation | undefined;
  onBack?: () => void;
  onMenu: () => void;
  insetTop: boolean;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const group = c?.kind === 'group';
  const sub = !c
    ? ''
    : group
      ? c.memberNames.map((n) => n ?? t('chat.you')).join(', ')
      : [c.otherRole ? t(`chat.roles.${c.otherRole}`) : '', c.otherDetail ?? t('chat.allBranches')]
          .filter(Boolean)
          .join(' · ');
  return (
    <View
      style={insetTop ? { paddingTop: insets.top + 10 } : undefined}
      className={cn(
        'flex-row items-center gap-1 border-b border-default bg-surface px-1.5 pb-2.5',
        !insetTop && 'pt-2.5',
      )}
    >
      {onBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('chat.conversation.back')}
          onPress={onBack}
          className="h-12 w-10 items-center justify-center"
        >
          <Icon icon={ChevronLeft} size={24} />
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('chat.conversation.openInfo')}
        disabled={!c}
        onPress={() => c && router.push(`/chat/${c.id}/info`)}
        className="min-w-0 flex-1 flex-row items-center gap-2.5 rounded-lg px-1.5 py-1 hover:bg-subtle"
      >
        <ChatAvatar
          name={c?.title ?? ''}
          role={c?.otherRole}
          fileId={c?.otherAvatarFileId}
          group={group}
        />
        <View className="min-w-0 flex-1">
          <Text variant="heading" className="font-bold" numberOfLines={1}>
            {c?.title ?? ''}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {sub}
          </Text>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('chat.conversation.more')}
        onPress={onMenu}
        className="h-12 w-12 items-center justify-center rounded-full hover:bg-subtle"
      >
        <Icon icon={EllipsisVertical} size={24} />
      </Pressable>
    </View>
  );
}

function Footer({
  conversation: c,
  onSend,
  onUnblock,
}: {
  conversation: ChatConversation;
  onSend: (message: NewMessage) => void;
  onUnblock: () => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  if (c.canSend) return <Composer onSend={onSend} />;
  const bar = (children: React.ReactNode) => (
    <View
      style={{ paddingBottom: Math.max(insets.bottom, 20) }}
      className="flex-row items-center justify-center gap-2.5 border-t border-default bg-surface px-4 pt-3.5"
    >
      {children}
    </View>
  );
  if (c.hasBlocked) {
    return bar(
      <>
        <Text tone="muted">{t('chat.conversation.youBlocked', { name: c.title })}</Text>
        <Button variant="secondary" label={t('chat.conversation.unblock')} onPress={onUnblock} />
      </>,
    );
  }
  if (c.hasLeft) return bar(<Text tone="muted">{t('chat.conversation.youLeft')}</Text>);
  if (c.blockedMe) return bar(<Text tone="muted">{t('chat.conversation.blockedYou')}</Text>);
  return bar(<Text tone="muted">{t('chat.conversation.notAllowed')}</Text>);
}
