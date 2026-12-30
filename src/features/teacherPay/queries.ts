import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useMutation } from '@/lib/useMutation';
import * as api from '@/services/teacherPayApi';

export const teacherPayKeys = {
  all: ['teacher-pay'] as const,
  periods: (branchId: string | null) => [...teacherPayKeys.all, 'periods', branchId] as const,
  lines: (periodId: string) => [...teacherPayKeys.all, 'lines', periodId] as const,
  lectures: (lineId: string) => [...teacherPayKeys.all, 'lectures', lineId] as const,
  payouts: (lineId: string) => [...teacherPayKeys.all, 'payouts', lineId] as const,
  mine: () => [...teacherPayKeys.all, 'mine'] as const,
};

export function usePayPeriods(branchId: string | null, enabled = true) {
  return useQuery({
    queryKey: teacherPayKeys.periods(branchId),
    queryFn: () => api.listPayPeriods(branchId ?? ''),
    enabled: enabled && branchId !== null,
  });
}

export function usePayLines(periodId: string | null) {
  return useQuery({
    queryKey: teacherPayKeys.lines(periodId ?? ''),
    queryFn: () => api.listPayLines(periodId ?? ''),
    enabled: periodId !== null,
  });
}

export function usePayLectures(lineId: string | null) {
  return useQuery({
    queryKey: teacherPayKeys.lectures(lineId ?? ''),
    queryFn: () => api.listPayLectures(lineId ?? ''),
    enabled: lineId !== null,
  });
}

export function usePayouts(lineId: string | null) {
  return useQuery({
    queryKey: teacherPayKeys.payouts(lineId ?? ''),
    queryFn: () => api.listPayouts(lineId ?? ''),
    enabled: lineId !== null,
  });
}

export function useMyPay() {
  return useQuery({ queryKey: teacherPayKeys.mine(), queryFn: api.listMyPay });
}

/** Every change can move totals anywhere on the screen: refetch it all. */
function usePayMutation<TInput, TResult>(fn: (input: TInput) => Promise<TResult>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => client.invalidateQueries({ queryKey: teacherPayKeys.all }),
  });
}

export const useOpenPayPeriod = () =>
  usePayMutation((input: { branchId: string; month: string }) =>
    api.openPayPeriod(input.branchId, input.month),
  );
export const useRefreshPayPeriod = () => usePayMutation(api.refreshPayPeriod);
export const useClosePayPeriod = () => usePayMutation(api.closePayPeriod);
export const useReopenPayPeriod = () => usePayMutation(api.reopenPayPeriod);
export const useAdjustPayLine = () => usePayMutation(api.adjustPayLine);
export const useRecordPayout = () => usePayMutation(api.recordPayout);
export const useCancelPayout = () => usePayMutation(api.cancelPayout);
