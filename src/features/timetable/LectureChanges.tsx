import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarClock, RotateCcw, X, XCircle } from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { FormDateField, FormSelect, FormTextField, useSaveError } from '@/components/formFields';
import { Button, Card, ListItem, Text, useToast } from '@/components/ui';
import { useRooms } from '@/features/setup/queries';
import { formatDayShort, istClock, istDate, istInstant, todayIst } from '@/lib/dates';
import type { Lecture } from '@/services/timetableApi';

import {
  useBranchOfBatch,
  useCancelLecture,
  useRescheduleLecture,
  useRestoreLecture,
} from './queries';
import {
  cancelSchema,
  moveSchema,
  type CancelForm,
  type MoveForm,
  type MoveValues,
} from './schema';

type Mode = 'idle' | 'cancel' | 'move';

/**
 * Cancel, move or restore one upcoming lecture. The database tells the
 * batch (Unit 15). `allowMove` is off in the Admin editor, whose own
 * fields already move a lecture.
 */
export function LectureChanges({
  lecture,
  allowMove,
  onDone,
  asRow = false,
  compact = false,
}: {
  lecture: Lecture;
  allowMove: boolean;
  onDone?: () => void;
  /**
   * The office lecture editor (canvas A-LectureEdit): a "Cancel one
   * lecture" row in a flat card instead of the titled card.
   */
  asRow?: boolean;
  /** Two outline buttons side by side, no card (canvas T-Lecture). */
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const [mode, setMode] = useState<Mode>('idle');
  const restore = useRestoreLecture();
  const restoreError = useSaveError(restore.error);
  const day = formatDayShort(istDate(lecture.startsAt));

  const finish = (message: string) => {
    toast.show(message, 'success');
    setMode('idle');
    onDone?.();
  };

  if (mode === 'cancel') {
    return (
      <CancelCard
        lecture={lecture}
        day={day}
        onClose={() => setMode('idle')}
        onDone={() => finish(t('timetable.change.cancelled'))}
      />
    );
  }
  if (mode === 'move') {
    return (
      <MoveCard
        lecture={lecture}
        day={day}
        onClose={() => setMode('idle')}
        onDone={() => finish(t('timetable.change.moved'))}
      />
    );
  }

  if (asRow && lecture.status !== 'cancelled') {
    return (
      <Card padded={false}>
        <ListItem
          icon={XCircle}
          iconTone="a"
          title={t('timetable.change.cancelOne')}
          accessibilityLabel={t('timetable.change.cancelOne')}
          subtitle={t('timetable.change.cancelOneHint')}
          onPress={() => setMode('cancel')}
        />
      </Card>
    );
  }
  if (compact && lecture.status !== 'cancelled') {
    return (
      <View className="flex-row gap-3">
        <Button
          label={t('timetable.change.cancel')}
          icon={X}
          variant="outline"
          className="flex-1"
          onPress={() => setMode('cancel')}
        />
        {allowMove ? (
          <Button
            label={t('timetable.change.reschedule')}
            icon={CalendarClock}
            variant="outline"
            className="flex-1"
            onPress={() => setMode('move')}
          />
        ) : null}
      </View>
    );
  }

  return (
    <Card className="w-full max-w-reading gap-3">
      <View className="gap-1">
        <Text variant="bodyStrong">{t('timetable.change.title')}</Text>
        <Text tone="secondary">
          {lecture.status === 'cancelled'
            ? t('timetable.change.restoreHint')
            : t('timetable.change.intro')}
        </Text>
      </View>
      {restoreError ? (
        <Text tone="error" accessibilityRole="alert">
          {restoreError}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        {lecture.status === 'cancelled' ? (
          <Button
            label={t('timetable.change.restore')}
            icon={RotateCcw}
            loading={restore.isPending}
            onPress={() =>
              restore.mutate(lecture.id, {
                onSuccess: () => finish(t('timetable.change.restored')),
              })
            }
          />
        ) : (
          <>
            {allowMove ? (
              <Button
                label={t('timetable.change.move')}
                icon={CalendarClock}
                variant="secondary"
                onPress={() => setMode('move')}
              />
            ) : null}
            <Button
              label={t('timetable.change.cancel')}
              icon={XCircle}
              variant="danger"
              onPress={() => setMode('cancel')}
            />
          </>
        )}
      </View>
    </Card>
  );
}

function CancelCard({
  lecture,
  day,
  onClose,
  onDone,
}: {
  lecture: Lecture;
  day: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const cancel = useCancelLecture();
  const error = useSaveError(cancel.error);
  const { control, handleSubmit } = useForm<CancelForm>({
    resolver: zodResolver(cancelSchema),
    defaultValues: { reason: '' },
  });
  const onSubmit = handleSubmit((values) =>
    cancel.mutate({ id: lecture.id, reason: values.reason }, { onSuccess: onDone }),
  );

  return (
    <Card className="w-full max-w-reading gap-4">
      <Text variant="bodyStrong">{t('timetable.change.cancelTitle', { day })}</Text>
      <FormTextField
        control={control}
        name="reason"
        label={t('timetable.change.reason')}
        hint={t('timetable.change.reasonHint')}
        maxLength={300}
      />
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <Button
          label={t('timetable.change.cancelConfirm')}
          variant="danger"
          loading={cancel.isPending}
          onPress={() => void onSubmit()}
        />
        <Button
          label={t('timetable.change.keep')}
          variant="ghost"
          disabled={cancel.isPending}
          onPress={onClose}
        />
      </View>
    </Card>
  );
}

function MoveCard({
  lecture,
  day,
  onClose,
  onDone,
}: {
  lecture: Lecture;
  day: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const branch = useBranchOfBatch(lecture.batchId);
  const rooms = useRooms(branch.data ?? null);
  const move = useRescheduleLecture();
  const error = useSaveError(move.error);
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
  const roomOptions = [
    { value: '', label: t('timetable.edit.noRoom') },
    ...(rooms.data ?? [])
      .filter((room) => room.isActive || room.id === lecture.roomId)
      .map((room) => ({
        value: room.id,
        label: t('timetable.edit.roomSeats', { name: room.name, count: room.capacity }),
      })),
  ];
  const onSubmit = handleSubmit((values) =>
    move.mutate(
      {
        id: lecture.id,
        input: {
          startsAt: istInstant(values.date, values.startsAt),
          endsAt: istInstant(values.date, values.endsAt),
          roomId: values.roomId || null,
          reason: values.reason,
        },
      },
      { onSuccess: onDone },
    ),
  );

  return (
    <Card className="w-full max-w-reading gap-4">
      <Text variant="bodyStrong">{t('timetable.change.moveTitle', { day })}</Text>
      <QueryView
        pending={branch.isPending || rooms.isPending}
        error={branch.isError || rooms.isError}
        onRetry={() => {
          void branch.refetch();
          void rooms.refetch();
        }}
      >
        <View className="gap-4">
          <FormDateField
            control={control}
            name="date"
            label={t('timetable.edit.date')}
            min={todayIst()}
          />
          <View className="flex-row flex-wrap gap-3">
            <View className="min-w-0 flex-1">
              <FormTextField
                control={control}
                name="startsAt"
                label={t('timetable.edit.startsAt')}
                hint={t('timetable.edit.timeHint')}
                keyboardType="numbers-and-punctuation"
                maxLength={5}
              />
            </View>
            <View className="min-w-0 flex-1">
              <FormTextField
                control={control}
                name="endsAt"
                label={t('timetable.edit.endsAt')}
                keyboardType="numbers-and-punctuation"
                maxLength={5}
              />
            </View>
          </View>
          <FormSelect
            control={control}
            name="roomId"
            label={t('timetable.edit.room')}
            options={roomOptions}
          />
          <FormTextField
            control={control}
            name="reason"
            label={t('timetable.change.moveReason')}
            maxLength={300}
          />
        </View>
      </QueryView>
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <Button
          label={t('timetable.change.moveSave')}
          loading={move.isPending}
          onPress={() => void onSubmit()}
        />
        <Button
          label={t('setup.cancel')}
          variant="ghost"
          disabled={move.isPending}
          onPress={onClose}
        />
      </View>
    </Card>
  );
}
