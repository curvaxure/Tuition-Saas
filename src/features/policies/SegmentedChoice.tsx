import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui';
import { cn } from '@/lib/cn';

/**
 * Two to four short answers as one segmented control (canvas `.seg`: a
 * subtle track, the chosen part white with the ink label).
 */
export function SegmentedChoice<T extends string | number>({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      className="flex-row gap-1 rounded-xl bg-subtle p-1"
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={String(option.value)}
            accessibilityRole="radio"
            aria-checked={selected}
            aria-disabled={disabled}
            disabled={disabled}
            onPress={() => onChange(option.value)}
            className={cn(
              'min-h-12 flex-1 items-center justify-center rounded-lg px-1.5',
              selected ? 'bg-surface' : 'hover:bg-surface active:bg-surface',
            )}
          >
            <Text
              variant="small"
              tone={selected ? 'primary' : 'muted'}
              className="text-center font-semibold"
              numberOfLines={2}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
