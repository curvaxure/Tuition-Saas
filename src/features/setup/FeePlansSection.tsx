import { zodResolver } from '@hookform/resolvers/zod';
import { IndianRupee } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { ChoiceChips } from '@/components/editor';
import { FormDateField, FormTextField, useSaveError } from '@/components/formFields';
import { Text, useToast } from '@/components/ui';
import { useBatchFees, useSaveBatchFee } from '@/features/fees/queries';
import { batchFeeSchema, type BatchFeeForm } from '@/features/fees/schema';
import { formatDate } from '@/lib/dates';
import { formatRupees, paiseToRupeesText, rupeesToPaise } from '@/lib/money';
import type { BatchFee } from '@/services/feesApi';

import { ManageForm, ManagePage } from './manage';

const total = (fee: BatchFee) => (fee.installment1Paise ?? 0) + (fee.installment2Paise ?? 0);

/**
 * Setup's Fee plans chip (canvas A-Setup-Fees, W-A-Setup-Fees): each
 * batch's fee for the year in the manage pattern (list or table, details,
 * add and edit in place). The app's fee is two installments with due
 * dates per batch, so a "plan" is a batch's fee: Add picks a batch that
 * has none yet. A batch's fee is changed, never removed (new students copy
 * it; plans already made keep what they copied), so details show a lock
 * note in place of Delete.
 */
export function FeePlansSection({
  branchId,
  yearId,
  yearLabel,
  canEdit,
  nav,
}: {
  branchId: string;
  yearId: string;
  yearLabel: string;
  canEdit: boolean;
  nav?: ReactNode;
}) {
  const { t } = useTranslation();
  const fees = useBatchFees(branchId, yearId);
  const all = fees.data ?? [];
  const set = all.filter((fee) => fee.installment1Paise !== null);
  const unset = all.filter((fee) => fee.installment1Paise === null);
  const byId = new Map(all.map((fee) => [fee.batchId, fee]));
  const line = (paise: number | null, due: string | null) =>
    t('setup.feePlans.installmentValue', {
      amount: formatRupees(paise ?? 0),
      due: formatDate(due ?? ''),
    });

  return (
    <ManagePage
      nav={nav}
      icon={IndianRupee}
      iconTone="p"
      canEdit={canEdit}
      canAdd={canEdit && unset.length > 0}
      labels={{
        add: t('setup.feePlans.add'),
        search: t('setup.feePlans.search'),
        count: t('setup.feePlans.count', { count: set.length }),
        name: t('setup.feePlans.batch'),
        pickTitle: t('setup.feePlans.pickTitle'),
        pickBody: t('setup.feePlans.pickBody'),
        empty: t('setup.feePlans.empty'),
        noMatch: t('setup.feePlans.noMatch'),
      }}
      columns={[
        t('setup.feePlans.amount'),
        t('setup.feePlans.installments'),
        t('setup.feePlans.dueDates'),
      ]}
      rows={set.map((fee) => ({
        key: fee.batchId,
        title: fee.batchName,
        subtitle: t('setup.feePlans.subtitle', { amount: formatRupees(total(fee)) }),
        cells: [
          formatRupees(total(fee)),
          '2',
          `${formatDate(fee.installment1DueOn ?? '')}, ${formatDate(fee.installment2DueOn ?? '')}`,
        ],
      }))}
      pending={fees.isPending}
      error={fees.isError}
      onRetry={() => void fees.refetch()}
      detail={(key) => {
        const fee = byId.get(key);
        if (!fee || fee.installment1Paise === null) return null;
        return {
          title: fee.batchName,
          subtitle: t('setup.feePlans.year', { year: yearLabel }),
          fields: [
            { label: t('setup.feePlans.batch'), value: fee.batchName },
            { label: t('setup.feePlans.class'), value: fee.className || t('setup.manage.notSet') },
            { label: t('setup.feePlans.amount'), value: formatRupees(total(fee)) },
            {
              label: t('setup.feePlans.installment', { number: 1 }),
              value: line(fee.installment1Paise, fee.installment1DueOn),
            },
            {
              label: t('setup.feePlans.installment', { number: 2 }),
              value: line(fee.installment2Paise, fee.installment2DueOn),
            },
          ],
          lock: t('setup.feePlans.lock'),
        };
      }}
      form={(key, done) => (
        <FeePlanEditor
          key={key ?? 'new'}
          fee={key ? (byId.get(key) ?? null) : null}
          choices={unset}
          branchId={branchId}
          yearId={yearId}
          onDone={done}
        />
      )}
    />
  );
}

function FeePlanEditor({
  fee,
  choices,
  branchId,
  yearId,
  onDone,
}: {
  fee: BatchFee | null;
  /** Batches without a fee yet (add only). */
  choices: readonly BatchFee[];
  branchId: string;
  yearId: string;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useSaveBatchFee();
  const saveError = useSaveError(save.error);
  // No batch is picked for a new plan: a preselected first batch let a
  // quick save land on the wrong batch (E2E test, 2026-12-30).
  const [batchId, setBatchId] = useState(fee?.batchId ?? '');
  const [batchMissing, setBatchMissing] = useState(false);
  const { control, handleSubmit } = useForm<BatchFeeForm, unknown, z.output<typeof batchFeeSchema>>(
    {
      resolver: zodResolver(batchFeeSchema),
      defaultValues: {
        installment1:
          fee?.installment1Paise == null ? '' : paiseToRupeesText(fee.installment1Paise),
        installment1DueOn: fee?.installment1DueOn ?? '',
        installment2:
          fee?.installment2Paise == null ? '' : paiseToRupeesText(fee.installment2Paise),
        installment2DueOn: fee?.installment2DueOn ?? '',
      },
    },
  );

  const onSave = handleSubmit(async (values) => {
    if (!batchId) return;
    try {
      await save.mutateAsync({
        batchId,
        branchId,
        yearId,
        installment1Paise: rupeesToPaise(values.installment1),
        installment1DueOn: values.installment1DueOn,
        installment2Paise: rupeesToPaise(values.installment2),
        installment2DueOn: values.installment2DueOn,
      });
    } catch {
      return;
    }
    toast.show(t('setup.saved'), 'success');
    onDone();
  });

  return (
    <ManageForm
      title={fee ? t('setup.feePlans.edit', { batch: fee.batchName }) : t('setup.feePlans.add')}
      saveLabel={t(fee ? 'setup.manage.saveChanges' : 'setup.feePlans.add')}
      onSave={() => {
        // Checked with the amounts, so every problem shows at once.
        setBatchMissing(!batchId);
        void onSave();
      }}
      onCancel={onDone}
      saving={save.isPending}
      errorMessage={saveError}
    >
      {fee ? null : (
        <View className="gap-2">
          <Text variant="label" tone="secondary">
            {t('setup.feePlans.batch')}
          </Text>
          <ChoiceChips
            label={t('setup.feePlans.batch')}
            options={choices.map((choice) => ({ value: choice.batchId, label: choice.batchName }))}
            value={batchId}
            onChange={(value) => {
              setBatchId(value);
              setBatchMissing(false);
            }}
          />
          {batchMissing ? (
            <Text variant="small" tone="error" accessibilityRole="alert">
              {t('setup.feePlans.pickBatch')}
            </Text>
          ) : null}
        </View>
      )}
      {[1, 2].map((n) => (
        <View key={n} className="gap-4">
          <FormTextField
            control={control}
            name={n === 1 ? 'installment1' : 'installment2'}
            label={t('fees.batchFees.amount', { number: n })}
            keyboardType="decimal-pad"
            maxLength={12}
          />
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
    </ManageForm>
  );
}
