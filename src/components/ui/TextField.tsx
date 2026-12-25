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
  /** An icon inside the field on the left (canvas sign-in fields). */
  left?: ReactNode;
  disabled?: boolean;
  className?: string;
  ref?: Ref<ComponentRef<typeof TextInput>>;
}

export function TextField({
  label,
  hint,
  error,
  right,
  left,
  disabled = false,
  className,
  onFocus,
  onBlur,
  ref,
  ...rest
}: TextFieldProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  // Canvas textarea.input: 96 high, text from the top.
  const multiline = Boolean(rest.multiline);

  return (
    <View className={cn('gap-1.5', className)}>
      <Text tone="secondary" className="font-semibold text-[14px] leading-[18px]">
        {label}
      </Text>
      <View
        style={{ borderWidth: 1.5 }}
        className={cn(
          'flex-row gap-2 rounded-xl bg-surface pl-3.5',
          multiline ? 'min-h-24 items-stretch' : 'min-h-13 items-center',
          right ? 'pr-0' : 'pr-3.5',
          error ? 'border-error' : focused ? 'border-ink' : 'border-strong',
          focused && !error && 'web:shadow-[0_0_0_4px_var(--accent-primary-soft)]',
          disabled && 'bg-subtle opacity-50',
        )}
      >
        {left ? (
          <View importantForAccessibility="no" aria-hidden>
            {left}
          </View>
        ) : null}
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={hint}
          aria-disabled={disabled}
          editable={!disabled}
          placeholderTextColor={colors['--text-muted']}
          style={multiline ? { textAlignVertical: 'top' } : undefined}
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
