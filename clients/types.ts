// Shape of a white-label client config. Imported by app.config.ts at build time and by
// src/lib/clientConfig.ts at runtime, so it must not import React Native.

export const FEATURE_NAMES = [
  'quizzes',
  'doubtForum',
  'enquiries',
  'teacherPay',
  'selfAbsence',
  'offlineAttendance',
] as const;

export type FeatureName = (typeof FEATURE_NAMES)[number];

export type FeatureFlags = Record<FeatureName, boolean>;

/** Values for the --accent-* tokens (src/theme/tokens.ts). Must pass the contrast check. */
export interface AccentColours {
  primary: string;
  primaryStrong: string;
  primarySoft: string;
  primaryText: string;
  onAccent: string;
  /**
   * The second brand colour (secondary buttons, links, info). Optional: the
   * app's deep blue is used when absent. Must pass the same contrast check.
   */
  secondary?: SecondaryColours;
}

/** Values for the --accent-secondary-* tokens. */
export interface SecondaryColours {
  main: string;
  strong: string;
  soft: string;
  text: string;
  onMain: string;
}

/** Accent colours per theme: the dark theme needs lighter accent text and a darker tint. */
export interface AccentTheme {
  light: AccentColours;
  dark: AccentColours;
}

export interface ClientConfig {
  /** Folder name under clients/, lowercase letters, digits and dashes. */
  id: string;
  /** App name shown on the home screen and in the stores. */
  name: string;
  /** Expo slug (one EAS project per client). */
  slug: string;
  /** Deep link scheme. */
  scheme: string;
  iosBundleId: string;
  androidPackage: string;
  /**
   * The client's web domain, without protocol. Sign-in uses the internal
   * address {username}@login.{appDomain}, which never receives mail.
   */
  appDomain: string;
  accent: AccentTheme;
  support: { email: string; phone: string };
  store: { shortDescription: string };
  features: FeatureFlags;
  /**
   * The client's EAS project id (from `eas init` on the owner's Expo
   * account). Needed for push notifications; empty until it exists.
   */
  easProjectId?: string;
}

/** What app.config.ts puts in `extra` and the app reads back with expo-constants. */
export interface ClientExtra {
  clientId: string;
  appDomain: string;
  accent: AccentTheme;
  features: FeatureFlags;
}
