import { zodResolver } from '@hookform/resolvers/zod';
import { Redirect, router } from 'expo-router';
import { Check, Send } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { FormDateField, useSaveError } from '@/components/formFields';
import { Button, Card, Chip, Icon, ListItem, Text, TextField } from '@/components/ui';
import { Eyebrow, PageHeader, StickyBar, StudentBody, SubjectTile } from '@/features/student/parts';
import { addDays, formatDayShort, formatIstTime, istDate, todayIst } from '@/lib/dates';
import { useSelfAbsence } from '@/features/policies/useSelfAbsence';

import { useLeavePreview, useRequestLeave } from './queries';
import { isRequestableRange, leaveSchema, type LeaveForm } from './schema';

/** Quick reasons (canvas S-LeaveNew chips); "other" leaves the words to the student. */
const REASONS = ['notWell', 'family', 'schoolExam', 'other'] as const;
type ReasonKind = (typeof REASONS)[number];

/**
 * "I will be absent" (canvas S-LeaveNew): pick the day (today, tomorrow,
 * the day after, or other days up to two weeks), see the lectures it
 * covers, pick a reason and add words, then Send request in the bar at
 * the foot. After sending, the "Request sent" page. The branch calls the
 * parent before deciding.
 */
export function NewLeaveScreen() {
  const { t } = useTranslation();
  const allowed = useSelfAbsence();
  const enabled = allowed === true;
  const request = useRequestLeave();
  const error = useSaveError(request.error);
  const today = todayIst();
  const quickDays = [today, addDays(today, 1), addDays(today, 2)];
  const [otherDays, setOtherDays] = useState(false);
  const [kind, setKind] = useState<ReasonKind | null>(null);
  const [sent, setSent] = useState(false);
  const { control, handleSubmit, setValue, getValues } = useForm<LeaveForm>({
    resolver: zodResolver(leaveSchema),
    defaultValues: { fromDate: today, toDate: today, reason: '' },
  });
  const [fromDate, toDate] = useWatch({ control, name: ['fromDate', 'toDate'] });
  const valid = isRequestableRange(fromDate, toDate);
  const preview = useLeavePreview(fromDate, toDate, enabled && valid);

  if (allowed === false) return <Redirect href="/student/me" />;
  if (allowed === undefined) return null;

  const dayLabel = (day: string, index: number) =>
    index === 0 ? t('newLeave.today') : index === 1 ? t('newLeave.tomorrow') : formatDayShort(day);

  const pickDay = (day: string) => {
    setOtherDays(false);
    setValue('fromDate', day);
    setValue('toDate', day);
  };

  // A quick reason fills the words when they are empty or another quick
  // reason; the student can add to them.
  const pickReason = (next: ReasonKind) => {
    setKind(next);
    const words = getValues('reason').trim();
    const quick = REASONS.filter((r) => r !== 'other').map((r) => t(`newLeave.reasons.${r}`));
    if (words === '' || quick.includes(words)) {
      setValue('reason', next === 'other' ? '' : t(`newLeave.reasons.${next}`));
    }
  };

  const onSubmit = handleSubmit((values) =>
    request.mutate(values, { onSuccess: () => setSent(true) }),
  );

  if (sent) {
    return (
      <StudentBody reading>
        <View className="items-center gap-4 pt-24">
          <View
            aria-hidden
            className="h-24 w-24 items-center justify-center rounded-full bg-accent"
          >
            <Icon icon={Check} size={44} tone="onAccent" />
          </View>
          <Text accessibilityRole="header" variant="display" className="text-center">
            {t('newLeave.sentTitle')}
          </Text>
          <Text tone="muted" className="text-center">
            {t('newLeave.sentBody')}
          </Text>
          <Button
            label={t('newLeave.seeRequests')}
            variant="outline"
            fullWidth
            onPress={() => router.replace('/student/me/leave')}
          />
        </View>
      </StudentBody>
    );
  }

  const lectures = preview.data ?? [];

  return (
    <View className="flex-1">
      <StudentBody reading>
        <PageHeader title={t('newLeave.title')} fallback="/student/me/leave" />
        <View className="gap-3.5">
          <Eyebrow flush>{t('newLeave.whichDay')}</Eyebrow>
          <View
            className="flex-row flex-wrap gap-2"
            accessibilityRole="radiogroup"
            accessibilityLabel={t('newLeave.whichDay')}
          >
            {quickDays.map((day, index) => (
              <Chip
                key={day}
                label={dayLabel(day, index)}
                selected={!otherDays && fromDate === day && toDate === day}
                onPress={() => pickDay(day)}
              />
            ))}
            <Chip
              label={t('newLeave.otherDays')}
              selected={otherDays}
              onPress={() => setOtherDays(true)}
            />
          </View>
          {otherDays ? (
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
          ) : null}
          {valid ? (
            <>
              <Eyebrow flush>{t('newLeave.lectures')}</Eyebrow>
              <QueryView
                pending={preview.isPending}
                error={preview.isError}
                onRetry={() => void preview.refetch()}
              >
                <View accessibilityLiveRegion="polite" className="gap-2">
                  <Text variant="small" tone="muted">
                    {lectures.length === 0
                      ? t('newLeave.noLectures')
                      : t('newLeave.covers', { count: lectures.length })}
                  </Text>
                  {lectures.length > 0 ? (
                    <Card padded={false}>
                      {lectures.slice(0, 8).map((lecture, index) => (
                        <ListItem
                          key={lecture.lectureId}
                          left={<SubjectTile name={lecture.subjectName} size={36} />}
                          title={lecture.subjectName}
                          subtitle={
                            fromDate === toDate
                              ? formatIstTime(lecture.startsAt)
                              : `${formatDayShort(istDate(lecture.startsAt))} · ${formatIstTime(lecture.startsAt)}`
                          }
                          divider={index > 0}
                        />
                      ))}
                      {lectures.length > 8 ? (
                        <View className="border-t border-default px-4 py-3">
                          <Text variant="small" tone="muted">
                            {t('newLeave.more', { count: lectures.length - 8 })}
                          </Text>
                        </View>
                      ) : null}
                    </Card>
                  ) : null}
                </View>
              </QueryView>
            </>
          ) : null}
          <Eyebrow flush>{t('newLeave.reason')}</Eyebrow>
          <View
            className="flex-row flex-wrap gap-2"
            accessibilityRole="radiogroup"
            accessibilityLabel={t('newLeave.reason')}
          >
            {REASONS.map((reason) => (
              <Chip
                key={reason}
                label={t(`newLeave.reasons.${reason}`)}
                selected={kind === reason}
                onPress={() => pickReason(reason)}
              />
            ))}
          </View>
          <Controller
            control={control}
            name="reason"
            render={({ field, fieldState }) => (
              <TextField
                label={t('newLeave.details')}
                placeholder={t('newLeave.detailsHint')}
                error={fieldState.error?.message ? t(fieldState.error.message as never) : undefined}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                multiline
                maxLength={300}
              />
            )}
          />
          {error ? (
            <Text tone="error" accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
        </View>
      </StudentBody>
      <StickyBar>
        <Button
          label={t('newLeave.send')}
          icon={Send}
          size="lg"
          className="flex-1"
          loading={request.isPending}
          onPress={() => void onSubmit()}
        />
      </StickyBar>
    </View>
  );
}
