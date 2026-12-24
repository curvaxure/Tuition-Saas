import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarOff, Send } from 'lucide-react-native';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { EditorCard, PageBody, QueryView, SectionHeader } from '@/components/editor';
import { FormDateField, FormTextField, useSaveError } from '@/components/formFields';
import { Button, Card, EmptyState, Text, useToast } from '@/components/ui';
import { isRequestableRange, leaveSchema, type LeaveForm } from '@/features/leave/schema';
import { LeaveStatusLabel } from '@/features/leave/status';
import {
  addDays,
  formatDateRange,
  formatDayShort,
  formatIstTime,
  istDate,
  todayIst,
} from '@/lib/dates';
import type { TeacherLeave } from '@/services/teacherLeaveApi';

import {
  useMyTeacherLeave,
  useRequestTeacherLeave,
  useTeacherLeavePreview,
  useWithdrawTeacherLeave,
} from './queries';

/**
 * Teacher: their leave. Ask for days off (the lectures it covers show
 * before sending), see the decision, withdraw while it waits. The Admin
 * picks substitutes after approving.
 */
export function TeacherLeaveScreen() {
  const { t } = useTranslation();
  const leaves = useMyTeacherLeave();
  const [asking, setAsking] = useState(false);
  const rows = leaves.data ?? [];

  return (
    <PageBody>
      <View className="w-full max-w-reading gap-4">
        <SectionHeader
          pageTitle
          title={t('teacherLeave.title')}
          actionLabel={asking ? undefined : t('teacherLeave.ask')}
          onAction={() => setAsking(true)}
        />
        <Text tone="secondary">{t('teacherLeave.intro')}</Text>
        {asking ? <AskLeave onDone={() => setAsking(false)} /> : null}
        <QueryView
          pending={leaves.isPending}
          error={leaves.isError}
          onRetry={() => void leaves.refetch()}
        >
          {rows.length === 0 ? (
            <EmptyState icon={CalendarOff} message={t('teacherLeave.none')} />
          ) : (
            <View className="gap-3">
              {rows.map((leave) => (
                <LeaveCard key={leave.id} leave={leave} />
              ))}
            </View>
          )}
        </QueryView>
      </View>
    </PageBody>
  );
}

function AskLeave({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const request = useRequestTeacherLeave();
  const error = useSaveError(request.error);
  const today = todayIst();
  const { control, handleSubmit } = useForm<LeaveForm>({
    resolver: zodResolver(leaveSchema),
    defaultValues: { fromDate: today, toDate: today, reason: '' },
  });
  const [fromDate, toDate] = useWatch({ control, name: ['fromDate', 'toDate'] });
  const valid = isRequestableRange(fromDate, toDate);
  const preview = useTeacherLeavePreview(fromDate, toDate, valid);
  const lectures = preview.data ?? [];

  const onSubmit = handleSubmit((values) =>
    request.mutate(values, {
      onSuccess: () => {
        toast.show(t('teacherLeave.sent'), 'success');
        onDone();
      },
    }),
  );

  return (
    <EditorCard
      title={t('teacherLeave.ask')}
      errorMessage={error}
      saving={request.isPending}
      saveLabel={t('teacherLeave.send')}
      saveIcon={Send}
      onSave={() => void onSubmit()}
      onCancel={onDone}
    >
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
        hint={t('teacherLeave.reasonHint')}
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
                ? t('teacherLeave.noLectures')
                : t('newLeave.covers', { count: lectures.length })}
            </Text>
            {lectures.slice(0, 8).map((lecture) => (
              <Text key={lecture.lectureId} tone="secondary">
                {[
                  formatDayShort(istDate(lecture.startsAt)),
                  formatIstTime(lecture.startsAt),
                  lecture.subjectName,
                  lecture.batchName,
                ].join(' · ')}
              </Text>
            ))}
            {lectures.length > 8 ? (
              <Text tone="secondary">{t('newLeave.more', { count: lectures.length - 8 })}</Text>
            ) : null}
          </View>
        </QueryView>
      ) : null}
    </EditorCard>
  );
}

function LeaveCard({ leave }: { leave: TeacherLeave }) {
  const { t } = useTranslation();
  const toast = useToast();
  const withdraw = useWithdrawTeacherLeave();
  const error = useSaveError(withdraw.error);
  const [confirming, setConfirming] = useState(false);

  return (
    <Card className="gap-2">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Text variant="bodyStrong">{formatDateRange(leave.fromDate, leave.toDate)}</Text>
        <LeaveStatusLabel status={leave.status} />
      </View>
      <Text tone="secondary">{leave.reason}</Text>
      {leave.status === 'pending' ? (
        <Text tone="secondary">{t('teacherLeave.waiting')}</Text>
      ) : null}
      {leave.decisionNote ? (
        <Text tone="secondary">{t('teacherLeave.note', { note: leave.decisionNote })}</Text>
      ) : null}
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      {leave.status === 'pending' ? (
        confirming ? (
          <View className="gap-2">
            <Text>{t('myLeave.withdrawConfirm')}</Text>
            <View className="flex-row flex-wrap gap-2">
              <Button
                label={t('myLeave.withdrawYes')}
                variant="danger"
                loading={withdraw.isPending}
                onPress={() =>
                  withdraw.mutate(leave.id, {
                    onSuccess: () => {
                      toast.show(t('myLeave.withdrawn'), 'success');
                      setConfirming(false);
                    },
                  })
                }
              />
              <Button
                label={t('myLeave.keep')}
                variant="ghost"
                disabled={withdraw.isPending}
                onPress={() => setConfirming(false)}
              />
            </View>
          </View>
        ) : (
          <View className="flex-row">
            <Button
              label={t('myLeave.withdraw')}
              variant="secondary"
              onPress={() => setConfirming(true)}
            />
          </View>
        )
      ) : null}
    </Card>
  );
}
