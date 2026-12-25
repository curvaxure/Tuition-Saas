import { useTranslation } from 'react-i18next';

import { StatusLabel } from '@/components/ui';
import { useCanHandleFees, useDues } from '@/features/fees/queries';
import type { DueRow } from '@/services/feesApi';

export type FeeState = 'paid' | 'pending' | 'overdue';

/** Paid, pending (due now) or overdue, from the student's fee plans. */
export function feeStateOf(rows: readonly DueRow[]): FeeState | null {
  if (rows.length === 0) return null;
  if (rows.some((row) => row.overdueDays !== null)) return 'overdue';
  if (rows.some((row) => row.dueNowPaise > 0)) return 'pending';
  return 'paid';
}

/**
 * Each student's fee state in the branch (canvas A-Students, W-A-Students
 * Fees column), from the dues list; empty without the Fees switch.
 */
export function useFeeStates(branchId: string | null): Map<string, FeeState> {
  const canFees = useCanHandleFees();
  const dues = useDues(branchId, canFees && branchId !== null);
  const byStudent = new Map<string, DueRow[]>();
  for (const row of dues.data ?? []) {
    byStudent.set(row.studentId, [...(byStudent.get(row.studentId) ?? []), row]);
  }
  const states = new Map<string, FeeState>();
  for (const [id, rows] of byStudent) {
    const state = feeStateOf(rows);
    if (state) states.set(id, state);
  }
  return states;
}

/** Canvas fee word: Paid (green), Pending (amber), Overdue (red). */
export function FeeStateLabel({ state }: { state: FeeState }) {
  const { t } = useTranslation();
  const status = state === 'paid' ? 'paid' : state === 'pending' ? 'pending' : 'absent';
  return <StatusLabel status={status} label={t(`accounts.students.fee.${state}`)} />;
}
