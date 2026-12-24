import { router } from 'expo-router';
import { Bell, CheckCheck } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { ChoiceChips } from '@/components/editor';
import { ListSearch } from '@/components/listSearch';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  Segmented,
  Skeleton,
  Text,
  useToast,
} from '@/components/ui';
import { StandaloneScreen } from '@/features/shell/StandaloneScreen';
import { cn } from '@/lib/cn';
import { formatMoment } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { matchesText } from '@/lib/search';
import type { InboxItem } from '@/services/notificationsApi';

import { kindStyle } from './kindStyle';
import { useInbox, useMarkAllRead, useMarkRead, useUnreadCount } from './queries';

/**
 * Inbox (canvas X-Notifications, W-Notifications): newest first; tapping a
 * row marks it read and opens its screen. All / Unread as chips on phones
 * and a segmented control on wide screens; "Mark all read" in the phone
 * top bar and beside the filter on wide screens.
 */
export function NotificationsScreen() {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const toast = useToast();
  const inbox = useInbox();
  const unread = useUnreadCount();
  const markRead = useMarkRead();
  const markAllRead = useMarkAllRead();
  const [query, setQuery] = useState('');
  const [show, setShow] = useState<'all' | 'unread'>('all');
  const loaded = inbox.data?.pages.flatMap((page) => page.items) ?? [];
  const unreadCount = unread.data ?? loaded.filter((item) => item.readAt === null).length;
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

  const markAll = hasUnread ? (
    <Button
      label={t('notifications.markAllRead')}
      icon={CheckCheck}
      variant="ghost"
      size="sm"
      loading={markAllRead.isPending}
      onPress={() => markAllRead.mutate(undefined, { onError: showError })}
    />
  ) : null;
  const showOptions = [
    { value: 'all' as const, label: t('common.all') },
    {
      value: 'unread' as const,
      label:
        unreadCount > 0
          ? t('notifications.unreadWithCount', { count: unreadCount })
          : t('notifications.unreadOnly'),
    },
  ];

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
      <View className="gap-3">
        {wide ? (
          <View className="flex-row items-center justify-between gap-3">
            <Segmented
              label={t('notifications.show')}
              options={showOptions}
              value={show}
              onChange={setShow}
              className="w-64"
            />
            {markAll}
          </View>
        ) : (
          <ChoiceChips
            label={t('notifications.show')}
            options={showOptions}
            value={show}
            onChange={setShow}
            oneLine
          />
        )}
        <ListSearch value={query} onChangeText={setQuery} hint={t('notifications.searchHint')} />
        {items.length === 0 ? (
          <EmptyState icon={Bell} message={t('common.noMatch')} />
        ) : (
          <Card padded={false}>
            {items.map((item, index) => (
              <InboxRow key={item.id} item={item} first={index === 0} onPress={() => open(item)} />
            ))}
          </Card>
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
    <StandaloneScreen
      title={t('shell.notifications')}
      subtitle={
        unreadCount > 0 ? t('notifications.unreadCount', { count: unreadCount }) : undefined
      }
      headerRight={wide ? null : markAll}
    >
      <View className="w-full max-w-reading gap-3 self-center">{content}</View>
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
      // Canvas X-Notifications row: 14/16 padding, tile, title and time, a
      // 14/20 muted body, and a yellow dot with an ink ring while unread.
      className={cn(
        'min-h-14 flex-row items-start gap-3 px-4 py-3.5 hover:bg-subtle active:bg-subtle',
        !first && 'border-t border-default',
      )}
    >
      <View
        aria-hidden
        className={cn('h-10 w-10 items-center justify-center rounded-lg', look.tint)}
      >
        <Icon icon={look.icon} size={20} tone={look.tone} />
      </View>
      <View className="min-w-0 flex-1">
        <View className="flex-row items-start justify-between gap-2">
          <Text variant="bodyStrong" className="flex-1">
            {item.title}
          </Text>
          <Text variant="caption" tone="muted" numeric>
            {when}
          </Text>
        </View>
        <Text tone="muted" numberOfLines={4} className="text-label leading-5">
          {item.body}
        </Text>
      </View>
      {unread ? (
        <View
          aria-hidden
          style={{ borderWidth: 2 }}
          className="mt-1.5 h-2.5 w-2.5 rounded-full border-ink bg-accent"
        />
      ) : null}
    </Pressable>
  );
}
