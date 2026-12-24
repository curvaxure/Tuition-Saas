import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { TextInputProps } from 'react-native';

import { Checkbox, DateField, Select, TextField, type SelectOption } from '@/components/ui';
import { toAppError } from '@/lib/errors';

import { PickList, type PickOption } from './editor';

// react-hook-form wrappers for list-and-editor forms (setup, accounts).
// Each shows its schema message (an i18n key) under the field.

function useFieldError() {
  const { t } = useTranslation();
  return (key: string | undefined) => (key ? t(key as never) : undefined);
}

/** The message for a failed save, or null. */
export function useSaveError(error: unknown): string | null {
  const { t } = useTranslation();
  return error ? t(toAppError(error).messageKey) : null;
}

interface BaseProps<T extends FieldValues> {
  // The form's parsed output type differs from its input (zod transforms).
  control: Control<T, unknown, FieldValues>;
  name: Path<T>;
  label: string;
  hint?: string;
}

export function FormTextField<T extends FieldValues>({
  control,
  name,
  label,
  hint,
  ...input
}: BaseProps<T> &
  Pick<TextInputProps, 'keyboardType' | 'autoCapitalize' | 'multiline' | 'maxLength'>) {
  const fieldError = useFieldError();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          label={label}
          hint={hint}
          error={fieldError(fieldState.error?.message)}
          value={String(field.value ?? '')}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          {...input}
        />
      )}
    />
  );
}

export function FormDateField<T extends FieldValues>({
  control,
  name,
  label,
  hint,
  min,
  max,
}: BaseProps<T> & { min?: string; max?: string }) {
  const fieldError = useFieldError();
  const { t } = useTranslation();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <DateField
          label={label}
          hint={hint}
          error={fieldError(fieldState.error?.message)}
          value={String(field.value ?? '')}
          onChange={field.onChange}
          min={min}
          max={max}
          placeholder={t('setup.batches.choose')}
          doneLabel={t('setup.save')}
          className="flex-1"
        />
      )}
    />
  );
}

export function FormCheckbox<T extends FieldValues>({ control, name, label }: BaseProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Checkbox label={label} checked={field.value === true} onChange={field.onChange} />
      )}
    />
  );
}

export function FormSelect<T extends FieldValues>({
  control,
  name,
  label,
  options,
}: BaseProps<T> & { options: readonly SelectOption<string>[] }) {
  const fieldError = useFieldError();
  const { t } = useTranslation();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Select
          variant="field"
          label={label}
          value={String(field.value ?? '')}
          onChange={field.onChange}
          options={options}
          placeholder={t('setup.batches.choose')}
          error={fieldError(fieldState.error?.message)}
        />
      )}
    />
  );
}

export function FormPickList<T extends FieldValues>({
  control,
  name,
  label,
  options,
  allLabel,
  groupLabel,
}: BaseProps<T> & {
  options: readonly PickOption[];
  allLabel: string;
  groupLabel?: (group: string) => string;
}) {
  const fieldError = useFieldError();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <PickList
          label={label}
          options={options}
          selected={(field.value as string[] | undefined) ?? []}
          onChange={field.onChange}
          error={fieldError(fieldState.error?.message)}
          allLabel={allLabel}
          groupLabel={groupLabel}
        />
      )}
    />
  );
}
