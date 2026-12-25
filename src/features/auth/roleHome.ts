import type { Gate, Role } from '@/services/api';

export type RoleSection = 'student' | 'teacher' | 'staff' | 'parent' | 'platform';

/** URL folder for each role (ui-context.md route map). Admins and the SuperAdmin share /staff. */
export function sectionFor(role: Role | 'platform'): RoleSection {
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
    case 'platform':
      return 'platform';
  }
}

export function homeFor(role: Role | 'platform'): `/${RoleSection}` {
  return `/${sectionFor(role)}`;
}

export const GATE_PATHS = {
  paused: '/paused',
  change_password: '/change-password',
  consent: '/consent',
} as const satisfies Record<Exclude<Gate, 'ok'>, string>;

/**
 * Where a signed-in person goes next (ui-context.md, root guard order):
 * change password, then consent (students), then the role's home.
 */
export function startFor(profile: { role: Role | 'platform'; gate: Gate }) {
  return profile.gate === 'ok' ? homeFor(profile.role) : GATE_PATHS[profile.gate];
}
