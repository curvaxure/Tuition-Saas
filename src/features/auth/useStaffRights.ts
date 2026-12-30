import { levelRights, type LevelRights, type StaffPermission } from '@/lib/staffLevels';

import { useSession } from './SessionProvider';

/**
 * The signed-in person's View / Edit / Full rights for one of the thirteen
 * office staff permissions (M5 levels). Screens hide what the level does
 * not allow; the database refuses it too.
 */
export function useStaffRights(permission: StaffPermission): LevelRights {
  const { state } = useSession();
  if (state.status !== 'signedIn') return { view: false, edit: false, full: false };
  const { role, levels } = state.user.profile;
  return levelRights(role, levels, permission);
}
