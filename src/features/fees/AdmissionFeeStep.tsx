import type { Control, FieldValues, Path } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Text } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { formatRupees } from '@/lib/money';
import type { BatchFee } from '@/services/feesApi';

import { useBatchFees, useCanHandleFees } from './queries';
import { PlanFields } from './StudentFeesCard';

/** Whether the chosen batch has a fee the plan can copy. */
export function hasFee(fee: BatchFee | undefined): fee is BatchFee & { installment1Paise: number } {
  return fee !== undefined && fee.installment1Paise !== null;
}

/**
 * Admission, Fee step: the batch's two installments, and an optional
 * discount or scholarship with its reason. The plan is made right after
 * the account. Without the Fees switch, or without a batch fee, the step
 * only says so and the plan is set up later from the profile.
 */
export function AdmissionFeeStep<T extends FieldValues>({
  control,
  names,
  branchId,
  yearId,
  batchId,
}: {
  control: Control<T, unknown, FieldValues>;
  names: { discount: Path<T>; scholarship: Path<T>; note: Path<T> };
  branchId: string;
  yearId: string;
  batchId: string;
}) {
  const { t } = useTranslation();
  const canHandle = useCanHandleFees();
  const fees = useBatchFees(canHandle ? branchId : null, yearId);

  if (!canHandle) return <Text tone="secondary">{t('fees.admit.noSwitch')}</Text>;

  const fee = fees.data?.find((row) => row.batchId === batchId);
  return (
    <QueryView pending={fees.isPending} error={fees.isError} onRetry={() => void fees.refetch()}>
      {hasFee(fee) ? (
        <View className="gap-4">
          <View className="gap-1">
            <Text variant="bodyStrong">
              {t('fees.admit.batchFee', {
                batch: fee.batchName,
                total: formatRupees(fee.installment1Paise + (fee.installment2Paise ?? 0)),
              })}
            </Text>
            <Text tone="secondary">
              {t('fees.admit.installments', {
                first: formatRupees(fee.installment1Paise),
                firstDue: formatDate(fee.installment1DueOn ?? ''),
                second: formatRupees(fee.installment2Paise ?? 0),
                secondDue: formatDate(fee.installment2DueOn ?? ''),
              })}
            </Text>
          </View>
          <PlanFields control={control} names={names} />
        </View>
      ) : (
        <Text tone="secondary">{t('fees.admit.noFee')}</Text>
      )}
    </QueryView>
  );
}
