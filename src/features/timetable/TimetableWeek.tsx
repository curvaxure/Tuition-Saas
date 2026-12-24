import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text as RNText, View } from 'react-native';
import type { DateData } from 'react-native-calendars';

import { QueryView } from '@/components/editor';
import { AppCalendar, Button, Card, Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import {
  addDays,
  addMonths,
  firstOfMonth,
  formatDayShort,
  formatIstTime,
  formatMonth,
  istDate,
  mondayOf,
  todayIst,
} from '@/lib/dates';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { Lecture, TimetableFilter } from '@/services/timetableApi';
import { SUBJECT_INK, subjectColour } from '@/theme/subjects';

import { LectureCard } from './LectureCard';
import { useLectures } from './queries';

/** Lectures grouped by IST date. */
function byDay(lectures: Lecture[]): Map<string, Lecture[]> {
  const days = new Map<string, Lecture[]>();
  for (const lecture of lectures) {
    const day = istDate(lecture.startsAt);
    days.set(day, [...(days.get(day) ?? []), lecture]);
  }
  return days;
}

/** The Monday-to-Sunday rows that cover a month. */
export function monthGrid(month: string): string[][] {
  const last = addDays(addMonths(firstOfMonth(month), 1), -1);
  const weeks: string[][] = [];
  for (let start = mondayOf(firstOfMonth(month)); start <= last; start = addDays(start, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(start, i)));
  }
  return weeks;
}

/** Most lectures named in a calendar cell on wide screens; the rest are counted. */
const CELL_LINES = 2;
/** Most dots in a calendar cell on phones. */
const CELL_DOTS = 3;

/** Cells fill the width (the library centres narrow days by default). */
const CALENDAR_LAYOUT = {
  weekVerticalMargin: 0,
  'stylesheet.calendar.main': {
    dayContainer: { flex: 1, alignItems: 'stretch' },
    emptyDayContainer: { flex: 1 },
  },
};

const isOff = (lecture: Lecture) => lecture.status === 'cancelled' || lecture.onHoliday;

/**
 * A month calendar of lectures (react-native-calendars) with the picked
 * day's lectures below it. Each lecture shows in its subject's colour:
 * a dot on phones, a small named chip on tablet and desktop. Used by the
 * Admin editor and the student and teacher timetables.
 */
export function TimetableWeek({
  filter = {},
  firstDay,
  showBatch = false,
  onPressLecture,
  actions,
  above,
}: {
  filter?: TimetableFilter;
  /** The day to open first (default: today). */
  firstDay?: string;
  showBatch?: boolean;
  onPressLecture?: (lecture: Lecture, day: string) => void;
  /** Buttons for the picked day, e.g. "Add lecture". */
  actions?: (day: string) => ReactNode;
  /** Shown between the calendar and the day's list, e.g. an editor. */
  above?: ReactNode;
}) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const start = firstDay ?? todayIst();
  const [day, setDay] = useState(start);
  const [month, setMonth] = useState(() => firstOfMonth(start));
  const weeks = monthGrid(month);
  const lectures = useLectures(weeks[0]![0]!, weeks[weeks.length - 1]![6]!, filter);
  const grouped = byDay(lectures.data ?? []);
  const list = grouped.get(day) ?? [];
  const today = todayIst();

  const goTo = (date: string) => {
    setMonth(firstOfMonth(date));
    setDay(date);
  };
  /** Moving a month keeps the pick inside it: its first day, or today. */
  const showMonth = (first: string) => {
    if (first === month) return;
    goTo(firstOfMonth(today) === first ? today : first);
  };

  const DayCell = ({ date, state }: { date?: DateData; state?: string }) => {
    if (!date) return null;
    const iso = date.dateString;
    const items = grouped.get(iso) ?? [];
    const picked = iso === day;
    const outside = state === 'disabled' || firstOfMonth(iso) !== month;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: picked }}
        accessibilityLabel={t('timetable.calendar.day', {
          day: formatDayShort(iso),
          count: items.length,
        })}
        onPress={() => goTo(iso)}
        className={cn(
          'min-w-0 items-center gap-1 border-t border-default px-1 py-1 hover:bg-subtle active:bg-subtle',
          wide ? 'min-h-24 items-stretch' : 'min-h-12',
          picked && 'bg-accent-soft',
        )}
      >
        <View
          className={cn(
            'h-9 w-9 items-center justify-center self-center rounded-full',
            iso === today && 'bg-accent',
          )}
        >
          <Text
            variant={iso === today ? 'bodyStrong' : 'small'}
            tone={iso === today ? 'onAccent' : outside ? 'muted' : 'primary'}
            numeric
          >
            {Number(iso.slice(8))}
          </Text>
        </View>
        {wide ? (
          <>
            {items.slice(0, CELL_LINES).map((lecture) => (
              <View
                key={lecture.id}
                className={cn('rounded-md px-1', isOff(lecture) && 'opacity-50')}
                style={{ backgroundColor: subjectColour(lecture.subjectName) }}
              >
                <RNText
                  numberOfLines={1}
                  className={cn(
                    'font-medium text-caption',
                    lecture.status === 'cancelled' && 'line-through',
                  )}
                  style={{ color: SUBJECT_INK }}
                >
                  {`${formatIstTime(lecture.startsAt)} ${lecture.subjectName}`}
                </RNText>
              </View>
            ))}
            {items.length > CELL_LINES ? (
              <Text variant="caption" tone="muted">
                {t('timetable.calendar.more', { count: items.length - CELL_LINES })}
              </Text>
            ) : null}
          </>
        ) : (
          <View className="h-2 flex-row gap-1">
            {items.slice(0, CELL_DOTS).map((lecture) => (
              <View
                key={lecture.id}
                className={cn('h-2 w-2 rounded-full', isOff(lecture) && 'opacity-50')}
                style={{ backgroundColor: subjectColour(lecture.subjectName) }}
              />
            ))}
          </View>
        )}
      </Pressable>
    );
  };

  return (
    <View className="gap-4">
      <QueryView
        pending={lectures.isPending}
        error={lectures.isError}
        onRetry={() => void lectures.refetch()}
      >
        <Card padded={false} className="gap-0 overflow-hidden pb-1 pt-2">
          <AppCalendar
            key={month}
            current={month}
            onMonthChange={(m) => showMonth(firstOfMonth(m.dateString))}
            dayComponent={DayCell}
            renderHeader={() => (
              <View className="flex-row items-center gap-2">
                <Text variant="heading">{formatMonth(month)}</Text>
                <Button
                  label={t('timetable.calendar.today')}
                  variant="ghost"
                  onPress={() => goTo(start)}
                />
              </View>
            )}
            theme={CALENDAR_LAYOUT as never}
          />
        </Card>
      </QueryView>

      {above}

      <View className="w-full max-w-reading gap-3">
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Text variant="heading">{formatDayShort(day)}</Text>
          {actions ? actions(day) : null}
        </View>
        {lectures.isPending || lectures.isError ? null : list.length === 0 ? (
          <Text tone="muted" variant="small">
            {t('timetable.calendar.noLectures')}
          </Text>
        ) : (
          list.map((lecture) => (
            <LectureCard
              key={lecture.id}
              lecture={lecture}
              showBatch={showBatch}
              onPress={onPressLecture ? () => onPressLecture(lecture, day) : undefined}
            />
          ))
        )}
      </View>
    </View>
  );
}
