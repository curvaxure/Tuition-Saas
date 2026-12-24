import { zodResolver } from '@hookform/resolvers/zod';
import { Layers } from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { EditorCard, QueryView } from '@/components/editor';
import { FormDateField, FormTextField, useSaveError } from '@/components/formFields';
import { Card, EmptyState, ListItem, Text, useToast } from '@/components/ui';
import { useActiveYear } from '@/features/shell/useActiveYear';
import { formatDate } from '@/lib/dates';
import { formatRupees, paiseToRupeesText, rupeesToPaise } from '@/lib/money';
import type { BatchFee } from '@/services/feesApi';

import { useBatchFees, useCanHandleFees, useSaveBatchFee } from './queries';
import { batchFeeSchema, type BatchFeeForm } from './schema';

/**
 * The year's fee of each batch: two installments with due dates. A new
 * student's plan copies it; plans made earlier keep what they copied.
 */
export function BatchFeesTab({ branchId }: { branchId: string }) {
  const { t } = useTranslation();
  const { year, isPastYear } = useActiveYear();
  const fees = useBatchFees(branchId, year?.id);
  const canEdit = useCanHandleFees() && !isPastYear;
  const [editing, setEditing] = useState<BatchFee | null>(null);
  const rows = fees.data ?? [];

  return (
    <View className="w-full gap-3">
      <Text tone="secondary">{t('fees.batchFees.about', { year: year?.label ?? '' })}</Text>
      {editing && year ? (
        <BatchFeeEditor
          key={editing.batchId}
          fee={editing}
          branchId={branchId}
          yearId={year.id}
          onDone={() => setEditing(null)}
        />
      ) : null}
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
                onPress={canEdit ? () => setEditing(row) : undefined}
                className={index < rows.length - 1 ? 'border-b border-default' : undefined}
              />
            ))}
          </Card>
        )}
      </QueryView>
    </View>
  );
}

function BatchFeeEditor({
  fee,
  branchId,
  yearId,
  onDone,
}: {
  fee: BatchFee;
  branchId: string;
  yearId: string;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useSaveBatchFee();
  const saveError = useSaveError(save.error);
  const { control, handleSubmit } = useForm<BatchFeeForm, unknown, z.output<typeof batchFeeSchema>>(
    {
      resolver: zodResolver(batchFeeSchema),
      defaultValues: {
        installment1:
          fee.installment1Paise === null ? '' : paiseToRupeesText(fee.installment1Paise),
        installment1DueOn: fee.installment1DueOn ?? '',
        installment2:
          fee.installment2Paise === null ? '' : paiseToRupeesText(fee.installment2Paise),
        installment2DueOn: fee.installment2DueOn ?? '',
      },
    },
  );

  const onSave = handleSubmit((values) =>
    save.mutate(
      {
        batchId: fee.batchId,
        branchId,
        yearId,
        installment1Paise: rupeesToPaise(values.installment1),
        installment1DueOn: values.installment1DueOn,
        installment2Paise: rupeesToPaise(values.installment2),
        installment2DueOn: values.installment2DueOn,
      },
      {
        onSuccess: () => {
          toast.show(t('setup.saved'), 'success');
          onDone();
        },
      },
    ),
  );

  return (
    <EditorCard
      title={t('fees.batchFees.edit', { batch: fee.batchName })}
      onSave={() => void onSave()}
      onCancel={onDone}
      saving={save.isPending}
      errorMessage={saveError}
    >
      {[1, 2].map((n) => (
        <View key={n} className="gap-4 tablet:flex-row">
          <View className="flex-1">
            <FormTextField
              control={control}
              name={n === 1 ? 'installment1' : 'installment2'}
              label={t('fees.batchFees.amount', { number: n })}
              keyboardType="decimal-pad"
              maxLength={12}
            />
          </View>
          <FormDateField
            control={control}
            name={n === 1 ? 'installment1DueOn' : 'installment2DueOn'}
            label={t('fees.batchFees.dueOn', { number: n })}
          />
        </View>
      ))}
      <Text variant="small" tone="secondary">
        {t('fees.batchFees.hint')}
      </Text>
    </EditorCard>
  );
}
