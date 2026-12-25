import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text as RNText, View } from 'react-native';

import { Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatIstTime, fromIsoDate, istClock, istDate } from '@/lib/dates';
import type { Lecture } from '@/services/timetableApi';
import { SUBJECT_INK, subjectColour } from '@/theme/subjects';

const HEAD = new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'UTC' });

/** "9:00 am" → "9 AM", "2:30 pm" → "2:30 PM" (canvas `.wk .tm`). */
function rowTime(at: string): string {
  return formatIstTime(at).replace(':00', '').toUpperCase();
}

/** "9:00 am" → "9:00" (the bold line of a block). */
function clock(at: string): string {
  return formatIstTime(at).split(' ')[0] ?? '';
}

/**
 * The week as a grid (canvas W-S-Timetable `.wk`): a 64 px time column and
 * one column per day, a row for each start time. Each lecture is a block
 * in its subject's colour; cancelled ones are grey and struck through.
 */
export function WeekGrid({
  days,
  lectures,
  onPress,
}: {
  days: string[];
  lectures: Lecture[];
  onPress: (lecture: Lecture) => void;
}) {
  const { t } = useTranslation();
  const starts = [...new Set(lectures.map((lecture) => istClock(lecture.startsAt)))].sort();
  return (
    <View className="overflow-hidden rounded-card border border-default">
      <View className="flex-row bg-subtle">
        <View className="w-16" />
        {days.map((day) => (
          <View key={day} className="min-w-0 flex-1 border-l border-default px-2 py-2.5">
            <Text variant="eyebrow" tone="muted" numberOfLines={1}>
              {`${HEAD.format(fromIsoDate(day))} ${Number(day.slice(8))}`}
            </Text>
          </View>
        ))}
      </View>
      {starts.length === 0 ? (
        <View className="border-t border-default px-4 py-9">
          <Text variant="small" tone="muted" className="text-center">
            {t('timetable.student.noneThisWeek')}
          </Text>
        </View>
      ) : (
        starts.map((start) => {
          const inRow = lectures.filter((lecture) => istClock(lecture.startsAt) === start);
          return (
            <View key={start} className="min-h-18 flex-row border-t border-default">
              <View className="w-16 p-1.5">
                <Text variant="caption" tone="muted" className="font-semibold" numeric>
                  {rowTime(inRow[0]?.startsAt ?? '')}
                </Text>
              </View>
              {days.map((day) => (
                <View key={day} className="min-w-0 flex-1 gap-1 border-l border-default p-1.5">
                  {inRow
                    .filter((lecture) => istDate(lecture.startsAt) === day)
                    .map((lecture) => (
                      <Block key={lecture.id} lecture={lecture} onPress={onPress} />
                    ))}
                </View>
              ))}
            </View>
          );
        })
      )}
    </View>
  );
}

const Block = memo(function Block({
  lecture,
  onPress,
}: {
  lecture: Lecture;
  onPress: (lecture: Lecture) => void;
}) {
  const { t } = useTranslation();
  const off = lecture.status === 'cancelled' || lecture.onHoliday;
  const place = lecture.roomName ?? t('timetable.online');
  const ink = off ? undefined : { color: SUBJECT_INK };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        formatIstTime(lecture.startsAt),
        lecture.subjectName,
        lecture.teacherName,
        place,
        off ? t('timetable.cancelled') : null,
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={() => onPress(lecture)}
      className={cn(
        'flex-1 rounded-lg px-2.5 py-2 hover:opacity-90 active:opacity-80',
        off && 'bg-subtle',
      )}
      style={off ? undefined : { backgroundColor: subjectColour(lecture.subjectName) }}
    >
      <RNText
        numberOfLines={1}
        className={cn('font-bold text-small', off && 'text-muted line-through')}
        style={ink}
      >
        {`${clock(lecture.startsAt)} ${lecture.subjectName}`}
      </RNText>
      <RNText
        numberOfLines={1}
        className={cn('font-sans text-small', off && 'text-muted line-through')}
        style={ink}
      >
        {place}
      </RNText>
    </Pressable>
  );
});
