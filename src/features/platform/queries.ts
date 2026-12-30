import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useMutation } from '@/lib/useMutation';
import * as api from '@/services/platformApi';

export const platformKeys = {
  all: ['platform'] as const,
  overview: () => [...platformKeys.all, 'overview'] as const,
  centres: () => [...platformKeys.all, 'centres'] as const,
  centre: (id: string) => [...platformKeys.all, 'centre', id] as const,
  plans: () => [...platformKeys.all, 'plans'] as const,
  revenue: () => [...platformKeys.all, 'revenue'] as const,
  coupons: () => [...platformKeys.all, 'coupons'] as const,
  tickets: () => [...platformKeys.all, 'tickets'] as const,
  ticket: (id: string) => [...platformKeys.all, 'ticket', id] as const,
  support: (id: string) => [...platformKeys.all, 'support', id] as const,
  team: () => [...platformKeys.all, 'team'] as const,
};

export const useOverview = () =>
  useQuery({ queryKey: platformKeys.overview(), queryFn: api.getOverview });
export const useCentres = () =>
  useQuery({ queryKey: platformKeys.centres(), queryFn: api.listCentres });
export const useCentre = (id: string) =>
  useQuery({ queryKey: platformKeys.centre(id), queryFn: () => api.getCentre(id) });
export const usePlatformPlans = () =>
  useQuery({ queryKey: platformKeys.plans(), queryFn: api.listPlatformPlans });
export const useRevenue = () =>
  useQuery({ queryKey: platformKeys.revenue(), queryFn: api.getRevenue });
export const useCoupons = () =>
  useQuery({ queryKey: platformKeys.coupons(), queryFn: api.listCoupons });
export const useTickets = () =>
  useQuery({ queryKey: platformKeys.tickets(), queryFn: api.listTickets });
export const useTicket = (id: string | null) =>
  useQuery({
    queryKey: platformKeys.ticket(id ?? ''),
    queryFn: () => api.getTicket(id ?? ''),
    enabled: id !== null,
  });
export const useSupportView = (sessionId: string | null) =>
  useQuery({
    queryKey: platformKeys.support(sessionId ?? ''),
    queryFn: () => api.getSupportView(sessionId ?? ''),
    enabled: sessionId !== null,
    refetchInterval: 60_000,
  });
export const useTeam = () => useQuery({ queryKey: platformKeys.team(), queryFn: api.listTeam });

/** A console change: refreshes the console's lists (centre, revenue, overview). */
export function usePlatformMutation<TArgs, TResult>(fn: (args: TArgs) => Promise<TResult>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => client.invalidateQueries({ queryKey: platformKeys.all }),
  });
}
