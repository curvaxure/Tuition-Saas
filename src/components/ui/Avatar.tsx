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

/** Canvas .avatar.sm 32, .avatar 40, .avatar.lg 72. */
export type AvatarSize = 'sm' | 'md' | 'lg';

const sizeClass: Record<AvatarSize, { box: string; text: string }> = {
  sm: { box: 'h-8 w-8', text: 'text-small' },
  md: { box: 'h-10 w-10', text: 'text-body' },
  lg: { box: 'h-18 w-18', text: 'text-hero' },
};

export interface AvatarProps {
  name: string;
  /** Canvas size; without it (and without a size in className) 40 px. */
  size?: AvatarSize;
  /** accent: yellow (canvas .avatar); soft: yellow tint (.avatar.soft). */
  tone?: 'accent' | 'soft';
  /** A size from token classes, e.g. "h-24 w-24" (used when size is not set). */
  className?: string;
}

/** Initials in a yellow circle (canvas .avatar): the default picture. Photos: PersonAvatar. */
export function Avatar({ name, size, tone = 'accent', className }: AvatarProps) {
  // A size in className (older callers) wins when no size prop is given:
  // two height classes on one view are not reliable.
  const sized = size ?? (className ? undefined : 'md');
  return (
    <View
      aria-hidden
      className={cn(
        'items-center justify-center rounded-full',
        tone === 'soft' ? 'bg-accent-soft' : 'bg-accent',
        sized ? sizeClass[sized].box : null,
        className,
      )}
    >
      <Text
        tone="onAccent"
        className={cn('font-bold', sized ? sizeClass[sized].text : 'text-small')}
      >
        {initials(name)}
      </Text>
    </View>
  );
}
