import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { EditorCard } from '@/components/editor';
import { FormTextField } from '@/components/formFields';
import { useToast } from '@/components/ui';
import { PersonInfoFields } from '@/features/accounts/PersonInfoFields';
import { staffDetailsSchema, type StaffDetailsForm } from '@/features/accounts/schema';
import { toAppError } from '@/lib/errors';
import type { MyDetails } from '@/services/profileApi';

import { useSaveMyDetails } from './queries';

export function EditMyDetails({ me, onDone }: { me: MyDetails; onDone: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useSaveMyDetails();
  const { control, handleSubmit } = useForm<StaffDetailsForm>({
    resolver: zodResolver(staffDetailsSchema),
    defaultValues: {
      fullName: me.fullName,
      contactEmail: me.contactEmail ?? '',
      contactPhone: me.contactPhone ?? '',
      dateOfBirth: me.dateOfBirth ?? '',
      address: me.address ?? '',
    },
  });

  const onSave = handleSubmit((values) =>
    save.mutate(
      {
        id: me.id,
        details: values,
        info: { dateOfBirth: values.dateOfBirth, address: values.address },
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
      title={t('profile.editDetails')}
      onSave={() => void onSave()}
      onCancel={onDone}
      saving={save.isPending}
      errorMessage={save.error ? t(toAppError(save.error).messageKey) : null}
    >
      <FormTextField control={control} name="fullName" label={t('accounts.fields.fullName')} />
      <FormTextField
        control={control}
        name="contactEmail"
        label={t('accounts.fields.email')}
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <FormTextField
        control={control}
        name="contactPhone"
        label={t('accounts.fields.phone')}
        keyboardType="phone-pad"
      />
      <PersonInfoFields control={control} />
    </EditorCard>
  );
}
