import { Globe, Info, TriangleAlert, type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { cn } from '@/lib/cn';

import { Button } from './Button';
import { Icon, type IconTone } from './Icon';
import { Text } from './Text';

export type BannerTone = 'offline' | 'info' | 'warning';

// Canvas X-States offline note: a card in the warning tint (radius 18, 12
// padding, 10 gap) with an amber icon and 13 px ink2 text, the first words bold.
const toneStyle: Record<BannerTone, { box: string; icon: LucideIcon; iconTone: IconTone }> = {
  offline: { box: 'bg-warning-soft', icon: Globe, iconTone: 'warning' },
  info: { box: 'bg-accent-soft', icon: Info, iconTone: 'accent' },
  warning: { box: 'bg-warning-soft', icon: TriangleAlert, iconTone: 'warning' },
};

export interface BannerProps {
  tone: BannerTone;
  message: string;
  /** Bold words before the message (canvas: "You're offline."). */
  title?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

/** A tinted note: offline, info or warning. */
export function Banner({ tone, message, title, actionLabel, onAction, className }: BannerProps) {
  const style = toneStyle[tone];
  return (
    <View
      accessibilityRole={tone === 'warning' ? 'alert' : undefined}
      className={cn('flex-row items-center gap-2.5 rounded-card p-3', style.box, className)}
    >
      <Icon icon={style.icon} size={20} tone={style.iconTone} />
      <Text variant="small" tone="secondary" className="flex-1">
        {title ? (
          <Text variant="small" tone="secondary" className="font-bold">
            {`${title} `}
          </Text>
        ) : null}
        {message}
      </Text>
      {actionLabel && onAction ? (
        <Button label={actionLabel} variant="ghost" size="sm" onPress={onAction} />
      ) : null}
    </View>
  );
}
