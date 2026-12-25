import {
  CircleX,
  Clock,
  MessageSquarePlus,
  Search,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react-native';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, View } from 'react-native';

import { ErrorState, Icon, Skeleton, Text } from '@/components/ui';
import { toAppError } from '@/lib/errors';
import type { ChatListRow, GroupRequest } from '@/services/chatApi';

import { ChatRow } from './ChatRow';
import { ChatSearch, FilterChip } from './ChatSearch';
import { NewChatSheet } from './NewChatSheet';
import { RequestsSheet } from './RequestsSheet';
import { timeLabel } from './format';
import { useChatAbilities, useChatList, useGroupRequests } from './queries';

type Filter = 'all' | 'unread' | 'favourites' | 'groups';

/** The canvas chat list: search, filters, requests, chats, New chat. */
export function ChatListPane({
  meId,
  selectedId,
  onOpen,
}: {
  meId: string;
  selectedId?: string | null;
  onOpen: (id: string) => void;
}) {
  const { t } = useTranslation();
  const list = useChatList();
  const abilities = useChatAbilities();
  const requests = useGroupRequests();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [sheet, setSheet] = useState<'new' | 'requests' | null>(null);

  const rows = useMemo(() => list.data ?? [], [list.data]);
  const unreadCount = rows.filter((r) => r.unread > 0).length;
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r: ChatListRow) => {
      if (filter === 'unread' && r.unread === 0) return false;
      if (filter === 'favourites' && !r.isFavourite) return false;
      if (filter === 'groups' && r.kind !== 'group') return false;
      return !q || r.title.toLowerCase().includes(q);
    });
  }, [rows, filter, query]);

  const all = requests.data ?? [];
  const pending = all.filter((r) => r.status === 'pending' && r.canDecide);
  const mine = all.filter((r) => r.mine && r.status !== 'active');
  const showBanner = (abilities.data?.canApprove ?? false) && pending.length > 0;

  const emptyText = query.trim()
    ? t('chat.empty.search', { query: query.trim() })
    : t(`chat.empty.${filter}`);

  const header = (
    <View>
      {showBanner ? (
        <View className="px-4 pb-2">
          <Pressable
            accessibilityRole="button"
            onPress={() => setSheet('requests')}
            className="flex-row items-center gap-3 rounded-card bg-accent-soft px-3.5 py-3"
          >
            <View className="h-9 w-9 items-center justify-center rounded-lg bg-surface">
              <Icon icon={ShieldCheck} size={20} tone="accent" />
            </View>
            <View className="min-w-0 flex-1">
              <Text variant="bodyStrong">
                {t('chat.requests.banner', { count: pending.length })}
              </Text>
              <Text variant="small" tone="secondary">
                {t('chat.requests.bannerText')}
              </Text>
            </View>
            <Icon icon={ChevronRight} size={20} />
          </Pressable>
        </View>
      ) : null}
      {mine.map((r) => (
        <MyRequest key={r.id} request={r} />
      ))}
    </View>
  );

  return (
    <View className="flex-1 bg-surface">
      <View className="gap-2.5 px-4 pb-2.5 pt-1">
        <ChatSearch
          value={query}
          onChangeText={setQuery}
          placeholder={t('chat.searchPlaceholder')}
          clearLabel={t('chat.clearSearch')}
        />
        <View accessibilityRole="tablist" className="flex-row flex-wrap gap-2">
          <FilterChip
            label={t('chat.filters.all')}
            on={filter === 'all'}
            onPress={() => setFilter('all')}
          />
          <FilterChip
            label={
              unreadCount
                ? t('chat.filters.unreadCount', { count: unreadCount })
                : t('chat.filters.unread')
            }
            on={filter === 'unread'}
            onPress={() => setFilter('unread')}
          />
          <FilterChip
            label={t('chat.filters.favourites')}
            on={filter === 'favourites'}
            onPress={() => setFilter('favourites')}
          />
          <FilterChip
            label={t('chat.filters.groups')}
            on={filter === 'groups'}
            onPress={() => setFilter('groups')}
          />
        </View>
      </View>
      {list.isError ? (
        <ErrorState
          message={t(toAppError(list.error).messageKey)}
          onRetry={() => void list.refetch()}
        />
      ) : list.isPending ? (
        <View className="gap-3 px-4 py-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </View>
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(r) => r.id}
          ListHeaderComponent={header}
          contentContainerClassName="pb-24"
          renderItem={({ item }) => (
            <ChatRow row={item} meId={meId} selected={item.id === selectedId} onOpen={onOpen} />
          )}
          ListEmptyComponent={
            <View className="items-center gap-2.5 px-6 py-10">
              <View className="h-9 w-9 items-center justify-center rounded-lg bg-subtle">
                <Icon icon={Search} size={20} tone="secondary" />
              </View>
              <Text tone="muted" className="text-center">
                {emptyText}
              </Text>
            </View>
          }
        />
      )}
      <Pressable
        accessibilityRole="button"
        onPress={() => setSheet('new')}
        className="absolute bottom-6 right-4 h-14 flex-row items-center gap-2 rounded-full bg-accent px-5 shadow-lg active:opacity-80"
      >
        <Icon icon={MessageSquarePlus} size={20} tone="onAccent" />
        <Text variant="bodyStrong" tone="onAccent">
          {t('chat.newChat')}
        </Text>
      </Pressable>
      <NewChatSheet
        visible={sheet === 'new'}
        onClose={() => setSheet(null)}
        onOpenChat={onOpen}
        onNewGroup={() => router.push('/chat/new-group')}
      />
      <RequestsSheet visible={sheet === 'requests'} onClose={() => setSheet(null)} requests={all} />
    </View>
  );
}

/** A teacher's own group request: waiting, or rejected (canvas cards). */
function MyRequest({ request }: { request: GroupRequest }) {
  const { t } = useTranslation();
  const waiting = request.status === 'pending';
  return (
    <View className="px-4 pb-2">
      <View className="flex-row items-center gap-3 rounded-card border border-default bg-surface px-3.5 py-3">
        <View
          className={
            waiting
              ? 'h-9 w-9 items-center justify-center rounded-lg bg-warning-soft'
              : 'h-9 w-9 items-center justify-center rounded-lg bg-error-soft'
          }
        >
          <Icon icon={waiting ? Clock : CircleX} size={20} tone={waiting ? 'warning' : 'error'} />
        </View>
        <View className="min-w-0 flex-1">
          <Text variant="bodyStrong" numberOfLines={1}>
            {request.name}
          </Text>
          <Text variant="small" tone={waiting ? 'warning' : 'error'} className="font-semibold">
            {waiting
              ? t('chat.requests.waiting')
              : t('chat.requests.rejectedBy', {
                  name: request.decidedByName ?? t('chat.requests.rejectedByAdmin'),
                })}
          </Text>
          <Text variant="small" tone="muted">
            {t('chat.requests.sentMeta', {
              at: timeLabel(request.createdAt, t),
              count: request.memberCount,
            })}
          </Text>
        </View>
      </View>
    </View>
  );
}
