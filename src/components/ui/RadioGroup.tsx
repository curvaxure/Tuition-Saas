import { Check } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { cn } from '@/lib/cn';

import { Icon } from './Icon';
import { Text } from './Text';

export interface RadioOption<T extends string> {
  value: T;
  label: string;
}

export interface RadioGroupProps<T extends string> {
  label: string;
  options: readonly RadioOption<T>[];
  value: T | undefined;
  onChange: (value: T) => void;
  error?: string;
  disabled?: boolean;
  className?: string;
}

/** One choice from a short list (up to about 5); longer lists use Select. */
export function RadioGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  error,
  disabled = false,
  className,
}: RadioGroupProps<T>) {
  return (
    <View className={cn('gap-1', className)}>
      <Text variant="small" tone="secondary" className="font-semibold">
        {label}
      </Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              aria-checked={selected}
              aria-disabled={disabled}
              disabled={disabled}
              onPress={() => onChange(option.value)}
              className={cn('min-h-12 flex-row items-center gap-3', disabled && 'opacity-50')}
            >
              <View
                className={cn(
                  'h-6 w-6 items-center justify-center rounded-full border-2',
                  error ? 'border-error' : 'border-strong',
                  selected ? 'bg-accent' : 'bg-surface',
                )}
              >
                {selected ? <Icon icon={Check} size={16} tone="onAccent" /> : null}
              </View>
              <Text className="flex-1">{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <Text variant="caption" tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
