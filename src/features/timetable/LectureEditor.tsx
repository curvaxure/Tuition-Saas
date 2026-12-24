import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ChoiceChips, EditorCard, QueryView } from '@/components/editor';
import {
  FormCheckbox,
  FormDateField,
  FormSelect,
  FormTextField,
  useSaveError,
} from '@/components/formFields';
import { Banner, Button, Text, useToast } from '@/components/ui';
import { useBatchHeadcounts, useTeachers } from '@/features/accounts/queries';
import { useRooms, useSubjects } from '@/features/setup/queries';
import {
  formatDate,
  formatDayShort,
  formatIstTime,
  isoWeekday,
  istClock,
  istDate,
  istInstant,
  todayIst,
  weekdayName,
} from '@/lib/dates';
import type { AcademicYear } from '@/services/api';
import type { Batch } from '@/services/setupApi';
import * as timetableApi from '@/services/timetableApi';
import type { Clash, Lecture, Series } from '@/services/timetableApi';

import { LectureChanges } from './LectureChanges';
import { useAssignments, useEndSeries, useSaveLecture, useSaveSeries, useSeries } from './queries';
import { lectureSchema, type LectureForm, type LectureValues } from './schema';

export type EditorTarget = { kind: 'new'; date: string } | { kind: 'lecture'; lecture: Lecture };

type Scope = 'series' | 'one';

/**
 * Add a lecture (weekly or one-off) or change one: only this lecture, or
 * its weekly lecture. Clashes are checked before saving and block it;
 * a room too small for the batch is only a warning.
 */
