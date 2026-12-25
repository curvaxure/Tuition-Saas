import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { cn } from '@/lib/cn';

import { Icon } from './Icon';
import { IconTile, type IconTileTone } from './IconTile';
import { Text } from './Text';

export interface ListItemProps {
  title: string;
  subtitle?: string;
  /** Lines the subtitle may take before it is cut (default 1). */
  subtitleLines?: number;
  icon?: LucideIcon;
  /** Shows the icon on a coloured 40 px tile (canvas .row .ico) instead of bare. */
  iconTone?: IconTileTone;
  /** Left side content instead of an icon, e.g. an Avatar or a subject badge. */
  left?: ReactNode;
  /** Draws the hairline above the row (canvas .row + .row), for rows stacked in a card. */
  divider?: boolean;
  /** Right side content, e.g. a StatusLabel or Badge. A chevron shows if none and pressable. */
  right?: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  /** Spoken label when the visible texts are not enough (e.g. to include the status). */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  className?: string;
}

/** One row (canvas .row): at least 56 high, 12/16 padding, 12 gap. */
export function ListItem({
  title,
  subtitle,
  subtitleLines = 1,
  icon,
  iconTone,
  left,
  divider = false,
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
        'min-h-14 flex-row items-center gap-3 px-4 py-3',
        divider && 'border-t border-default',
        onPress && 'hover:bg-subtle active:bg-subtle',
        disabled && 'opacity-50',
        className,
      )}
    >
      {left ??
        (icon ? (
          iconTone ? (
            <IconTile icon={icon} tone={iconTone} />
          ) : (
            <Icon icon={icon} size={20} tone="muted" />
          )
        ) : null)}
      <View className="min-w-0 flex-1">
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
