import { router, useLocalSearchParams } from 'expo-router';
import { CheckCheck } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import {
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
import { useLecture } from '@/features/timetable/queries';
import { formatDayShort, formatIstTime, istDate } from '@/lib/dates';
import { useFeature } from '@/lib/useFeature';
import type { MarkStatus, SheetRow } from '@/services/attendanceApi';
import type { Lecture } from '@/services/timetableApi';

import { useAttendanceWindow } from '@/features/policies/useTeacherPolicies';
import { useShellHeader } from '@/features/shell/shellHeader';

import { useSaveSheet, useSheet } from './queries';
import { markStyle } from './status';

const NEXT: Record<MarkStatus, MarkStatus> = {
  present: 'absent',
  absent: 'late',
  late: 'present',
};

/**
 * The attendance sheet of one lecture: everyone starts present (or as
 * saved); tapping a row goes present → absent → late → present. Saving
 * sends the whole sheet. Students with approved leave (Unit 17) are
 * locked as "On leave"; the database stores them so whatever is sent.
 */
export function AttendanceSheetScreen({
  section,
  canEdit = true,
}: {
  section: 'teacher' | 'staff';
  /** False for staff without the Academics switch: the sheet is read-only. */
  canEdit?: boolean;
}) {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const lecture = useLecture(id);
  const sheet = useSheet(id);
  const goBack = () =>
    router.canGoBack()
      ? router.back()
      : router.replace(section === 'teacher' ? '/teacher' : '/staff/attendance');

  useShellHeader({ title: t('nav.attendance'), back: true, hideTabs: true });

  return (
    <View className="flex-1">
      <QueryView
        pending={lecture.isPending || sheet.isPending}
        error={lecture.isError || sheet.isError}
        onRetry={() => {
          void lecture.refetch();
          void sheet.refetch();
        }}
      >
        {lecture.data && sheet.data ? (
          <SheetForm
            lecture={lecture.data}
            rows={sheet.data}
            teacher={section === 'teacher'}
            canEdit={canEdit}
            onSaved={goBack}
          />
        ) : null}
      </QueryView>
    </View>
  );
}

function SheetForm({
  lecture,
  rows,
  teacher,
  canEdit,
  onSaved,
}: {
  lecture: Lecture;
  rows: SheetRow[];
  teacher: boolean;
  canEdit: boolean;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const { state } = useSession();
  const userId = state.status === 'signedIn' ? state.user.userId : '';
  const offline = useFeature('offlineAttendance') && teacher;
  const save = useSaveSheet(userId, offline);
  const saveError = useSaveError(save.error);
  // Students on leave are not in marks: they cannot be changed.
  const markable = rows.filter((row) => !row.onLeave && row.status !== 'on_leave');
  const onLeave = rows.length - markable.length;
  const [marks, setMarks] = useState<Record<string, MarkStatus>>(() =>
    Object.fromEntries(
      markable.map((row) => [row.studentId, (row.status as MarkStatus | null) ?? 'present']),
    ),
  );
  const [search, setSearch] = useState('');
  const [openedAt] = useState(() => Date.now());
  const window = useAttendanceWindow();

  const wasMarked = rows.some((row) => row.status !== null && row.status !== 'on_leave');
  const blocked = !canEdit
    ? t('attendance.readOnly')
    : lecture.status === 'cancelled'
      ? t('errors.attendanceCancelled')
      : lecture.onHoliday
        ? t('errors.attendanceHoliday')
        : Date.parse(lecture.startsAt) > openedAt
          ? t('attendance.opensAt', { time: formatIstTime(lecture.startsAt) })
          : teacher && !window.allowed
            ? window.byOffice
              ? t('attendance.byOffice')
              : t('errors.attendanceClosed')
            : teacher && Date.parse(lecture.endsAt) + window.closesAfterMs < openedAt
              ? window.hours !== null
                ? t('attendance.windowClosed', { count: window.hours })
                : t('errors.attendanceClosed')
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
        onSuccess: (result) => {
          toast.show(
            result === 'queued' ? t('attendance.savedOffline') : t('attendance.saved'),
            'success',
          );
          onSaved();
        },
      },
    );
  };

  return (
    <View className="flex-1">
      <ScrollView contentContainerClassName="w-full max-w-content self-center gap-4 p-4 tablet:p-6">
        <View className="w-full max-w-reading gap-1">
          <Heading variant="title">
            {t('attendance.title', { subject: lecture.subjectName, batch: lecture.batchName })}
          </Heading>
          <Text tone="secondary">
            {`${formatDayShort(istDate(lecture.startsAt))} · ${formatIstTime(lecture.startsAt)} – ${formatIstTime(lecture.endsAt)}`}
          </Text>
          <Text accessibilityLiveRegion="polite" variant="bodyStrong">
            {t('attendance.counts', {
              present: count('present'),
              late: count('late'),
              absent: count('absent'),
            })}
            {onLeave > 0 ? ` · ${t('attendance.onLeaveCount', { count: onLeave })}` : ''}
          </Text>
        </View>
        {blocked ? <Banner tone="info" message={blocked} /> : null}
        {rows.length === 0 ? (
          <Text tone="secondary">{t('attendance.noStudents')}</Text>
        ) : (
          <View className="w-full max-w-reading gap-3">
            <View className="flex-row flex-wrap items-end gap-3">
              <View className="min-w-0 flex-1">
                <SearchField
                  label={t('attendance.search')}
                  value={search}
                  onChangeText={setSearch}
                  clearLabel={t('attendance.clearSearch')}
                />
              </View>
              {blocked ? null : (
                <Button
                  label={t('attendance.allPresent')}
                  icon={CheckCheck}
                  variant="secondary"
                  onPress={() =>
                    setMarks(Object.fromEntries(markable.map((row) => [row.studentId, 'present'])))
                  }
                />
              )}
            </View>
            {blocked ? null : <Text tone="secondary">{t('attendance.tapHint')}</Text>}
            <Card padded={false} className="gap-0">
              {shown.map((row, index) => {
                const mark = marks[row.studentId];
                const style = mark ?? 'onLeave';
                return (
                  <ListItem
                    key={row.studentId}
                    title={row.fullName}
                    subtitle={row.admissionNo}
                    right={<StatusLabel status={mark ? markStyle(mark) : style} />}
                    accessibilityLabel={`${row.fullName}, ${row.admissionNo}, ${t(`status.${style}`)}`}
                    accessibilityHint={blocked || !mark ? undefined : t('attendance.rowHint')}
                    onPress={
                      blocked || !mark
                        ? undefined
                        : () => setMarks((all) => ({ ...all, [row.studentId]: NEXT[mark] }))
                    }
                    className={index < shown.length - 1 ? 'border-b border-default' : undefined}
                  />
                );
              })}
              {shown.length === 0 ? (
                <Text tone="secondary" className="p-4">
                  {t('attendance.noMatch')}
                </Text>
              ) : null}
            </Card>
          </View>
        )}
      </ScrollView>
      {blocked || rows.length === 0 ? null : (
        <View className="border-t border-default bg-surface p-4">
          <View className="w-full max-w-reading gap-2">
            {saveError ? (
              <Text tone="error" accessibilityRole="alert">
                {saveError}
              </Text>
            ) : null}
            <Button
              label={wasMarked ? t('attendance.saveChanges') : t('attendance.save')}
              loading={save.isPending}
              onPress={onSave}
            />
          </View>
        </View>
      )}
    </View>
  );
}
