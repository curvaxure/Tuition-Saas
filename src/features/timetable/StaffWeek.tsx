import { ChevronLeft, ChevronRight, Plus } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { ChoiceChips, QueryView } from '@/components/editor';
import { Button, Card, EmptyState, Icon, IconButton, ListItem, Text } from '@/components/ui';
import { SubjectSquare } from '@/features/office';
import { cn } from '@/lib/cn';
import {
  addDays,
  formatDayShort,
  formatIstTime,
  istClock,
  istDate,
  isoWeekday,
  mondayOf,
  weekdayName,
} from '@/lib/dates';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { Lecture } from '@/services/timetableApi';
import { SUBJECT_INK, subjectColour } from '@/theme/subjects';

import { useLectures } from './queries';

const isOff = (lecture: Lecture) => lecture.status === 'cancelled' || lecture.onHoliday;
const hourOf = (lecture: Lecture) => Number(istClock(lecture.startsAt).slice(0, 2));
const hourLabel = (hour: number) =>
  `${hour % 12 === 0 ? 12 : hour % 12} ${hour < 12 ? 'AM' : 'PM'}`;

/**
 * A batch's week for office staff (canvas A-Timetable, W-A-Timetable):
 * Monday to Saturday (Sunday when it has lectures). Phones: a chip per day
 * and that day's lectures as rows, then a dashed "Add lecture". Wide: a
 * grid of the week by hour, each lecture in its subject's colour, and
 * "+" in an empty slot to add one there.
 */
export function StaffWeek({
  batchId,
  firstDay,
  onPressLecture,
  onAdd,
  above,
}: {
  batchId: string;
  firstDay: string;
  onPressLecture?: (lecture: Lecture) => void;
  /** Add a lecture on a day (editors only). */
  onAdd?: (day: string) => void;
  /** The editor, shown above the week. */
  above?: ReactNode;
}) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const [monday, setMonday] = useState(() => mondayOf(firstDay));
  const [day, setDay] = useState(firstDay);
  const lectures = useLectures(monday, addDays(monday, 6), { batchId });
  const all = (lectures.data ?? []).slice().sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const hasSunday = all.some((lecture) => istDate(lecture.startsAt) === addDays(monday, 6));
  const days = Array.from({ length: hasSunday ? 7 : 6 }, (_, i) => addDays(monday, i));
  const pickedDay = days.includes(day) ? day : days[0]!;
  const moveWeek = (weeks: number) => {
    const next = addDays(monday, weeks * 7);
    setMonday(next);
    setDay(next);
  };

  const header = (
    <View className="flex-row items-center gap-2">
      <IconButton
        icon={ChevronLeft}
        accessibilityLabel={t('timetable.week.previous')}
        onPress={() => moveWeek(-1)}
      />
      <Text variant="label" className="flex-1 text-center tablet:flex-none">
        {t('timetable.week.of', { day: formatDayShort(monday) })}
      </Text>
      <IconButton
        icon={ChevronRight}
        accessibilityLabel={t('timetable.week.next')}
        onPress={() => moveWeek(1)}
      />
      {wide ? <View className="flex-1" /> : null}
      {wide && onAdd ? (
        <Button label={t('timetable.week.add')} icon={Plus} onPress={() => onAdd(pickedDay)} />
      ) : null}
    </View>
  );

  return (
    <View className="gap-3">
      {header}
      {above}
      <QueryView
        pending={lectures.isPending}
        error={lectures.isError}
        onRetry={() => void lectures.refetch()}
      >
        {wide ? (
          <View className="gap-3">
            <WeekGrid days={days} lectures={all} onPressLecture={onPressLecture} onAdd={onAdd} />
            {onAdd ? (
              <Text variant="small" tone="muted">
                {t('timetable.week.hint')}
              </Text>
            ) : null}
          </View>
        ) : (
          <>
            <ChoiceChips
              label={t('timetable.week.days')}
              oneLine
              options={days.map((value) => ({
                value,
                label: weekdayName(isoWeekday(value)).slice(0, 3),
              }))}
              value={pickedDay}
              onChange={setDay}
            />
            <DayList
              lectures={all.filter((lecture) => istDate(lecture.startsAt) === pickedDay)}
              onPressLecture={onPressLecture}
            />
            {onAdd ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('timetable.week.add')}
                onPress={() => onAdd(pickedDay)}
                className="min-h-14 flex-row items-center justify-center gap-2 rounded-card border-1.5 border-dashed border-strong p-4 hover:bg-accent-soft active:bg-accent-soft"
              >
                <Icon icon={Plus} size={20} tone="accent" />
                <Text tone="accent" className="font-bold">
                  {t('timetable.week.add')}
                </Text>
              </Pressable>
            ) : null}
          </>
        )}
      </QueryView>
    </View>
  );
}

