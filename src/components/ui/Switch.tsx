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
 * An on/off row: label (and description) with a track on the right.
 * Canvas .sw: a 48 x 28 track, --line2 when off and yellow when on, with a
 * 22 px white knob 3 px from the edge; on, the knob gets a 1.5 px ink ring
 * so the state does not rest on yellow alone (same reason as Checkbox).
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
          <Text variant="bodyStrong">{label}</Text>
          {description ? (
            <Text variant="small" tone="muted">
              {description}
            </Text>
          ) : null}
        </View>
      )}
      <View
        aria-hidden
        className={cn(
          'h-7 w-12 flex-row items-center rounded-full px-0.5',
          value ? 'justify-end bg-accent' : 'justify-start bg-strong',
        )}
      >
        <View
          style={value ? { borderWidth: 1.5 } : undefined}
          className={cn('h-5.5 w-5.5 rounded-full bg-surface', value && 'border-ink')}
        />
      </View>
    </Pressable>
  );
}
