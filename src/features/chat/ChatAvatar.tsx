import { Users } from 'lucide-react-native';
import { View } from 'react-native';

import { PersonAvatar } from '@/components/files/PersonAvatar';
import { initials, Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';
import type { ChatRole } from '@/services/chatApi';

import { roleStyle } from './format';

type Size = 'sm' | 'md' | 'lg' | 'xl';

const SIZES: Record<Size, { box: string; text: string; icon: number }> = {
  sm: { box: 'h-8 w-8', text: 'text-caption', icon: 16 },
  md: { box: 'h-9 w-9', text: 'text-small', icon: 18 },
  lg: { box: 'h-12 w-12', text: 'text-heading', icon: 22 },
  xl: { box: 'h-24 w-24', text: 'text-display', icon: 40 },
};

/**
 * A chat's picture: the person's photo, else their initials in their role
 * colour (canvas: purple, blue, yellow, green), or the group icon.
 */
export function ChatAvatar({
  name,
  role,
  fileId,
  group = false,
  size = 'md',
}: {
  name: string;
  role?: ChatRole | null;
  fileId?: string | null;
  group?: boolean;
  size?: Size;
}) {
  const { colors } = useTheme();
  const s = SIZES[size];
  if (group) {
    return (
      <View aria-hidden className={cn('items-center justify-center rounded-full bg-subtle', s.box)}>
        <Users size={s.icon} color={colors['--text-secondary']} strokeWidth={2} />
      </View>
    );
  }
  if (fileId) return <PersonAvatar name={name} fileId={fileId} className={s.box} />;
  const style = roleStyle(role);
  return (
    <View aria-hidden className={cn('items-center justify-center rounded-full', style.bg, s.box)}>
      <Text className={cn('font-bold', s.text, style.text)}>{initials(name)}</Text>
    </View>
  );
}

/** Small uppercase role label after a name (canvas `.rt`). */
export function RoleTag({ role, label }: { role: ChatRole | null; label: string }) {
  if (!role) return null;
  return (
    <Text className={cn('font-bold text-caption uppercase tracking-wide', roleStyle(role).text)}>
      {label}
    </Text>
  );
}
