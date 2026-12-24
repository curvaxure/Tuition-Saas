// Student import from Excel (SaaS unit M1d): the import-students Edge
// Function and picking the sheet on the device.
import * as DocumentPicker from 'expo-document-picker';

import { AppError } from '@/lib/errors';

import { readBase64, readSize } from './fileTransfer';
import { invokeFunction } from './functions';

/** At most about 3 MB once in base64 (the function's limit is 4 MB of text). */
const MAX_BYTES = 3_000_000;
export const IMPORT_BATCH = 25;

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

export interface CheckedRow {
  row: number;
  name: string;
  className: string;
  batchName: string;
  batchId: string | null;
  branchId: string | null;
  username: string;
  parentName: string;
  parentPhone: string;
  feesDuePaise: number | null;
  problems: { code: ProblemCode; otherRow?: number }[];
}

export interface ImportResult {
  row: number;
  ok: boolean;
  username: string;
  error?: 'username_taken' | 'not_allowed' | 'validation' | 'unknown';
  feeNotSaved?: 'batch_fee_missing' | 'not_allowed' | 'unknown';
}

export interface PickedSheet {
  name: string;
  base64: string;
}

/** Null when the person cancels. Excel (.xlsx) or CSV only. */
export async function pickSheet(): Promise<PickedSheet | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/csv',
      'text/comma-separated-values',
      'application/vnd.ms-excel',
    ],
    multiple: false,
    copyToCacheDirectory: true,
  });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  if (!/\.(xlsx|csv)$/i.test(asset.name)) throw new AppError('file_type');
  const size = asset.size ?? (await readSize(asset.uri));
  if (size > MAX_BYTES) throw new AppError('file_too_large');
  return { name: asset.name, base64: await readBase64(asset.uri) };
}

/** A download link for the empty template (valid 10 minutes). */
export async function templateLink(): Promise<string> {
  return (await invokeFunction<{ url: string }>('import-students', { action: 'template' })).url;
}

/** Reads and checks the sheet; nothing is saved. */
export async function checkSheet(sheet: PickedSheet, branchId?: string): Promise<CheckedRow[]> {
  const answer = await invokeFunction<{ rows: CheckedRow[] }>('import-students', {
    action: 'check',
    file_name: sheet.name,
    file_base64: sheet.base64,
    ...(branchId ? { branch_id: branchId } : {}),
  });
  return answer.rows;
}

/** Makes up to IMPORT_BATCH checked rows (rows with problems are left out by the caller). */
export async function importRows(rows: CheckedRow[]): Promise<ImportResult[]> {
  const answer = await invokeFunction<{ results: ImportResult[] }>('import-students', {
    action: 'import',
    rows: rows.map((r) => ({
      row: r.row,
      name: r.name,
      username: r.username,
      batch_id: r.batchId,
      branch_id: r.branchId,
      parent_name: r.parentName,
      parent_phone: r.parentPhone,
      fees_due_paise: r.feesDuePaise,
    })),
  });
  return answer.results;
}
