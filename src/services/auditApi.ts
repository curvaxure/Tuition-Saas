// Audit log viewer (Unit 24a). The SuperAdmin reads every row; an Admin
// the rows of their branch. Every Supabase error leaves this file as an
// AppError.
import { toAppError } from '@/lib/errors';

import { supabase } from './supabaseClient';

function fail(error: unknown): never {
  throw toAppError(error);
}

export type AuditAction = 'insert' | 'update' | 'delete';

export interface AuditEntry {
  id: number;
  occurredAt: string;
  /** Null: the system (a scheduled job or a server function). */
  actorName: string | null;
  tableName: string;
  rowId: string | null;
  action: AuditAction;
  branchName: string | null;
  /** Updates: the fields that changed. */
  changed: string[] | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
}

export interface AuditFilter {
  branchId: string | null;
  table: string | null;
  /** IST day, YYYY-MM-DD. */
  day: string | null;
}

export const AUDIT_PAGE = 50;

export interface AuditPage {
  entries: AuditEntry[];
  /** The id to pass as before for the next page; null on the last page. */
  next: number | null;
}

const statusOf = (snapshot: Record<string, unknown> | null) => snapshot?.['status'];

/**
 * Uploads as people see them (e2e INT-6). A file row is made 'pending' when
 * an upload starts and becomes 'ready' only once the upload is confirmed, so
 * an upload that never finished is not a change to the records: its rows
 * (made, edited or cleared away while pending) are left out, and the
 * confirmation shows as the file being added.
 */
export function tidyUploads(rows: AuditEntry[]): AuditEntry[] {
  return rows.flatMap((row): AuditEntry[] => {
    if (row.tableName !== 'files') return [row];
    const before = statusOf(row.before);
    const after = statusOf(row.after);
    if (row.action === 'insert' && after === 'pending') return [];
    if (row.action === 'delete' && before === 'pending') return [];
    if (row.action === 'update' && after === 'pending') return [];
    if (row.action === 'update' && before === 'pending' && after === 'ready') {
      return [{ ...row, action: 'insert', changed: null, before: null }];
    }
    return [row];
  });
}

/** One page, newest first; pass the page's next as before for the one after. */
export async function listAudit(filter: AuditFilter, before: number | null): Promise<AuditPage> {
  const { data, error } = await supabase.rpc('audit_list', {
    p_branch: filter.branchId ?? undefined,
    p_table: filter.table ?? undefined,
    p_from: filter.day ?? undefined,
    p_to: filter.day ?? undefined,
    p_before: before ?? undefined,
    p_limit: AUDIT_PAGE,
  });
  if (error) fail(error);
  const rows: AuditEntry[] = (data ?? []).map((row) => ({
    id: row.id,
    occurredAt: row.occurred_at,
    actorName: row.actor_name,
    tableName: row.table_name,
    rowId: row.row_id,
    action: row.action as AuditAction,
    branchName: row.branch_name,
    changed: row.changed,
    before: row.before as Record<string, unknown> | null,
    after: row.after as Record<string, unknown> | null,
  }));
  // The cursor comes from the rows as read, before any are left out.
  const next = rows.length === AUDIT_PAGE ? (rows[rows.length - 1]?.id ?? null) : null;
  return { entries: tidyUploads(rows), next };
}

/** Tables with rows the caller may read (for the filter). */
export async function listAuditTables(): Promise<string[]> {
  const { data, error } = await supabase.rpc('audit_tables');
  if (error) fail(error);
  return data ?? [];
}
