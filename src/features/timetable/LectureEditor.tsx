import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Trash2, X } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Controller, useForm, useWatch, type Control } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import {
  FormCheckbox,
  FormDateField,
  FormSelect,
  FormTextField,
  useSaveError,
} from '@/components/formFields';
import {
  Banner,
  Button,
  Card,
  Heading,
  IconButton,
  ListItem,
  RadioGroup,
  Segmented,
  Text,
  useToast,
} from '@/components/ui';
import { useBatchHeadcounts, useTeachers } from '@/features/accounts/queries';
import { SubjectSquare } from '@/features/office';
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
import { useBreakpoint } from '@/lib/useBreakpoint';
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
 * a room too small for the batch is only a warning. Shown in place above
 * the week (canvas A-LectureEdit, and the W-A-LectureEdit dialog): the
 * title with a close button, the lecture, "Change" (every week or only
 * this one), the fields, "Cancel one lecture" and "Remove from
 * timetable", then Save lecture.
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
  const day = lecture ? istDate(lecture.startsAt) : target.kind === 'new' ? target.date : '';
  const cancelRow =
    scope === 'one' && lecture && new Date(lecture.startsAt).getTime() > openedAt ? (
      <LectureChanges lecture={lecture} allowMove={false} onDone={onDone} asRow />
    ) : null;

  return (
    <Card className="w-full gap-3.5 tablet:max-w-panel">
      <View className="flex-row items-center gap-2">
        <View className="min-w-0 flex-1 gap-0.5">
          <Heading variant="heading">
            {lecture ? t('timetable.edit.editTitle') : t('timetable.edit.addTitle')}
          </Heading>
          <Text variant="small" tone="muted">
            {`${batch.name} · ${weekdayName(isoWeekday(day))}`}
          </Text>
        </View>
        <IconButton icon={X} accessibilityLabel={t('setup.cancel')} onPress={onDone} />
      </View>
      {lecture ? <LectureSummary lecture={lecture} /> : null}
      {lecture?.seriesId ? (
        <View className="gap-1.5">
          <Text variant="label" tone="secondary">
            {t('timetable.edit.scopeLabel')}
          </Text>
          <Segmented<Scope>
            label={t('timetable.edit.scopeLabel')}
            options={[
              { value: 'series', label: t('timetable.edit.everyWeek') },
              { value: 'one', label: t('timetable.edit.onlyThis') },
            ]}
            value={scope}
            onChange={setScope}
          />
        </View>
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
          after={cancelRow}
        />
      )}
    </Card>
  );
}

/** Canvas: the lecture's subject square, subject and times, and who and where. */
function LectureSummary({ lecture }: { lecture: Lecture }) {
  const { t } = useTranslation();
  return (
    <View className="flex-row items-center gap-3 rounded-xl bg-subtle p-3">
      <SubjectSquare name={lecture.subjectName} />
      <View className="min-w-0 flex-1">
        <Text variant="bodyStrong" numberOfLines={1}>
          {t('timetable.edit.summary', {
            subject: lecture.subjectName,
            from: formatIstTime(lecture.startsAt),
            to: formatIstTime(lecture.endsAt),
          })}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {[
            lecture.teacherName,
            lecture.roomName ?? t('timetable.online'),
            lecture.seriesId ? t('timetable.week.weekly') : t('timetable.week.once'),
          ].join(' · ')}
        </Text>
      </View>
    </View>
  );
}

