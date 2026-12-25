import { Pressable, View } from 'react-native';

import { cn } from '@/lib/cn';

import { Text } from './Text';

export interface SegmentedProps<T extends string> {
  /** Read out for the group (the visible labels are the options). */
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/**
 * Canvas .seg: a warm-grey track (radius 14, 4 padding and gap) of equal
 * 38 px segments (radius 10, 14/18 semibold muted); the chosen one is
 * white with ink text and a soft shadow.
 */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: SegmentedProps<T>) {
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={label}
      className={cn('flex-row gap-1 rounded-xl bg-subtle p-1', className)}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityLabel={option.label}
            aria-selected={selected}
            onPress={() => onChange(option.value)}
            className={cn(
              'min-h-10 flex-1 items-center justify-center rounded-lg px-1.5',
              selected ? 'bg-surface shadow-sm' : 'active:opacity-80',
            )}
          >
            <Text variant="label" tone={selected ? 'primary' : 'muted'} numberOfLines={1}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
