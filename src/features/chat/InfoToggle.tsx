import { Pressable, View } from 'react-native';

import { Icon, Text } from '@/components/ui';
import { cn } from '@/lib/cn';

import type { LucideIcon } from 'lucide-react-native';

/** A settings row on the info screen: icon tile, title, hint, switch (canvas `.sw`). */
export function InfoToggle({
  icon,
  label,
  hint,
  value,
  onChange,
  tint = 'bg-subtle',
  tone = 'secondary',
  first = false,
}: {
  icon: LucideIcon;
  label: string;
  hint: string;
  value: boolean;
  onChange: () => void;
  tint?: string;
  tone?: 'accent' | 'secondary';
  first?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={hint}
      aria-checked={value}
      onPress={onChange}
      className={cn(
        'min-h-14 flex-row items-center gap-3 px-4 py-3',
        !first && 'border-t border-default',
      )}
    >
      <View className={cn('h-9 w-9 items-center justify-center rounded-lg', tint)}>
        <Icon icon={icon} size={20} tone={tone} />
      </View>
      <View className="flex-1">
        <Text variant="bodyStrong">{label}</Text>
        <Text variant="small" tone="muted">
          {hint}
        </Text>
      </View>
      <View
        aria-hidden
        className={cn(
          'h-8 w-12 flex-row items-center rounded-full px-1',
          value ? 'justify-end bg-accent' : 'justify-start border border-strong bg-subtle',
        )}
      >
        <View className={cn('h-6 w-6 rounded-full bg-surface', value && 'border border-ink')} />
      </View>
    </Pressable>
  );
}
