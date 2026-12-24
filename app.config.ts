import type { ConfigContext, ExpoConfig } from 'expo/config';
import { clients } from './clients/index.ts';
import type { ClientConfig, ClientExtra } from './clients/types';

// White-label: the client is chosen at build time with the CLIENT env var (default: demo).
// Everything that differs between clients comes from clients/<id>/config.ts.
const clientId = process.env.CLIENT ?? 'demo';

function loadClient(id: string): ClientConfig {
  if (!/^[a-z0-9-]+$/.test(id)) {
    throw new Error(
      `CLIENT="${id}" is not a client id (lowercase letters, digits, dashes; "_template" is not a client).`,
    );
  }
  const config = clients[id];
  if (!config) {
    throw new Error(`Unknown client "${id}": add clients/${id}/ and list it in clients/index.ts.`);
  }
  if (config.id !== id) {
    throw new Error(`clients/${id}/config.ts has id "${config.id}"; it must match the folder.`);
  }
  return config;
}

const client = loadClient(clientId);
const asset = (file: string) => `./clients/${client.id}/assets/${file}`;

export default ({ config }: ConfigContext): ExpoConfig => {
  const extra: ClientExtra & { eas?: { projectId: string } } = {
    clientId: client.id,
    appDomain: client.appDomain,
    accent: client.accent,
    features: client.features,
    // Push notifications need the EAS project (pushService.ts).
    ...(client.easProjectId ? { eas: { projectId: client.easProjectId } } : {}),
  };

  return {
    ...config,
    name: client.name,
    slug: client.slug,
    scheme: client.scheme,
    version: '1.0.0',
    orientation: 'portrait',
    icon: asset('icon.png'),
    userInterfaceStyle: 'automatic',
    ios: {
      bundleIdentifier: client.iosBundleId,
      supportsTablet: true,
    },
    android: {
      package: client.androidPackage,
      adaptiveIcon: {
        backgroundColor: '#FFFFFF',
        foregroundImage: asset('android-icon-foreground.png'),
        backgroundImage: asset('android-icon-background.png'),
        monochromeImage: asset('android-icon-monochrome.png'),
      },
      predictiveBackGestureEnabled: false,
    },
    web: {
      output: 'single',
      bundler: 'metro',
      favicon: asset('favicon.png'),
    },
    plugins: [
      'expo-router',
      [
        'expo-notifications',
        {
          icon: asset('android-icon-monochrome.png'),
          color: client.accent.light.primary,
        },
      ],
      [
        'expo-image-picker',
        {
          photosPermission:
            'Allow $(PRODUCT_NAME) to use the photos you pick, such as a logo or notes.',
          cameraPermission: false,
          microphonePermission: false,
        },
      ],
      [
        'expo-splash-screen',
        {
          backgroundColor: '#FFFFFF',
          image: asset('splash-icon.png'),
          imageWidth: 76,
        },
      ],
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },
    extra,
  };
};
