import { zodResolver } from '@hookform/resolvers/zod';
import { Redirect, router } from 'expo-router';
import { ArrowLeft, Send } from 'lucide-react-native';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PageBody, QueryView } from '@/components/editor';
import { FormDateField, FormTextField, useSaveError } from '@/components/formFields';
import { Button, Card, Heading, Text, useToast } from '@/components/ui';
import { addDays, formatDayShort, formatIstTime, istDate, todayIst } from '@/lib/dates';
import { useFeature } from '@/lib/useFeature';

import { useLeavePreview, useRequestLeave } from './queries';
import { isRequestableRange, leaveSchema, type LeaveForm } from './schema';

/**
 * "I will be absent": days and a reason. The lectures it covers show
 * before sending. The branch calls the parent before deciding.
 */
export function NewLeaveScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const enabled = useFeature('selfAbsence');
  const request = useRequestLeave();
  const error = useSaveError(request.error);
  const today = todayIst();
  const { control, handleSubmit } = useForm<LeaveForm>({
    resolver: zodResolver(leaveSchema),
    defaultValues: { fromDate: today, toDate: today, reason: '' },
  });
  const [fromDate, toDate] = useWatch({ control, name: ['fromDate', 'toDate'] });
  const valid = isRequestableRange(fromDate, toDate);
  const preview = useLeavePreview(fromDate, toDate, enabled && valid);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/student/me/leave'));

  if (!enabled) return <Redirect href="/student/me" />;

  const onSubmit = handleSubmit((values) =>
    request.mutate(values, {
      onSuccess: () => {
        toast.show(t('newLeave.sent'), 'success');
        router.replace('/student/me/leave');
      },
    }),
  );

  const lectures = preview.data ?? [];

  return (
    <PageBody>
      <View className="flex-row">
        <Button label={t('newLeave.back')} icon={ArrowLeft} variant="ghost" onPress={back} />
      </View>
      <Heading variant="title">{t('newLeave.title')}</Heading>
      <Text tone="secondary" className="max-w-reading">
        {t('newLeave.intro')}
      </Text>
      <Card className="w-full max-w-reading gap-4">
        <View className="flex-row flex-wrap gap-3">
          <View className="min-w-0 flex-1">
            <FormDateField
              control={control}
              name="fromDate"
              label={t('newLeave.from')}
              min={today}
              max={addDays(today, 60)}
            />
          </View>
          <View className="min-w-0 flex-1">
            <FormDateField
              control={control}
              name="toDate"
              label={t('newLeave.to')}
              min={fromDate || today}
              max={addDays(fromDate || today, 13)}
            />
          </View>
        </View>
        <FormTextField
          control={control}
          name="reason"
          label={t('newLeave.reason')}
          hint={t('newLeave.reasonHint')}
          multiline
          maxLength={300}
        />
        {valid ? (
          <QueryView
            pending={preview.isPending}
            error={preview.isError}
            onRetry={() => void preview.refetch()}
          >
            <View className="gap-1" accessibilityLiveRegion="polite">
              <Text variant="bodyStrong">
                {lectures.length === 0
                  ? t('newLeave.noLectures')
                  : t('newLeave.covers', { count: lectures.length })}
              </Text>
              {lectures.slice(0, 8).map((lecture) => (
                <Text key={lecture.lectureId} tone="secondary">
                  {`${formatDayShort(istDate(lecture.startsAt))} · ${formatIstTime(lecture.startsAt)} · ${lecture.subjectName}`}
                </Text>
              ))}
              {lectures.length > 8 ? (
                <Text tone="secondary">{t('newLeave.more', { count: lectures.length - 8 })}</Text>
              ) : null}
            </View>
          </QueryView>
        ) : null}
        {error ? (
          <Text tone="error" accessibilityRole="alert">
            {error}
          </Text>
        ) : null}
        <View className="flex-row flex-wrap gap-2">
          <Button
            label={t('newLeave.send')}
            icon={Send}
            loading={request.isPending}
            onPress={() => void onSubmit()}
          />
          <Button
            label={t('setup.cancel')}
            variant="ghost"
            disabled={request.isPending}
            onPress={back}
          />
        </View>
      </Card>
    </PageBody>
  );
}
