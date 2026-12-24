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
