import { View } from 'react-native';

import { Text } from './Text';

export interface BadgeProps {
  count: number;
  /** Spoken label, e.g. "3 unread". The visible text is only the number. */
  accessibilityLabel?: string;
}

export function badgeText(count: number): string {
  return count > 99 ? '99+' : String(count);
}

/** Counts only. Hidden when the count is zero. */
export function Badge({ count, accessibilityLabel }: BadgeProps) {
  if (count <= 0) return null;
  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel ?? badgeText(count)}
      className="h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1"
    >
      <Text variant="caption" tone="onAccent" numeric className="font-bold">
        {badgeText(count)}
      </Text>
    </View>
  );
}
