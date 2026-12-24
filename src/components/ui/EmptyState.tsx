import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { cn } from '@/lib/cn';

import { Button } from './Button';
import { Icon } from './Icon';
import { Text } from './Text';

export interface EmptyStateProps {
  icon: LucideIcon;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

/** Icon + one line + one clear action. No illustrations. */
export function EmptyState({ icon, message, actionLabel, onAction, className }: EmptyStateProps) {
  return (
    <View className={cn('items-center gap-3 px-4 py-8', className)}>
      <Icon icon={icon} size={24} tone="muted" />
      <Text tone="muted" className="text-center">
        {message}
      </Text>
      {actionLabel && onAction ? (
        <Button label={actionLabel} variant="secondary" align="center" onPress={onAction} />
      ) : null}
    </View>
  );
}
