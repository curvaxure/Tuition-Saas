import { ImageIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { useFileLink } from '@/components/files/FileViewer';
import { Icon, Image, Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { openFile } from '@/services/openFile';
import type { ChatMessage } from '@/services/chatApi';

const TINTS = ['bg-accent-soft', 'bg-accent2-soft', 'bg-accent3-soft', 'bg-success-soft'] as const;

/** A shared photo as a tile (canvas `.tile`): the image, or a tinted placeholder. */
export function MediaThumb({
  message,
  index,
  small = false,
}: {
  message: ChatMessage;
  index: number;
  small?: boolean;
}) {
  const link = useFileLink(message.fileId);
  const url = link.data?.url;
  const label = message.body ?? message.fileName ?? '';
  return (
    <Pressable
      accessibilityRole="imagebutton"
      accessibilityLabel={label}
      disabled={!message.fileId}
      onPress={() => message.fileId && void openFile(message.fileId)}
      className={cn(
        'items-center justify-center gap-1.5 overflow-hidden rounded-lg p-1',
        small ? 'h-16 w-16' : 'aspect-square flex-1',
        TINTS[index % TINTS.length],
      )}
    >
      {url && message.fileId ? (
        <Image
          source={{ uri: url, cacheKey: message.fileId }}
          className="absolute inset-0 h-full w-full"
          contentFit="cover"
        />
      ) : (
        <View className="items-center gap-1.5">
          <Icon icon={ImageIcon} size={small ? 16 : 20} tone="secondary" />
          {small ? null : (
            <Text variant="caption" className="text-center font-semibold" numberOfLines={2}>
              {label}
            </Text>
          )}
        </View>
      )}
    </Pressable>
  );
}
