import { ChevronDown, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { cn } from '@/lib/cn';

import { Icon } from './Icon';
import { Menu, useMenuAnchor } from './Menu';
import { Text } from './Text';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

export interface SelectProps<T extends string> {
  /** Says what is being chosen ("Branch", "Academic year"). */
  label: string;
  options: readonly SelectOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  /**
   * compact (default): small chip for top bars and filters, label read out
   * only. field: full-width form input with the label above it and an
   * error message below.
   */
  variant?: 'compact' | 'field';
  /** Shown instead of a value when nothing is chosen (field variant). */
  placeholder?: string;
  error?: string;
  /** An icon before the value (canvas branch chip: a building). */
  icon?: LucideIcon;
  /** Compact chip height: md 36 (canvas .fchip), sm 32 with 13 px text (phone top bar chip). */
  size?: 'sm' | 'md';
  className?: string;
}

/** A compact picker: shows the chosen option, opens a Menu with the choices. */
export function Select<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
  variant = 'compact',
  placeholder,
  error,
  icon,
  size = 'md',
  className,
}: SelectProps<T>) {
  const [open, setOpen] = useState(false);
  const { ref, anchor, measure } = useMenuAnchor();
  const show = () => {
    measure();
    setOpen(true);
  };
  const current = options.find((option) => option.value === value);
  const menu = (
    <Menu
      visible={open}
      onClose={() => setOpen(false)}
      title={label}
      anchor={anchor}
      items={options.map((option) => ({
        key: option.value,
        label: option.label,
        selected: option.value === value,
        onPress: () => onChange(option.value),
      }))}
    />
  );

  if (variant === 'field') {
    return (
      <View className={cn('gap-1.5', className)}>
        <Text variant="label" tone="secondary">
          {label}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${current?.label ?? placeholder ?? ''}`}
          aria-disabled={disabled}
          aria-expanded={open}
          disabled={disabled}
          ref={ref}
          onPress={show}
          // Canvas .input: 52 high, radius 14, 1.5 px --line2 border, 14 side padding.
          style={{ borderWidth: 1.5 }}
          className={cn(
            'min-h-13 flex-row items-center gap-2 rounded-xl bg-surface px-3.5 hover:bg-subtle active:bg-subtle',
            error ? 'border-error' : 'border-strong',
            disabled && 'bg-subtle opacity-50',
          )}
        >
          {icon ? <Icon icon={icon} tone="muted" /> : null}
          <Text numberOfLines={1} tone={current ? 'primary' : 'muted'} className="flex-1">
            {current?.label ?? placeholder ?? ''}
          </Text>
          <Icon icon={ChevronDown} tone="secondary" />
        </Pressable>
        {error ? (
          <Text variant="caption" tone="error" accessibilityRole="alert">
            {error}
          </Text>
        ) : null}
        {menu}
      </View>
    );
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current?.label ?? ''}`}
        aria-disabled={disabled}
        aria-expanded={open}
        disabled={disabled}
        ref={ref}
        onPress={show}
        // Canvas .fchip: 36 high, fully round, --line2 border, 14 side padding,
        // 14/18 semibold ink2 label.
        className={cn(
          'flex-row items-center gap-1.5 rounded-full border border-strong bg-surface hover:bg-subtle active:bg-subtle',
          size === 'sm' ? 'min-h-8 px-2.5' : 'min-h-9 px-3.5',
          disabled && 'opacity-50',
          className,
        )}
      >
        {icon ? <Icon icon={icon} size={16} tone="secondary" /> : null}
        <Text
          variant={size === 'sm' ? 'small' : 'label'}
          tone="secondary"
          numberOfLines={1}
          className="shrink font-semibold"
        >
          {current?.label ?? label}
        </Text>
        <Icon icon={ChevronDown} size={16} tone="secondary" />
      </Pressable>
      {menu}
    </>
  );
}
