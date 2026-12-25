import { router, useLocalSearchParams } from 'expo-router';
import { Check, ChevronLeft } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import {
  Avatar,
  Banner,
  Button,
  Card,
  Heading,
  ListItem,
  SearchField,
  StatusLabel,
  Text,
  useToast,
} from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { OfficePage } from '@/features/office';
import { useLecture } from '@/features/timetable/queries';
import { cn } from '@/lib/cn';
import { formatDayShort, formatIstTime, istDate } from '@/lib/dates';
import type { MarkStatus, SheetRow } from '@/services/attendanceApi';
import type { Lecture } from '@/services/timetableApi';

import { useSaveSheet, useSheet } from './queries';
import { markStyle } from './status';

const MARKS: readonly MarkStatus[] = ['present', 'absent', 'late'];

/**
 * Office staff: one lecture's attendance (canvas A-ClassAttendance while
 * it can be marked, A-LectureAttendance when read only): the counts, then
 * each student with P / A / Late (or "On leave", locked), All present and
 * Save. Read only (no Academics switch, cancelled, a holiday or not
 * started): tinted counts and each student's mark.
 */
export function StaffSheetScreen({ canEdit = true }: { canEdit?: boolean }) {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const lecture = useLecture(id);
  const sheet = useSheet(id);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/staff/attendance'));

  return (
    <OfficePage narrow>
      <Button
        label={t('attendance.back')}
        icon={ChevronLeft}
        variant="ghost"
        size="sm"
        onPress={goBack}
      />
      <QueryView
        pending={lecture.isPending || sheet.isPending}
        error={lecture.isError || sheet.isError}
        onRetry={() => {
          void lecture.refetch();
          void sheet.refetch();
        }}
      >
        {lecture.data && sheet.data ? (
          <Sheet lecture={lecture.data} rows={sheet.data} canEdit={canEdit} onSaved={goBack} />
        ) : null}
      </QueryView>
    </OfficePage>
  );
}

