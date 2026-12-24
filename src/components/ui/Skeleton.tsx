import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { cn } from '@/lib/cn';

export interface SkeletonProps {
  /** Size and shape from token classes, e.g. "h-4 w-1/2 rounded-md". */
  className?: string;
}

/** Placeholder shaped like the content while it loads; still when reduce motion is on. */
export function Skeleton({ className }: SkeletonProps) {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (!reduceMotion) {
      opacity.value = withRepeat(withTiming(0.5, { duration: 800 }), -1, true);
    }
  }, [opacity, reduceMotion]);

  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View style={animated} aria-hidden>
      <View className={cn('h-4 w-full rounded-md bg-subtle', className)} />
    </Animated.View>
  );
}

const ROW_WIDTHS = [
  ['w-4/5', 'w-1/2'],
  ['w-2/3', 'w-2/5'],
  ['w-3/4', 'w-1/2'],
] as const;

/**
 * Canvas X-States "Loading": a card of rows shaped like a list, each a
 * 44 px tile (radius 14) and two lines (14 and 12 high).
 */
export function SkeletonList({ rows = 3, label }: { rows?: number; label?: string }) {
  return (
    <View
      accessibilityLabel={label}
      className="overflow-hidden rounded-card border border-default bg-surface"
    >
      {Array.from({ length: rows }, (_, index) => {
        const [first, second] = ROW_WIDTHS[index % ROW_WIDTHS.length] ?? ROW_WIDTHS[0];
        return (
          <View
            key={index}
            className={cn(
              'min-h-14 flex-row items-center gap-3 px-4 py-3',
              index > 0 && 'border-t border-default',
            )}
          >
            <Skeleton className="h-11 w-11 rounded-xl" />
            <View className="flex-1 gap-2">
              <Skeleton className={cn('h-3.5', first)} />
              <Skeleton className={cn('h-3', second)} />
            </View>
          </View>
        );
      })}
    </View>
  );
}