export function LectureEditor({
  batch,
  year,
  target,
  onDone,
}: {
  batch: Batch;
  year: AcademicYear;
  target: EditorTarget;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const lecture = target.kind === 'lecture' ? target.lecture : null;
  const [scope, setScope] = useState<Scope>(
    lecture?.seriesId && !lecture.isCustom ? 'series' : 'one',
  );
  const series = useSeries(lecture?.seriesId && scope === 'series' ? lecture.seriesId : null);
  // When the editor opened; a lecture that has started cannot be cancelled.
  const [openedAt] = useState(() => Date.now());

  return (
    <View className="w-full max-w-reading gap-3">
      {lecture?.seriesId ? (
        <ChoiceChips
          label={t('timetable.edit.scopeLabel')}
          options={[
            { value: 'series' as const, label: t('timetable.edit.everyWeek') },
            { value: 'one' as const, label: t('timetable.edit.onlyThis') },
          ]}
          value={scope}
          onChange={setScope}
        />
      ) : null}
      {scope === 'series' && lecture ? (
        <QueryView
          pending={series.isPending}
          error={series.isError}
          onRetry={() => void series.refetch()}
        >
          {series.data ? (
            <LectureFields
              key="series"
              batch={batch}
              year={year}
              lecture={lecture}
              series={series.data}
              onDone={onDone}
            />
          ) : null}
        </QueryView>
      ) : (
        <LectureFields
          key="one"
          batch={batch}
          year={year}
          lecture={lecture}
          series={null}
          newDate={target.kind === 'new' ? target.date : undefined}
          onDone={onDone}
        />
      )}
      {scope === 'one' && lecture && new Date(lecture.startsAt).getTime() > openedAt ? (
        <LectureChanges lecture={lecture} allowMove={false} onDone={onDone} />
      ) : null}
    </View>
  );
}

function defaults(
  year: AcademicYear,
  lecture: Lecture | null,
  series: Series | null,
  newDate: string | undefined,
): LectureForm {
  const today = todayIst();
  const firstDay = today > year.startsOn && today <= year.endsOn ? today : year.startsOn;
  if (series) {
    return {
      subjectId: series.subjectId,
      teacherId: series.teacherId,
      roomId: series.roomId ?? '',
      weekly: true,
      weekday: String(series.weekday),
      date: '',
      startsAt: series.startsAt,
      endsAt: series.endsAt,
      meetLink: series.meetLink ?? '',
      startsOn: series.startsOn,
      untilYearEnd: series.endsOn === year.endsOn,
      endsOn: series.endsOn === year.endsOn ? '' : series.endsOn,
    };
  }
  if (lecture) {
    return {
      subjectId: lecture.subjectId,
      teacherId: lecture.teacherId,
      roomId: lecture.roomId ?? '',
      weekly: false,
      weekday: '',
      date: istDate(lecture.startsAt),
      startsAt: istClock(lecture.startsAt),
      endsAt: istClock(lecture.endsAt),
      meetLink: lecture.meetLink ?? '',
      startsOn: '',
      untilYearEnd: true,
      endsOn: '',
    };
  }
  const date = newDate ?? firstDay;
  return {
    subjectId: '',
    teacherId: '',
    roomId: '',
    weekly: true,
    weekday: String(isoWeekday(date)),
    date,
    startsAt: '',
    endsAt: '',
    meetLink: '',
    startsOn: date < firstDay ? firstDay : date,
    untilYearEnd: true,
    endsOn: '',
  };
}

function LectureFields({
  batch,
  year,
  lecture,
  series,
  newDate,
  onDone,
}: {
  batch: Batch;
  year: AcademicYear;
  lecture: Lecture | null;
  series: Series | null;
  newDate?: string;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const subjects = useSubjects([batch.branchId]);
  const teachers = useTeachers(batch.branchId);
  const rooms = useRooms(batch.branchId);
  const assignments = useAssignments(batch.id);
  const headcounts = useBatchHeadcounts(batch.branchId);
  const saveSeries = useSaveSeries();
  const saveLecture = useSaveLecture();
  const endSeries = useEndSeries();
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<unknown>(null);
  const [clashes, setClashes] = useState<Clash[]>([]);
  const [confirmStop, setConfirmStop] = useState(false);

  const { control, handleSubmit } = useForm<LectureForm, unknown, LectureValues>({
    resolver: zodResolver(lectureSchema),
    defaultValues: defaults(year, lecture, series, newDate),
  });
  const [subjectId, roomId, weekly, untilYearEnd] = useWatch({
    control,
    name: ['subjectId', 'roomId', 'weekly', 'untilYearEnd'],
  });
  const saveError = useSaveError(
    checkError ?? saveSeries.error ?? saveLecture.error ?? endSeries.error,
  );
  const saving = checking || saveSeries.isPending || saveLecture.isPending;

  const today = todayIst();
  const subjectOptions = (subjects.data ?? [])
    .filter((subject) => batch.subjectIds.includes(subject.id))
    .map((subject) => ({ value: subject.id, label: subject.name }));
  const assignedIds = new Set(
    (assignments.data ?? [])
      .filter((row) => row.subjectId === subjectId && (row.endsOn ?? year.endsOn) >= today)
      .map((row) => row.teacherId),
  );
  if (lecture) assignedIds.add(lecture.teacherId);
  const teacherOptions = (teachers.data ?? [])
    .filter((teacher) => assignedIds.has(teacher.id))
    .map((teacher) => ({ value: teacher.id, label: teacher.fullName }));
  const activeRooms = (rooms.data ?? []).filter(
    (room) => room.isActive || room.id === lecture?.roomId,
  );
  const roomOptions = [
    { value: '', label: t('timetable.edit.noRoom') },
    ...activeRooms.map((room) => ({
      value: room.id,
      label: t('timetable.edit.roomSeats', { name: room.name, count: room.capacity }),
    })),
  ];
  const room = activeRooms.find((entry) => entry.id === roomId);
  const students = headcounts.data?.[batch.id] ?? 0;

  const describe = (clash: Clash) =>
    t(`timetable.clash.${clash.kind}`, {
      other:
        clash.batchName && clash.subjectName
          ? `${clash.batchName} ${clash.subjectName}`
          : t('timetable.clash.otherBranch'),
      when: `${formatDayShort(istDate(clash.startsAt))}, ${formatIstTime(clash.startsAt)}`,
    });

  const finish = () => {
    toast.show(t('setup.saved'), 'success');
    onDone();
  };

  const onSave = handleSubmit(async (values) => {
    setCheckError(null);
    setClashes([]);
    setChecking(true);
    try {
      if (values.weekly) {
        const input: timetableApi.SeriesInput = {
          batchId: batch.id,
          subjectId: values.subjectId,
          teacherId: values.teacherId,
          roomId: values.roomId || null,
          weekday: Number(values.weekday),
          startsAt: values.startsAt,
          endsAt: values.endsAt,
          meetLink: values.meetLink,
          startsOn: values.startsOn,
          endsOn: values.untilYearEnd ? null : values.endsOn,
        };
        const found = await timetableApi.seriesClashes(series?.id ?? null, input);
        setChecking(false);
        if (found.length > 0) return setClashes(found);
        saveSeries.mutate({ id: series?.id ?? null, input }, { onSuccess: finish });
      } else {
        const input: timetableApi.LectureInput = {
          batchId: batch.id,
          subjectId: values.subjectId,
          teacherId: values.teacherId,
          roomId: values.roomId || null,
          startsAt: istInstant(values.date, values.startsAt),
          endsAt: istInstant(values.date, values.endsAt),
          meetLink: values.meetLink,
        };
        const found = await timetableApi.lectureClashes(input, lecture?.id ?? null);
        setChecking(false);
        if (found.length > 0) return setClashes(found);
        saveLecture.mutate({ id: lecture?.id ?? null, input }, { onSuccess: finish });
      }
    } catch (error) {
      setChecking(false);
      setCheckError(error);
    }
  });

  const title = series
    ? t('timetable.edit.seriesTitle')
    : lecture
      ? t('timetable.edit.oneTitle', { day: formatDayShort(istDate(lecture.startsAt)) })
      : t('timetable.edit.addTitle');

  return (
    <EditorCard
      title={title}
      onSave={() => void onSave()}
      onCancel={onDone}
      saving={saving}
      errorMessage={saveError}
    >
      <QueryView
        pending={
          subjects.isPending || teachers.isPending || rooms.isPending || assignments.isPending
        }
        error={subjects.isError || teachers.isError || rooms.isError || assignments.isError}
        onRetry={() => {
          void subjects.refetch();
          void teachers.refetch();
          void rooms.refetch();
          void assignments.refetch();
        }}
      >
        <View className="gap-4">
          <FormSelect
            control={control}
            name="subjectId"
            label={t('timetable.edit.subject')}
            options={subjectOptions}
          />
          {subjectId && teacherOptions.length === 0 ? (
            <Banner tone="info" message={t('timetable.edit.noTeacher')} />
          ) : (
            <FormSelect
              control={control}
              name="teacherId"
              label={t('timetable.edit.teacher')}
              options={teacherOptions}
            />
          )}
          <FormSelect
            control={control}
            name="roomId"
            label={t('timetable.edit.room')}
            options={roomOptions}
          />
          {room && students > room.capacity ? (
            <Banner
              tone="warning"
              message={t('timetable.edit.capacity', {
                room: room.name,
                seats: room.capacity,
                count: students,
              })}
            />
          ) : null}
          {!lecture ? (
            <FormCheckbox control={control} name="weekly" label={t('timetable.edit.weekly')} />
          ) : null}
          {weekly ? (
            <FormSelect
              control={control}
              name="weekday"
              label={t('timetable.edit.weekday')}
              options={[1, 2, 3, 4, 5, 6, 7].map((day) => ({
                value: String(day),
                label: weekdayName(day),
              }))}
            />
          ) : (
            <FormDateField
              control={control}
              name="date"
              label={t('timetable.edit.date')}
              min={year.startsOn}
              max={year.endsOn}
            />
          )}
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
          <FormTextField
            control={control}
            name="meetLink"
            label={t('timetable.edit.meetLink')}
            hint={t('timetable.edit.meetLinkHint')}
            autoCapitalize="none"
            keyboardType="url"
          />
          {weekly ? (
            <>
              <View className="flex-row flex-wrap gap-3">
                <FormDateField
                  control={control}
                  name="startsOn"
                  label={t('timetable.edit.startsOn')}
                  min={year.startsOn}
                  max={year.endsOn}
                />
                {untilYearEnd ? null : (
                  <FormDateField
                    control={control}
                    name="endsOn"
                    label={t('timetable.edit.endsOn')}
                    min={year.startsOn}
                    max={year.endsOn}
                  />
                )}
              </View>
              <FormCheckbox
                control={control}
                name="untilYearEnd"
                label={t('timetable.assign.untilYearEnd', { date: formatDate(year.endsOn) })}
              />
              {series ? <Text tone="secondary">{t('timetable.edit.seriesNote')}</Text> : null}
            </>
          ) : null}
          {clashes.length > 0 ? (
            <View accessibilityRole="alert" className="gap-1">
              <Text tone="error" variant="bodyStrong">
                {t('timetable.clash.title')}
              </Text>
              {clashes.slice(0, 3).map((clash, i) => (
                <Text key={`${clash.kind}-${clash.startsAt}-${i}`} tone="error">
                  {describe(clash)}
                </Text>
              ))}
              {clashes.length > 3 ? (
                <Text tone="error">{t('timetable.clash.more', { count: clashes.length - 3 })}</Text>
              ) : null}
            </View>
          ) : null}
          {series ? (
            <Button
              label={confirmStop ? t('timetable.edit.stopConfirm') : t('timetable.edit.stop')}
              variant="danger"
              loading={endSeries.isPending}
              disabled={saving}
              onPress={() => {
                if (!confirmStop) return setConfirmStop(true);
                endSeries.mutate(
                  { id: series.id, lastDay: null },
                  {
                    onSuccess: () => {
                      toast.show(t('timetable.edit.stopped'), 'success');
                      onDone();
                    },
                  },
                );
              }}
            />
          ) : null}
        </View>
      </QueryView>
    </EditorCard>
  );
}
