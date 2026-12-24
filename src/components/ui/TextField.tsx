import { useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';

import { Text } from './Text';

export interface TextFieldProps extends Omit<TextInputProps, 'style' | 'placeholderTextColor'> {
  label: string;
  hint?: string;
  error?: string;
  /** Content inside the field on the right, e.g. the show-password button. */
  right?: ReactNode;
  disabled?: boolean;
  className?: string;
  ref?: Ref<ComponentRef<typeof TextInput>>;
}

export function TextField({
  label,
  hint,
  error,
  right,
  disabled = false,
  className,
  onFocus,
  onBlur,
  ref,
  ...rest
}: TextFieldProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View className={cn('gap-1', className)}>
      <Text variant="small" tone="secondary" className="font-semibold">
        {label}
      </Text>
      <View
        className={cn(
          'min-h-12 flex-row items-center rounded-md border bg-surface pl-3',
          right ? 'pr-0' : 'pr-3',
          error ? 'border-error' : focused ? 'border-focus' : 'border-strong',
          disabled && 'bg-subtle opacity-50',
        )}
      >
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={hint}
          aria-disabled={disabled}
          editable={!disabled}
          placeholderTextColor={colors['--text-muted']}
          className="flex-1 py-3 font-sans text-body text-primary web:outline-none"
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...rest}
        />
        {right}
      </View>
      {error ? (
        <Text variant="caption" tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" tone="muted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
