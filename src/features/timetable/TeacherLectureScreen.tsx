import { router, useLocalSearchParams } from 'expo-router';
import { ClipboardCheck, DoorOpen, Link2, Users, Video, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Text as RNText, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Button, Card, EmptyState, ListItem, StatusLabel, useToast } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { ClassNoteCard } from '@/features/content/ClassNoteCard';
import { LectureRequestCard } from '@/features/policies/LectureRequestCard';
import {
  useAttendanceWindow,
  useLectureChangePolicy,
} from '@/features/policies/useTeacherPolicies';
import { SUBJECT_GLYPH } from '@/features/teacher/subjectGlyph';
import { BackRow, Eyebrow, StickyBar, TeacherPage } from '@/features/teacher/parts';
import { formatDayShort, formatIstTime, istDate } from '@/lib/dates';
import type { Lecture } from '@/services/timetableApi';
import { SUBJECT_INK, subjectColour, subjectKind } from '@/theme/subjects';

import { LectureChanges } from './LectureChanges';
import { useLecture } from './queries';

function hostOf(link: string): string {
  return /^https:\/\/([^/?#]+)/.exec(link)?.[1] ?? link;
}

/**
 * One of the teacher's lectures (canvas T-Lecture): the subject banner,
 * room and meeting link, the class note, Cancel / Reschedule before it
 * starts (or a request to the office, by the centre's policy) and Mark
 * attendance in the bar at the foot while it can be saved.
 */
export function TeacherLectureScreen() {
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
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/teacher/timetable'));

  const data = lecture.data;
  const live = data !== undefined && data.status === 'scheduled' && !data.onHoliday;
  const own = data !== undefined && data.teacherId === userId;
  const ownUpcoming = own && Date.parse(data.startsAt) > openedAt;
  const canChange = ownUpcoming && changePolicy === 'allowed';
  const canRequest = ownUpcoming && changePolicy === 'approval' && data.status === 'scheduled';
  const canMark =
    live &&
    own &&
    window.allowed &&
    Date.parse(data.startsAt) <= openedAt &&
    Date.parse(data.endsAt) + window.closesAfterMs > openedAt;
  const join = (link: string) =>
    Linking.openURL(link).catch(() => toast.show(t('timetable.detail.openFailed'), 'error'));

  return (
    <View className="flex-1">
      <TeacherPage narrow>
        <BackRow title={t('timetable.teacher.lecture')} onBack={goBack} />
        <QueryView
          pending={lecture.isPending}
          error={lecture.isError}
          onRetry={() => void lecture.refetch()}
        >
          {data ? (
            <>
              <LectureBanner lecture={data} />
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
              <Card padded={false}>
                <ListItem
                  icon={data.roomName ? DoorOpen : Video}
                  iconTone="p"
                  title={data.roomName ?? t('timetable.online')}
                  subtitle={data.batchName}
                />
                {own ? null : (
                  <ListItem
                    divider
                    icon={Users}
                    iconTone="n"
                    title={data.teacherName}
                    subtitle={t('timetable.detail.teacher')}
                  />
                )}
                {data.meetLink ? (
                  <ListItem
                    divider
                    icon={Link2}
                    iconTone="b"
                    title={t('timetable.teacher.meetLink')}
                    subtitle={hostOf(data.meetLink)}
                    right={
                      live ? (
                        <Button
                          label={t('timetable.teacher.join')}
                          size="sm"
                          variant="secondary"
                          onPress={() => void join(data.meetLink ?? '')}
                        />
                      ) : undefined
                    }
                  />
                ) : null}
              </Card>
              <Eyebrow title={t('timetable.teacher.content')} />
              <ClassNoteCard
                lecture={data}
                canWrite={live && own && Date.parse(data.startsAt) <= openedAt}
              />
              {canChange ? <LectureChanges lecture={data} allowMove compact /> : null}
              {canRequest ? <LectureRequestCard lecture={data} /> : null}
            </>
          ) : (
            <EmptyState icon={X} message={t('timetable.teacher.notFound')} />
          )}
        </QueryView>
      </TeacherPage>
      {data && canMark ? (
        <StickyBar>
          <Button
            label={t('today.mark')}
            icon={ClipboardCheck}
            size="lg"
            fullWidth
            onPress={() =>
              router.push({
                pathname: '/teacher/timetable/attendance/[id]',
                params: { id: data.id },
              })
            }
          />
        </StickyBar>
      ) : null}
    </View>
  );
}

/**
 * Canvas .banner: the subject's colour, radius 20, 18 padding, a large
 * faint picture on the right, "10B · Maths" 20/26 bold and the date and
 * time under it.
 */
function LectureBanner({ lecture }: { lecture: Lecture }) {
  const Glyph = SUBJECT_GLYPH[subjectKind(lecture.subjectName)];
  const off = lecture.status === 'cancelled' || lecture.onHoliday;
  return (
    <View
      className="min-h-24 justify-end overflow-hidden rounded-3xl p-4.5"
      style={{ backgroundColor: subjectColour(lecture.subjectName), opacity: off ? 0.6 : 1 }}
    >
      <View pointerEvents="none" aria-hidden className="absolute -right-4 -top-6 opacity-20">
        <Glyph size={140} color={SUBJECT_INK} strokeWidth={1.5} />
      </View>
      <RNText
        accessibilityRole="header"
        className={`font-bold text-title ${lecture.status === 'cancelled' ? 'line-through' : ''}`}
        style={{ color: SUBJECT_INK }}
      >
        {`${lecture.batchName} · ${lecture.subjectName}`}
      </RNText>
      <RNText className="font-sans text-small opacity-90" style={{ color: SUBJECT_INK }}>
        {`${formatDayShort(istDate(lecture.startsAt))} · ${formatIstTime(lecture.startsAt)} – ${formatIstTime(lecture.endsAt)}`}
      </RNText>
    </View>
  );
}
