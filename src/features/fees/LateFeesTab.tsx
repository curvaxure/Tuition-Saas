import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { QueryView } from '@/components/editor';
import { FormTextField, useSaveError } from '@/components/formFields';
import { Button, Card, Switch, Text, useToast } from '@/components/ui';
import { formatMoment } from '@/lib/dates';
import { formatRupees, paiseToRupeesText, RUPEES_PATTERN, rupeesToPaise } from '@/lib/money';
import type { FineSettings } from '@/services/feesApi';

import { useCanHandleFees, useFineSettings, useSaveFineSettings } from './queries';
import { fineSettingsSchema, type FineSettingsForm } from './schema';

/**
 * The branch's late-fee rule: when on, every installment still unpaid
 * `graceDays` after its due date gets one fine of the set amount (added
 * by the nightly job; the family is told in the app).
 */
export function LateFeesTab({ branchId }: { branchId: string }) {
  const { t } = useTranslation();
  const settings = useFineSettings(branchId);
  return (
    <QueryView
      pending={settings.isPending}
      error={settings.isError}
      onRetry={() => void settings.refetch()}
    >
      {settings.data ? (
        <RuleForm key={branchId} branchId={branchId} settings={settings.data} />
      ) : (
        <Text tone="secondary">{t('fees.lateFee.loading')}</Text>
      )}
    </QueryView>
  );
}

function RuleForm({ branchId, settings }: { branchId: string; settings: FineSettings }) {
  const { t } = useTranslation();
  const toast = useToast();
  const canHandle = useCanHandleFees();
  const save = useSaveFineSettings();
  const error = useSaveError(save.error);
  const { control, handleSubmit, formState } = useForm<
    FineSettingsForm,
    unknown,
    z.output<typeof fineSettingsSchema>
  >({
    resolver: zodResolver(fineSettingsSchema),
    defaultValues: {
      enabled: settings.enabled,
      graceDays: String(settings.graceDays),
      amount: paiseToRupeesText(settings.amountPaise),
    },
  });
  const [enabled, graceDays, amount] = useWatch({
    control,
    name: ['enabled', 'graceDays', 'amount'],
  });
  const amountOk = RUPEES_PATTERN.test(amount.trim());

  const onSave = handleSubmit((values) =>
    save.mutate(
      {
        branchId,
        enabled: values.enabled,
        graceDays: Number(values.graceDays),
        amountPaise: rupeesToPaise(values.amount),
      },
      { onSuccess: () => toast.show(t('fees.lateFee.saved'), 'success') },
    ),
  );

  return (
    <Card className="w-full max-w-reading gap-4">
      <Text variant="heading">{t('fees.lateFee.title')}</Text>
      <Controller
        control={control}
        name="enabled"
        render={({ field }) => (
          <Switch
            label={t('fees.lateFee.enabled')}
            description={t('fees.lateFee.enabledHint')}
            value={field.value}
            onValueChange={field.onChange}
            disabled={!canHandle}
          />
        )}
      />
      <View className="gap-4 tablet:flex-row">
        <View className="flex-1">
          <FormTextField
            control={control}
            name="graceDays"
            label={t('fees.lateFee.graceDays')}
            hint={t('fees.lateFee.graceHint')}
            keyboardType="number-pad"
            maxLength={2}
          />
        </View>
        <View className="flex-1">
          <FormTextField
            control={control}
            name="amount"
            label={t('fees.lateFee.amount')}
            keyboardType="decimal-pad"
            maxLength={9}
          />
        </View>
      </View>
      <Text tone="secondary">
        {enabled && amountOk && /^\d{1,2}$/.test(graceDays.trim())
          ? t('fees.lateFee.summaryOn', {
              amount: formatRupees(rupeesToPaise(amount)),
              count: Number(graceDays),
            })
          : t('fees.lateFee.summaryOff')}
      </Text>
      {settings.updatedAt ? (
        <Text variant="small" tone="secondary">
          {t('fees.lateFee.updated', { when: formatMoment(settings.updatedAt) })}
        </Text>
      ) : null}
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      {canHandle ? (
        <Button
          label={t('setup.save')}
          align="start"
          disabled={!formState.isDirty}
          loading={save.isPending}
          onPress={() => void onSave()}
        />
      ) : null}
    </Card>
  );
}
