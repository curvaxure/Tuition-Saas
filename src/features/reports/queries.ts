import { useQuery } from '@tanstack/react-query';

import { useMutation } from '@/lib/useMutation';
import { useSession } from '@/features/auth/SessionProvider';
import { levelRights } from '@/lib/staffLevels';
import { openLink } from '@/services/openFile';
import * as api from '@/services/reportsApi';
import type { ReportName, ReportParams } from '@/services/reportsApi';

export const reportKeys = {
  all: ['reports'] as const,
  one: (report: ReportName, params: ReportParams) =>
    [
      ...reportKeys.all,
      report,
      params.branchId ?? 'all',
      params.from,
      params.to,
      params.yearId ?? 'current',
    ] as const,
};

export interface ReportRights {
  /** Reports switch (or SuperAdmin). */
  reports: boolean;
  /** Fee collection and dues also need the Fees switch. */
  money: boolean;
}

export function useReportRights(): ReportRights {
  const { state } = useSession();
  if (state.status !== 'signedIn') return { reports: false, money: false };
  const { role, permissions, levels } = state.user.profile;
  if (role === 'super_admin') return { reports: true, money: true };
  // Reports at View or more (M5 levels; the database reads the same level).
  const reports = levelRights(role, levels, 'reports').view;
  return { reports, money: reports && permissions.includes('fees') };
}

export function useReport<R extends ReportName>(report: R, params: ReportParams, enabled: boolean) {
  return useQuery({
    queryKey: reportKeys.one(report, params),
    queryFn: () => api.fetchReport(report, params),
    enabled,
  });
}

/** Makes the file and opens its download link. */
export function useExportReport() {
  return useMutation({
    mutationFn: (input: Parameters<typeof api.exportReport>[0]) =>
      openLink(async () => (await api.exportReport(input)).url),
  });
}