function Sheet({
  lecture,
  rows,
  canEdit,
  onSaved,
}: {
  lecture: Lecture;
  rows: SheetRow[];
  canEdit: boolean;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const { state } = useSession();
  const userId = state.status === 'signedIn' ? state.user.userId : '';
  const save = useSaveSheet(userId, false);
  const saveError = useSaveError(save.error);
  const markable = rows.filter((row) => !row.onLeave && row.status !== 'on_leave');
  const onLeave = rows.length - markable.length;
  const [marks, setMarks] = useState<Record<string, MarkStatus>>(() =>
    Object.fromEntries(
      markable.map((row) => [row.studentId, (row.status as MarkStatus | null) ?? 'present']),
    ),
  );
  const [search, setSearch] = useState('');
  const [openedAt] = useState(() => Date.now());
  const wasMarked = rows.some((row) => row.status !== null && row.status !== 'on_leave');
  const blocked = !canEdit
    ? t('attendance.readOnly')
    : lecture.status === 'cancelled'
      ? t('errors.attendanceCancelled')
      : lecture.onHoliday
        ? t('errors.attendanceHoliday')
        : Date.parse(lecture.startsAt) > openedAt
          ? t('attendance.opensAt', { time: formatIstTime(lecture.startsAt) })
          : null;
  const count = (status: MarkStatus) =>
    Object.values(marks).filter((mark) => mark === status).length;
  const needle = search.trim().toLowerCase();
  const shown = needle
    ? rows.filter(
        (row) =>
          row.fullName.toLowerCase().includes(needle) ||
          row.admissionNo.toLowerCase().includes(needle),
      )
    : rows;

  const onSave = () => {
    const pick = (status: MarkStatus) =>
      markable.filter((row) => marks[row.studentId] === status).map((row) => row.studentId);
    save.mutate(
      {
        lectureId: lecture.id,
        absent: pick('absent'),
        late: pick('late'),
        label: `${t('attendance.title', { subject: lecture.subjectName, batch: lecture.batchName })}, ${formatDayShort(istDate(lecture.startsAt))}`,
      },
      {
        onSuccess: () => {
          toast.show(t('attendance.saved'), 'success');
          onSaved();
        },
      },
    );
  };

  return (
    <>
      <View className="gap-0.5">
        <Heading variant="title">{`${lecture.batchName} · ${lecture.subjectName}`}</Heading>
        <Text variant="small" tone="muted" className="font-medium">
          {[
            `${formatDayShort(istDate(lecture.startsAt))}, ${formatIstTime(lecture.startsAt)} – ${formatIstTime(lecture.endsAt)}`,
            lecture.teacherName,
            lecture.roomName,
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </View>
      {blocked ? (
        <>
          <View className="flex-row gap-3">
            <Count tone="success" value={count('present')} label={t('status.present')} />
            <Count tone="error" value={count('absent')} label={t('status.absent')} />
            <Count tone="warning" value={count('late')} label={t('status.late')} />
          </View>
          <Banner tone="info" message={blocked} />
        </>
      ) : null}
      {rows.length === 0 ? (
        <Text tone="secondary">{t('attendance.noStudents')}</Text>
      ) : (
        <>
          <SearchField
            label={t('attendance.search')}
            value={search}
            onChangeText={setSearch}
            clearLabel={t('attendance.clearSearch')}
          />
          <Card padded={false}>
            <View className="flex-row items-center justify-between gap-2 px-3.5 pb-1.5 pt-3">
              <Text className="font-bold">{t('attendance.students')}</Text>
              {blocked ? null : (
                <Button
                  label={t('attendance.allPresent')}
                  icon={Check}
                  variant="secondary"
                  size="sm"
                  onPress={() =>
                    setMarks(Object.fromEntries(markable.map((row) => [row.studentId, 'present'])))
                  }
                />
              )}
            </View>
            <View
              accessibilityLiveRegion="polite"
              className="flex-row flex-wrap gap-1.5 px-3.5 pb-2.5"
            >
              <StatusLabel
                status="present"
                label={t('attendance.short.present', { count: count('present') })}
              />
              <StatusLabel
                status="absent"
                label={t('attendance.short.absent', { count: count('absent') })}
              />
              <StatusLabel
                status="late"
                label={t('attendance.short.late', { count: count('late') })}
              />
              {onLeave > 0 ? (
                <StatusLabel
                  status="upcoming"
                  label={t('attendance.short.leave', { count: onLeave })}
                />
              ) : null}
            </View>
            {shown.map((row) => {
              const mark = marks[row.studentId];
              return (
                <ListItem
                  key={row.studentId}
                  left={<Avatar name={row.fullName} size="sm" />}
                  title={row.fullName}
                  divider
                  accessibilityLabel={`${row.fullName}, ${t(`status.${mark ? markStyle(mark) : 'onLeave'}`)}`}
                  right={
                    !mark ? (
                      <StatusLabel status="onLeave" />
                    ) : blocked ? (
                      <StatusLabel status={markStyle(mark)} />
                    ) : (
                      <MarkPicker
                        name={row.fullName}
                        value={mark}
                        onChange={(next) => setMarks((all) => ({ ...all, [row.studentId]: next }))}
                      />
                    )
                  }
                />
              );
            })}
            {shown.length === 0 ? (
              <Text tone="secondary" className="border-t border-default p-4">
                {t('attendance.noMatch')}
              </Text>
            ) : null}
          </Card>
          {blocked ? null : (
            <>
              {saveError ? (
                <Text tone="error" accessibilityRole="alert">
                  {saveError}
                </Text>
              ) : null}
              <Button
                label={wasMarked ? t('attendance.saveChanges') : t('attendance.save')}
                size="lg"
                fullWidth
                loading={save.isPending}
                onPress={onSave}
              />
            </>
          )}
        </>
      )}
    </>
  );
}

/** Canvas A-LectureAttendance: a tinted count (12 padding, 22 bold number, caption). */
function Count({
  tone,
  value,
  label,
}: {
  tone: 'success' | 'error' | 'warning';
  value: number;
  label: string;
}) {
  return (
    <Card tone={tone} padded={false} className="min-w-0 flex-1 gap-0.5 p-3">
      <Text numeric className="font-bold text-title">
        {String(value)}
      </Text>
      <Text variant="caption" tone="muted">
        {label}
      </Text>
    </Card>
  );
}

/** Canvas P / A / Late chips (32 high, ink when picked). */
function MarkPicker({
  name,
  value,
  onChange,
}: {
  name: string;
  value: MarkStatus;
  onChange: (value: MarkStatus) => void;
}) {
  const { t } = useTranslation();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={name} className="flex-row gap-1.5">
      {MARKS.map((mark) => {
        const on = value === mark;
        return (
          <Pressable
            key={mark}
            accessibilityRole="radio"
            accessibilityLabel={t(`status.${mark}`)}
            aria-checked={on}
            hitSlop={8}
            onPress={() => onChange(mark)}
            className={cn(
              'h-8 min-w-10 items-center justify-center rounded-full border px-2.5',
              on
                ? 'border-ink bg-ink'
                : 'border-strong bg-surface hover:bg-subtle active:bg-subtle',
            )}
          >
            <Text variant="label" tone={on ? 'onInk' : 'secondary'}>
              {t(`attendance.mark.${mark}`)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
