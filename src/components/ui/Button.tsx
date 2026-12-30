import type { LucideIcon } from 'lucide-react-native';
import { useRef } from 'react';
import {
  ActivityIndicator,
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
} from 'react-native';

import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';
import type { TokenName } from '@/theme/tokens';

import { Icon, type IconTone } from './Icon';
import { Text, type TextTone } from './Text';

/**
 * Canvas .btn kinds (design/canvas/shared.css): primary (.p) = the main
 * action, yellow; secondary (.s) = other actions, blue tint; outline (.o) =
 * neutral (Cancel, Back), white with a --line2 edge; ghost (.g) = minor,
 * text only in ink2; danger (.d) = delete, sign out, refund, red tint;
 * ink (.ink) = dark filled (a done or confirmed step, website "Talk to
 * sales"); inkOutline = outline on the dark website band; destructive =
 * filled red confirm (cancel plan, delete).
 */
export type ButtonVariant =
  'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'ink' | 'inkOutline' | 'destructive';
/** Canvas .btn.sm 40 high, .btn 48, .btn.lg 56. */
export type ButtonSize = 'sm' | 'md' | 'lg';

const containerClass: Record<ButtonVariant, string> = {
  primary: 'bg-accent hover:bg-accent-strong active:bg-accent-strong',
  secondary: 'bg-accent2-soft hover:opacity-90 active:opacity-80',
  outline: 'border border-strong bg-surface hover:bg-subtle active:bg-subtle',
  ghost: 'bg-transparent hover:bg-subtle active:bg-subtle',
  danger: 'bg-error-soft hover:opacity-90 active:opacity-80',
  ink: 'bg-ink hover:opacity-90 active:opacity-80',
  inkOutline: 'border border-on-ink-muted bg-transparent hover:opacity-90 active:opacity-80',
  destructive: 'bg-error hover:opacity-90 active:opacity-80',
};

const labelTone: Record<ButtonVariant, TextTone & IconTone> = {
  primary: 'onAccent',
  secondary: 'accent2',
  outline: 'primary',
  ghost: 'secondary',
  danger: 'error',
  ink: 'onInk',
  inkOutline: 'onInk',
  destructive: 'onInk',
};

const spinnerToken: Record<ButtonVariant, TokenName> = {
  primary: '--text-on-accent',
  secondary: '--accent-secondary-text',
  outline: '--text-primary',
  ghost: '--text-secondary',
  danger: '--state-error',
  ink: '--bg-base',
  inkOutline: '--bg-base',
  destructive: '--bg-base',
};

const sizeClass: Record<ButtonSize, string> = {
  sm: 'min-h-10 rounded-lg px-3.5',
  md: 'min-h-12 rounded-xl px-5',
  lg: 'min-h-14 rounded-xl px-5',
};

const labelSize: Record<ButtonSize, string> = {
  sm: 'text-label',
  md: 'text-body',
  lg: 'text-lead',
};

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
  /** An icon after the label (canvas: "Sign in →"). */
  iconRight?: LucideIcon;
  loading?: boolean;
  fullWidth?: boolean;
  /** Where the button sits in a column when not full width. */
  align?: 'start' | 'center';
  className?: string;
}

export function Button({
  label,
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  loading = false,
  fullWidth = false,
  align = 'start',
  disabled,
  className,
  onPress,
  ...rest
}: ButtonProps) {
  const { colors } = useTheme();
  const inactive = Boolean(disabled) || loading;
  // An onPress that returns a promise (a react-hook-form submit, an async
  // handler) holds the button until it settles: the busy state shows only
  // after the next render, and a quick second press used to get in first.
  // Mutations are guarded too (src/lib/useMutation.ts).
  const running = useRef(false);
  const press = onPress
    ? (event: GestureResponderEvent) => {
        if (running.current) return;
        const result: unknown = (onPress as (e: GestureResponderEvent) => unknown)(event);
        if (isThenable(result)) {
          running.current = true;
          const release = () => {
            running.current = false;
          };
          result.then(release, release);
        }
      }
    : undefined;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={inactive}
      aria-busy={loading}
      disabled={inactive}
      className={cn(
        // Canvas .btn: radius 14, 48 high (lg 56), 20 side padding; .sm 40
        // high, radius 12, 14 side padding.
        'flex-row items-center justify-center gap-2',
        sizeClass[size],
        fullWidth ? 'w-full' : align === 'center' ? 'self-center' : 'self-start',
        containerClass[variant],
        inactive && !loading && 'opacity-50',
        className,
      )}
      onPress={press}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors[spinnerToken[variant]]} />
      ) : icon ? (
        <Icon icon={icon} size={size === 'sm' ? 16 : 20} tone={labelTone[variant]} />
      ) : null}
      <Text tone={labelTone[variant]} className={cn('font-bold', labelSize[size])}>
        {label}
      </Text>
      {iconRight && !loading ? (
        <Icon icon={iconRight} size={size === 'sm' ? 16 : 20} tone={labelTone[variant]} />
      ) : null}
    </Pressable>
  );
}

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { then?: unknown }).then === 'function'
  );
}
