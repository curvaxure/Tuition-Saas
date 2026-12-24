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

/**
 * Counts only. Hidden when the count is zero. Canvas .dot: 18 high, radius
 * 9, ink fill, white 11 px bold figures.
 */
export function Badge({ count, accessibilityLabel }: BadgeProps) {
  if (count <= 0) return null;
  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel ?? badgeText(count)}
      className="h-4.5 min-w-4.5 items-center justify-center rounded-full bg-ink px-1"
    >
      <Text numeric tone="inverse" className="font-bold text-micro">
        {badgeText(count)}
      </Text>
    </View>
  );
}
