// Classes and subjects are rows per branch; the same name in several
// branches is one entry on screen, changed together (owner, 2026-12-10).

export interface NamedRow {
  id: string;
  branchId: string;
  name: string;
  isActive: boolean;
}

export interface NameGroup<T extends NamedRow> {
  key: string;
  name: string;
  /** Active when it is active in any of its branches. */
  isActive: boolean;
  branchIds: string[];
  rows: T[];
}

export function nameKey(name: string): string {
  return name.trim().toLowerCase();
}

/** Groups rows by name (ignoring case and spaces), keeping their order. */
export function groupByName<T extends NamedRow>(rows: readonly T[]): NameGroup<T>[] {
  const groups = new Map<string, NameGroup<T>>();
  for (const row of rows) {
    const key = nameKey(row.name);
    const group = groups.get(key);
    if (group) {
      group.rows.push(row);
      group.branchIds.push(row.branchId);
      group.isActive ||= row.isActive;
    } else {
      groups.set(key, {
        key,
        name: row.name,
        isActive: row.isActive,
        branchIds: [row.branchId],
        rows: [row],
      });
    }
  }
  return [...groups.values()];
}
