import { useEffect, useState } from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { TextField } from '@/components/ui';

import { useUsernameAvailable } from './queries';
import { USERNAME_PATTERN } from './schema';

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

/**
 * Username typed by the Admin, checked as they type (ui-context.md): the
 * hint says "Available" or the error "Already taken, try another".
 * `current` is the person's own username when renaming (not "taken").
 */
export function FormUsernameField<T extends FieldValues>({
  control,
  name,
  current,
}: {
  control: Control<T, unknown, FieldValues>;
  name: Path<T>;
  current?: string;
}) {
  const { t } = useTranslation();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <UsernameInput
          value={String(field.value ?? '')}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          formError={fieldState.error?.message ? t(fieldState.error.message as never) : undefined}
          current={current}
        />
      )}
    />
  );
}

function UsernameInput({
  value,
  onChangeText,
  onBlur,
  formError,
  current,
}: {
  value: string;
  onChangeText: (text: string) => void;
  onBlur: () => void;
  formError?: string;
  current?: string;
}) {
  const { t } = useTranslation();
  const debounced = useDebounced(value, 400);
  const own = current !== undefined && debounced.trim().toLowerCase() === current.toLowerCase();
  const check = useUsernameAvailable(own ? '' : debounced);
  const settled = debounced === value && USERNAME_PATTERN.test(value.trim()) && !own;

  let hint = t('accounts.username.hint');
  let error = formError;
  if (!error && settled) {
    if (check.isFetching) hint = t('accounts.username.checking');
    else if (check.data === true) hint = t('accounts.username.available');
    else if (check.data === false) error = t('accounts.username.taken');
  }

  return (
    <TextField
      label={t('accounts.username.label')}
      hint={hint}
      error={error}
      value={value}
      onChangeText={onChangeText}
      onBlur={onBlur}
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete="off"
    />
  );
}
