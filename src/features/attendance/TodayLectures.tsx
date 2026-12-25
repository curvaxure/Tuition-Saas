// The lecture cards of a teacher's Today (canvas T-Today, W-T-Today): the
// lecture that needs them now, the ones later today, the ones done and the
// ones of earlier days still to mark.
import { router } from 'expo-router';
import { ClipboardCheck, Clock, Ellipsis, Upload } from 'lucide-react-native';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Button, Card, Icon, ListItem, StatusLabel, Text } from '@/components/ui';
import { SubjectSquare, TimeColumn } from '@/features/teacher/parts';
import { formatDayShort, formatIstTime, istDate } from '@/lib/dates';
import type { BoardRow } from '@/services/attendanceApi';

import { useAttendanceWindow } from '@/features/policies/useTeacherPolicies';

export const openSheet = (lectureId: string) =>
  router.push({ pathname: '/teacher/timetable/attendance/[id]', params: { id: lectureId } });
export const openDetail = (lectureId: string) =>
  router.push({ pathname: '/teacher/timetable/lecture/[id]', params: { id: lectureId } });

/** Whether attendance can be saved for this lecture now. */
export function useCanMark() {
  const window = useAttendanceWindow();
  return (row: BoardRow, now: number) =>
    row.status === 'scheduled' &&
    !row.onHoliday &&
    Date.parse(row.startsAt) <= now &&
    window.allowed &&
    Date.parse(row.endsAt) + window.closesAfterMs > now &&
    row.students > 0;
}

/** "9A · Maths" (canvas card title: batch, then subject). */
export const lectureName = (row: BoardRow) => `${row.batchName} · ${row.subjectName}`;

/** The attendance status word of a lecture (canvas .st). */
export function LectureStatus({
  row,
  now,
  waiting = false,
}: {
  row: BoardRow;
  now: number;
  waiting?: boolean;
}) {
  const { t } = useTranslation();
  const window = useAttendanceWindow();
  const started = Date.parse(row.startsAt) <= now;
  if (row.status === 'cancelled') return <StatusLabel status="cancelled" />;
  if (row.onHoliday) return <StatusLabel status="cancelled" label={t('today.holiday')} />;
  if (waiting) return <StatusLabel status="pending" label={t('today.waiting')} />;
  if (row.marked) {
    return (
      <StatusLabel
        status="marked"
        label={t('today.marked', { present: row.present + row.late, count: row.students })}
      />
    );
  }
  if (!started) {
    return window.allowed ? (
      <StatusLabel
        status="upcoming"
        label={t('today.opensAt', { time: formatIstTime(row.startsAt) })}
      />
    ) : (
      <StatusLabel status="upcoming" />
    );
  }
  return (
    <StatusLabel
      status="notYet"
      label={window.allowed ? t('today.notMarked') : t('today.byOffice')}
    />
  );
}

/** "Ended 25 min ago" / "Started 10 min ago" (canvas amber clock line). */
export function useSinceLine() {
  const { t } = useTranslation();
  return (row: BoardRow, now: number) => {
    const ended = Date.parse(row.endsAt) <= now;
    const minutes = Math.max(
      0,
      Math.round((now - Date.parse(ended ? row.endsAt : row.startsAt)) / 60000),
    );
    if (minutes >= 60) {
      return ended
        ? t('today.endedAt', { time: formatIstTime(row.endsAt) })
        : t('today.startedAt', { time: formatIstTime(row.startsAt) });
    }
    return ended
      ? t('today.endedAgo', { count: minutes })
      : t('today.startedAgo', { count: minutes });
  };
}

/**
 * The lecture that needs the teacher now (canvas "Add notes for today"
 * card: 2 px ink edge, a 44 subject square, the status line and the main
 * action with a "…" button for the lecture's page).
 */
