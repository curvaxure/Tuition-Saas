import { useSession } from '@/features/auth/SessionProvider';
import { levelRights } from '@/lib/staffLevels';

/**
 * What the signed-in staff member may do on the student or teacher screens.
 * manage: add and change people of that kind (the Centre head, or office
 * staff with Students / Teachers at Edit; M5 levels, which the database
 * checks too). It used to follow the old Accounts switch, so Teachers at
 * Edit also showed Add and Edit on students.
 * seePay: teacher pay rates (also the Teacher pay switch).
 * The database applies the same rules; this only hides what would fail.
 */
export function useAccountRights(area: 'students' | 'teachers') {
  const { state } = useSession();
  if (state.status !== 'signedIn') return { manage: false, seePay: false };
  const { role, permissions, levels } = state.user.profile;
  if (role === 'super_admin') return { manage: true, seePay: true };
  const manage = role === 'admin' && levelRights(role, levels, area).edit;
  return { manage, seePay: manage || permissions.includes('teacher_pay') };
}
