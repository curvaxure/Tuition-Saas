import type { Gate, Role } from '@/services/api';

export type RoleSection = 'student' | 'teacher' | 'staff' | 'parent';

/** URL folder for each role (ui-context.md route map). Admins and the SuperAdmin share /staff. */
export function sectionFor(role: Role): RoleSection {
  switch (role) {
    case 'student':
      return 'student';
    case 'teacher':
      return 'teacher';
    case 'parent':
      return 'parent';
    case 'admin':
    case 'super_admin':
      return 'staff';
  }
}

export function homeFor(role: Role): `/${RoleSection}` {
  return `/${sectionFor(role)}`;
}

export const GATE_PATHS = {
  change_password: '/change-password',
  consent: '/consent',
} as const satisfies Record<Exclude<Gate, 'ok'>, string>;

/**
 * Where a signed-in person goes next (ui-context.md, root guard order):
 * change password, then consent (students), then the role's home.
 */
export function startFor(profile: { role: Role; gate: Gate }) {
  return profile.gate === 'ok' ? homeFor(profile.role) : GATE_PATHS[profile.gate];
}
