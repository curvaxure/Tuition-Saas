import { router } from 'expo-router';
import { Layers } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useStaffRights } from '@/features/auth/useStaffRights';
import { QueryView } from '@/components/editor';
import { Card, EmptyState, ListItem, Text } from '@/components/ui';
import { useActiveYear } from '@/features/shell/useActiveYear';
import { formatDate } from '@/lib/dates';
import { formatRupees } from '@/lib/money';

import { useBatchFees } from './queries';

/**
 * The year's fee of each batch: two installments with due dates. A new
 * student's plan copies it; plans made earlier keep what they copied.
 * Viewed here; a fee is added and changed in one place, Setup's Fee plans
 * (canvas A-Setup-Fees), which a row opens (owner rule: one flow per item).
 */
export function BatchFeesTab({ branchId }: { branchId: string }) {
  const { t } = useTranslation();
  const { year, isPastYear } = useActiveYear();
  const fees = useBatchFees(branchId, year?.id);
  // Batch fee plans need Fee changes at Edit (M5 fee split; batch_fees checks it).
  const canEdit = useStaffRights('fees_adjust').edit && !isPastYear;
  const rows = fees.data ?? [];
  const openPlans = () => router.push({ pathname: '/staff/setup', params: { section: 'fees' } });

  return (
    <View className="w-full gap-3">
      <Text tone="secondary">{t('fees.batchFees.about', { year: year?.label ?? '' })}</Text>
      <QueryView pending={fees.isPending} error={fees.isError} onRetry={() => void fees.refetch()}>
        {rows.length === 0 ? (
          <EmptyState icon={Layers} message={t('fees.batchFees.none')} />
        ) : (
          <Card padded={false} className="gap-0">
            {rows.map((row, index) => (
              <ListItem
                key={row.batchId}
                title={row.batchName}
                subtitle={
                  row.installment1Paise === null
                    ? t('fees.batchFees.notSet')
                    : t('fees.batchFees.summary', {
                        total: formatRupees(row.installment1Paise + (row.installment2Paise ?? 0)),
                        first: formatRupees(row.installment1Paise),
                        firstDue: formatDate(row.installment1DueOn ?? ''),
                        second: formatRupees(row.installment2Paise ?? 0),
                        secondDue: formatDate(row.installment2DueOn ?? ''),
                      })
                }
                subtitleLines={2}
                onPress={canEdit ? openPlans : undefined}
                className={index < rows.length - 1 ? 'border-b border-default' : undefined}
              />
            ))}
          </Card>
        )}
      </QueryView>
    </View>
  );
}
