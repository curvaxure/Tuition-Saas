import { zodResolver } from '@hookform/resolvers/zod';
import Constants from 'expo-constants';
import { router, useLocalSearchParams } from 'expo-router';
import { Send } from 'lucide-react-native';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';
import { z } from 'zod';

import { FormTextField, useSaveError } from '@/components/formFields';
import { Button, Text, useToast } from '@/components/ui';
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

/** Anyone signed in: describe what went wrong; the screen, device and version go with it. */
export function ReportProblemScreen() {
  const { t } = useTranslation();
  const toast = useToast();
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
            toast.show(t('problems.sent'), 'success');
            reset();
            if (router.canGoBack()) router.back();
          },
        },
      ),
    )();

  return (
    <StandaloneScreen title={t('shell.reportProblem')}>
      <View className="max-w-form gap-4 rounded-2xl border border-default bg-surface p-4">
        <Text tone="secondary">{t('problems.intro')}</Text>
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
        <View className="flex-row">
          <Button
            label={t('problems.send')}
            icon={Send}
            loading={report.isPending}
            onPress={send}
          />
        </View>
      </View>
    </StandaloneScreen>
  );
}
