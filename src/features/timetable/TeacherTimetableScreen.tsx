import { router } from 'expo-router';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Card, EmptyState, IconButton, Segmented, Text } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { Eyebrow, TeacherPage, useWide } from '@/features/teacher/parts';
import { addDays, formatDate, formatDayShort, istDate, mondayOf, todayIst } from '@/lib/dates';
import type { Lecture } from '@/services/timetableApi';

import { useLectures } from './queries';
import { PhoneWeekGrid, weekCells, WideWeekGrid } from './TeacherWeekGrid';
import { TimetableWeek } from './TimetableWeek';

type TimetableView = 'week' | 'month';

const openLecture = (lecture: Lecture) =>
  router.push({ pathname: '/teacher/timetable/lecture/[id]', params: { id: lecture.id } });

/** Lectures, hours and cancelled lectures of a week (canvas "This week"). */
export function weekTotals(lectures: Lecture[]) {
  const held = lectures.filter((lecture) => lecture.status !== 'cancelled' && !lecture.onHoliday);
  const minutes = held.reduce(
    (sum, lecture) => sum + (Date.parse(lecture.endsAt) - Date.parse(lecture.startsAt)) / 60000,
    0,
  );
  return {
    lectures: held.length,
    hours: Math.round((minutes / 60) * 10) / 10,
    cancelled: lectures.length - held.length,
  };
}

/**
 * A teacher's timetable (canvas T-Timetable, W-T-Timetable): the week as a
 * grid of their lectures, Monday to Saturday (Sunday too when it has a
 * lecture), moved a week at a time, with the week's totals; Month shows
 * the calendar with a day's list. A lecture opens its page.
 */
export function TeacherTimetableScreen() {
  const { t } = useTranslation();
  const wide = useWide();
  const { state } = useSession();
  const teacherId = state.status === 'signedIn' ? state.user.userId : '';
  const today = todayIst();
  const [view, setView] = useState<TimetableView>('week');
  const [monday, setMonday] = useState(() => mondayOf(today));
  const sunday = addDays(monday, 6);
  const lectures = useLectures(monday, sunday, { teacherId }, view === 'week');
  const rows = lectures.data ?? [];
  const hasSunday = rows.some((lecture) => istDate(lecture.startsAt) === sunday);
  const days = Array.from({ length: hasSunday ? 7 : 6 }, (_, i) => addDays(monday, i));
  const cells = weekCells(rows);
  const totals = weekTotals(rows);

  const segment = (
    <Segmented
      label={t('timetable.teacher.view')}
      options={[
        { value: 'week', label: t('timetable.teacher.week') },
        { value: 'month', label: t('timetable.teacher.month') },
      ]}
      value={view}
      onChange={setView}
      className={wide ? 'w-64' : 'flex-1'}
    />
  );
  const arrows = (
    <>
      <IconButton
        icon={ChevronLeft}
        size={22}
        accessibilityLabel={t('timetable.teacher.previous')}
        onPress={() => setMonday(addDays(monday, -7))}
      />
      <IconButton
        icon={ChevronRight}
        size={22}
        accessibilityLabel={t('timetable.teacher.next')}
        onPress={() => setMonday(addDays(monday, 7))}
      />
    </>
  );
  const range = t('timetable.teacher.range', {
    from: formatDayShort(monday).split(', ')[1] ?? '',
    to: formatDate(days[days.length - 1] ?? sunday),
  });

  if (view === 'month') {
    return (
      <TeacherPage>
        <View className="flex-row items-center gap-2">{segment}</View>
        <TimetableWeek filter={{ teacherId }} showBatch onPressLecture={openLecture} />
      </TeacherPage>
    );
  }

  const grid = (
    <QueryView
      pending={lectures.isPending}
      error={lectures.isError}
      onRetry={() => void lectures.refetch()}
    >
      {rows.length === 0 ? (
        <EmptyState icon={CalendarDays} message={t('timetable.teacher.none')} />
      ) : wide ? (
        <WideWeekGrid days={days} cells={cells} onOpen={openLecture} />
      ) : (
        <PhoneWeekGrid days={days} cells={cells} today={today} onOpen={openLecture} />
      )}
    </QueryView>
  );

  if (wide) {
    return (
      <TeacherPage>
        <Text variant="small" tone="muted">
          {t('timetable.teacher.sub', { count: totals.lectures, hours: totals.hours })}
        </Text>
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-row items-center gap-2">
            {arrows}
            <Text variant="bodyStrong">{range}</Text>
          </View>
          {segment}
        </View>
        {grid}
        <Text variant="small" tone="muted">
          {t('timetable.teacher.hint')}
        </Text>
      </TeacherPage>
    );
  }

  return (
    <TeacherPage>
      <Text variant="small" tone="muted" className="font-medium">
        {t('timetable.teacher.weekOf', { date: formatDayShort(monday).split(', ')[1] ?? '' })}
      </Text>
      <View className="flex-row items-center gap-2">
        {segment}
        {arrows}
      </View>
      {grid}
      <Eyebrow title={t('timetable.teacher.thisWeek')} />
      <Card>
        <Total label={t('timetable.teacher.lectures')} value={String(totals.lectures)} />
        <Total
          label={t('timetable.teacher.hours')}
          value={t('timetable.teacher.hoursValue', { count: totals.hours })}
        />
        <Total label={t('timetable.teacher.cancelled')} value={String(totals.cancelled)} />
      </Card>
    </TeacherPage>
  );
}

function Total({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-center justify-between gap-2">
      <Text>{label}</Text>
      <Text variant="bodyStrong" numeric className="font-bold">
        {value}
      </Text>
    </View>
  );
}
