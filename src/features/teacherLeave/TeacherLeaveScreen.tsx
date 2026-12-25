import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarOff, Plus, Send } from 'lucide-react-native';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { FormDateField, FormTextField, useSaveError } from '@/components/formFields';
import { Button, Card, EmptyState, Text, useToast } from '@/components/ui';
import { isRequestableRange, leaveSchema, type LeaveForm } from '@/features/leave/schema';
import { LeaveStatusLabel } from '@/features/leave/status';
import {
  BackRow,
  Eyebrow,
  Fab,
  PanelCard,
  SubjectSquare,
  TeacherPage,
  TwoColumns,
  useWide,
} from '@/features/teacher/parts';
import { cn } from '@/lib/cn';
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

/** Days from one ISO date to another, both counted. */
const daysOf = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;

/**
 * Teacher: their leave (canvas T-Leave, T-LeaveNew, W-T-Leave). The days
 * taken this year on a yellow card, the requests as cards (web: "My
 * requests" rows beside the form), and Ask for leave: phones open the
 * form on its own page from the yellow button at the foot; the web keeps
 * it open in the main column. The lectures the days cover show before
 * sending; a waiting request can be withdrawn.
 */
export function TeacherLeaveScreen() {
  const { t } = useTranslation();
  const wide = useWide();
  const leaves = useMyTeacherLeave();
  const [asking, setAsking] = useState(false);
  const [round, setRound] = useState(0);
  const rows = leaves.data ?? [];
  const year = todayIst().slice(0, 4);
  const taken = rows
    .filter((row) => row.status === 'approved' && row.fromDate.startsWith(year))
    .reduce((sum, row) => sum + daysOf(row.fromDate, row.toDate), 0);

  const summary = <TakenCard days={taken} soft={wide || asking} />;
  const list = (
    <QueryView
      pending={leaves.isPending}
      error={leaves.isError}
      onRetry={() => void leaves.refetch()}
    >
      {rows.length === 0 ? (
        <EmptyState icon={CalendarOff} message={t('teacherLeave.none')} />
      ) : wide ? (
        <PanelCard title={t('teacherLeave.myRequests')}>
          {rows.map((leave) => (
            <LeaveCard key={leave.id} leave={leave} row />
          ))}
        </PanelCard>
      ) : (
        rows.map((leave) => <LeaveCard key={leave.id} leave={leave} />)
      )}
    </QueryView>
  );

  if (wide) {
    return (
      <TeacherPage>
        <TwoColumns
          main={<AskLeave key={round} wide onDone={() => setRound((value) => value + 1)} />}
          side={
            <>
              {summary}
              {list}
            </>
          }
        />
      </TeacherPage>
    );
  }
  if (asking) {
    return (
      <TeacherPage>
        <BackRow title={t('teacherLeave.ask')} onBack={() => setAsking(false)} />
        {summary}
        <AskLeave wide={false} onDone={() => setAsking(false)} />
      </TeacherPage>
    );
  }
  return (
    <View className="flex-1">
      <TeacherPage>
        {summary}
        {list}
        <View className="h-16" />
      </TeacherPage>
      <Fab label={t('teacherLeave.ask')} icon={Plus} onPress={() => setAsking(true)} />
    </View>
  );
}

/** Canvas yellow card (T-Leave .card.y; .card ys on T-LeaveNew and the web). */
function TakenCard({ days, soft }: { days: number; soft: boolean }) {
  const { t } = useTranslation();
  return (
    <Card
      tone={soft ? 'accentSoft' : 'accent'}
      accessible
      accessibilityLabel={t('teacherLeave.takenLabel', { count: days })}
      className="flex-row items-center gap-3.5"
    >
      <Text
        variant={soft ? 'title' : 'display'}
        numeric
        className={cn('font-extrabold', !soft && 'text-stat')}
      >
        {String(days)}
      </Text>
      <View className="min-w-0 flex-1">
        <Text variant="bodyStrong" className="font-bold">
          {t('teacherLeave.daysTaken', { count: days })}
        </Text>
        <Text variant="small" className="font-medium">
          {t('teacherLeave.thisYear')}
        </Text>
      </View>
    </Card>
  );
}

