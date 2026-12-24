import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, Pressable, type PressableProps } from 'react-native';

import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';
import type { TokenName } from '@/theme/tokens';

import { Icon, type IconTone } from './Icon';
import { Text, type TextTone } from './Text';

/**
 * primary: the main action (yellow, filled). secondary: other actions (blue
 * tint). outline: neutral (Cancel, Back). ghost: minor, text only. danger:
 * delete, sign out, refund.
 */
export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'lg';

const containerClass: Record<ButtonVariant, string> = {
  primary: 'bg-accent hover:bg-accent-strong active:bg-accent-strong',
  secondary: 'bg-accent2-soft hover:bg-subtle active:bg-subtle',
  outline: 'border border-strong bg-surface hover:bg-subtle active:bg-subtle',
  ghost: 'bg-transparent hover:bg-subtle active:bg-subtle',
  danger: 'border border-strong bg-surface hover:bg-error-soft active:bg-error-soft',
};

const labelTone: Record<ButtonVariant, TextTone & IconTone> = {
  primary: 'onAccent',
  secondary: 'accent2',
  outline: 'primary',
  ghost: 'accent',
  danger: 'error',
};

const spinnerToken: Record<ButtonVariant, TokenName> = {
  primary: '--text-on-accent',
  secondary: '--accent-secondary-text',
  outline: '--text-primary',
  ghost: '--accent-primary-text',
  danger: '--state-error',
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
  ...rest
}: ButtonProps) {
  const { colors } = useTheme();
  const inactive = Boolean(disabled) || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={inactive}
      aria-busy={loading}
      disabled={inactive}
      className={cn(
        // Canvas .btn: radius 14, 48 high (lg 56), 20 side padding.
        'flex-row items-center justify-center gap-2 rounded-xl px-5',
        size === 'lg' ? 'min-h-14' : 'min-h-12',
        fullWidth ? 'w-full' : align === 'center' ? 'self-center' : 'self-start',
        containerClass[variant],
        inactive && !loading && 'opacity-50',
        className,
      )}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors[spinnerToken[variant]]} />
      ) : icon ? (
        <Icon icon={icon} size={20} tone={labelTone[variant]} />
      ) : null}
      <Text
        variant="bodyStrong"
        tone={labelTone[variant]}
        className={cn('font-bold', size === 'lg' && 'text-[16px]')}
      >
        {label}
      </Text>
      {iconRight && !loading ? <Icon icon={iconRight} size={20} tone={labelTone[variant]} /> : null}
    </Pressable>
  );
}
