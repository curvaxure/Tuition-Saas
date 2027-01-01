import { router } from 'expo-router';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Chip, Icon, IconButton, StatusLabel, Text } from '@/components/ui';
import { LectureCard, useNow } from '@/features/student/lectures';
import { Eyebrow, StudentBody } from '@/features/student/parts';
import { cn } from '@/lib/cn';
import {
  addDays,
  formatDayShort,
  formatMonth,
  fromIsoDate,
  isoWeekday,
  istDate,
  mondayOf,
  todayIst,
} from '@/lib/dates';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { Lecture } from '@/services/timetableApi';

import { useLectures } from './queries';
import { WeekGrid } from './WeekGrid';

const openLecture = (lecture: Lecture) =>
  router.push({ pathname: '/student/timetable/lecture/[id]', params: { id: lecture.id } });

const WEEKDAY = new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'UTC' });
const DAY_MONTH = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

/** "16 to 21 Dec" for the days shown. */
function weekLabel(first: string, last: string, to: string): string {
  const day = (iso: string) => String(Number(iso.slice(8)));
  return first.slice(0, 7) === last.slice(0, 7)
    ? `${day(first)} ${to} ${DAY_MONTH.format(fromIsoDate(last))}`
    : `${DAY_MONTH.format(fromIsoDate(first))} ${to} ${DAY_MONTH.format(fromIsoDate(last))}`;
}

/**
 * A student's timetable (canvas S-Timetable, W-S-Timetable). Phones: a
 * strip of the week's days and the picked day's lectures. Wide screens:
 * the whole week as a grid, one row per start time. Weeks move with the
 * arrows; tapping a lecture opens it.
 */
export function StudentTimetableScreen() {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const now = useNow();
  const today = todayIst();
  const [monday, setMonday] = useState(() => mondayOf(today));
  const [picked, setPicked] = useState(today);
  const week = Array.from({ length: 7 }, (_, index) => addDays(monday, index));
  const lectures = useLectures(week[0] ?? monday, week[6] ?? monday, {});
  const rows = lectures.data ?? [];
  const byDay = (day: string) => rows.filter((lecture) => istDate(lecture.startsAt) === day);
  // Sunday shows only when something is on.
  const days = byDay(week[6] ?? '').length > 0 ? week : week.slice(0, 6);
  const thisWeek = monday === mondayOf(today);

  const showWeek = (next: string) => {
    setMonday(next);
    setPicked(next === mondayOf(today) ? today : next);
  };
  const moveWeek = (weeks: number) => showWeek(addDays(monday, weeks * 7));

  const arrows = (
    <>
      <IconButton
        icon={ChevronLeft}
        accessibilityLabel={t('timetable.student.previousWeek')}
        onPress={() => moveWeek(-1)}
      />
      <Text className="font-bold" numeric>
        {weekLabel(days[0] ?? monday, days[days.length - 1] ?? monday, t('timetable.student.to'))}
      </Text>
      <IconButton
        icon={ChevronRight}
        accessibilityLabel={t('timetable.student.nextWeek')}
        onPress={() => moveWeek(1)}
      />
    </>
  );

  if (wide) {
    return (
      <StudentBody>
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <View className="flex-row items-center gap-2">
            {arrows}
            <Chip
              label={t('timetable.student.thisWeek')}
              selected={thisWeek}
              onPress={() => showWeek(mondayOf(today))}
            />
          </View>
          <StatusLabel status="cancelled" />
        </View>
        <QueryView
          pending={lectures.isPending}
          error={lectures.isError}
          onRetry={() => void lectures.refetch()}
        >
          <WeekGrid days={days} lectures={rows} onPress={openLecture} />
        </QueryView>
      </StudentBody>
    );
  }

  const list = byDay(picked);
  // The day's count leaves out holiday and cancelled lectures; a day that is
  // all holiday says so (R3L-7).
  const onCount = list.filter((l) => l.status !== 'cancelled' && !l.onHoliday).length;
  const holiday = list.find((l) => l.onHoliday);
  return (
    <StudentBody>
      <View className="-my-2 flex-row items-center gap-1">
        <Text variant="small" tone="muted" className="flex-1 font-medium">
          {formatMonth(picked)}
        </Text>
        {arrows}
      </View>
      <View className="flex-row justify-between gap-1">
        {days.map((day) => {
          const on = day === picked;
          const has = byDay(day).length > 0;
          return (
            <Pressable
              key={day}
              accessibilityRole="button"
              accessibilityLabel={t('timetable.calendar.day', {
                day: formatDayShort(day),
                count: byDay(day).length,
              })}
              aria-pressed={on}
              onPress={() => setPicked(day)}
              className={cn(
                'h-18 flex-1 items-center justify-center gap-0.5 rounded-2xl',
                on ? 'bg-accent' : 'bg-subtle hover:bg-accent-soft active:bg-accent-soft',
              )}
            >
              <Text variant="caption" tone={on ? 'onAccent' : 'primary'} className="font-semibold">
                {WEEKDAY.format(fromIsoDate(day))}
              </Text>
              <Text
                tone={on ? 'onAccent' : 'primary'}
                className="font-extrabold text-title"
                numeric
              >
                {String(Number(day.slice(8)))}
              </Text>
              <View
                aria-hidden
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  has ? (on ? 'bg-on-accent' : 'bg-strong') : 'bg-transparent',
                )}
              />
            </Pressable>
          );
        })}
      </View>
      <View className="flex-row items-center justify-between">
        <Eyebrow flush>{formatDayShort(picked)}</Eyebrow>
        <Text variant="caption" tone="muted">
          {onCount === 0 && holiday
            ? t('timetable.holiday', { reason: holiday.holidayReason ?? '' })
            : t('timetable.student.count', { count: onCount })}
        </Text>
      </View>
      <QueryView
        pending={lectures.isPending}
        error={lectures.isError}
        onRetry={() => void lectures.refetch()}
      >
        {list.length === 0 ? (
          <View className="items-center gap-2.5 rounded-card border border-dashed border-strong px-4 py-9">
            <Icon icon={CalendarDays} size={30} tone="accent" />
            <Text variant="heading">{t('timetable.student.noClasses')}</Text>
            <Text variant="small" tone="muted">
              {isoWeekday(picked) === 7
                ? t('timetable.student.sunday')
                : t('timetable.student.noClassesDay')}
            </Text>
          </View>
        ) : (
          list.map((lecture) => (
            <LectureCard
              key={lecture.id}
              lecture={lecture}
              now={now}
              onPress={() => openLecture(lecture)}
            />
          ))
        )}
      </QueryView>
    </StudentBody>
  );
}
