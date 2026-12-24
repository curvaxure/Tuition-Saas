import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { cn } from '@/lib/cn';

import { Icon, type IconSize, type IconTone } from './Icon';

/**
 * Canvas .ico tones: y yellow, b blue, p purple, g green, r red, a amber,
 * n neutral grey.
 */
export type IconTileTone = 'y' | 'b' | 'p' | 'g' | 'r' | 'a' | 'n';

const toneStyle: Record<IconTileTone, { box: string; icon: IconTone }> = {
  y: { box: 'bg-accent-soft', icon: 'accent' },
  b: { box: 'bg-accent2-soft', icon: 'accent2' },
  p: { box: 'bg-accent3-soft', icon: 'accent3' },
  g: { box: 'bg-success-soft', icon: 'success' },
  r: { box: 'bg-error-soft', icon: 'error' },
  a: { box: 'bg-warning-soft', icon: 'warning' },
  n: { box: 'bg-subtle', icon: 'secondary' },
};

/**
 * Canvas tile sizes: md = .ico (40, radius 12) in rows and More tiles;
 * lg = the 64 tile (radius 20) heading auth pages; xl = the 96 tile
 * (radius 32) of empty and error states.
 */
export type IconTileSize = 'md' | 'lg' | 'xl';

const sizeStyle: Record<IconTileSize, { box: string; icon: IconSize }> = {
  md: { box: 'h-10 w-10 rounded-lg', icon: 20 },
  lg: { box: 'h-16 w-16 rounded-3xl', icon: 24 },
  xl: { box: 'h-24 w-24 rounded-hero', icon: 24 },
};

export interface IconTileProps {
  icon: LucideIcon;
  tone?: IconTileTone;
  size?: IconTileSize;
  className?: string;
}

/** A line icon on a soft coloured square (canvas .ico). Decorative. */
export function IconTile({ icon, tone = 'n', size = 'md', className }: IconTileProps) {
  const style = toneStyle[tone];
  const box = sizeStyle[size];
  return (
    <View aria-hidden className={cn('items-center justify-center', box.box, style.box, className)}>
      <Icon icon={icon} size={box.icon} tone={style.icon} />
    </View>
  );
}
