import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useMutation } from '@/lib/useMutation';
import * as api from '@/services/billingApi';
import { openLink } from '@/services/openFile';

export const billingKeys = {
  all: ['billing'] as const,
  billing: () => [...billingKeys.all, 'billing'] as const,
  plans: () => [...billingKeys.all, 'plans'] as const,
  invoices: () => [...billingKeys.all, 'invoices'] as const,
  invoice: (id: string) => [...billingKeys.all, 'invoice', id] as const,
  quote: (plan: string, cycle: api.Cycle) => [...billingKeys.all, 'quote', plan, cycle] as const,
  myPlan: () => [...billingKeys.all, 'myPlan'] as const,
  centreState: () => [...billingKeys.all, 'centreState'] as const,
};

/** Plan and billing (Centre head only). */
export function useBilling() {
  return useQuery({ queryKey: billingKeys.billing(), queryFn: api.getBilling });
}

export function usePlans() {
  return useQuery({ queryKey: billingKeys.plans(), queryFn: api.listPlans, staleTime: 60_000 });
}

export function useInvoices() {
  return useQuery({ queryKey: billingKeys.invoices(), queryFn: api.listInvoices });
}

export function useInvoice(id: string) {
  return useQuery({ queryKey: billingKeys.invoice(id), queryFn: () => api.getInvoice(id) });
}

export function useQuote(plan: string | null, cycle: api.Cycle) {
  return useQuery({
    queryKey: billingKeys.quote(plan ?? '', cycle),
    queryFn: () => api.getQuote(plan ?? '', cycle),
    enabled: plan !== null,
  });
}

/** Everyone's plan: name, state and features (upgrade prompts). */
export function useMyPlan() {
  return useQuery({ queryKey: billingKeys.myPlan(), queryFn: api.getMyPlan, staleTime: 60_000 });
}

/** True while loading (no flash of the lock), false when the plan lacks it. */
export function usePlanFeature(feature: api.PlanFeature): { enabled: boolean; loading: boolean } {
  const plan = useMyPlan();
  if (!plan.data) return { enabled: true, loading: plan.isPending };
  return { enabled: plan.data.features.includes(feature), loading: false };
}

export function useCentreState() {
  return useQuery({ queryKey: billingKeys.centreState(), queryFn: api.getMyCentreState });
}

function useRefresh() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: billingKeys.all });
}

export function useSaveBillingDetails() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: api.saveBillingDetails, onSuccess: refresh });
}

export function useCheckout() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (input: { plan: string; cycle: api.Cycle; coupon?: string }) =>
      api.checkout(input.plan, input.cycle, input.coupon),
    onSuccess: refresh,
  });
}

export function useCancelPlan() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: api.cancelPlan, onSuccess: refresh });
}

export function useKeepPlan() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: api.keepPlan, onSuccess: refresh });
}

export function useInvoicePdf() {
  return useMutation({ mutationFn: (id: string) => openLink(() => api.getInvoicePdfLink(id)) });
}
