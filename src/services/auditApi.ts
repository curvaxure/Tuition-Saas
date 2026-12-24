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

/** One page, newest first; pass the last id seen as before for the next. */
export async function listAudit(filter: AuditFilter, before: number | null): Promise<AuditEntry[]> {
  const { data, error } = await supabase.rpc('audit_list', {
    p_branch: filter.branchId ?? undefined,
    p_table: filter.table ?? undefined,
    p_from: filter.day ?? undefined,
    p_to: filter.day ?? undefined,
    p_before: before ?? undefined,
    p_limit: AUDIT_PAGE,
  });
  if (error) fail(error);
  return (data ?? []).map((row) => ({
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
}

/** Tables with rows the caller may read (for the filter). */
export async function listAuditTables(): Promise<string[]> {
  const { data, error } = await supabase.rpc('audit_tables');
  if (error) fail(error);
  return data ?? [];
}