export function NowCard({
  row,
  now,
  action,
}: {
  row: BoardRow;
  now: number;
  action: 'mark' | 'notes';
}) {
  const { t } = useTranslation();
  const since = useSinceLine();
  const where = t('today.where', {
    room: row.roomName ?? t('timetable.online'),
    count: row.students,
  });
  return (
    <Card className="gap-3 border-2 border-ink">
      <View className="flex-row items-center gap-2">
        <SubjectSquare name={row.subjectName} large />
        <View className="min-w-0 flex-1">
          <Text variant="heading" className="font-extrabold" numberOfLines={1}>
            {lectureName(row)}
          </Text>
          <Text variant="small" tone="muted">
            {t('today.timeRange', {
              from: formatIstTime(row.startsAt),
              to: formatIstTime(row.endsAt),
            })}
            {` · ${where}`}
          </Text>
        </View>
      </View>
      <View className="flex-row flex-wrap items-center gap-x-4 gap-y-1">
        <LectureStatus row={row} now={now} />
        <View className="flex-row items-center gap-1.5">
          <Icon icon={Clock} size={16} tone="warning" />
          <Text variant="label" tone="warning">
            {since(row, now)}
          </Text>
        </View>
      </View>
      <View className="flex-row items-center gap-2">
        {action === 'mark' ? (
          <Button
            label={t('today.mark')}
            icon={ClipboardCheck}
            className="flex-1"
            onPress={() => void openSheet(row.lectureId)}
          />
        ) : (
          <Button
            label={t('today.addNotes')}
            icon={Upload}
            className="flex-1"
            onPress={() => void openDetail(row.lectureId)}
          />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('today.details')}
          onPress={() => void openDetail(row.lectureId)}
          className="min-h-12 items-center justify-center rounded-xl border border-strong bg-surface px-5 hover:bg-subtle active:bg-subtle"
        >
          <Icon icon={Ellipsis} size={20} />
        </Pressable>
      </View>
    </Card>
  );
}

/**
 * One lecture as a card row (canvas T-Today "Later today" / "Done"): the
 * time column, the subject square, name, place and status, and the
 * attendance button while it can be saved.
 */
export const LectureRowCard = memo(function LectureRowCard({
  row,
  now,
  waiting = false,
  showDay = false,
}: {
  row: BoardRow;
  now: number;
  waiting?: boolean;
  showDay?: boolean;
}) {
  const { t } = useTranslation();
  const canMark = useCanMark()(row, now) && !waiting;
  const off = row.status === 'cancelled' || row.onHoliday;
  return (
    <Card
      onPress={() => void openDetail(row.lectureId)}
      accessibilityLabel={`${lectureName(row)}, ${formatIstTime(row.startsAt)}`}
      className="flex-row items-center gap-3"
    >
      <TimeColumn iso={row.startsAt} />
      <SubjectSquare name={row.subjectName} muted={off} />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text variant="bodyStrong" numberOfLines={1} className={off ? 'line-through' : undefined}>
          {showDay
            ? `${formatDayShort(istDate(row.startsAt))} · ${lectureName(row)}`
            : lectureName(row)}
        </Text>
        <Text variant="small" tone="muted">
          {t('today.where', {
            room: row.roomName ?? t('timetable.online'),
            count: row.students,
          })}
          {row.onLeave > 0 ? ` · ${t('attendance.onLeaveCount', { count: row.onLeave })}` : ''}
        </Text>
        <LectureStatus row={row} now={now} waiting={waiting} />
      </View>
      {canMark ? (
        <Button
          label={row.marked ? t('today.change') : t('today.mark')}
          size="sm"
          variant={row.marked ? 'secondary' : 'primary'}
          onPress={() => void openSheet(row.lectureId)}
        />
      ) : null}
    </Card>
  );
});

/** A lecture as a row in a web panel (canvas W-T-Today "Next": "4:00 PM · 10B · Maths"). */
export function LecturePanelRow({
  row,
  now,
  divider,
  waiting = false,
}: {
  row: BoardRow;
  now: number;
  divider: boolean;
  waiting?: boolean;
}) {
  const { t } = useTranslation();
  const canMark = useCanMark()(row, now) && !waiting;
  return (
    <ListItem
      divider={divider}
      left={<SubjectSquare name={row.subjectName} muted={row.status === 'cancelled'} />}
      title={`${formatIstTime(row.startsAt)} · ${lectureName(row)}`}
      subtitle={t('today.where', {
        room: row.roomName ?? t('timetable.online'),
        count: row.students,
      })}
      onPress={() => void openDetail(row.lectureId)}
      right={
        canMark ? (
          <Button
            label={row.marked ? t('today.change') : t('today.mark')}
            size="sm"
            variant={row.marked ? 'secondary' : 'primary'}
            onPress={() => void openSheet(row.lectureId)}
          />
        ) : (
          <LectureStatus row={row} now={now} waiting={waiting} />
        )
      }
    />
  );
}
