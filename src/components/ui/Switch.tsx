import { Pressable, View } from 'react-native';

import { cn } from '@/lib/cn';

import { Text } from './Text';

export interface SwitchProps {
  label: string;
  /** One line under the label, e.g. what a permission switch allows. */
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  /** Only the track shows (a table cell); the label stays for screen readers. */
  labelHidden?: boolean;
}

/**
 * An on/off row: label (and description) with a track on the right. On is
 * a yellow track; the knob keeps a strong outline so the state does not
 * rest on yellow alone (same reason as Checkbox).
 */
export function Switch({
  label,
  description,
  value,
  onValueChange,
  disabled = false,
  labelHidden = false,
}: SwitchProps) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={description}
      aria-checked={value}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      className={cn('min-h-12 flex-row items-center gap-3 py-1', disabled && 'opacity-50')}
    >
      {labelHidden ? null : (
        <View className="flex-1 gap-1">
          <Text>{label}</Text>
          {description ? (
            <Text variant="caption" tone="secondary">
              {description}
            </Text>
          ) : null}
        </View>
      )}
      <View
        aria-hidden
        className={cn(
          'h-8 w-14 flex-row items-center rounded-full border-2 border-strong px-1',
          value ? 'justify-end bg-accent' : 'justify-start bg-subtle',
        )}
      >
        <View className="h-5 w-5 rounded-full border-2 border-strong bg-surface" />
      </View>
    </Pressable>
  );
}
