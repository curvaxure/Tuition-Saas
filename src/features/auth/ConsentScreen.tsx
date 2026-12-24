import { zodResolver } from '@hookform/resolvers/zod';
import Constants from 'expo-constants';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  Button,
  Checkbox,
  ErrorState,
  Heading,
  RadioGroup,
  Skeleton,
  Text,
  TextField,
  type RadioOption,
} from '@/components/ui';
import { toAppError, type AppErrorMessageKey } from '@/lib/errors';
import { giveConsent, RELATIONS, type Relation } from '@/services/api';

import {
  consentSchema,
  type ConsentInput,
  type ConsentMessageKey,
  type ConsentOutput,
} from './consentSchema';
import { AuthScreenLayout } from './AuthScreenLayout';
import { deviceLabel, fillCentre, formatPolicyDate } from './policyText';
import { PolicySectionItem } from './PolicySectionItem';
import { useCurrentPolicy } from './queries';
import { useSession } from './SessionProvider';

// ui-context.md "Student: Consent (gate)": the parent reads what data is
// kept and why, gives their name and relation and agrees. Cannot be
// skipped; the database refuses data until consent is stored.
export function ConsentScreen() {
  const { t } = useTranslation();
  const { refresh, signOut } = useSession();
  const policy = useCurrentPolicy();
  const [errorKey, setErrorKey] = useState<AppErrorMessageKey | null>(null);
  const centre = Constants.expoConfig?.name ?? '';
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ConsentInput, unknown, ConsentOutput>({
    resolver: zodResolver(consentSchema),
    defaultValues: { givenByName: '', relation: undefined, agreed: false },
  });

  const relationOptions: RadioOption<Relation>[] = RELATIONS.map((value) => ({
    value,
    label: t(`consent.relations.${value}`),
  }));

  const onSubmit = handleSubmit(async ({ givenByName, relation }) => {
    if (!policy.data) return;
    setErrorKey(null);
    try {
      await giveConsent({
        policyVersionId: policy.data.id,
        givenByName,
        relation,
        device: deviceLabel(),
      });
      await refresh();
    } catch (error) {
      setErrorKey(toAppError(error).messageKey);
      // The policy may have changed while the screen was open.
      if (toAppError(error).code === 'validation') void policy.refetch();
    }
  });

  const fieldError = (key: string | undefined) => (key ? t(key as ConsentMessageKey) : undefined);

  if (policy.isError) {
    return (
      <AuthScreenLayout>
        <ErrorState
          message={t(toAppError(policy.error).messageKey)}
          onRetry={() => void policy.refetch()}
        />
      </AuthScreenLayout>
    );
  }

  return (
    <AuthScreenLayout>
      {policy.data ? (
        <View className="gap-2">
          <Heading>{fillCentre(policy.data.title, centre)}</Heading>
          <Text variant="small" tone="muted">
            {t('consent.versionLine', {
              version: policy.data.version,
              date: formatPolicyDate(policy.data.publishedAt),
            })}
          </Text>
          <Text tone="secondary">{t('consent.intro')}</Text>
        </View>
      ) : (
        <View className="gap-3" accessibilityLabel={t('common.loading')}>
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-24 w-full" />
        </View>
      )}

      {policy.data ? (
        <View className="border-t border-default">
          {policy.data.sections.map((section, index) => (
            <PolicySectionItem
              key={section.heading}
              heading={fillCentre(section.heading, centre)}
              body={fillCentre(section.body, centre)}
              initiallyOpen={index === 0}
            />
          ))}
        </View>
      ) : null}

      <View className="gap-4">
        <Controller
          control={control}
          name="givenByName"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label={t('consent.parentName')}
              error={fieldError(errors.givenByName?.message)}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
            />
          )}
        />
        <Controller
          control={control}
          name="relation"
          render={({ field: { onChange, value } }) => (
            <RadioGroup
              label={t('consent.relation')}
              options={relationOptions}
              value={value}
              onChange={onChange}
              error={fieldError(errors.relation?.message)}
            />
          )}
        />
        <Controller
          control={control}
          name="agreed"
          render={({ field: { onChange, value } }) => (
            <Checkbox
              label={t('consent.agree')}
              checked={value}
              onChange={onChange}
              error={fieldError(errors.agreed?.message)}
            />
          )}
        />
      </View>

      {errorKey ? (
        <Text tone="error" accessibilityRole="alert" accessibilityLiveRegion="polite">
          {t(errorKey)}
        </Text>
      ) : null}

      <View className="gap-2">
        <Button
          label={t('consent.submit')}
          size="lg"
          fullWidth
          loading={isSubmitting}
          disabled={!policy.data}
          onPress={() => void onSubmit()}
        />
        <Button
          label={t('scaffold.signOut')}
          variant="ghost"
          fullWidth
          disabled={isSubmitting}
          onPress={() => void signOut().catch(() => undefined)}
        />
      </View>
    </AuthScreenLayout>
  );
}
