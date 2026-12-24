import { router } from 'expo-router';
import { CalendarCheck, ClipboardCheck } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { StatCard } from '@/components/charts/StatCard';
import { PageBody, QueryView } from '@/components/editor';
import { Banner, Button, Card, EmptyState, Heading, StatusLabel, Text } from '@/components/ui';
import { useToGrade } from '@/features/assignments/queries';
import { ToGradeCard } from '@/features/assignments/ToGradeCard';
import { useSession } from '@/features/auth/SessionProvider';
import { addDays, formatDayShort, formatIstTime, istDate, todayIst } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { useFeature } from '@/lib/useFeature';
import type { BoardRow } from '@/services/attendanceApi';

import { useAttendanceWindow } from '@/features/policies/useTeacherPolicies';

import { useBoard, useDismissFailed, useOfflineQueue } from './queries';

const openSheet = (lectureId: string) =>
  router.push({ pathname: '/teacher/timetable/attendance/[id]', params: { id: lectureId } });
const openDetail = (lectureId: string) =>
  router.push({ pathname: '/teacher/timetable/lecture/[id]', params: { id: lectureId } });

/**
 * A teacher's day: today's lectures with "Mark attendance", and lectures
 * of the last two days that still have no attendance, when the centre's
 * attendance policy lets teachers mark (and within its window).
 */
export function TeacherTodayScreen() {
  const { t } = useTranslation();
  const { state } = useSession();
  const teacherId = state.status === 'signedIn' ? state.user.userId : '';
  const [now] = useState(() => Date.now());
  const today = todayIst();
  const filter = { teacherId };
  const todays = useBoard(today, filter, teacherId !== '');
  const yesterday = useBoard(addDays(today, -1), filter, teacherId !== '');
  const dayBefore = useBoard(addDays(today, -2), filter, teacherId !== '');
  const queue = useOfflineQueue(teacherId, useFeature('offlineAttendance'));
  const dismiss = useDismissFailed(teacherId);
  const toGrade = useToGrade(true);
  const lecturesToday = (todays.data ?? []).filter(
    (row) => row.status === 'scheduled' && !row.onHoliday,
  ).length;
  const grading = (toGrade.data ?? []).reduce((sum, row) => sum + row.waiting, 0);
  const waiting = new Set(queue.data?.pending.map((sheet) => sheet.lectureId));
  const failed = queue.data?.failed ?? [];
  const window = useAttendanceWindow();

  const toMark = [...(dayBefore.data ?? []), ...(yesterday.data ?? [])].filter(
    (row) =>
      row.status === 'scheduled' &&
      !row.onHoliday &&
      !row.marked &&
      !waiting.has(row.lectureId) &&
      row.students > 0 &&
      window.allowed &&
      Date.parse(row.endsAt) + window.closesAfterMs > now,
  );

  return (
    <PageBody>
      <Heading variant="title">{t('today.title', { day: formatDayShort(today) })}</Heading>
      <View className="w-full max-w-reading flex-row gap-3">
        <StatCard
          label={t('today.stats.lectures')}
          value={todays.data ? String(lecturesToday) : '–'}
        />
        <StatCard
          label={t('today.stats.toMark')}
          value={yesterday.data && dayBefore.data ? String(toMark.length) : '–'}
        />
        <StatCard label={t('today.stats.toGrade')} value={toGrade.data ? String(grading) : '–'} />
      </View>
      {failed.length > 0 ? (
        <View className="w-full max-w-reading">
          <Banner
            tone="warning"
            message={failed
              .map((sheet) =>
                t('today.notSent', {
                  lecture: sheet.label,
                  reason: t(new AppError(sheet.code).messageKey),
                }),
              )
              .join('\n')}
            actionLabel={t('today.dismiss')}
            onAction={() => dismiss.mutate()}
          />
        </View>
      ) : null}
      <QueryView
        pending={todays.isPending}
        error={todays.isError}
        onRetry={() => void todays.refetch()}
      >
        <View className="w-full max-w-reading gap-3">
          {todays.data?.length === 0 ? (
            <EmptyState icon={CalendarCheck} message={t('today.none')} />
          ) : (
            todays.data?.map((row) => (
              <TodayCard
                key={row.lectureId}
                row={row}
                now={now}
                waiting={waiting.has(row.lectureId)}
              />
            ))
          )}
        </View>
      </QueryView>
      {toMark.length > 0 ? (
        <View className="w-full max-w-reading gap-3">
          <Heading variant="heading">{t('today.toMark')}</Heading>
          <Text tone="secondary">{t('today.toMarkHint')}</Text>
          {toMark.map((row) => (
            <TodayCard key={row.lectureId} row={row} now={now} showDay />
          ))}
        </View>
      ) : null}
      <ToGradeCard />
    </PageBody>
  );
}

function TodayCard({
  row,
  now,
  showDay,
  waiting,
}: {
  row: BoardRow;
  now: number;
  showDay?: boolean;
  waiting?: boolean;
}) {
  const { t } = useTranslation();
  const window = useAttendanceWindow();
  const started = Date.parse(row.startsAt) <= now;
  const open =
    row.status === 'scheduled' &&
    !row.onHoliday &&
    started &&
    window.allowed &&
    Date.parse(row.endsAt) + window.closesAfterMs > now &&
    row.students > 0;
  const time = `${formatIstTime(row.startsAt)} – ${formatIstTime(row.endsAt)}`;

  const status =
    row.status === 'cancelled' ? (
      <StatusLabel status="cancelled" />
    ) : row.onHoliday ? (
      <StatusLabel status="cancelled" label={t('today.holiday')} />
    ) : waiting ? (
      <StatusLabel status="pending" label={t('today.waiting')} />
    ) : row.marked ? (
      <StatusLabel
        status="marked"
        label={t('today.marked', { present: row.present + row.late, count: row.students })}
      />
    ) : started ? (
      <StatusLabel status="notYet" label={t('today.notMarked')} />
    ) : (
      <StatusLabel
        status="upcoming"
        label={t('today.opensAt', { time: formatIstTime(row.startsAt) })}
      />
    );

  return (
    <Card className="gap-3">
      <View className="gap-1">
        <Text variant="bodyStrong">
          {showDay ? `${formatDayShort(istDate(row.startsAt))} · ${time}` : time}
        </Text>
        <Text>{`${row.subjectName} · ${row.batchName}`}</Text>
        <Text tone="secondary">
          {t('today.where', {
            room: row.roomName ?? t('timetable.online'),
            count: row.students,
          })}
          {row.onLeave > 0 ? ` · ${t('attendance.onLeaveCount', { count: row.onLeave })}` : ''}
        </Text>
      </View>
      {status}
      <View className="flex-row flex-wrap gap-2">
        {open ? (
          <Button
            label={row.marked ? t('today.change') : t('today.mark')}
            icon={ClipboardCheck}
            variant={row.marked ? 'secondary' : 'primary'}
            onPress={() => openSheet(row.lectureId)}
          />
        ) : null}
        <Button
          label={t('today.details')}
          variant="ghost"
          onPress={() => openDetail(row.lectureId)}
        />
      </View>
    </Card>
  );
}
