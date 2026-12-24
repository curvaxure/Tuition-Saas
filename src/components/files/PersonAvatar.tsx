import { useState } from 'react';
import { View } from 'react-native';

import { Avatar, Image } from '@/components/ui';
import { cn } from '@/lib/cn';

import { useFileLink } from './FileViewer';

export interface PersonAvatarProps {
  name: string;
  /** The person's photo; null (or a photo that fails to load) shows the default: initials. */
  fileId: string | null | undefined;
  /** Size, e.g. "h-24 w-24" (default 36 px). */
  className?: string;
}

/** A person's photo in a circle, or their initials when there is none. */
export function PersonAvatar({ name, fileId, className = 'h-9 w-9' }: PersonAvatarProps) {
  const link = useFileLink(fileId ?? null);
  const [broken, setBroken] = useState<string | null>(null);
  const url = link.data?.url;
  if (!fileId || !url || broken === url) return <Avatar name={name} className={className} />;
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
