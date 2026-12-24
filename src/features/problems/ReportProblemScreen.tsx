import { zodResolver } from '@hookform/resolvers/zod';
import Constants from 'expo-constants';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, Send } from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';
import { z } from 'zod';

import { FormTextField, useSaveError } from '@/components/formFields';
import { Button, Heading, Icon, Text } from '@/components/ui';
import { StandaloneScreen } from '@/features/shell/StandaloneScreen';

import { useReportProblem } from './queries';

const problemSchema = z.object({
  message: z
    .string()
    .trim()
    .min(10, 'problems.errors.message')
    .max(1000, 'problems.errors.message'),
});

type ProblemForm = z.input<typeof problemSchema>;

/**
 * Anyone signed in: describe what went wrong; the screen, device and
 * version go with it. Canvas X-ReportProblem: the intro, the text box, Send
 * report; then "Thanks, it's sent" with Done.
 */
export function ReportProblemScreen() {
  const { t } = useTranslation();
  const [sent, setSent] = useState(false);
  const params = useLocalSearchParams<{ from?: string }>();
  const report = useReportProblem();
  const error = useSaveError(report.error);
  const { control, handleSubmit, reset } = useForm<ProblemForm>({
    resolver: zodResolver(problemSchema),
    defaultValues: { message: '' },
  });
  const platform = Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : 'web';
  const version = Constants.expoConfig?.version ?? null;
  const from = typeof params.from === 'string' && params.from.startsWith('/') ? params.from : null;

  const send = () =>
    void handleSubmit((values) =>
      report.mutate(
        { message: values.message, screen: from, platform, appVersion: version },
        {
          onSuccess: () => {
            reset();
            setSent(true);
          },
        },
      ),
    )();

  const done = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (sent) {
    return (
      <StandaloneScreen title={t('shell.reportProblem')}>
        <View
          className="pt-20 w-full max-w-form items-center gap-4 self-center"
          accessibilityLiveRegion="polite"
        >
          <View
            aria-hidden
            className="h-24 w-24 items-center justify-center rounded-full bg-success-soft"
          >
            <Icon icon={Check} size={44} tone="success" />
          </View>
          <Heading variant="display" className="text-center">
            {t('problems.sentTitle')}
          </Heading>
          <Text tone="muted" className="text-center">
            {t('problems.sentBody')}
          </Text>
          <Button label={t('problems.done')} variant="outline" fullWidth onPress={done} />
        </View>
      </StandaloneScreen>
    );
  }

  return (
    <StandaloneScreen title={t('shell.reportProblem')}>
      <View className="w-full max-w-form gap-4 self-center">
        <Text tone="muted">{t('problems.intro')}</Text>
        <FormTextField
          control={control}
          name="message"
          label={t('problems.message')}
          hint={t('problems.messageHint')}
          multiline
          maxLength={1000}
        />
        <Text variant="small" tone="muted">
          {t('problems.sentWith', {
            screen: from ?? t('problems.unknownScreen'),
            platform: t(`problems.platform.${platform}`),
            version: version ?? '–',
          })}
        </Text>
        {error ? (
          <Text tone="error" accessibilityRole="alert">
            {error}
          </Text>
        ) : null}
        <Button
          label={t('problems.send')}
          icon={Send}
          size="lg"
          fullWidth
          loading={report.isPending}
          onPress={send}
        />
      </View>
    </StandaloneScreen>
  );
}