function AskLeave({ wide, onDone }: { wide: boolean; onDone: () => void }) {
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

  const fields = (
    <>
      <View className="flex-row gap-3">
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
    </>
  );
  const missed = valid ? (
    <QueryView
      pending={preview.isPending}
      error={preview.isError}
      onRetry={() => void preview.refetch()}
    >
      {lectures.length === 0 ? (
        <Text variant="small" tone="muted" accessibilityLiveRegion="polite">
          {t('teacherLeave.noLectures')}
        </Text>
      ) : (
        <View className="gap-3" accessibilityLiveRegion="polite">
          <Eyebrow title={t('teacherLeave.missing', { count: lectures.length })} />
          <Card padded={false}>
            {lectures.slice(0, 8).map((lecture, index) => (
              <View
                key={lecture.lectureId}
                className={cn(
                  'min-h-14 flex-row items-center gap-3 px-4 py-3',
                  index > 0 && 'border-t border-default',
                )}
              >
                <SubjectSquare name={lecture.subjectName} small />
                <View className="min-w-0 flex-1">
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {`${formatDayShort(istDate(lecture.startsAt))}, ${formatIstTime(lecture.startsAt)}`}
                  </Text>
                  <Text variant="small" tone="muted" numberOfLines={1}>
                    {`${lecture.batchName} ${lecture.subjectName}`}
                  </Text>
                </View>
              </View>
            ))}
            {lectures.length > 8 ? (
              <Text variant="small" tone="muted" className="border-t border-default px-4 py-3">
                {t('newLeave.more', { count: lectures.length - 8 })}
              </Text>
            ) : null}
          </Card>
        </View>
      )}
    </QueryView>
  ) : null;
  const errorText = error ? (
    <Text tone="error" accessibilityRole="alert">
      {error}
    </Text>
  ) : null;
  const send = (
    <Button
      label={t('teacherLeave.send')}
      icon={Send}
      size={wide ? 'md' : 'lg'}
      fullWidth={!wide}
      loading={request.isPending}
      onPress={() => void onSubmit()}
    />
  );

  if (wide) {
    return (
      <Card className="gap-3.5">
        <Text variant="heading">{t('teacherLeave.ask')}</Text>
        {fields}
        {missed}
        <Text variant="small" tone="muted">
          {t('teacherLeave.officeDecides')}
        </Text>
        {errorText}
        <View className="flex-row">{send}</View>
      </Card>
    );
  }
  return (
    <>
      {fields}
      {missed}
      <Text variant="small" tone="muted">
        {t('teacherLeave.officeDecides')}
      </Text>
      {errorText}
      {send}
    </>
  );
}

function LeaveCard({ leave, row = false }: { leave: TeacherLeave; row?: boolean }) {
  const { t } = useTranslation();
  const toast = useToast();
  const withdraw = useWithdrawTeacherLeave();
  const error = useSaveError(withdraw.error);
  const [confirming, setConfirming] = useState(false);

  return (
    <Card
      padded={!row}
      className={cn('gap-1', row && 'rounded-none border-0 border-t border-default px-4 py-3')}
    >
      <View className="flex-row items-center justify-between gap-2">
        <Text variant="bodyStrong" className="min-w-0 flex-1 font-bold">
          {formatDateRange(leave.fromDate, leave.toDate)}
        </Text>
        <LeaveStatusLabel status={leave.status} />
      </View>
      <Text variant="small" tone="muted">
        {leave.reason}
      </Text>
      {leave.status === 'pending' ? (
        <Text variant="small" tone="muted">
          {t('teacherLeave.waiting')}
        </Text>
      ) : null}
      {leave.decisionNote ? (
        <Text variant="small" tone="secondary">
          {t('teacherLeave.note', { note: leave.decisionNote })}
        </Text>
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
          <View className="mt-2 flex-row">
            <Button
              label={t('myLeave.withdraw')}
              variant="secondary"
              size="sm"
              onPress={() => setConfirming(true)}
            />
          </View>
        )
      ) : null}
    </Card>
  );
}
