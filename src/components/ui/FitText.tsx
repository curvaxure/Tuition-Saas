import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text, type TextProps } from './Text';

// Rough advance widths (in em) of Inter extra bold with tabular figures.
const NARROW = /[.,:'·\s]/;
const DIGIT = /[0-9]/;

/** The width a line of big figures takes at `size` px, a little on the wide side. */
export function estimateWidth(text: string, size: number): number {
  let em = 0;
  for (const char of text) em += NARROW.test(char) ? 0.32 : DIGIT.test(char) ? 0.64 : 0.7;
  return em * size;
}

/**
 * The largest size from `max` down to `min` at which `text` fits in
 * `width`. Below `min` the text wraps instead of being cut.
 */
export function fitSize(text: string, width: number, max: number, min: number): number {
  if (width <= 0) return max;
  const needed = estimateWidth(text, max);
  if (needed <= width) return max;
  return Math.max(min, Math.floor((max * width) / needed));
}

export interface FitTextProps extends TextProps {
  /** The size the class name sets (px): the largest it may be. */
  maxSize: number;
  /** Smallest size (px) before the figure wraps. */
  minSize?: number;
  /** The text to fit, when children also hold a nested unit. */
  measure?: string;
}

/**
 * A big figure (money, a percentage) that shrinks to its box instead of
 * ending in "…" (R3L-13). adjustsFontSizeToFit does nothing on the web and
 * numberOfLines cut ₹24,550.01 to "₹24,…" on a 360 px phone. Never pass
 * numberOfLines: below minSize the figure wraps rather than hiding digits.
 */
export function FitText({
  maxSize,
  minSize = 13,
  measure,
  children,
  style,
  ...rest
}: FitTextProps) {
  const [width, setWidth] = useState(0);
  const text = measure ?? (typeof children === 'string' ? children : '');
  const size = fitSize(text, width, maxSize, minSize);
  return (
    <View className="min-w-0 self-stretch" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Text
        {...rest}
        style={
          size < maxSize
            ? StyleSheet.flatten([style, { fontSize: size, lineHeight: Math.round(size * 1.15) }])
            : style
        }
      >
        {children}
      </Text>
    </View>
  );
}
