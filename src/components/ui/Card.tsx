import { Pressable, View, type ViewProps } from 'react-native';

import { cn } from '@/lib/cn';

export interface CardProps extends ViewProps {
  /** Makes the whole card pressable; give it an accessibilityLabel. */
  onPress?: () => void;
  /** false for cards that hold list rows, which bring their own padding. */
  padded?: boolean;
  className?: string;
}

const base = 'gap-2 rounded-2xl border border-default bg-surface';

/** White card on the white page, separated by a hairline border, no shadow. */
// Class overrides of the same property (p-0 over p-4) are not reliable, so variations
// are props, not className.
export function Card({ onPress, padded = true, className, children, ...rest }: CardProps) {
  const box = cn(base, padded ? 'p-4' : 'overflow-hidden');
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        className={cn(box, 'hover:bg-subtle active:bg-subtle', className)}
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
