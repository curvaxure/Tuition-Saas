// A student's lectures as the canvas draws them: S-Home and S-Timetable
// cards (time column, subject tile, teacher and room, a status line), the
// web rows of W-S-Home, the status word and the Join button.
import type { TFunction } from 'i18next';
import { Check, ChevronRight, Video } from 'lucide-react-native';
import { memo, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, View } from 'react-native';

import { Button, Icon, StatusLabel, Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatIstTime } from '@/lib/dates';
import type { Lecture } from '@/services/timetableApi';

import { SubjectTile, TimeColumn } from './parts';

/** Minutes before the start when a lecture counts as "starting soon". */
const SOON_MINUTES = 60;

/** The time now, moved on every minute, so "Starts in 40 min" stays true. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

export type LectureState =
  | { kind: 'off' }
  | { kind: 'now' }
  | { kind: 'soon'; minutes: number }
  | { kind: 'upcoming' }
  | { kind: 'over' };

/** Where a lecture stands at `now`: cancelled, on now, starting soon, later or over. */
export function lectureState(lecture: Lecture, now: number): LectureState {
  if (lecture.status === 'cancelled' || lecture.onHoliday) return { kind: 'off' };
  const start = new Date(lecture.startsAt).getTime();
  const end = new Date(lecture.endsAt).getTime();
  if (now >= end) return { kind: 'over' };
  if (now >= start) return { kind: 'now' };
  const minutes = Math.ceil((start - now) / 60000);
  return minutes <= SOON_MINUTES ? { kind: 'soon', minutes } : { kind: 'upcoming' };
}

/** "Mr Rao · Room 2", or "Online · Ms Fernandes" for a lecture with no room. */
export function useLectureLine(): (lecture: Lecture) => string {
  const { t } = useTranslation();
  return (lecture) =>
    lecture.roomName
      ? `${lecture.teacherName} · ${lecture.roomName}`
      : `${t('timetable.online')} · ${lecture.teacherName}`;
}

/**
 * Why a lecture is off: "Holiday: Christmas" for a holiday, else
 * "Cancelled" (R3L-7: a holiday read as "Cancelled" to screen readers).
 */
export function offLabel(lecture: Lecture, t: TFunction): string {
  return lecture.onHoliday && lecture.status !== 'cancelled'
    ? t('timetable.holiday', { reason: lecture.holidayReason ?? '' })
    : t('timetable.cancelled');
}

/** The status word in style B (canvas `.st`). */
export function LectureStatus({ lecture, state }: { lecture: Lecture; state: LectureState }) {
  const { t } = useTranslation();
  switch (state.kind) {
    case 'off':
      return <StatusLabel status="cancelled" label={offLabel(lecture, t)} />;
    case 'now':
      return <StatusLabel status="upcoming" label={t('home.inClass')} />;
    case 'soon':
      return <StatusLabel status="upcoming" label={t('home.startsIn', { count: state.minutes })} />;
    case 'upcoming':
      return <StatusLabel status="upcoming" />;
    default:
      return (
        <View
          accessible
          accessibilityLabel={t('home.over')}
          className="flex-row items-center gap-1.5"
        >
          <Icon icon={Check} size={16} tone="muted" />
          <Text variant="label" tone="muted">
            {t('home.over')}
          </Text>
        </View>
      );
  }
}

/** Canvas `.btn.s.sm` "Join": opens the lecture's meeting link. */
export function JoinButton({ link }: { link: string }) {
  const { t } = useTranslation();
  return (
    <Button
      label={t('home.join')}
      icon={Video}
      variant="secondary"
      size="sm"
      onPress={() => void Linking.openURL(link)}
    />
  );
}

const canJoin = (lecture: Lecture, state: LectureState) =>
  Boolean(lecture.meetLink) && state.kind !== 'off' && state.kind !== 'over';

/**
 * A lecture card (canvas S-Home "Today" and S-Timetable): time column,
 * 44 px subject tile, subject, teacher and room. Home adds the status line
 * with a yellow dot when it starts soon, or Join for an online class; the
 * week view ends with a chevron.
 */
export const LectureCard = memo(function LectureCard({
  lecture,
  withStatus = false,
  now,
  onPress,
}: {
  lecture: Lecture;
  withStatus?: boolean;
  now: number;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const line = useLectureLine();
  const state = lectureState(lecture, now);
  const off = state.kind === 'off';
  const label = [
    `${formatIstTime(lecture.startsAt)} – ${formatIstTime(lecture.endsAt)}`,
    lecture.subjectName,
    line(lecture),
    off ? offLabel(lecture, t) : null,
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="flex-row items-center gap-3 rounded-card border border-default bg-surface p-4 hover:bg-subtle active:bg-subtle"
    >
      <TimeColumn at={lecture.startsAt} end={withStatus ? undefined : lecture.endsAt} />
      <SubjectTile name={lecture.subjectName} size={44} muted={off && !withStatus} />
      <View className="min-w-0 flex-1">
        <Text
          tone={off ? 'muted' : 'primary'}
          className={cn('font-bold', off && 'line-through')}
          numberOfLines={1}
        >
          {lecture.subjectName}
        </Text>
        <Text variant="small" tone="muted" numberOfLines={1}>
          {line(lecture)}
        </Text>
        {withStatus || off ? (
          <View className="mt-1">
            <LectureStatus lecture={lecture} state={state} />
          </View>
        ) : null}
      </View>
      {withStatus ? (
        canJoin(lecture, state) ? (
          <JoinButton link={lecture.meetLink ?? ''} />
        ) : state.kind === 'soon' || state.kind === 'now' ? (
          <View aria-hidden className="h-3 w-3 rounded-full bg-accent" />
        ) : null
      ) : (
        <Icon icon={ChevronRight} size={20} tone="muted" />
      )}
    </Pressable>
  );
});

/**
 * A lecture row inside a web card (canvas W-S-Home "Today"): the time in
 * bold, a 40 px subject tile, subject and teacher, the status and Join.
 */
export const LectureRow = memo(function LectureRow({
  lecture,
  divider,
  now,
  onPress,
}: {
  lecture: Lecture;
  divider: boolean;
  now: number;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const line = useLectureLine();
  const state = lectureState(lecture, now);
  const off = state.kind === 'off';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        formatIstTime(lecture.startsAt),
        lecture.subjectName,
        line(lecture),
        off ? offLabel(lecture, t) : null,
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={onPress}
      className={cn(
        'min-h-14 flex-row items-center gap-3 px-4 py-3 hover:bg-subtle active:bg-subtle',
        divider && 'border-t border-default',
      )}
    >
      <Text numeric className="w-18 font-bold">
        {formatIstTime(lecture.startsAt).toUpperCase()}
      </Text>
      <SubjectTile name={lecture.subjectName} size={40} />
      <View className="min-w-0 flex-1">
        <Text
          variant="bodyStrong"
          tone={off ? 'muted' : 'primary'}
          className={off ? 'line-through' : undefined}
          numberOfLines={1}
        >
          {lecture.subjectName}
        </Text>
        <Text variant="small" tone="muted" numberOfLines={1}>
          {line(lecture)}
        </Text>
      </View>
      <LectureStatus lecture={lecture} state={state} />
      {canJoin(lecture, state) ? <JoinButton link={lecture.meetLink ?? ''} /> : null}
    </Pressable>
  );
});
