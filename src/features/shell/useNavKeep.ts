import { useLeaveRequests } from '@/features/leave/queries';
import { isFeatureEnabled } from '@/lib/clientConfig';
import type { Role } from '@/services/api';

const NONE: readonly string[] = [];
const LEAVE: readonly string[] = ['leave-requests'];

/**
 * Menu items to keep although their feature is off: with student leave
 * switched off, staff keep Leave requests until no request is waiting.
 * While the check loads the item stays, so an open screen is not closed.
 */
export function useNavKeep(role: Role | null): readonly string[] {
  const staff = role === 'admin' || role === 'super_admin';
  const check = staff && !isFeatureEnabled('selfAbsence');
  const waiting = useLeaveRequests(null, true, check);
  if (!check) return NONE;
  if (waiting.isPending || waiting.isError) return LEAVE;
  return waiting.data.some((request) => request.status === 'pending') ? LEAVE : NONE;
}
