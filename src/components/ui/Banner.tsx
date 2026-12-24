import { Info, TriangleAlert, WifiOff, type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { cn } from '@/lib/cn';

import { Button } from './Button';
import { Icon, type IconTone } from './Icon';
import { Text } from './Text';

export type BannerTone = 'offline' | 'info' | 'warning';

const toneStyle: Record<BannerTone, { box: string; icon: LucideIcon; iconTone: IconTone }> = {
  offline: { box: 'bg-subtle', icon: WifiOff, iconTone: 'muted' },
  info: { box: 'bg-accent-soft', icon: Info, iconTone: 'accent' },
  warning: { box: 'bg-warning-soft', icon: TriangleAlert, iconTone: 'warning' },
};

export interface BannerProps {
  tone: BannerTone;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

/** Thin strip under the top bar: offline, info or warning. */
export function Banner({ tone, message, actionLabel, onAction, className }: BannerProps) {
  const style = toneStyle[tone];
  return (
    <View
      accessibilityRole={tone === 'warning' ? 'alert' : undefined}
      className={cn('flex-row items-center gap-2 rounded-md px-3 py-2', style.box, className)}
    >
      <Icon icon={style.icon} size={16} tone={style.iconTone} />
      <Text variant="small" tone="secondary" className="flex-1">
        {message}
      </Text>
      {actionLabel && onAction ? (
        <Button label={actionLabel} variant="ghost" onPress={onAction} />
      ) : null}
    </View>
  );
}
