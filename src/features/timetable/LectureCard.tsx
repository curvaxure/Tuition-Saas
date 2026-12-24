import { Repeat } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { SubjectBadge } from '@/components/SubjectArt';
import { Icon, StatusLabel, Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatIstTime } from '@/lib/dates';
import type { Lecture } from '@/services/timetableApi';

/** One lecture: time, subject, teacher, room (or online), and its status. */
export function LectureCard({
  lecture,
  showBatch = false,
  onPress,
  className,
}: {
  lecture: Lecture;
  showBatch?: boolean;
  onPress?: () => void;
  className?: string;
}) {
  const { t } = useTranslation();
  const time = `${formatIstTime(lecture.startsAt)} – ${formatIstTime(lecture.endsAt)}`;
  const off = lecture.status === 'cancelled' || lecture.onHoliday;
  const place = lecture.roomName ?? t('timetable.online');
  const status =
    lecture.status === 'cancelled'
      ? t('timetable.cancelled')
      : lecture.onHoliday
        ? t('timetable.holiday', { reason: lecture.holidayReason ?? '' })
        : null;
  const label = [
    time,
    lecture.subjectName,
    showBatch ? lecture.batchName : null,
    lecture.teacherName,
    place,
    status,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={onPress}
      className={cn(
        'flex-row gap-3 rounded-2xl border border-default bg-surface p-3',
        onPress && 'active:bg-subtle',
        className,
      )}
    >
      <SubjectBadge name={lecture.subjectName} muted={off} />
      <View className="flex-1 gap-1">
        <View className="flex-row items-center gap-2">
          <Text variant="small" tone="secondary" numeric className="flex-1 font-semibold">
            {time}
          </Text>
          {lecture.seriesId ? <Icon icon={Repeat} size={16} tone="muted" /> : null}
        </View>
        <Text
          variant="bodyStrong"
          tone={off ? 'muted' : 'primary'}
          className={off ? 'line-through' : undefined}
        >
          {lecture.subjectName}
        </Text>
        {showBatch ? (
          <Text variant="small" tone="secondary">
            {lecture.batchName}
          </Text>
        ) : null}
        <Text variant="small" tone="secondary">
          {lecture.teacherName} · {place}
        </Text>
        {status ? <StatusLabel status="cancelled" label={status} /> : null}
      </View>
    </Pressable>
  );
}
