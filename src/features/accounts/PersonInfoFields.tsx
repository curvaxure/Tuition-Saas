import type { Control, FieldValues, Path } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { FormDateField, FormTextField } from '@/components/formFields';
import { toIsoDate } from '@/lib/dates';

/** Date of birth and address of a staff member. */
export function PersonInfoFields<T extends FieldValues>({ control }: { control: Control<T> }) {
  const { t } = useTranslation();
  return (
    <>
      <FormDateField
        control={control}
        name={'dateOfBirth' as Path<T>}
        label={t('profile.fields.dateOfBirth')}
        max={toIsoDate(new Date())}
      />
      <FormTextField
        control={control}
        name={'address' as Path<T>}
        label={t('profile.fields.address')}
        multiline
        maxLength={300}
      />
    </>
  );
}
