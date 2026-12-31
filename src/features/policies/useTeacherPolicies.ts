import { useSession } from '@/features/auth/SessionProvider';
import { usePlanFeature } from '@/features/billing/queries';
import type { StaffPermission } from '@/lib/staffLevels';

import { useCentrePolicies } from './queries';

/**
 * Whether the signed-in teacher may mark their own lectures, and for how
 * long after a lecture ends (policy "Who marks and edits attendance").
 * A Centre head teaching their own batches may always mark. The server
 * applies the same rule; this only hides buttons that would fail.
 */
export interface AttendanceWindow {
  allowed: boolean;
  closesAfterMs: number;
  /** The policy's window in hours; null when there is none (office, any time, loading). */
  hours: number | null;
  /** The centre's policy is "the office marks attendance". */
  byOffice: boolean;
}

export function useAttendanceWindow(): AttendanceWindow {
  const { state } = useSession();
  const policies = useCentrePolicies();
  const head = state.status === 'signedIn' && state.user.profile.role === 'super_admin';
  const always = { allowed: true, closesAfterMs: Number.POSITIVE_INFINITY, hours: null };
  if (head) return { ...always, byOffice: false };
  const value = policies.data;
  if (!value || value.attendance_marking === 'office') {
    return { allowed: false, closesAfterMs: 0, hours: null, byOffice: value !== undefined };
  }
  if (value.attendance_marking === 'teacher_any') return { ...always, byOffice: false };
  const hours = value.attendance_window_hours;
  return { allowed: true, closesAfterMs: hours * 60 * 60 * 1000, hours, byOffice: false };
}

/** The policy "Teachers cancel or move their own lecture". */
export function useLectureChangePolicy(): 'off' | 'approval' | 'allowed' | undefined {
  const { state } = useSession();
  const policies = useCentrePolicies();
  if (state.status === 'signedIn' && state.user.profile.role === 'super_admin') return 'allowed';
  return policies.data?.teacher_lecture_changes;
}

/**
 * Permissions whose feature the centre's plan leaves out (SaaS M2 plan
 * features): teacher pay and teacher leave need "teacherPayLeave", enquiries
 * need "enquiries". The grid shows them locked.
 */
export function useStaffPermissionsNotInPlan(): StaffPermission[] {
  const payLeave = usePlanFeature('teacherPayLeave').enabled;
  const enquiries = usePlanFeature('enquiries').enabled;
  return [
    ...(payLeave ? [] : (['teacher_pay', 'leave'] as const)),
    ...(enquiries ? [] : (['enquiries'] as const)),
  ];
}
