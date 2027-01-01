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

/**
 * Whether the signed-in person may see each office staff permission at all
 * (View or more). The dashboard hides the tiles and rows whose pages the
 * person's level leaves out of the menu (R4-4).
 */
export function useCanViewStaff(): (permission: StaffPermission) => boolean {
  const { state } = useSession();
  if (state.status !== 'signedIn') return () => false;
  const { role, levels } = state.user.profile;
  return (permission) => levelRights(role, levels, permission).view;
}
