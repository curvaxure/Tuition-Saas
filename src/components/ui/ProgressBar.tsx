import { View } from 'react-native';

import { cn } from '@/lib/cn';

export interface ProgressBarProps {
  /** 0 to 1. */
  value: number;
  /** Read by screen readers, e.g. "Upload progress". */
  label: string;
  className?: string;
}

/** A thin determinate bar. */
export function ProgressBar({ value, label, className }: ProgressBarProps) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      className={cn('h-2 overflow-hidden rounded-full bg-subtle', className)}
    >
      <View className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
    </View>
  );
}
