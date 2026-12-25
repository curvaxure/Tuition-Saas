import { View } from 'react-native';

import { cn } from '@/lib/cn';

export interface ProgressBarProps {
  /** 0 to 1. */
  value: number;
  /** Read by screen readers, e.g. "Upload progress". */
  label: string;
  /** Fill: ink (canvas .bar, default) or yellow (.bar.y). */
  tone?: 'ink' | 'accent';
  className?: string;
}

/** A thin determinate bar (canvas .bar: 8 high, radius 4, --subtle track). */
export function ProgressBar({ value, label, tone = 'ink', className }: ProgressBarProps) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      className={cn('h-2 overflow-hidden rounded-full bg-subtle', className)}
    >
      <View
        className={cn('h-full rounded-full', tone === 'accent' ? 'bg-accent' : 'bg-ink')}
        style={{ width: `${percent}%` }}
      />
    </View>
  );
}
