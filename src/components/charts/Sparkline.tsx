import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/theme/ThemeProvider';

const HEIGHT = 32;
const PAD = 6;

/**
 * A small trend line: earlier points in the de-emphasis ink, the latest
 * as a dot in the chart colour. Gaps (null) break the line. Decorative:
 * the card around it says the value and the change in words.
 */
export function Sparkline({ values }: { values: (number | null)[] }) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const known = values.filter((value): value is number => value !== null);
  const last = values.length > 0 ? values[values.length - 1] : null;

  let path = '';
  let end: { x: number; y: number } | null = null;
  if (width > 0 && known.length > 0) {
    const min = Math.min(...known);
    const max = Math.max(...known);
    const span = max - min || 1;
    const step = values.length > 1 ? (width - PAD * 2) / (values.length - 1) : 0;
    const at = (index: number, value: number) => ({
      x: PAD + index * step,
      y: max === min ? HEIGHT / 2 : PAD + (1 - (value - min) / span) * (HEIGHT - PAD * 2),
    });
    let pen = false;
    values.forEach((value, index) => {
      if (value === null) {
        pen = false;
        return;
      }
      const { x, y } = at(index, value);
      path += `${pen ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)} `;
      pen = true;
      if (index === values.length - 1) end = { x, y };
    });
    if (last === null) end = null;
  }
  const dot = end as { x: number; y: number } | null;

  return (
    <View
      aria-hidden
      style={{ height: HEIGHT }}
      onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}
    >
      {width > 0 ? (
        <Svg width={width} height={HEIGHT}>
          {path ? (
            <Path
              d={path}
              stroke={colors['--text-muted']}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          ) : null}
          {dot ? (
            <Circle
              cx={dot.x}
              cy={dot.y}
              r={4}
              fill={colors['--chart-mark']}
              stroke={colors['--bg-surface']}
              strokeWidth={2}
            />
          ) : null}
        </Svg>
      ) : null}
    </View>
  );
}
