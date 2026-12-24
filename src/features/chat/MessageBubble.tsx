import { CheckCheck, FileText, ImageIcon } from 'lucide-react-native';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, View } from 'react-native';

import { useFileLink } from '@/components/files/FileViewer';
import { Icon, Image, Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatIstTime } from '@/lib/dates';
import { openFile } from '@/services/openFile';
import { useTheme } from '@/theme/ThemeProvider';
import type { ChatMessage } from '@/services/chatApi';

import { ChatAvatar } from './ChatAvatar';
import { fileSize, linkDomain, roleStyle } from './format';

export type SendState = 'sent' | 'sending' | 'failed';

/**
 * One message (canvas `.m`): mine on the right in yellow, others on the
 * left in white; in groups others carry their avatar, name and role.
 */
export const MessageBubble = memo(function MessageBubble({
  message,
  showName,
  state = 'sent',
  onRetry,
}: {
  message: ChatMessage;
  showName: boolean;
  state?: SendState;
  onRetry?: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const mine = message.mine;
  const style = roleStyle(message.senderRole);

  return (
    <View className={cn('flex-row items-end gap-2', mine && 'flex-row-reverse')}>
      {showName ? (
        <ChatAvatar name={message.senderName ?? ''} role={message.senderRole} size="sm" />
      ) : null}
      <Pressable
        disabled={state !== 'failed'}
        onPress={onRetry}
        accessibilityHint={state === 'failed' ? t('chat.conversation.failed') : undefined}
        className={cn(
          'max-w-bubble rounded-3xl px-3 pb-1 pt-1.5',
          mine ? 'rounded-br-md bg-accent' : 'rounded-bl-md border-b border-default bg-surface',
        )}
      >
        {showName ? (
          <Text variant="caption" className="font-bold">
            <Text variant="caption" className={cn('font-bold', style.text)}>
              {message.senderName}
            </Text>
            <Text variant="caption" tone="muted">
              {message.senderRole ? ` · ${t(`chat.roles.${message.senderRole}`)}` : ''}
            </Text>
          </Text>
        ) : null}
        <Body message={message} />
        <View className="mt-0.5 flex-row items-center justify-end gap-1">
          <Text variant="caption" className={mine ? 'text-secondary' : 'text-muted'}>
            {state === 'sending'
              ? t('chat.conversation.sending')
              : state === 'failed'
                ? t('chat.conversation.failed')
                : formatIstTime(message.createdAt)}
          </Text>
          {mine && state === 'sent' ? (
            <View
              accessibilityLabel={
                message.readByAll ? t('chat.conversation.read') : t('chat.conversation.delivered')
              }
            >
              <CheckCheck
                size={16}
                strokeWidth={2}
                color={
                  message.readByAll ? colors['--accent-secondary'] : colors['--text-secondary']
                }
              />
            </View>
          ) : null}
        </View>
      </Pressable>
    </View>
  );
});

function Body({ message }: { message: ChatMessage }) {
  const { t } = useTranslation();
  if (message.kind === 'image') {
    return (
      <View className="gap-1">
        <Photo fileId={message.fileId} name={message.fileName ?? t('chat.conversation.photo')} />
        {message.body ? <Text className="text-body">{message.body}</Text> : null}
      </View>
    );
  }
  if (message.kind === 'file') {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('chat.conversation.openFile', { name: message.fileName ?? '' })}
        disabled={!message.fileId}
        onPress={() => message.fileId && void openFile(message.fileId)}
        className="gap-2.5 px-2.5 my-1 min-w-48 flex-row items-center rounded-lg border border-default bg-subtle py-2"
      >
        <View className="h-10 w-9 items-center justify-center rounded-md bg-error-soft">
          <Icon icon={FileText} size={20} tone="error" />
        </View>
        <View className="min-w-0 shrink">
          <Text variant="small" className="font-semibold" numberOfLines={2}>
            {message.fileName}
          </Text>
          <Text variant="caption" tone="muted">
            {fileSize(message.fileSize)}
          </Text>
        </View>
      </Pressable>
    );
  }
  if (message.kind === 'link') {
    return (
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={t('chat.conversation.openLink', { url: message.linkUrl ?? '' })}
        onPress={() => message.linkUrl && void Linking.openURL(message.linkUrl)}
        className="px-2.5 my-1 rounded-md border-l-4 border-ink bg-subtle py-1.5"
      >
        {message.body ? (
          <Text variant="small" className="font-semibold">
            {message.body}
          </Text>
        ) : null}
        <Text variant="small" tone="accent2" className="underline">
          {linkDomain(message.linkUrl)}
        </Text>
      </Pressable>
    );
  }
  return <Text className="text-body">{message.body}</Text>;
}

/** A photo in a bubble: the image once its link loads, else the canvas placeholder. */
function Photo({ fileId, name }: { fileId: string | null; name: string }) {
  const { t } = useTranslation();
  const link = useFileLink(fileId);
  const url = link.data?.url;
  return (
    <Pressable
      accessibilityRole="imagebutton"
      accessibilityLabel={name}
      disabled={!fileId}
      onPress={() => fileId && void openFile(fileId)}
      className="my-1 h-photo w-photo items-center justify-center overflow-hidden rounded-lg bg-subtle"
    >
      {url && fileId ? (
        <Image
          source={{ uri: url, cacheKey: fileId }}
          className="h-full w-full"
          contentFit="cover"
        />
      ) : (
        <View className="items-center gap-1.5">
          <Icon icon={ImageIcon} size={24} tone="muted" />
          <Text variant="small" tone="muted" className="font-semibold">
            {t('chat.conversation.photo')}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
