import { useSession } from '@/features/auth/SessionProvider';
import { useActiveYear } from '@/features/shell/useActiveYear';
import { levelRights } from '@/lib/staffLevels';

/**
 * Whether the signed-in person may mark a lecture's attendance from the
 * office: the Centre head, or office staff with Attendance at Edit (M5
 * levels; save_attendance checks the same) outside a past year. It used to
 * follow the Timetable level.
 */
export function useCanMarkAttendance(): boolean {
  const { state } = useSession();
  const { isPastYear } = useActiveYear();
  if (state.status !== 'signedIn') return false;
  const { role, levels } = state.user.profile;
  if (role === 'super_admin') return true;
  return levelRights(role, levels, 'attendance').edit && !isPastYear;
}
