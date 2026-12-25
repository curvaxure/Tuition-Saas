import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, ClipboardCheck, Video } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { PageBody, QueryView } from '@/components/editor';
import { Button, Card, Heading, StatusLabel, Text, useToast } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { formatDate, formatIstTime, isoWeekday, istDate, weekdayName } from '@/lib/dates';

import { ClassNoteCard } from '@/features/content/ClassNoteCard';

import { LectureChanges } from './LectureChanges';
import { LectureRequestCard } from '@/features/policies/LectureRequestCard';
import {
  useAttendanceWindow,
  useLectureChangePolicy,
} from '@/features/policies/useTeacherPolicies';

import { useLecture } from './queries';

function hostOf(link: string): string {
  return /^https:\/\/([^/?#]+)/.exec(link)?.[1] ?? link;
}

/**
 * One lecture: when, who, where, its status and the Join button for
 * online classes. The lecture's teacher may cancel, move or restore it
 * before it starts (Unit 15).
 */
export function LectureDetailScreen({ section }: { section: 'student' | 'teacher' }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const lecture = useLecture(id);
  // When the screen opened; a lecture that has started cannot change.
  const [openedAt] = useState(() => Date.now());
  const { state } = useSession();
  const userId = state.status === 'signedIn' ? state.user.userId : '';
  const changePolicy = useLectureChangePolicy();
  const window = useAttendanceWindow();
  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace(`/${section}/timetable`);

  const data = lecture.data;
  const day = data ? istDate(data.startsAt) : '';
  const live = data !== undefined && data.status === 'scheduled' && !data.onHoliday;
  const ownUpcoming =
    section === 'teacher' &&
    data !== undefined &&
    data.teacherId === userId &&
    new Date(data.startsAt).getTime() > openedAt;
  // Policy "Teachers cancel or move their own lecture": allowed changes it
  // here; needs approval sends a request to the office.
  const canChange = ownUpcoming && changePolicy === 'allowed';
  const canRequest = ownUpcoming && changePolicy === 'approval' && data.status === 'scheduled';
  // Attendance: the lecture's teacher, from its start, when the centre's
  // policy lets teachers mark and within its window.
  const canMark =
    section === 'teacher' &&
    live &&
    data.teacherId === userId &&
    window.allowed &&
    Date.parse(data.startsAt) <= openedAt &&
    Date.parse(data.endsAt) + window.closesAfterMs > openedAt;

  const join = (link: string) =>
    Linking.openURL(link).catch(() => toast.show(t('timetable.detail.openFailed'), 'error'));

  return (
    <PageBody>
      <View className="flex-row">
        <Button label={t('nav.timetable')} icon={ArrowLeft} variant="ghost" onPress={goBack} />
      </View>
      <QueryView
        pending={lecture.isPending}
        error={lecture.isError}
        onRetry={() => void lecture.refetch()}
      >
        {data ? (
          <Card className="w-full max-w-reading gap-4">
            <View className="gap-1">
              <Heading variant="title">{data.subjectName}</Heading>
              <Text tone="secondary">{data.batchName}</Text>
            </View>
            {data.status === 'cancelled' ? (
              <StatusLabel
                status="cancelled"
                label={
                  data.cancelReason
                    ? t('timetable.detail.cancelledBecause', { reason: data.cancelReason })
                    : t('timetable.cancelled')
                }
              />
            ) : data.onHoliday ? (
              <StatusLabel
                status="cancelled"
                label={t('timetable.holiday', { reason: data.holidayReason ?? '' })}
              />
            ) : null}
            <View className="gap-3">
              <Detail
                label={t('timetable.detail.when')}
                value={`${weekdayName(isoWeekday(day))}, ${formatDate(day)} · ${formatIstTime(data.startsAt)} – ${formatIstTime(data.endsAt)}`}
              />
              <Detail label={t('timetable.detail.teacher')} value={data.teacherName} />
              <Detail
                label={t('timetable.detail.where')}
                value={data.roomName ?? t('timetable.online')}
              />
            </View>
            {canMark ? (
              <View className="flex-row">
                <Button
                  label={t('today.mark')}
                  icon={ClipboardCheck}
                  onPress={() =>
                    router.push({
                      pathname: '/teacher/timetable/attendance/[id]',
                      params: { id: data.id },
                    })
                  }
                />
              </View>
            ) : null}
            {data.meetLink && live ? (
              <View className="gap-1">
                <Button
                  label={t('timetable.detail.join')}
                  icon={Video}
                  onPress={() => void join(data.meetLink ?? '')}
                />
                <Text variant="small" tone="muted">
                  {t('timetable.detail.opens', { host: hostOf(data.meetLink) })}
                </Text>
              </View>
            ) : null}
          </Card>
        ) : null}
        {data ? (
          <ClassNoteCard
            lecture={data}
            canWrite={section === 'teacher' && live && Date.parse(data.startsAt) <= openedAt}
          />
        ) : null}
        {data && canChange ? <LectureChanges lecture={data} allowMove /> : null}
        {data && canRequest ? <LectureRequestCard lecture={data} /> : null}
      </QueryView>
    </PageBody>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View className="gap-1">
      <Text variant="small" tone="secondary" className="font-semibold">
        {label}
      </Text>
      <Text>{value}</Text>
    </View>
  );
}
