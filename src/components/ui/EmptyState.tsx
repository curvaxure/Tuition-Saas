import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { cn } from '@/lib/cn';

import { Button } from './Button';
import { IconTile } from './IconTile';
import { Text } from './Text';

export interface EmptyStateProps {
  icon: LucideIcon;
  /** The main line; with a title, the small line under it. */
  message: string;
  /** A short headline above the message (canvas: "No notes yet"). */
  title?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

/**
 * Canvas X-States "Empty": a 96 px yellow-tint tile with the icon, a 17 px
 * headline, a small muted line and one outline button, centred.
 */
export function EmptyState({
  icon,
  message,
  title,
  actionLabel,
  onAction,
  className,
}: EmptyStateProps) {
  return (
    <View className={cn('items-center gap-3.5 px-3 py-10', className)}>
      <IconTile icon={icon} tone="y" size="xl" />
      <View className="items-center gap-1.5">
        {title ? (
          <>
            <Text variant="heading" className="text-center">
              {title}
            </Text>
            <Text variant="small" tone="muted" className="text-center">
              {message}
            </Text>
          </>
        ) : (
          <Text variant="heading" className="text-center">
            {message}
          </Text>
        )}
      </View>
      {actionLabel && onAction ? (
        <Button label={actionLabel} variant="outline" align="center" onPress={onAction} />
      ) : null}
    </View>
  );
}