/** Canvas field with one .fchip choice (teacher, room). */
function FormChoiceChips({
  control,
  name,
  label,
  options,
}: {
  control: Control<LectureForm, unknown, LectureValues>;
  name: 'teacherId' | 'roomId';
  label: string;
  options: readonly { value: string; label: string }[];
}) {
  const { t } = useTranslation();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <RadioGroup
          variant="chips"
          label={label}
          options={options}
          value={field.value}
          onChange={field.onChange}
          error={fieldState.error?.message ? t(fieldState.error.message as never) : undefined}
        />
      )}
    />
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
  after,
}: {
  batch: Batch;
  year: AcademicYear;
  lecture: Lecture | null;
  series: Series | null;
  newDate?: string;
  onDone: () => void;
  /** Rows under the fields, above the buttons (Cancel one lecture). */
  after?: ReactNode;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const wide = useBreakpoint() !== 'phone';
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

  const teacherField =
    subjectId && teacherOptions.length === 0 ? (
      <Banner tone="info" message={t('timetable.edit.noTeacher')} />
    ) : (
      <FormChoiceChips
        control={control}
        name="teacherId"
        label={t('timetable.edit.teacher')}
        options={teacherOptions}
      />
    );

  return (
    <QueryView
      pending={subjects.isPending || teachers.isPending || rooms.isPending || assignments.isPending}
      error={subjects.isError || teachers.isError || rooms.isError || assignments.isError}
      onRetry={() => {
        void subjects.refetch();
        void teachers.refetch();
        void rooms.refetch();
        void assignments.refetch();
      }}
    >
      <View className="gap-3.5">
        <FormSelect
          control={control}
          name="subjectId"
          label={t('timetable.edit.subject')}
          options={subjectOptions}
        />
        <View className="gap-3.5 tablet:flex-row">
          <View className="min-w-0 tablet:flex-1">{teacherField}</View>
          <View className="min-w-0 tablet:flex-1">
            <FormChoiceChips
              control={control}
              name="roomId"
              label={t('timetable.edit.room')}
              options={roomOptions}
            />
          </View>
        </View>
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
        <View className="flex-row gap-3">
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
            <View className="flex-row gap-3">
              <View className="min-w-0 flex-1">
                <FormDateField
                  control={control}
                  name="startsOn"
                  label={t('timetable.edit.startsOn')}
                  min={year.startsOn}
                  max={year.endsOn}
                />
              </View>
              {untilYearEnd ? null : (
                <View className="min-w-0 flex-1">
                  <FormDateField
                    control={control}
                    name="endsOn"
                    label={t('timetable.edit.endsOn')}
                    min={year.startsOn}
                    max={year.endsOn}
                  />
                </View>
              )}
            </View>
            <FormCheckbox
              control={control}
              name="untilYearEnd"
              label={t('timetable.assign.untilYearEnd', { date: formatDate(year.endsOn) })}
            />
            {series ? (
              <Card tone="accentSoft" className="p-3">
                <Text variant="small" tone="secondary">
                  {t('timetable.edit.seriesNote')}
                </Text>
              </Card>
            ) : null}
          </>
        ) : null}
        {clashes.length > 0 ? (
          <Card tone="error" accessibilityRole="alert" className="gap-1 p-3">
            <Text tone="error" variant="bodyStrong">
              {t('timetable.clash.title')}
            </Text>
            {clashes.slice(0, 3).map((clash, i) => (
              <Text key={`${clash.kind}-${clash.startsAt}-${i}`} variant="small" tone="secondary">
                {describe(clash)}
              </Text>
            ))}
            {clashes.length > 3 ? (
              <Text variant="small" tone="secondary">
                {t('timetable.clash.more', { count: clashes.length - 3 })}
              </Text>
            ) : null}
          </Card>
        ) : null}
        {series ? (
          confirmStop ? (
            <Card tone="error" className="gap-3 p-3.5">
              <Text variant="bodyStrong">
                {t('timetable.edit.removeTitle', {
                  subject: lecture?.subjectName ?? '',
                  day: weekdayName(series.weekday),
                })}
              </Text>
              <Text variant="small" tone="secondary">
                {t('timetable.edit.removeBody')}
              </Text>
              <View className="flex-row justify-end gap-2.5">
                <Button
                  label={t('timetable.change.keep')}
                  variant="outline"
                  disabled={endSeries.isPending}
                  onPress={() => setConfirmStop(false)}
                />
                <Button
                  label={t('timetable.edit.remove')}
                  variant="destructive"
                  loading={endSeries.isPending}
                  onPress={() =>
                    endSeries.mutate(
                      { id: series.id, lastDay: null },
                      {
                        onSuccess: () => {
                          toast.show(t('timetable.edit.stopped'), 'success');
                          onDone();
                        },
                      },
                    )
                  }
                />
              </View>
            </Card>
          ) : (
            <Card padded={false}>
              <ListItem
                icon={Trash2}
                iconTone="r"
                title={t('timetable.edit.stop')}
                subtitle={t('timetable.edit.stopHint')}
                disabled={saving}
                onPress={() => setConfirmStop(true)}
              />
            </Card>
          )
        ) : null}
        {after}
        {saveError ? (
          <Text tone="error" accessibilityRole="alert" accessibilityLiveRegion="polite">
            {saveError}
          </Text>
        ) : null}
        <View className="flex-row justify-end gap-2.5">
          <Button label={t('setup.cancel')} variant="outline" disabled={saving} onPress={onDone} />
          <Button
            label={t('timetable.edit.save')}
            icon={Check}
            loading={saving}
            className={wide ? undefined : 'flex-1'}
            onPress={() => void onSave()}
          />
        </View>
      </View>
    </QueryView>
  );
}
