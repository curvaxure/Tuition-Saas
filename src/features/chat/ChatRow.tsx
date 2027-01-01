import { BellOff, Pin, Star } from 'lucide-react-native';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';
import type { ChatListRow } from '@/services/chatApi';

import { ChatAvatar, RoleTag } from './ChatAvatar';
import { listPreview, timeLabel } from './format';

/** One chat in the list (canvas `.cl`): avatar, name, role, time, preview, marks, unread. */
export const ChatRow = memo(function ChatRow({
  row,
  meId,
  selected,
  onOpen,
}: {
  row: ChatListRow;
  meId: string;
  selected?: boolean;
  onOpen: (id: string) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const hot = row.unread > 0;
  const group = row.kind === 'group';
  const mark = (Glyph: typeof Pin, label: string, filled = false) => (
    <View accessibilityLabel={label} className="items-center justify-center">
      <Glyph
        size={15}
        color={colors['--text-muted']}
        fill={filled ? colors['--text-muted'] : 'none'}
        strokeWidth={2}
      />
    </View>
  );

  return (
    <Pressable
      accessibilityRole="button"
      aria-selected={selected}
      accessibilityHint={hot ? t('chat.unreadA11y', { count: row.unread }) : undefined}
      onPress={() => onOpen(row.id)}
      className={cn(
        'flex-row items-center gap-3 px-4 py-2.5 hover:bg-subtle active:bg-subtle',
        selected && 'bg-subtle',
      )}
    >
      <ChatAvatar
        name={row.title}
        role={row.otherRole}
        fileId={row.otherAvatarFileId}
        group={group}
        size="lg"
      />
      <View className="min-w-0 flex-1 gap-0.5">
        <View className="min-w-0 flex-row items-center gap-1.5">
          <Text variant="bodyStrong" numberOfLines={1} className="shrink">
            {row.title}
          </Text>
          {group ? null : (
            <RoleTag
              role={row.otherRole}
              label={row.otherRole ? t(`chat.roles.${row.otherRole}`) : ''}
            />
          )}
          <Text
            variant="caption"
            className={cn('ml-auto', hot ? 'font-bold text-accent' : 'text-muted')}
          >
            {timeLabel(row.lastAt, t)}
          </Text>
        </View>
        <View className="min-w-0 flex-row items-center gap-1.5">
          <Text variant="small" tone="muted" numberOfLines={1} className="flex-1 text-body">
            {listPreview(row, meId, t)}
          </Text>
          {row.isFavourite ? mark(Star, t('chat.favourite'), true) : null}
          {row.isMuted ? mark(BellOff, t('chat.muted')) : null}
          {row.isPinned ? mark(Pin, t('chat.pinned')) : null}
          {hot ? (
            <View
              className={cn(
                'h-6 min-w-6 items-center justify-center rounded-full px-1.5',
                row.isMuted ? 'bg-subtle' : 'bg-accent',
              )}
            >
              <Text
                variant="caption"
                className={cn('font-bold', row.isMuted ? 'text-primary' : 'text-on-accent')}
              >
                {row.unread}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
});
