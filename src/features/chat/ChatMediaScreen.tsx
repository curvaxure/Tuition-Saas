import { ChevronLeft, FileText, Link2 } from 'lucide-react-native';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, Skeleton, Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { openFile } from '@/services/openFile';
import type { ChatMessage } from '@/services/chatApi';

import { fileSize, linkDomain, timeLabel } from './format';
import { MediaThumb } from './MediaThumb';
import { useChatMedia, useConversation } from './queries';

type Tab = 'media' | 'links' | 'docs';

/** Media, links and docs of one chat (canvas "MEDIA, LINKS, DOCS"). */
export function ChatMediaScreen({ id }: { id: string }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const conversation = useConversation(id);
  const media = useChatMedia(id);
  const [tab, setTab] = useState<Tab>('media');
  const items = media.data ?? [];
  const photos = items.filter((m) => m.kind === 'image');
  const links = items.filter((m) => m.kind === 'link');
  const docs = items.filter((m) => m.kind === 'file');
  const counts: Record<Tab, number> = {
    media: photos.length,
    links: links.length,
    docs: docs.length,
  };
  const back = () => (router.canGoBack() ? router.back() : router.replace(`/chat/${id}/info`));
  const who = (m: ChatMessage) => (m.mine ? t('chat.you') : (m.senderName ?? ''));
  const meta = (m: ChatMessage) =>
    t('chat.mediaScreen.meta', { who: who(m), at: timeLabel(m.createdAt, t) });
  const empty = {
    media: 'chat.mediaScreen.emptyMedia',
    links: 'chat.mediaScreen.emptyLinks',
    docs: 'chat.mediaScreen.emptyDocs',
  } as const;

  return (
    <View className="flex-1 bg-base">
      <View
        style={{ paddingTop: insets.top + 8 }}
        className="flex-row items-center gap-1 px-2 pb-2"
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('chat.mediaScreen.back')}
          onPress={back}
          className="h-12 w-10 items-center justify-center"
        >
          <Icon icon={ChevronLeft} size={24} />
        </Pressable>
        <View className="min-w-0 flex-1">
          <Text variant="title" className="font-bold" numberOfLines={1} accessibilityRole="header">
            {conversation.data?.title ?? ''}
          </Text>
          <Text variant="small" tone="muted" className="font-medium">
            {t('chat.mediaScreen.subtitle')}
          </Text>
        </View>
      </View>
      <View className="px-4 pb-2 pt-1">
        <View accessibilityRole="tablist" className="flex-row rounded-xl bg-subtle p-1">
          {(['media', 'links', 'docs'] as const).map((key) => (
            <Pressable
              key={key}
              accessibilityRole="tab"
              aria-selected={tab === key}
              onPress={() => setTab(key)}
              className={cn(
                'h-10 flex-1 items-center justify-center rounded-lg',
                tab === key && 'bg-surface shadow-sm',
              )}
            >
              <Text variant="small" className={cn('font-semibold', tab !== key && 'text-muted')}>
                {t(`chat.mediaScreen.tabs.${key}`, { count: counts[key] })}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      <ScrollView contentContainerClassName="w-full max-w-reading self-center gap-3 px-4 pb-10 pt-2">
        {media.isPending ? (
          <Skeleton className="h-24 w-full" />
        ) : counts[tab] === 0 ? (
          <Text tone="muted" className="px-6 py-10 text-center">
            {t(empty[tab])}
          </Text>
        ) : tab === 'media' ? (
          <View className="flex-row flex-wrap gap-2">
            {photos.map((m, i) => (
              <View key={m.id} className="w-1/3 grow basis-24">
                <MediaThumb message={m} index={i} />
              </View>
            ))}
          </View>
        ) : (
          <View className="rounded-card border border-default bg-surface">
            {(tab === 'links' ? links : docs).map((m, i) => (
              <Pressable
                key={m.id}
                accessibilityRole={tab === 'links' ? 'link' : 'button'}
                onPress={() =>
                  tab === 'links'
                    ? m.linkUrl && void Linking.openURL(m.linkUrl)
                    : m.fileId && void openFile(m.fileId)
                }
                className={cn(
                  'min-h-14 flex-row items-center gap-3 px-4 py-3 hover:bg-subtle',
                  i > 0 && 'border-t border-default',
                )}
              >
                <View
                  className={cn(
                    'h-9 w-9 items-center justify-center rounded-lg',
                    tab === 'links' ? 'bg-accent2-soft' : 'bg-error-soft',
                  )}
                >
                  <Icon
                    icon={tab === 'links' ? Link2 : FileText}
                    size={20}
                    tone={tab === 'links' ? 'accent2' : 'error'}
                  />
                </View>
                <View className="min-w-0 flex-1">
                  <Text variant="bodyStrong" numberOfLines={2}>
                    {tab === 'links' ? (m.body ?? linkDomain(m.linkUrl)) : m.fileName}
                  </Text>
                  <Text
                    variant="small"
                    tone={tab === 'links' ? 'accent2' : 'muted'}
                    numberOfLines={1}
                  >
                    {tab === 'links' ? linkDomain(m.linkUrl) : fileSize(m.fileSize)}
                  </Text>
                  <Text variant="caption" tone="muted">
                    {meta(m)}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
