import { Pressable, View } from 'react-native';

import { cn } from '@/lib/cn';

import { Text } from './Text';

/**
 * Canvas .fchip: a 36-high pill, ink when picked. Used for short choices in
 * forms (sign up "You are a", wizard classes and days). The press area is
 * 48 high (hitSlop) though the pill is drawn 36 high.
 */
export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      aria-pressed={selected}
      hitSlop={6}
      onPress={onPress}
      className={cn(
        'h-9 flex-row items-center rounded-full border px-3.5',
        selected
          ? 'border-ink bg-inverse'
          : 'border-strong bg-surface hover:bg-subtle active:bg-subtle',
      )}
    >
      <Text
        tone={selected ? 'onInverse' : 'secondary'}
        className="font-semibold text-[14px] leading-[18px]"
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** A labelled row of chips; one value, or many with `multiple`. */
export function ChipGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  hint,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | readonly T[];
  onChange: (value: T) => void;
  hint?: string;
}) {
  const picked = (v: T) => (Array.isArray(value) ? value.includes(v) : value === v);
  return (
    <View className="gap-1.5" accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Text tone="secondary" className="font-semibold text-[14px] leading-[18px]">
        {label}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {options.map((option) => (
          <Chip
            key={option.value}
            label={option.label}
            selected={picked(option.value)}
            onPress={() => onChange(option.value)}
          />
        ))}
      </View>
      {hint ? (
        <Text variant="small" tone="muted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
