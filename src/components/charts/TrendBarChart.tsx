import { Table2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';

export interface BarPoint {
  label: string;
  /** Short label under the bar ("Dec"); defaults to label. */
  short?: string;
  value: number | null;
}

const PLOT = 140;
const TOP = 22;
const BAR_MAX = 24;

/** A column with a 4px rounded top and a square base. */
function column(x: number, width: number, top: number, bottom: number): string {
  const r = Math.min(4, width / 2, (bottom - top) / 2);
  return (
    `M${x} ${bottom} L${x} ${top + r} Q${x} ${top} ${x + r} ${top} ` +
    `L${x + width - r} ${top} Q${x + width} ${top} ${x + width} ${top + r} ` +
    `L${x + width} ${bottom} Z`
  );
}

/**
 * One series of columns over time: the latest column in the chart colour
 * and labelled, earlier ones lighter. Hover or press a column to read
 * it; "Show as table" lists every value.
 */
export function TrendBarChart({
  title,
  points,
  format,
  tableLabel,
  chartLabel,
}: {
  title: string;
  points: BarPoint[];
  format: (value: number) => string;
  /** "Show as table" / "Show as chart". */
  tableLabel: { show: string; hide: string };
  /** Spoken summary of the chart. */
  chartLabel: string;
}) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  const max = Math.max(0, ...points.map((point) => point.value ?? 0));
  const slot = points.length > 0 ? width / points.length : 0;
  const barWidth = Math.min(BAR_MAX, slot * 0.6);
  const base = TOP + PLOT;
  const yOf = (value: number) => base - (max > 0 ? (Math.max(value, 0) / max) * PLOT : 0);
  const lastIndex = points.length - 1;
  const readout = picked ?? lastIndex;
  const readPoint = points[readout];

  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Text variant="bodyStrong">{title}</Text>
        <Button
          label={asTable ? tableLabel.hide : tableLabel.show}
          icon={Table2}
          variant="ghost"
          onPress={() => setAsTable(!asTable)}
        />
      </View>
      {asTable ? (
        <View accessibilityRole="list">
          {points.map((point) => (
            <View
              key={point.label}
              className="min-h-10 flex-row items-center justify-between border-b border-default"
            >
              <Text tone="secondary">{point.label}</Text>
              <Text variant="bodyStrong">{point.value === null ? '–' : format(point.value)}</Text>
            </View>
          ))}
        </View>
      ) : (
        <View accessible accessibilityLabel={chartLabel}>
          <Text variant="small" tone="secondary" className="min-h-5">
            {readPoint
              ? `${readPoint.label} · ${readPoint.value === null ? '–' : format(readPoint.value)}`
              : ''}
          </Text>
          <View onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}>
            {width > 0 ? (
              <View style={{ height: base + 1 }}>
                <Svg width={width} height={base + 1}>
                  <Line
                    x1={0}
                    x2={width}
                    y1={base + 0.5}
                    y2={base + 0.5}
                    stroke={colors['--border-strong']}
                    strokeWidth={1}
                  />
                  {points.map((point, index) => {
                    if (point.value === null || point.value <= 0) return null;
                    const x = index * slot + (slot - barWidth) / 2;
                    const latest = index === lastIndex;
                    return (
                      <Path
                        key={point.label}
                        d={column(x, barWidth, yOf(point.value), base)}
                        fill={colors['--chart-mark']}
                        fillOpacity={latest || index === picked ? 1 : 0.45}
                      />
                    );
                  })}
                </Svg>
                <View className="absolute inset-0 flex-row">
                  {points.map((point, index) => (
                    <Pressable
                      key={`press-${point.label}`}
                      className="flex-1"
                      accessibilityLabel={`${point.label}: ${point.value === null ? '–' : format(point.value)}`}
                      onHoverIn={() => setPicked(index)}
                      onHoverOut={() => setPicked(null)}
                      onPress={() => setPicked(index === picked ? null : index)}
                    />
                  ))}
                </View>
                {points[lastIndex]?.value ? (
                  <View
                    pointerEvents="none"
                    className="absolute"
                    style={{
                      top: Math.max(0, yOf(points[lastIndex]?.value ?? 0) - 20),
                      left: Math.max(0, lastIndex * slot + slot / 2 - 60),
                      width: 120,
                    }}
                  >
                    <Text variant="caption" className="text-center font-semibold">
                      {format(points[lastIndex]?.value ?? 0)}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : (
              <View style={{ height: base + 1 }} />
            )}
            <View className="mt-1 flex-row">
              {points.map((point, index) => (
                <Text
                  key={`label-${point.label}`}
                  variant="caption"
                  tone={index === lastIndex ? 'primary' : 'muted'}
                  className="flex-1 text-center"
                  numberOfLines={1}
                >
                  {point.short ?? point.label}
                </Text>
              ))}
            </View>
          </View>
        </View>
      )}
    </View>
  );
}
