import { router } from 'expo-router';
import { Bell, CheckCheck } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { FilterButton } from '@/components/filterButton';
import { ListSearch } from '@/components/listSearch';
import { Button, EmptyState, ErrorState, Icon, Skeleton, Text, useToast } from '@/components/ui';
import { StandaloneScreen } from '@/features/shell/StandaloneScreen';
import { cn } from '@/lib/cn';
import { formatMoment } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { matchesText } from '@/lib/search';
import type { InboxItem } from '@/services/notificationsApi';

import { kindStyle } from './kindStyle';
import { useInbox, useMarkAllRead, useMarkRead, useUnreadCount } from './queries';

/** Inbox: newest first; tapping a row marks it read and opens its screen. */
export function NotificationsScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const inbox = useInbox();
  const unread = useUnreadCount();
  const markRead = useMarkRead();
  const markAllRead = useMarkAllRead();
  const [query, setQuery] = useState('');
  const [show, setShow] = useState<'all' | 'unread'>('all');
  const loaded = inbox.data?.pages.flatMap((page) => page.items) ?? [];
  const hasUnread = (unread.data ?? 0) > 0 || loaded.some((item) => item.readAt === null);
  // Search and the Unread filter work on the pages loaded so far.
  const items = loaded.filter(
    (item) =>
      (show === 'all' || item.readAt === null) && matchesText(query, [item.title, item.body]),
  );

  const showError = (error: unknown) => toast.show(t(toAppError(error).messageKey), 'error');

  const open = (item: InboxItem) => {
    if (item.readAt === null) markRead.mutate(item.id, { onError: showError });
    if (item.screen) router.push(item.screen as never);
  };

  let content;
  if (inbox.isPending) {
    content = (
      <View className="gap-3" accessibilityLabel={t('notifications.loading')}>
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </View>
    );
  } else if (inbox.isError) {
    content = (
      <ErrorState
        message={t(toAppError(inbox.error).messageKey)}
        onRetry={() => void inbox.refetch()}
      />
    );
  } else if (loaded.length === 0) {
    content = <EmptyState icon={Bell} message={t('shell.noNotifications')} />;
  } else {
    content = (
      <View className="gap-4">
        <ListSearch
          value={query}
          onChangeText={setQuery}
          hint={t('notifications.searchHint')}
          filter={
            <FilterButton
              title={t('notifications.show')}
              value={show}
              onChange={setShow}
              options={[
                { value: 'all' as const, label: t('common.all') },
                { value: 'unread' as const, label: t('notifications.unreadOnly') },
              ]}
            />
          }
        />
        {items.length === 0 ? (
          <EmptyState icon={Bell} message={t('common.noMatch')} />
        ) : (
          <View className="overflow-hidden rounded-2xl border border-default bg-surface">
            {items.map((item, index) => (
              <InboxRow key={item.id} item={item} first={index === 0} onPress={() => open(item)} />
            ))}
          </View>
        )}
        {inbox.hasNextPage ? (
          <Button
            label={t('notifications.showOlder')}
            variant="secondary"
            align="center"
            loading={inbox.isFetchingNextPage}
            onPress={() => void inbox.fetchNextPage()}
          />
        ) : null}
      </View>
    );
  }

  return (
    <StandaloneScreen title={t('shell.notifications')}>
      <View className="w-full max-w-reading gap-4 self-center">
        {hasUnread ? (
          <View className="flex-row justify-end">
            <Button
              label={t('notifications.markAllRead')}
              icon={CheckCheck}
              variant="ghost"
              loading={markAllRead.isPending}
              onPress={() => markAllRead.mutate(undefined, { onError: showError })}
            />
          </View>
        ) : null}
        {content}
      </View>
    </StandaloneScreen>
  );
}

function InboxRow({
  item,
  first,
  onPress,
}: {
  item: InboxItem;
  first: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const unread = item.readAt === null;
  const when = formatMoment(item.createdAt);
  const look = kindStyle(item.kind);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[unread ? t('notifications.unread') : null, item.title, item.body, when]
        .filter((part): part is string => Boolean(part))
        .map((part) => part.replace(/[.!?]\s*$/, ''))
        .join('. ')}
      onPress={onPress}
      className={cn(
        'min-h-14 flex-row gap-3 px-4 py-3 active:bg-subtle',
        !first && 'border-t border-default',
      )}
    >
      <View aria-hidden>
        <View className={cn('h-10 w-10 items-center justify-center rounded-full', look.tint)}>
          <Icon icon={look.icon} size={20} tone={look.tone} />
        </View>
        {unread ? (
          <View className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-surface bg-accent" />
        ) : null}
      </View>
      <View className="flex-1 gap-1">
        <View className="flex-row items-start gap-2">
          <Text variant={unread ? 'bodyStrong' : 'body'} className="flex-1">
            {item.title}
          </Text>
          <Text variant="caption" tone="muted" numeric>
            {when}
          </Text>
        </View>
        <Text variant="small" tone="secondary" numberOfLines={4}>
          {item.body}
        </Text>
      </View>
    </Pressable>
  );
}
