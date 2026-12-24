import { Pressable, View } from 'react-native';

import { cn } from '@/lib/cn';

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
  /** list (default): a radio per row; chips: a row of canvas .fchip choices (on = ink). */
  variant?: 'list' | 'chips';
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
  variant = 'list',
  className,
}: RadioGroupProps<T>) {
  if (variant === 'chips') {
    return (
      <View className={cn('gap-2', className)}>
        <Text variant="label" tone="secondary">
          {label}
        </Text>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel={label}
          className="flex-row flex-wrap gap-2"
        >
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
                // Canvas .fchip: 36 high, round, --line2 edge; .on: ink fill, white text.
                className={cn(
                  'min-h-9 items-center justify-center rounded-full border px-3.5',
                  selected
                    ? 'border-ink bg-ink'
                    : cn(
                        error ? 'border-error' : 'border-strong',
                        'bg-surface hover:bg-subtle active:bg-subtle',
                      ),
                  disabled && 'opacity-50',
                )}
              >
                <Text variant="label" tone={selected ? 'inverse' : 'secondary'}>
                  {option.label}
                </Text>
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

  return (
    <View className={cn('gap-1', className)}>
      <Text variant="label" tone="secondary">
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
              {/* Canvas .radio: 22 circle, 2 px --line2; on: ink edge and a 10 px ink dot. */}
              <View
                className={cn(
                  'h-5.5 w-5.5 items-center justify-center rounded-full border-2 bg-surface',
                  error ? 'border-error' : selected ? 'border-ink' : 'border-strong',
                )}
              >
                {selected ? <View className="h-2.5 w-2.5 rounded-full bg-ink" /> : null}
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
