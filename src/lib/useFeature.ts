import type { FeatureName } from '../../clients/types';
import { isFeatureEnabled } from './clientConfig';

/**
 * Build-time feature flag for this client (clients/<id>/config.ts).
 * The same flags are copied into app_settings so the server can refuse disabled features.
 */
export function useFeature(name: FeatureName): boolean {
  return isFeatureEnabled(name);
}
