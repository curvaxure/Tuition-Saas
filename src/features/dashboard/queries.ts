import { useQuery } from '@tanstack/react-query';

import * as api from '@/services/dashboardApi';

export const dashboardKeys = {
  all: ['dashboard'] as const,
  overview: (branchId: string | null) => [...dashboardKeys.all, 'overview', branchId] as const,
  trend: (branchId: string | null, period: api.Period) =>
    [...dashboardKeys.all, 'trend', branchId, period] as const,
};

/** Today's numbers; refreshed every minute while the dashboard is open. */
export function useOverview(branchId: string | null, enabled = true) {
  return useQuery({
    queryKey: dashboardKeys.overview(branchId),
    queryFn: () => api.getOverview(branchId),
    refetchInterval: 60_000,
    enabled,
  });
}

export function useTrend(branchId: string | null, period: api.Period, enabled = true) {
  return useQuery({
    queryKey: dashboardKeys.trend(branchId, period),
    queryFn: () => api.getTrend(branchId, period),
    enabled,
  });
}
