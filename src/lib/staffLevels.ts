// Office staff permission levels (roles doc "Office staff presets"; SQL
// staff_permission_levels / set_staff_levels). Pure helpers, no I/O.
// Old switch names (kept as plain strings so this file has no service imports).
type AdminPermission =
  'fees' | 'teacher_pay' | 'accounts' | 'academics' | 'enquiries' | 'reports' | 'announcements';

export const STAFF_PERMISSIONS = [
  'enquiries',
  'students',
  'teachers',
  'attendance',
  'timetable',
  'content',
  'leave',
  'announcements',
  'fees_record',
  'fees_adjust',
  'teacher_pay',
  'reports',
  'setup',
] as const;
export type StaffPermission = (typeof STAFF_PERMISSIONS)[number];

/** 0 none, 1 view, 2 edit, 3 full (edit plus delete and archive). */
export type Level = 0 | 1 | 2 | 3;
export const LEVELS: readonly Level[] = [0, 1, 2, 3];
export type StaffLevels = Record<StaffPermission, Level>;

export const STAFF_PRESETS = {
  frontDesk: {
    enquiries: 3,
    students: 2,
    teachers: 1,
    attendance: 2,
    timetable: 1,
    content: 1,
    leave: 3,
    announcements: 3,
    fees_record: 2,
    fees_adjust: 1,
    teacher_pay: 1,
    reports: 0,
    setup: 0,
  },
  accountant: {
    enquiries: 1,
    students: 1,
    teachers: 1,
    attendance: 0,
    timetable: 0,
    content: 0,
    leave: 0,
    announcements: 0,
    fees_record: 3,
    fees_adjust: 3,
    teacher_pay: 3,
    reports: 1,
    setup: 0,
  },
  academicCoordinator: {
    enquiries: 1,
    students: 1,
    teachers: 2,
    attendance: 2,
    timetable: 3,
    content: 3,
    leave: 3,
    announcements: 3,
    fees_record: 0,
    fees_adjust: 1,
    teacher_pay: 0,
    reports: 1,
    setup: 3,
  },
  branchManager: {
    enquiries: 3,
    students: 3,
    teachers: 3,
    attendance: 3,
    timetable: 3,
    content: 3,
    leave: 3,
    announcements: 3,
    fees_record: 3,
    fees_adjust: 3,
    teacher_pay: 3,
    reports: 3,
    setup: 3,
  },
} as const satisfies Record<string, StaffLevels>;
export type StaffPreset = keyof typeof STAFF_PRESETS;
export const STAFF_PRESET_NAMES = Object.keys(STAFF_PRESETS) as StaffPreset[];

export function noLevels(): StaffLevels {
  return Object.fromEntries(STAFF_PERMISSIONS.map((p) => [p, 0])) as StaffLevels;
}

export function fullLevels(): StaffLevels {
  return Object.fromEntries(STAFF_PERMISSIONS.map((p) => [p, 3])) as StaffLevels;
}

export function presetLevels(preset: StaffPreset): StaffLevels {
  return { ...STAFF_PRESETS[preset] };
}

/** The preset these levels match exactly, or 'custom'. */
export function presetOf(levels: StaffLevels): StaffPreset | 'custom' {
  return (
    STAFF_PRESET_NAMES.find((name) =>
      STAFF_PERMISSIONS.every((p) => STAFF_PRESETS[name][p] === levels[p]),
    ) ?? 'custom'
  );
}

/** Reads levels from the server's jsonb; anything missing or odd is 0. */
export function parseLevels(value: unknown): StaffLevels {
  const out = noLevels();
  if (value && typeof value === 'object') {
    for (const p of STAFF_PERMISSIONS) {
      const n = (value as Record<string, unknown>)[p];
      if (n === 0 || n === 1 || n === 2 || n === 3) out[p] = n;
    }
  }
  return out;
}

/**
 * The old on/off switches these levels give (same rule as SQL
 * staff_legacy_switch_on); create-account still takes them.
 */
export function legacySwitches(levels: StaffLevels): AdminPermission[] {
  const out: AdminPermission[] = [];
  if (Math.max(levels.fees_record, levels.fees_adjust) >= 2) out.push('fees');
  if (levels.teacher_pay >= 2) out.push('teacher_pay');
  if (Math.max(levels.students, levels.teachers) >= 2) out.push('accounts');
  if (
    Math.max(levels.attendance, levels.timetable, levels.content, levels.leave, levels.setup) >= 2
  )
    out.push('academics');
  if (levels.enquiries >= 2) out.push('enquiries');
  if (levels.reports >= 1) out.push('reports');
  if (levels.announcements >= 2) out.push('announcements');
  return out;
}

/** How many permissions are above None (for list subtitles). */
export function grantedCount(levels: StaffLevels): number {
  return STAFF_PERMISSIONS.filter((p) => levels[p] > 0).length;
}

/** What the old switches gave, as levels (SQL staff_legacy_covers: Full). */
export function levelsFromSwitches(switches: readonly AdminPermission[]): StaffLevels {
  const covers: Record<AdminPermission, StaffPermission[]> = {
    fees: ['fees_record', 'fees_adjust'],
    teacher_pay: ['teacher_pay'],
    accounts: ['students', 'teachers'],
    academics: ['attendance', 'timetable', 'content', 'leave', 'setup'],
    enquiries: ['enquiries'],
    reports: ['reports'],
    announcements: ['announcements'],
  };
  const out = noLevels();
  for (const s of switches) for (const p of covers[s]) out[p] = 3;
  return out;
}

/** What a level allows: View reads, Edit adds and changes, Full also deletes and deactivates. */
export interface LevelRights {
  view: boolean;
  edit: boolean;
  full: boolean;
}

/**
 * The signed-in person's rights for one permission (same rule as SQL
 * staff_level and has_perm with ':view' / ':full'): the Centre head has
 * Full, office staff their own level, everyone else none.
 */
export function levelRights(
  role: string,
  levels: StaffLevels,
  permission: StaffPermission,
): LevelRights {
  const level = role === 'super_admin' ? 3 : role === 'admin' ? levels[permission] : 0;
  return { view: level >= 1, edit: level >= 2, full: level >= 3 };
}
