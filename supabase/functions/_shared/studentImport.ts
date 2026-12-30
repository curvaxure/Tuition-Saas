// Student import from Excel (SaaS unit M1d): headings, row checks and the
// inputs of the import-students function. Pure code: tested with Jest
// (src/services/__tests__/studentImport.test.ts).
import { z } from 'npm:zod@4';

import type { Sheet } from './xlsx.ts';
import { cleanString, cleanText } from './text.ts';

export const MAX_ROWS = 5000;
export const IMPORT_BATCH = 25;
export const TEMPLATE_HEADINGS = [
  'Name',
  'Class',
  'Batch',
  'Roll number',
  'Parent name',
  'Parent phone',
  'Fees due',
] as const;

const USERNAME = /^[A-Za-z0-9][A-Za-z0-9._-]{2,29}$/;
const PHONE = /^\+?[0-9 ]{10,20}$/;

export type Column = 'name' | 'class' | 'batch' | 'roll' | 'parentName' | 'parentPhone' | 'fees';

const HEADINGS: Record<string, Column> = {
  name: 'name',
  studentname: 'name',
  fullname: 'name',
  class: 'class',
  standard: 'class',
  batch: 'batch',
  batchname: 'batch',
  rollnumber: 'roll',
  rollno: 'roll',
  roll: 'roll',
  username: 'roll',
  parentname: 'parentName',
  parent: 'parentName',
  parentphone: 'parentPhone',
  parentmobile: 'parentPhone',
  parentphonenumber: 'parentPhone',
  phone: 'parentPhone',
  mobile: 'parentPhone',
  feesdue: 'fees',
  feedue: 'fees',
  fees: 'fees',
  balance: 'fees',
};

/** Which column holds what, from the heading row ("Roll no." → roll). */
export function mapHeadings(headings: string[]): Partial<Record<Column, number>> {
  const map: Partial<Record<Column, number>> = {};
  headings.forEach((heading, index) => {
    const key = HEADINGS[heading.toLowerCase().replace(/[^a-z]/g, '')];
    if (key && map[key] === undefined) map[key] = index;
  });
  return map;
}

export type ProblemCode =
  | 'name_missing'
  | 'parent_phone_missing'
  | 'parent_phone_invalid'
  | 'batch_missing'
  | 'batch_not_found'
  | 'batch_ambiguous'
  | 'class_mismatch'
  | 'roll_invalid'
  | 'roll_repeated'
  | 'roll_taken'
  | 'fees_invalid';

export interface Problem {
  code: ProblemCode;
  /** The other sheet row, for roll_repeated. */
  otherRow?: number;
}

export interface BatchRef {
  id: string;
  name: string;
  branchId: string;
  className: string;
}

export interface CheckedRow {
  /** Row number in the sheet (headings are row 1). */
  row: number;
  name: string;
  className: string;
  batchName: string;
  batchId: string | null;
  branchId: string | null;
  username: string;
  parentName: string;
  parentPhone: string;
  /** Opening balance in paise, or null. */
  feesDuePaise: number | null;
  problems: Problem[];
}

/** "Aarav Joshi" → "aarav.joshi" (letters and digits, at most 26). */
export function usernameFromName(name: string): string {
  const parts = name
    .toLowerCase()
    .split(/\s+/)
    .map((p) => p.replace(/[^a-z0-9]/g, ''))
    .filter(Boolean);
  const base = parts.slice(0, 2).join('.').slice(0, 26);
  return base.length >= 3 ? base : `${base}stu`.slice(0, 26);
}

/** "₹1,500" or "1500.50" → paise; '' → null; anything else → NaN. */
export function parseRupees(text: string): number | null {
  const clean = text.replace(/[₹,\s]/g, '').replace(/^rs\.?/i, '');
  if (clean === '') return null;
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return Number.NaN;
  return Math.round(Number(clean) * 100);
}

/** Names the usernames check needs: every roll number, every name-made one and a few spares. */
export function usernameCandidates(sheet: Sheet, map: Partial<Record<Column, number>>): string[] {
  const out = new Set<string>();
  for (const cells of sheet.slice(1)) {
    const roll = map.roll !== undefined ? (cells[map.roll] ?? '').trim() : '';
    const name = map.name !== undefined ? cleanText(cells[map.name] ?? '') : '';
    if (roll) out.add(roll.toLowerCase());
    else if (name) {
      const base = usernameFromName(name);
      out.add(base);
      for (let n = 2; n <= 6; n++) out.add(`${base}${n}`);
    }
  }
  return [...out];
}

const key = (text: string) => text.trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * Checks each data row against the batches the caller may use and the
 * usernames already taken (lower case). Nothing is saved.
 */
