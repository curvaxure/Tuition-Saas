import { useState } from 'react';
import { View } from 'react-native';

import { Avatar, Image, type AvatarSize } from '@/components/ui';
import { cn } from '@/lib/cn';

import { useFileLink } from './FileViewer';

export interface PersonAvatarProps {
  name: string;
  /** The person's photo; null (or a photo that fails to load) shows the default: initials. */
  fileId: string | null | undefined;
  /** Canvas avatar size (sm 32, md 40, lg 72); takes the place of className sizes. */
  size?: AvatarSize;
  /** Size, e.g. "h-24 w-24" (default 36 px). */
  className?: string;
}

const SIZE_CLASS: Record<AvatarSize, string> = { sm: 'h-8 w-8', md: 'h-10 w-10', lg: 'h-18 w-18' };

/** A person's photo in a circle, or their initials when there is none. */
export function PersonAvatar({ name, fileId, size, className: given }: PersonAvatarProps) {
  const className = size ? SIZE_CLASS[size] : (given ?? 'h-9 w-9');
  const link = useFileLink(fileId ?? null);
  const [broken, setBroken] = useState<string | null>(null);
  const url = link.data?.url;
  if (!fileId || !url || broken === url)
    return size ? <Avatar name={name} size={size} /> : <Avatar name={name} className={className} />;
  return (
    <View aria-hidden className={cn('overflow-hidden rounded-full bg-accent-soft', className)}>
      <Image
        // A photo never changes under its id, so it is cached by id, not by the 10-minute link.
        source={{ uri: url, cacheKey: fileId }}
        className="h-full w-full"
        contentFit="cover"
        onError={() => setBroken(url)}
      />
    </View>
  );
}
