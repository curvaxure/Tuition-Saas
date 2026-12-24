import Constants from 'expo-constants';

import {
  FEATURE_NAMES,
  type AccentColours,
  type AccentTheme,
  type ClientExtra,
  type FeatureFlags,
  type FeatureName,
} from '../../clients/types';

const ACCENT_KEYS: (keyof AccentColours)[] = [
  'primary',
  'primaryStrong',
  'primarySoft',
  'primaryText',
  'onAccent',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isAccent(value: unknown): value is AccentColours {
  return isRecord(value) && ACCENT_KEYS.every((k) => typeof value[k] === 'string');
}

/** Narrows app.config.ts `extra` to ClientExtra; throws if the build is misconfigured. */
export function parseClientExtra(extra: unknown): ClientExtra {
  if (!isRecord(extra) || typeof extra.clientId !== 'string') {
    throw new Error('Client config missing from app config extra.');
  }
  if (typeof extra.appDomain !== 'string' || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(extra.appDomain)) {
    throw new Error('Client app domain missing or invalid.');
  }
  const { accent, features } = extra;
  if (!isRecord(accent) || !isAccent(accent.light) || !isAccent(accent.dark)) {
    throw new Error('Client accent colours missing or invalid.');
  }
  if (!isRecord(features)) {
    throw new Error('Client feature flags missing.');
  }
  const flags = {} as FeatureFlags;
  for (const name of FEATURE_NAMES) {
    flags[name] = features[name] === true;
  }
  return {
    clientId: extra.clientId,
    appDomain: extra.appDomain,
    accent: accent as unknown as AccentTheme,
    features: flags,
  };
}

let cached: ClientExtra | undefined;

export function getClientConfig(): ClientExtra {
  cached ??= parseClientExtra(Constants.expoConfig?.extra);
  return cached;
}

export function isFeatureEnabled(name: FeatureName): boolean {
  return getClientConfig().features[name];
}
