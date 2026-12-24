import { Platform } from 'react-native';

/** Policy text is shared by all clients; {centre} becomes this client's name. */
export function fillCentre(text: string, centre: string): string {
  return text.replaceAll('{centre}', centre);
}

/**
 * Stored with the consent as the "device" it was given on: "android 36",
 * "ios 18.2" or "web" (react-native-web reports a dummy version).
 */
export function deviceLabel(): string {
  if (Platform.OS === 'web') return 'web';
  return `${Platform.OS} ${String(Platform.Version)}`;
}

const DATE_FORMAT = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** "9 Dec 2026" */
export function formatPolicyDate(iso: string): string {
  return DATE_FORMAT.format(new Date(iso));
}
