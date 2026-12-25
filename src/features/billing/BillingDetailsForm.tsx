// Name, address, state and GSTIN printed on invoices (save_billing_details).
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { FormTextField, useSaveError } from '@/components/formFields';
import { Button, Text, useToast } from '@/components/ui';
import type { Billing } from '@/services/billingApi';

import { useSaveBillingDetails } from './queries';
import { billingDetailsSchema, type BillingDetailsForm as FormValues } from './schema';

export function BillingDetailsForm({
  billing,
  onDone,
}: {
  billing: Billing['billing'];
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useSaveBillingDetails();
  const saveError = useSaveError(save.error);
  const { control, handleSubmit } = useForm<FormValues>({
    resolver: zodResolver(billingDetailsSchema),
    defaultValues: {
      name: billing.name ?? '',
      address: billing.address ?? '',
      state: billing.state ?? '',
      gstin: billing.gstin ?? '',
    },
  });
  const submit = handleSubmit((values) =>
    save.mutate(billingDetailsSchema.parse(values), {
      onSuccess: () => {
        toast.show(t('billing.saved'), 'success');
        onDone();
      },
    }),
  );
  return (
    <View className="gap-3">
      <FormTextField control={control} name="name" label={t('billing.nameOnInvoice')} />
      <FormTextField control={control} name="address" label={t('billing.address')} />
      <FormTextField control={control} name="state" label={t('billing.stateLabel')} />
      <FormTextField
        control={control}
        name="gstin"
        label={t('billing.gstin')}
        autoCapitalize="characters"
      />
      {saveError ? (
        <Text variant="small" tone="error">
          {saveError}
        </Text>
      ) : null}
      <Button
        label={t('billing.save')}
        size="sm"
        loading={save.isPending}
        onPress={() => void submit()}
      />
    </View>
  );
}
