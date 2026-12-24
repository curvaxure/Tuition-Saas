import { View } from 'react-native';

import { cn } from '@/lib/cn';

import { Text } from './Text';

/** "Priya Kulkarni" → "PK"; one name → its first letter. */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return (first + last).toUpperCase();
}

export interface AvatarProps {
  name: string;
  className?: string;
}

/** Initials in a soft accent circle (36 px): the default picture. Photos: PersonAvatar. */
export function Avatar({ name, className }: AvatarProps) {
  return (
    <View
      aria-hidden
      className={cn('h-9 w-9 items-center justify-center rounded-full bg-accent-soft', className)}
    >
      <Text variant="small" className="font-semibold">
        {initials(name)}
      </Text>
    </View>
  );
}
