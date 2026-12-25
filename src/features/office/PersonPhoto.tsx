import { PersonAvatar } from '@/components/files/PersonAvatar';
import { Avatar, type AvatarSize } from '@/components/ui';

/**
 * A person's photo, or their initials on the yellow tint (canvas lists use
 * .avatar.soft) or the full yellow (.avatar on profile heads).
 */
export function PersonPhoto({
  name,
  fileId,
  size = 'sm',
  soft = true,
}: {
  name: string;
  fileId: string | null | undefined;
  size?: AvatarSize;
  soft?: boolean;
}) {
  if (fileId) return <PersonAvatar name={name} fileId={fileId} size={size} />;
  return <Avatar name={name} size={size} tone={soft ? 'soft' : 'accent'} />;
}
