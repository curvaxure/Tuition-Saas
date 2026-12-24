import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import * as api from '@/services/auditApi';

export const auditKeys = {
  all: ['audit'] as const,
  list: (filter: api.AuditFilter) =>
    [...auditKeys.all, 'list', filter.branchId, filter.table, filter.day] as const,
  tables: () => [...auditKeys.all, 'tables'] as const,
};

/** Pages of 50, newest first; "Load more" asks for the next page. */
export function useAuditLog(filter: api.AuditFilter, enabled = true) {
  return useInfiniteQuery({
    queryKey: auditKeys.list(filter),
    queryFn: ({ pageParam }) => api.listAudit(filter, pageParam),
    initialPageParam: null as number | null,
    getNextPageParam: (last) =>
      last.length === api.AUDIT_PAGE ? (last[last.length - 1]?.id ?? null) : null,
    enabled,
  });
}

export function useAuditTables() {
  return useQuery({ queryKey: auditKeys.tables(), queryFn: api.listAuditTables });
}