export function checkRows(sheet: Sheet, batches: BatchRef[], taken: Set<string>): CheckedRow[] {
  const map = mapHeadings(sheet[0] ?? []);
  const cell = (cells: string[], column: Column) =>
    map[column] === undefined ? '' : (cells[map[column]] ?? '').trim();
  const byName = new Map<string, BatchRef[]>();
  for (const b of batches) byName.set(key(b.name), [...(byName.get(key(b.name)) ?? []), b]);
  const used = new Map<string, number>();
  const out: CheckedRow[] = [];

  sheet.slice(1).forEach((cells, i) => {
    const row = i + 2;
    if (cells.every((c) => c.trim() === '')) return;
    const problems: Problem[] = [];
    const name = cell(cells, 'name');
    const className = cell(cells, 'class');
    const batchName = cell(cells, 'batch');
    const roll = cell(cells, 'roll');
    const parentPhone = cell(cells, 'parentPhone');
    const fees = parseRupees(cell(cells, 'fees'));
    if (!name) problems.push({ code: 'name_missing' });
    if (!parentPhone) problems.push({ code: 'parent_phone_missing' });
    else if (!PHONE.test(parentPhone)) problems.push({ code: 'parent_phone_invalid' });

    let batch: BatchRef | null = null;
    if (!batchName) problems.push({ code: 'batch_missing' });
    else {
      let found = byName.get(key(batchName)) ?? [];
      if (found.length > 1 && className) {
        found = found.filter((b) => key(b.className) === key(className));
      }
      if (found.length === 0) problems.push({ code: 'batch_not_found' });
      else if (found.length > 1) problems.push({ code: 'batch_ambiguous' });
      else {
        batch = found[0]!;
        if (className && key(batch.className) !== key(className)) {
          problems.push({ code: 'class_mismatch' });
        }
      }
    }

    let username = roll;
    if (roll) {
      if (!USERNAME.test(roll)) problems.push({ code: 'roll_invalid' });
      else if (used.has(roll.toLowerCase())) {
        problems.push({ code: 'roll_repeated', otherRow: used.get(roll.toLowerCase()) });
      } else if (taken.has(roll.toLowerCase())) problems.push({ code: 'roll_taken' });
    } else if (name) {
      const base = usernameFromName(name);
      username = base;
      for (let n = 2; used.has(username) || taken.has(username); n++) username = `${base}${n}`;
    }
    if (username && !used.has(username.toLowerCase())) used.set(username.toLowerCase(), row);
    if (Number.isNaN(fees)) problems.push({ code: 'fees_invalid' });

    out.push({
      row,
      name,
      className,
      batchName,
      batchId: batch?.id ?? null,
      branchId: batch?.branchId ?? null,
      username,
      parentName: cell(cells, 'parentName'),
      parentPhone,
      feesDuePaise: fees === null || Number.isNaN(fees) ? null : fees,
      problems,
    });
  });
  return out;
}

/** "Parent of Aarav" when the sheet gives no parent name (the login needs one). */
export function parentNameFor(row: { parentName: string; name: string }): string {
  const given = row.parentName.trim();
  if (given.length >= 2) return given.slice(0, 100);
  return `Parent of ${row.name.trim().split(/\s+/)[0] ?? ''}`.slice(0, 100);
}

const id = z.uuid();

export const importStudentsInput = z.discriminatedUnion('action', [
  z.object({ action: z.literal('template') }),
  z.object({
    action: z.literal('check'),
    file_name: z.string().trim().min(1).max(200),
    /** The file, base64; at most about 3 MB. */
    file_base64: z.string().min(1).max(4_000_000),
    /** Only batches of this branch (the wizard: the first branch). */
    branch_id: id.optional(),
  }),
  z.object({
    action: z.literal('import'),
    rows: z
      .array(
        z.object({
          row: z
            .int()
            .min(2)
            .max(MAX_ROWS + 1),
          name: cleanString().min(1).max(120),
          username: z.string().trim().regex(USERNAME),
          batch_id: id,
          branch_id: id,
          parent_name: cleanString().max(100),
          parent_phone: z.string().trim().regex(PHONE),
          fees_due_paise: z.int().min(0).max(100_000_000).nullable(),
        }),
      )
      .min(1)
      .max(IMPORT_BATCH),
  }),
]);

export type ImportStudentsInput = z.infer<typeof importStudentsInput>;
export type ImportRow = Extract<ImportStudentsInput, { action: 'import' }>['rows'][number];

/** What happened to one imported row. */
export interface ImportResult {
  row: number;
  ok: boolean;
  username: string;
  /** Why the student was not made (an AppError-like code). */
  error?: 'username_taken' | 'not_allowed' | 'validation' | 'unknown';
  /** Made, but the fees due were not saved: the batch has no fee yet (or no Fees switch). */
  feeNotSaved?: 'batch_fee_missing' | 'not_allowed' | 'unknown';
}
