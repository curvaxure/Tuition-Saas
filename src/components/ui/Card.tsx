import { Pressable, View, type ViewProps } from 'react-native';

import { cn } from '@/lib/cn';

/**
 * Canvas card fills: default white (.card), accent = yellow (.card.y, the
 * headline tile on homes), accentSoft = yellow tint (.card.ys), subtle =
 * warm grey (rule boxes, the offline note), and the status tints used by
 * dashboard tiles.
 */
export type CardTone =
  | 'default'
  | 'accent'
  | 'accentSoft'
  | 'subtle'
  | 'info'
  | 'success'
  | 'warning'
  | 'error'
  | 'tertiary';

const toneClass: Record<CardTone, string> = {
  default: 'border-default bg-surface',
  accent: 'border-accent bg-accent',
  accentSoft: 'border-transparent bg-accent-soft',
  subtle: 'border-transparent bg-subtle',
  info: 'border-transparent bg-info-soft',
  success: 'border-transparent bg-success-soft',
  warning: 'border-transparent bg-warning-soft',
  error: 'border-transparent bg-error-soft',
  tertiary: 'border-transparent bg-accent3-soft',
};

export interface CardProps extends ViewProps {
  /** Makes the whole card pressable; give it an accessibilityLabel. */
  onPress?: () => void;
  /** false for cards that hold list rows, which bring their own padding (canvas .card.flat). */
  padded?: boolean;
  /** Fill colour (default white with a hairline). */
  tone?: CardTone;
  className?: string;
}

// Canvas .card: radius 18, 1 px --line border, 16 padding, 10 gap, no
// shadow; .card.flat: no padding and no gap (rows bring their own).
const base = 'rounded-card border';

/** White card on the white page, separated by a hairline border, no shadow. */
// Class overrides of the same property (p-0 over p-4) are not reliable, so variations
// are props, not className.
export function Card({
  onPress,
  padded = true,
  tone = 'default',
  className,
  children,
  ...rest
}: CardProps) {
  const box = cn(base, toneClass[tone], padded ? 'gap-2.5 p-4' : 'overflow-hidden');
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        className={cn(
          box,
          tone === 'default' ? 'hover:bg-subtle active:bg-subtle' : 'hover:opacity-90',
          className,
        )}
        {...rest}
      >
        {children}
      </Pressable>
    );
  }
  return (
    <View className={cn(box, className)} {...rest}>
      {children}
    </View>
  );
}