function DayList({
  lectures,
  onPressLecture,
}: {
  lectures: Lecture[];
  onPressLecture?: (lecture: Lecture) => void;
}) {
  const { t } = useTranslation();
  if (lectures.length === 0) {
    return <EmptyState icon={Plus} message={t('timetable.week.noLectures')} />;
  }
  return (
    <Card padded={false}>
      {lectures.map((lecture, index) => (
        <ListItem
          key={lecture.id}
          left={<SubjectSquare name={lecture.subjectName} />}
          title={`${formatIstTime(lecture.startsAt)} · ${lecture.subjectName}`}
          subtitle={[
            lecture.teacherName,
            lecture.roomName ?? t('timetable.online'),
            isOff(lecture)
              ? t(lecture.onHoliday ? 'today.holiday' : 'status.cancelled')
              : lecture.seriesId
                ? t('timetable.week.weekly')
                : t('timetable.week.once'),
          ].join(' · ')}
          divider={index > 0}
          onPress={onPressLecture ? () => onPressLecture(lecture) : undefined}
        />
      ))}
    </Card>
  );
}

/** Canvas .wk: a 64 px time column and a column per day, 76 px hour rows. */
function WeekGrid({
  days,
  lectures,
  onPressLecture,
  onAdd,
}: {
  days: string[];
  lectures: Lecture[];
  onPressLecture?: (lecture: Lecture) => void;
  onAdd?: (day: string) => void;
}) {
  const { t } = useTranslation();
  const hours = [...new Set(lectures.map(hourOf))].sort((a, b) => a - b);
  // One empty hour after the last, to add a lecture there.
  const rows = hours.length ? [...hours, Math.min(23, hours[hours.length - 1]! + 1)] : [9];
  const shownRows = [...new Set(rows)];
  return (
    <View className="overflow-hidden rounded-card border border-default">
      <View className="flex-row bg-subtle">
        <View className="w-16" />
        {days.map((value) => (
          <View key={value} className="min-w-0 flex-1 border-l border-default px-2 py-2.5">
            <Text
              tone="muted"
              numberOfLines={1}
              className="font-bold text-caption uppercase tracking-eyebrow"
            >
              {formatDayShort(value)}
            </Text>
          </View>
        ))}
      </View>
      {shownRows.map((hour) => (
        <View key={hour} className="flex-row border-t border-default">
          <View className="w-16 p-1.5">
            <Text variant="caption" tone="muted" className="font-semibold">
              {hourLabel(hour)}
            </Text>
          </View>
          {days.map((value) => {
            const items = lectures.filter(
              (lecture) => istDate(lecture.startsAt) === value && hourOf(lecture) === hour,
            );
            return (
              <View key={value} className="h-19 min-w-0 flex-1 gap-1 border-l border-default p-1.5">
                {items.map((lecture) => (
                  <Pressable
                    key={lecture.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${formatIstTime(lecture.startsAt)} ${lecture.subjectName}, ${lecture.teacherName}`}
                    disabled={!onPressLecture}
                    onPress={() => onPressLecture?.(lecture)}
                    className={cn('flex-1 rounded-lg px-2.5 py-2', isOff(lecture) && 'bg-subtle')}
                    style={
                      isOff(lecture)
                        ? undefined
                        : { backgroundColor: subjectColour(lecture.subjectName) }
                    }
                  >
                    <Text
                      numberOfLines={1}
                      tone={isOff(lecture) ? 'muted' : undefined}
                      className={cn('font-bold text-small', isOff(lecture) && 'line-through')}
                      style={isOff(lecture) ? undefined : { color: SUBJECT_INK }}
                    >
                      {`${istClock(lecture.startsAt).slice(0, 5)} ${lecture.subjectName}`}
                    </Text>
                    <Text
                      numberOfLines={1}
                      tone={isOff(lecture) ? 'muted' : undefined}
                      className="text-small"
                      style={isOff(lecture) ? undefined : { color: SUBJECT_INK }}
                    >
                      {[lecture.teacherName, lecture.roomName].filter(Boolean).join(' · ')}
                    </Text>
                  </Pressable>
                ))}
                {items.length === 0 && onAdd ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('timetable.week.addOn', { day: formatDayShort(value) })}
                    onPress={() => onAdd(value)}
                    className="flex-1 items-center justify-center rounded-lg hover:bg-accent-soft active:bg-accent-soft"
                  >
                    <Icon icon={Plus} size={18} tone="onInkMuted" />
                  </Pressable>
                ) : null}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}
