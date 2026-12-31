import { useFeature } from '@/lib/useFeature';

import { useCentrePolicies } from './queries';

/**
 * Whether a student may tell the centre "I will be absent": the build's
 * selfAbsence flag and the centre policy student_self_absence (off by
 * default). The server refuses the request when either is off (R3L-9), so
 * the entry, the form and the buttons follow both. undefined while the
 * policy loads, so a screen can wait instead of redirecting.
 */
export function useSelfAbsence(): boolean | undefined {
  const feature = useFeature('selfAbsence');
  const policies = useCentrePolicies(feature);
  if (!feature) return false;
  if (policies.data) return policies.data.student_self_absence !== 'off';
  return policies.isError ? false : undefined;
}
