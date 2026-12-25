import type { LucideIcon } from 'lucide-react-native';
import { Pressable, type PressableProps } from 'react-native';

import { cn } from '@/lib/cn';

import { Icon, type IconSize, type IconTone } from './Icon';

export interface IconButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  icon: LucideIcon;
  /** Required: icon-only buttons must say what they do. */
  accessibilityLabel: string;
  tone?: IconTone;
  size?: IconSize;
  bordered?: boolean;
  className?: string;
}

/**
 * 48 × 48 touch target around a 20 or 24 px icon. Canvas .icon-btn is 44
 * with radius 14; the app keeps 48 for the minimum touch target
 * (ui-context.md) and takes the canvas radius.
 */
export function IconButton({
  icon,
  tone = 'primary',
  size = 20,
  bordered = false,
  disabled,
  className,
  ...rest
}: IconButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      aria-disabled={Boolean(disabled)}
      disabled={disabled}
      className={cn(
        'h-12 w-12 items-center justify-center rounded-xl hover:bg-subtle active:bg-subtle',
        bordered && 'border border-strong bg-surface',
        disabled && 'opacity-50',
        className,
      )}
      {...rest}
    >
      <Icon icon={icon} size={size} tone={tone} />
    </Pressable>
  );
}
