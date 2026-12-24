import { View } from 'react-native';
import { WebView } from 'react-native-webview';

import { youtubeEmbedUrl } from '@/lib/youtube';

/**
 * Plays an unlisted YouTube video inside the app (phones). The page holds
 * only the embedded player: no address bar, no share or copy button, and
 * links that would leave the player are not opened.
 */
export function RecordingPlayer({ videoId, title }: { videoId: string; title: string }) {
  const embed = youtubeEmbedUrl(videoId);
  // YouTube refuses embeds without a page origin (error 153), so the
  // player sits in a small page with one.
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="strict-origin-when-cross-origin">
<style>html,body{margin:0;height:100%;background:#000}iframe{border:0;width:100%;height:100%}</style></head>
<body><iframe src="${embed}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></body></html>`;
  return (
    <View
      className="bg-black aspect-video w-full overflow-hidden rounded-md"
      accessibilityLabel={title}
    >
      <WebView
        source={{ html, baseUrl: 'https://app.local' }}
        allowsFullscreenVideo
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        // Stay on the player: tapping the YouTube logo or a title does not
        // open YouTube (and so the link) in the app or the browser.
        onShouldStartLoadWithRequest={(request) =>
          request.url === 'about:blank' ||
          request.url.startsWith('https://app.local') ||
          request.url.startsWith('https://www.youtube-nocookie.com/embed/')
        }
        setSupportMultipleWindows={false}
      />
    </View>
  );
}
