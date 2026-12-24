import { createElement } from 'react';
import { View } from 'react-native';

import { youtubeEmbedUrl } from '@/lib/youtube';

/**
 * Plays an unlisted YouTube video inside the app (web): the embedded
 * player only; the app shows no link and no copy button. The sandbox
 * stops the player from opening YouTube in a new tab or leaving the app
 * ("Watch on YouTube", the logo, titles).
 */
export function RecordingPlayer({ videoId, title }: { videoId: string; title: string }) {
  return (
    <View className="bg-black aspect-video w-full overflow-hidden rounded-md">
      {createElement('iframe', {
        src: youtubeEmbedUrl(videoId),
        title,
        allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
        allowFullScreen: true,
        referrerPolicy: 'strict-origin-when-cross-origin',
        sandbox: 'allow-scripts allow-same-origin allow-presentation',
        style: { border: 0, width: '100%', height: '100%' },
      })}
    </View>
  );
}
