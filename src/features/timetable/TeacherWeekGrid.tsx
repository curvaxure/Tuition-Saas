// The teacher's week as a grid (canvas T-Timetable phone grid, W-T-Timetable
// .wk table): one row per start time, one column per day, each lecture a
// tile in its subject's colour (cancelled ones grey and struck through).
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text as RNText, View } from 'react-native';

import { Text } from '@/components/ui';
import { splitTime } from '@/features/teacher/parts';
import { cn } from '@/lib/cn';
import { formatDayShort, formatIstTime, istClock, istDate } from '@/lib/dates';
import type { Lecture } from '@/services/timetableApi';
import { SUBJECT_INK, subjectColour } from '@/theme/subjects';

const isOff = (lecture: Lecture) => lecture.status === 'cancelled' || lecture.onHoliday;

export interface WeekCells {
  /** Start clocks ("14:30") in order, one grid row each. */
  times: string[];
  /** day → clock → lectures. */
  at: (day: string, time: string) => Lecture[];
}

export function weekCells(lectures: Lecture[]): WeekCells {
  const map = new Map<string, Lecture[]>();
  const times = new Set<string>();
  for (const lecture of lectures) {
    const clock = istClock(lecture.startsAt);
    times.add(clock);
    const key = `${istDate(lecture.startsAt)} ${clock}`;
    map.set(key, [...(map.get(key) ?? []), lecture]);
  }
  return {
    times: [...times].sort(),
    at: (day, time) => map.get(`${day} ${time}`) ?? [],
  };
}

/** "14:30" → "2:30" (or "2:30 PM"). */
export function clock12(time: string, withHalf = false): string {
  const [h = 0, m = 0] = time.split(':').map(Number);
  const clock = `${h % 12 || 12}:${String(m).padStart(2, '0')}`;
  return withHalf ? `${clock} ${h < 12 ? 'AM' : 'PM'}` : clock;
}

/** "Mon" / "Mon 16" from a "Mon, 16 Dec" date. */
function dayHead(day: string, withDate: boolean): string {
  const [weekday = '', rest = ''] = formatDayShort(day).split(', ');
  return withDate ? `${weekday} ${rest.split(' ')[0] ?? ''}` : weekday;
}

/** Phone grid: a 40 px time column and equal day columns with 6 gaps. */
export function PhoneWeekGrid({
  days,
  cells,
  today,
  onOpen,
}: {
  days: string[];
  cells: WeekCells;
  today: string;
  onOpen: (lecture: Lecture) => void;
}) {
  return (
    <View className="gap-1.5">
      <View className="flex-row gap-1.5">
        <View className="w-10" />
        {days.map((day) => (
          <Text
            key={day}
            variant="caption"
            tone={day === today ? 'primary' : 'muted'}
            className="flex-1 text-center font-bold"
          >
            {dayHead(day, false)}
          </Text>
        ))}
      </View>
      {cells.times.map((time) => (
        <View key={time} className="flex-row gap-1.5">
          <View className="w-10 pt-2">
            <Text variant="caption" tone="muted" numeric>
              {clock12(time)}
            </Text>
          </View>
          {days.map((day) => {
            const lecture = cells.at(day, time)[0];
            return lecture ? (
              <PhoneTile key={day} lecture={lecture} onOpen={onOpen} />
            ) : (
              <View
                key={day}
                aria-hidden
                className="h-19 flex-1 rounded-lg border-1.5 border-dashed border-default"
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

const PhoneTile = memo(function PhoneTile({
  lecture,
  onOpen,
}: {
  lecture: Lecture;
  onOpen: (lecture: Lecture) => void;
}) {
  const off = isOff(lecture);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${formatDayShort(istDate(lecture.startsAt))}, ${formatIstTime(lecture.startsAt)}, ${lecture.batchName}, ${lecture.subjectName}`}
      onPress={() => onOpen(lecture)}
      className={cn('h-19 min-w-0 flex-1 justify-between rounded-lg p-1.5', off && 'bg-subtle')}
      style={off ? undefined : { backgroundColor: subjectColour(lecture.subjectName) }}
    >
      <TileText off={off} strong>
        {lecture.batchName}
      </TileText>
      <TileText off={off}>{lecture.subjectName}</TileText>
    </Pressable>
  );
});

/** White tile text on the subject colour; muted and struck through when off. */
function TileText({
  children,
  off,
  strong = false,
}: {
  children: string;
  off: boolean;
  strong?: boolean;
}) {
  return (
    <RNText
      numberOfLines={strong ? 2 : 1}
      className={cn(
        'text-caption',
        strong ? 'font-bold' : 'font-semibold opacity-85',
        off && 'text-muted line-through',
      )}
      style={off ? undefined : { color: SUBJECT_INK }}
    >
      {children}
    </RNText>
  );
}

/**
 * Web grid (canvas .wk): a hairline-bordered table, 64 px time column,
 * grey upper-case day heads, 76 px cells holding lecture tiles.
 */
export function WideWeekGrid({
  days,
  cells,
  onOpen,
}: {
  days: string[];
  cells: WeekCells;
  onOpen: (lecture: Lecture) => void;
}) {
  const { t } = useTranslation();
  return (
    <View className="overflow-hidden rounded-card border border-default">
      <View className="flex-row bg-subtle">
        <View className="w-16" />
        {days.map((day) => (
          <View key={day} className="min-w-0 flex-1 border-l border-default px-2 py-2.5">
            <Text variant="eyebrow" tone="muted" numberOfLines={1}>
              {dayHead(day, true)}
            </Text>
          </View>
        ))}
      </View>
      {cells.times.map((time) => {
        return (
          <View key={time} className="flex-row border-t border-default">
            <View className="w-16 p-1.5">
              <Text variant="caption" tone="muted" className="font-semibold" numeric>
                {clock12(time, true)}
              </Text>
            </View>
            {days.map((day) => (
              <View
                key={day}
                className="min-h-19 min-w-0 flex-1 gap-1 border-l border-default p-1.5"
              >
                {cells.at(day, time).map((lecture) => (
                  <Pressable
                    key={lecture.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${formatDayShort(day)}, ${formatIstTime(lecture.startsAt)}, ${lecture.batchName}, ${lecture.subjectName}`}
                    onPress={() => onOpen(lecture)}
                    className={cn(
                      'flex-1 rounded-lg px-2.5 py-2 hover:opacity-90',
                      isOff(lecture) && 'bg-subtle',
                    )}
                    style={
                      isOff(lecture)
                        ? undefined
                        : { backgroundColor: subjectColour(lecture.subjectName) }
                    }
                  >
                    <TileText off={isOff(lecture)} strong>
                      {`${splitTime(lecture.startsAt)[0]} ${lecture.batchName}`}
                    </TileText>
                    <TileText off={isOff(lecture)}>
                      {lecture.roomName ?? t('timetable.online')}
                    </TileText>
                  </Pressable>
                ))}
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}
