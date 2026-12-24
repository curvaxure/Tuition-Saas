import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { cn } from '@/lib/cn';

import { Icon } from './Icon';
import { Text } from './Text';

export interface ListItemProps {
  title: string;
  subtitle?: string;
  /** Lines the subtitle may take before it is cut (default 1). */
  subtitleLines?: number;
  icon?: LucideIcon;
  /** Right side content, e.g. a StatusLabel or Badge. A chevron shows if none and pressable. */
  right?: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  /** Spoken label when the visible texts are not enough (e.g. to include the status). */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  className?: string;
}

/** One row, at least 56 high. */
export function ListItem({
  title,
  subtitle,
  subtitleLines = 1,
  icon,
  right,
  onPress,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
  className,
}: ListItemProps) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      aria-disabled={disabled}
      disabled={disabled || !onPress}
      onPress={onPress}
      className={cn(
        'min-h-14 flex-row items-center gap-3 px-4 py-2',
        onPress && 'hover:bg-subtle active:bg-subtle',
        disabled && 'opacity-50',
        className,
      )}
    >
      {icon ? <Icon icon={icon} size={20} tone="muted" /> : null}
      <View className="flex-1 gap-1">
        <Text variant="bodyStrong" numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="small" tone="muted" numberOfLines={subtitleLines}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ?? (onPress ? <Icon icon={ChevronRight} size={20} tone="muted" /> : null)}
    </Pressable>
  );
}
