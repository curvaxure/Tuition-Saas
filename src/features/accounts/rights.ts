import { useSession } from '@/features/auth/SessionProvider';

/**
 * What the signed-in staff member may do on the accounts screens.
 * manage: add and change people (SuperAdmin, or the Accounts switch).
 * seePay: teacher pay rates (also the Teacher pay switch).
 * The database applies the same rules; this only hides what would fail.
 */
export function useAccountRights() {
  const { state } = useSession();
  if (state.status !== 'signedIn') return { manage: false, seePay: false };
  const { role, permissions } = state.user.profile;
  if (role === 'super_admin') return { manage: true, seePay: true };
  const manage = permissions.includes('accounts');
  return { manage, seePay: manage || permissions.includes('teacher_pay') };
}
