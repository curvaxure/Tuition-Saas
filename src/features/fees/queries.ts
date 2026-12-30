import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useMutation } from '@/lib/useMutation';
import { useSession } from '@/features/auth/SessionProvider';
import * as feesApi from '@/services/feesApi';

export const feesKeys = {
  all: ['fees'] as const,
  student: (studentId: string) => [...feesKeys.all, 'student', studentId] as const,
  dues: (branchId: string | null) => [...feesKeys.all, 'dues', branchId] as const,
  payments: (branchId: string, from: string, to: string) =>
    [...feesKeys.all, 'payments', branchId, from, to] as const,
  batchFees: (branchId: string, yearId: string) =>
    [...feesKeys.all, 'batchFees', branchId, yearId] as const,
  refunds: (branchId: string, from: string, to: string) =>
    [...feesKeys.all, 'refunds', branchId, from, to] as const,
  fineSettings: (branchId: string) => [...feesKeys.all, 'fineSettings', branchId] as const,
  reminderPreview: (planIds: readonly string[]) =>
    [...feesKeys.all, 'reminderPreview', ...planIds] as const,
};

/** Whether the signed-in person handles fees (Fees switch, or SuperAdmin). */
export function useCanHandleFees(): boolean {
  const { state } = useSession();
  if (state.status !== 'signedIn') return false;
  const { role, permissions } = state.user.profile;
  return role === 'super_admin' || (role === 'admin' && permissions.includes('fees'));
}

/**
 * A student's fees for the current year (or yearId); null when there is
 * no plan yet.
 */
export function useStudentFees(studentId: string | null, yearId?: string, enabled = true) {
  return useQuery({
    queryKey: [...feesKeys.student(studentId ?? ''), yearId ?? 'current'],
    queryFn: () => feesApi.getStudentFees(studentId ?? '', yearId),
    enabled: enabled && studentId !== null,
  });
}

/** The academic year of a fee plan (a Dues row may be last year's). */
export function usePlanYear(planId: string | undefined) {
  return useQuery({
    queryKey: [...feesKeys.all, 'planYear', planId ?? ''],
    queryFn: () => feesApi.getPlanYear(planId ?? ''),
    enabled: planId !== undefined,
    staleTime: Infinity,
  });
}

export function useDues(branchId: string | null, enabled = true) {
  return useQuery({
    queryKey: feesKeys.dues(branchId),
    queryFn: () => feesApi.listDues(branchId),
    enabled,
  });
}

export function usePayments(branchId: string | null, from: string, to: string) {
  return useQuery({
    queryKey: feesKeys.payments(branchId ?? '', from, to),
    queryFn: () => feesApi.listPayments(branchId ?? '', from, to),
    enabled: branchId !== null && from <= to,
  });
}

export function useRefunds(branchId: string | null, from: string, to: string) {
  return useQuery({
    queryKey: feesKeys.refunds(branchId ?? '', from, to),
    queryFn: () => feesApi.listRefunds(branchId ?? '', from, to),
    enabled: branchId !== null && from <= to,
  });
}

export function useFineSettings(branchId: string | null) {
  return useQuery({
    queryKey: feesKeys.fineSettings(branchId ?? ''),
    queryFn: () => feesApi.getFineSettings(branchId ?? ''),
    enabled: branchId !== null,
  });
}

export function useBatchFees(branchId: string | null, yearId: string | undefined) {
  return useQuery({
    queryKey: feesKeys.batchFees(branchId ?? '', yearId ?? ''),
    queryFn: () => feesApi.listBatchFees(branchId ?? '', yearId ?? ''),
    enabled: branchId !== null && yearId !== undefined,
  });
}

export function useReminderPreview(planIds: readonly string[]) {
  return useQuery({
    queryKey: feesKeys.reminderPreview(planIds),
    queryFn: () => feesApi.previewReminders([...planIds]),
    enabled: planIds.length > 0,
  });
}

/** Every fee write can change dues, payments and the student's ledger. */
function useFeesMutation<I, O>(mutationFn: (input: I) => Promise<O>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => client.invalidateQueries({ queryKey: feesKeys.all }),
  });
}

export const useRecordPayment = () => useFeesMutation(feesApi.recordPayment);
export const useRemakeReceipt = () => useFeesMutation(feesApi.remakeReceipt);
export const useReversePayment = () =>
  useFeesMutation(({ paymentId, reason }: { paymentId: string; reason: string }) =>
    feesApi.reversePayment(paymentId, reason),
  );
export const useSendReminders = () =>
  useFeesMutation((planIds: readonly string[]) => feesApi.sendReminders([...planIds]));
export const useSaveBatchFee = () => useFeesMutation(feesApi.saveBatchFee);
export const useCreateFeePlan = () => useFeesMutation(feesApi.createFeePlan);
export const useAddAdjustment = () => useFeesMutation(feesApi.addAdjustment);
export const useSaveFineSettings = () => useFeesMutation(feesApi.saveFineSettings);
export const useWaiveFine = () =>
  useFeesMutation(({ fineId, reason }: { fineId: string; reason: string }) =>
    feesApi.waiveFine(fineId, reason),
  );
export const useRecordRefund = () => useFeesMutation(feesApi.recordRefund);
