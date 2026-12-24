import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';
import type { ChatConversation } from '@/services/chatApi';

import type { DangerItem, DangerKey } from './useChatActions';

interface Entry {
  key: string;
  label: string;
  divider?: boolean;
  onPress: () => void;
}

/** The ⋮ menu of a chat (canvas `.menu`): a card under the top-right corner. */
export function ChatMenu({
  visible,
  onClose,
  conversation: c,
  danger,
  onToggle,
  onDanger,
}: {
  visible: boolean;
  onClose: () => void;
  conversation: ChatConversation | undefined;
  danger: DangerItem[];
  onToggle: (key: 'favourite' | 'pinned' | 'muted') => void;
  onDanger: (key: DangerKey) => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { tokenStyle } = useTheme();
  if (!c) return null;
  const group = c.kind === 'group';
  const entries: Entry[] = [
    {
      key: 'info',
      label: group ? t('chat.menu.groupInfo') : t('chat.menu.contactInfo'),
      onPress: () => router.push(`/chat/${c.id}/info`),
    },
    {
      key: 'media',
      label: t('chat.menu.media'),
      onPress: () => router.push(`/chat/${c.id}/media`),
    },
    {
      key: 'fav',
      label: c.isFavourite ? t('chat.menu.removeFavourite') : t('chat.menu.addFavourite'),
      divider: true,
      onPress: () => onToggle('favourite'),
    },
    {
      key: 'pin',
      label: c.isPinned ? t('chat.menu.unpin') : t('chat.menu.pin'),
      onPress: () => onToggle('pinned'),
    },
    {
      key: 'mute',
      label: c.isMuted ? t('chat.menu.unmute') : t('chat.menu.mute'),
      onPress: () => onToggle('muted'),
    },
    ...danger.map((d, i) => ({
      key: d.key,
      label: d.label,
      divider: i === 0,
      onPress: () => onDanger(d.key),
    })),
  ];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={tokenStyle} className="flex-1">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('chat.confirm.cancel')}
          onPress={onClose}
          className="absolute inset-0"
        />
        <View
          accessibilityRole="menu"
          style={{ top: insets.top + 58 }}
          className="absolute right-2 w-64 rounded-2xl border border-default bg-surface p-1.5 shadow-lg"
        >
          {entries.map((entry) => (
            <View
              key={entry.key}
              className={cn(entry.divider && 'mt-1.5 border-t border-default pt-1.5')}
            >
              <Pressable
                accessibilityRole="menuitem"
                onPress={() => {
                  onClose();
                  entry.onPress();
                }}
                className="py-2.5 min-h-10 justify-center rounded-lg px-3 hover:bg-subtle active:bg-subtle"
              >
                <Text>{entry.label}</Text>
              </Pressable>
            </View>
          ))}
        </View>
      </View>
    </Modal>
  );
}
