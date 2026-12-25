import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { Card, Icon, Text, type CardTone, type IconTone } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useBreakpoint } from '@/lib/useBreakpoint';

/** Canvas dashboard tile fills, each with its icon colour. */
export type StatTint = 'accent' | 'success' | 'info' | 'tertiary' | 'warning' | 'error' | 'muted';

const TINT: Record<StatTint, { card: CardTone; icon: IconTone }> = {
  accent: { card: 'accentSoft', icon: 'accent' },
  success: { card: 'success', icon: 'success' },
  info: { card: 'info', icon: 'accent2' },
  tertiary: { card: 'tertiary', icon: 'accent3' },
  warning: { card: 'warning', icon: 'warning' },
  error: { card: 'error', icon: 'error' },
  muted: { card: 'subtle', icon: 'secondary' },
};

export interface StatTileProps {
  icon: LucideIcon;
  tint: StatTint;
  label: string;
  value: string;
  /** The caption under the label ("8 joined this month"). */
  sub?: string;
  /** The change in the top right ("▲ 8"), green when good and red when not. */
  change?: { text: string; good: boolean | null } | null;
  onPress?: () => void;
  className?: string;
}

/**
 * Canvas dashboard tile (A-Dashboard, W-A-Dashboard, W-SA-Dashboard): a
 * tinted card (gap 6), a 22 icon with the change beside it, the number
 * (26/32 on phones, 28/34 wide, extra bold), the label (13 or 14
 * semibold, ink2) and a caption.
 */
export function StatTile({
  icon,
  tint,
  label,
  value,
  sub,
  change,
  onPress,
  className,
}: StatTileProps) {
  const wide = useBreakpoint() !== 'phone';
  const look = TINT[tint];
  return (
    <Card
      tone={look.card}
      padded={false}
      onPress={onPress}
      accessibilityLabel={[label, value, sub, change?.text].filter(Boolean).join(', ')}
      className={cn('min-w-0 flex-1 gap-1.5 p-4', className)}
    >
      <View className="flex-row items-center justify-between gap-2">
        <Icon icon={icon} size={22} tone={look.icon} />
        {change ? (
          <Text
            variant="caption"
            tone={change.good === null ? 'muted' : change.good ? 'success' : 'error'}
            className="font-bold"
            numberOfLines={1}
          >
            {change.text}
          </Text>
        ) : null}
      </View>
      <Text
        numeric
        numberOfLines={1}
        className={cn('font-extrabold tracking-display', wide ? 'text-display' : 'text-hero')}
      >
        {value}
      </Text>
      <Text
        tone="secondary"
        numberOfLines={2}
        className={cn('font-semibold', wide ? 'text-label' : 'text-small')}
      >
        {label}
      </Text>
      {sub ? (
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {sub}
        </Text>
      ) : null}
    </Card>
  );
}

/** Lays tiles out in rows of `columns` (canvas .grid2 / .g3 / .g4). */
export function TileGrid({
  tiles,
  columns,
}: {
  tiles: (StatTileProps & { key: string })[];
  columns: number;
}) {
  const rows: (typeof tiles)[] = [];
  for (let i = 0; i < tiles.length; i += columns) rows.push(tiles.slice(i, i + columns));
  return (
    <View className="gap-3 tablet:gap-4">
      {rows.map((row, index) => (
        <View key={index} className="flex-row gap-3 tablet:gap-4">
          {row.map(({ key, ...tile }) => (
            <StatTile key={key} {...tile} />
          ))}
          {Array.from({ length: columns - row.length }, (_, i) => (
            <View key={`gap${i}`} className="flex-1" />
          ))}
        </View>
      ))}
    </View>
  );
}
