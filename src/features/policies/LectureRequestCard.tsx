import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarClock, XCircle } from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { FormDateField, FormTextField, useSaveError } from '@/components/formFields';
import { Button, Card, StatusLabel, Text, useToast } from '@/components/ui';
import { moveSchema, type MoveForm, type MoveValues } from '@/features/timetable/schema';
import { formatIstSlot, istClock, istDate, istInstant, todayIst } from '@/lib/dates';
import type { Lecture } from '@/services/timetableApi';

import { useLectureRequests, useRequestLectureChange, useWithdrawLectureChange } from './queries';

type Mode = 'idle' | 'cancel' | 'move';

/**
 * Policy "Teachers cancel or move their own lecture: needs approval". The
 * teacher asks the office to cancel or move the lecture; the request shows
 * here until the office decides, and can be withdrawn meanwhile.
 */
export function LectureRequestCard({ lecture }: { lecture: Lecture }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [mode, setMode] = useState<Mode>('idle');
  const mine = useLectureRequests(undefined, 'all');
  const withdraw = useWithdrawLectureChange();
  const withdrawError = useSaveError(withdraw.error);
  const open = (mine.data ?? []).find(
    (request) => request.lectureId === lecture.id && request.status === 'pending',
  );

  if (open) {
    return (
      <Card className="w-full max-w-reading gap-2">
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Text variant="bodyStrong">{t('policies.requests.mine')}</Text>
          <StatusLabel status="pending" label={t('policies.requests.status.pending')} />
        </View>
        <Text variant="small" tone="secondary">
          {open.kind === 'cancel'
            ? t('policies.requests.askCancel')
            : `${t('policies.requests.askMove')}: ${open.newStartsAt ? formatIstSlot(open.newStartsAt, open.newEndsAt) : ''}`}
        </Text>
        <Text variant="small">{t('policies.requests.reason', { reason: open.reason })}</Text>
        {withdrawError ? (
          <Text tone="error" accessibilityRole="alert">
            {withdrawError}
          </Text>
        ) : null}
        <Button
          label={t('policies.requests.withdraw')}
          variant="outline"
          loading={withdraw.isPending}
          onPress={() =>
            withdraw.mutate(open.id, {
              onSuccess: () => toast.show(t('policies.requests.withdrawn')),
            })
          }
          align="start"
        />
      </Card>
    );
  }

  if (mode !== 'idle') {
    return <RequestForm lecture={lecture} kind={mode} onClose={() => setMode('idle')} />;
  }

  return (
    <Card className="w-full max-w-reading gap-3">
      <Text variant="bodyStrong">{t('policies.requests.askTitle')}</Text>
      <View className="flex-row flex-wrap gap-2">
        <Button
          label={t('policies.requests.askMove')}
          icon={CalendarClock}
          variant="secondary"
          onPress={() => setMode('move')}
        />
        <Button
          label={t('policies.requests.askCancel')}
          icon={XCircle}
          variant="danger"
          onPress={() => setMode('cancel')}
        />
      </View>
    </Card>
  );
}

function RequestForm({
  lecture,
  kind,
  onClose,
}: {
  lecture: Lecture;
  kind: 'cancel' | 'move';
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const request = useRequestLectureChange();
  const error = useSaveError(request.error);
  const [reasonError, setReasonError] = useState<string | undefined>();
  const { control, handleSubmit } = useForm<MoveForm, unknown, MoveValues>({
    resolver: zodResolver(moveSchema),
    defaultValues: {
      date: istDate(lecture.startsAt),
      startsAt: istClock(lecture.startsAt),
      endsAt: istClock(lecture.endsAt),
      roomId: lecture.roomId ?? '',
      reason: '',
    },
  });

  const onSubmit = handleSubmit((values) => {
    if (values.reason.trim().length < 3) {
      setReasonError(t('errors.validation'));
      return;
    }
    setReasonError(undefined);
    request.mutate(
      {
        lectureId: lecture.id,
        kind,
        reason: values.reason.trim(),
        ...(kind === 'move'
          ? {
              startsAt: istInstant(values.date, values.startsAt),
              endsAt: istInstant(values.date, values.endsAt),
              roomId: values.roomId || null,
            }
          : {}),
      },
      {
        onSuccess: () => {
          toast.show(t('policies.requests.sent'));
          onClose();
        },
      },
    );
  });

  return (
    <Card className="w-full max-w-reading gap-4">
      <Text variant="bodyStrong">
        {kind === 'cancel' ? t('policies.requests.askCancel') : t('policies.requests.askMove')}
      </Text>
      {kind === 'move' ? (
        <>
          <FormDateField
            control={control}
            name="date"
            label={t('policies.requests.newDate')}
            min={todayIst()}
          />
          <View className="flex-row gap-3">
            <View className="flex-1">
              <FormTextField
                control={control}
                name="startsAt"
                label={t('policies.requests.newStart')}
              />
            </View>
            <View className="flex-1">
              <FormTextField
                control={control}
                name="endsAt"
                label={t('policies.requests.newEnd')}
              />
            </View>
          </View>
        </>
      ) : null}
      <FormTextField
        control={control}
        name="reason"
        label={t('policies.requests.askReason')}
        multiline
      />
      {reasonError ? (
        <Text tone="error" accessibilityRole="alert">
          {reasonError}
        </Text>
      ) : null}
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <Button
          label={t('policies.requests.send')}
          loading={request.isPending}
          onPress={() => void onSubmit()}
        />
        <Button label={t('common.cancel')} variant="outline" onPress={onClose} />
      </View>
    </Card>
  );
}
