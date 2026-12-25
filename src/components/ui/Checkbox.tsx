import { Check } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { cn } from '@/lib/cn';

import { Icon } from './Icon';
import { Text } from './Text';

export interface CheckboxProps {
  label: string;
  /** Read by screen readers instead of the label, when rows repeat it (e.g. "Absent, Diya Shah"). */
  accessibilityLabel?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
  disabled?: boolean;
  /** card: the box and a semibold label inside a card that tints yellow when ticked (canvas Auth-Consent). */
  variant?: 'plain' | 'card';
  className?: string;
}

/** A square box and its label; the whole row is the touch target (48 px high). */
export function Checkbox({
  label,
  accessibilityLabel,
  checked,
  onChange,
  error,
  disabled = false,
  variant = 'plain',
  className,
}: CheckboxProps) {
  const card = variant === 'card';
  return (
    <View className={cn('gap-1', className)}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={accessibilityLabel ?? label}
        aria-checked={checked}
        aria-disabled={disabled}
        disabled={disabled}
        onPress={() => onChange(!checked)}
        className={cn(
          'min-h-12 flex-row items-center gap-3',
          card &&
            cn(
              'rounded-card border p-4',
              checked ? 'border-transparent bg-accent-soft' : 'border-default bg-surface',
            ),
          disabled && 'opacity-50',
        )}
      >
        {/* Canvas .check: 24, radius 7, 2 px --line2; checked: yellow with an ink edge. */}
        <View
          className={cn(
            'h-6 w-6 items-center justify-center rounded-check border-2',
            error ? 'border-error' : checked ? 'border-ink' : 'border-strong',
            checked ? 'bg-accent' : 'bg-surface',
          )}
        >
          {checked ? <Icon icon={Check} size={16} tone="onAccent" /> : null}
        </View>
        <Text variant={card ? 'bodyStrong' : 'body'} className="flex-1">
          {label}
        </Text>
      </Pressable>
      {error ? (
        <Text variant="caption" tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
