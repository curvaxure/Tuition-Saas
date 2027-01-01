import { router, useLocalSearchParams } from 'expo-router';
import type { TFunction } from 'i18next';
import {
  CalendarOff,
  Clock,
  DoorOpen,
  FileText,
  Info,
  UserRound,
  Video,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Button, Card, Icon, IconTile, ListItem, Text, useToast } from '@/components/ui';
import { ClassNoteCard } from '@/features/content/ClassNoteCard';
import { useContentList } from '@/features/content/queries';
import {
  LectureStatus,
  lectureState,
  useNow,
  type LectureState,
} from '@/features/student/lectures';
import {
  Eyebrow,
  PageHeader,
  StickyBar,
  StudentBody,
  SubjectHero,
  timeParts,
} from '@/features/student/parts';
import { formatDayShort, istDate } from '@/lib/dates';
import { formatBytes } from '@/lib/files';
import { toAppError } from '@/lib/errors';
import { useSelfAbsence } from '@/features/policies/useSelfAbsence';
import type { Lecture } from '@/services/timetableApi';
import { openFile } from '@/services/openFile';

import { useLecture } from './queries';

function hostOf(link: string): string {
  return /^https:\/\/([^/?#]+)/.exec(link)?.[1] ?? link;
}

/**
 * A student's lecture (canvas S-Lecture): the subject banner, who, where
 * and when with its status, what was shared for this lecture, and "I'll be
 * absent" at the foot; online classes have Join.
 */
export function StudentLectureScreen() {
  const { t } = useTranslation();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const lecture = useLecture(id);
  const now = useNow();
  const selfAbsence = useSelfAbsence() === true;
  const data = lecture.data;
  const state = data ? lectureState(data, now) : null;
  const canMiss =
    selfAbsence && state !== null && (state.kind === 'soon' || state.kind === 'upcoming');

  return (
    <View className="flex-1">
      <StudentBody reading>
        <PageHeader title={t('timetable.studentLecture.title')} fallback="/student/timetable" />
        <QueryView
          pending={lecture.isPending}
          error={lecture.isError}
          onRetry={() => void lecture.refetch()}
        >
          {data && state ? <LectureBody lecture={data} state={state} /> : null}
        </QueryView>
      </StudentBody>
      {data && canMiss ? (
        <StickyBar>
          <Button
            label={t('timetable.studentLecture.absent')}
            icon={CalendarOff}
            variant="secondary"
            className="flex-1"
            onPress={() =>
              router.push({
                pathname: '/student/me/leave-new',
                params: { date: istDate(data.startsAt) },
              } as never)
            }
          />
        </StickyBar>
      ) : null}
    </View>
  );
}

function whenTitle(t: TFunction, lecture: Lecture, state: LectureState) {
  switch (state.kind) {
    case 'off':
      return lecture.cancelReason
        ? t('timetable.detail.cancelledBecause', { reason: lecture.cancelReason })
        : lecture.onHoliday
          ? t('timetable.holiday', { reason: lecture.holidayReason ?? '' })
          : t('timetable.cancelled');
    case 'now':
      return t('home.inClass');
    case 'soon':
      return t('timetable.studentLecture.startsIn', { count: state.minutes });
    case 'over':
      return t('timetable.studentLecture.over');
    default:
      return formatDayShort(istDate(lecture.startsAt));
  }
}

function LectureBody({ lecture, state }: { lecture: Lecture; state: LectureState }) {
  const { t } = useTranslation();
  const toast = useToast();
  const content = useContentList(lecture.batchId, lecture.subjectId);
  const shared = (content.data ?? []).filter(
    (item) => item.lectureId === lecture.id && item.kind !== 'class_note',
  );
  const [start, startSuffix] = timeParts(lecture.startsAt);
  const [end, endSuffix] = timeParts(lecture.endsAt);
  const time =
    startSuffix === endSuffix
      ? t('timetable.studentLecture.time', { from: start, to: `${end} ${endSuffix}` })
      : t('timetable.studentLecture.time', {
          from: `${start} ${startSuffix}`,
          to: `${end} ${endSuffix}`,
        });
  const live = state.kind !== 'off' && state.kind !== 'over';
  const join = (link: string) =>
    Linking.openURL(link).catch(() => toast.show(t('timetable.detail.openFailed'), 'error'));

  return (
    <>
      <SubjectHero
        name={lecture.subjectName}
        title={`${lecture.subjectName} · ${lecture.batchName}`}
        sub={`${formatDayShort(istDate(lecture.startsAt))} · ${time}`}
      />
      <Card padded={false}>
        <ListItem
          left={<IconTile icon={UserRound} tone="b" />}
          title={lecture.teacherName}
          subtitle={t('timetable.detail.teacher')}
        />
        <ListItem
          left={<IconTile icon={lecture.roomName ? DoorOpen : Video} tone="p" />}
          title={lecture.roomName ?? t('timetable.online')}
          subtitle={
            lecture.meetLink
              ? t('timetable.detail.opens', { host: hostOf(lecture.meetLink) })
              : t('timetable.detail.where')
          }
          divider
          right={
            lecture.meetLink && live ? (
              <Button
                label={t('home.join')}
                icon={Video}
                variant="secondary"
                size="sm"
                onPress={() => void join(lecture.meetLink ?? '')}
              />
            ) : (
              <View />
            )
          }
        />
        <ListItem
          left={<IconTile icon={Clock} tone="a" />}
          title={whenTitle(t, lecture, state)}
          subtitle={t('timetable.studentLecture.marked')}
          subtitleLines={2}
          divider
          right={<LectureStatus lecture={lecture} state={state} />}
        />
      </Card>
      {shared.length > 0 ? (
        <>
          <Eyebrow>{t('timetable.studentLecture.forThis')}</Eyebrow>
          <Card padded={false}>
            {shared.map((item, index) => (
              <ListItem
                key={item.id}
                left={<IconTile icon={item.kind === 'recording' ? Video : FileText} tone="y" />}
                title={item.title ?? ''}
                subtitle={
                  item.kind === 'recording'
                    ? t('timetable.studentLecture.recording')
                    : formatBytes(item.fileSize ?? 0)
                }
                divider={index > 0}
                onPress={() =>
                  item.kind === 'note' && item.fileId
                    ? void openFile(item.fileId).catch((error: unknown) =>
                        toast.show(t(toAppError(error).messageKey), 'error'),
                      )
                    : router.push({
                        pathname: '/student/classroom/[batchId]/[subjectId]',
                        params: { batchId: lecture.batchId, subjectId: lecture.subjectId },
                      } as never)
                }
              />
            ))}
          </Card>
        </>
      ) : null}
      <ClassNoteCard lecture={lecture} canWrite={false} />
      {live ? (
        <Card tone="accentSoft" className="flex-row items-center gap-3">
          <Icon icon={Info} size={20} tone="accent" />
          <Text variant="label" tone="secondary" className="flex-1 font-sans">
            {t('timetable.studentLecture.cantCome')}
          </Text>
        </Card>
      ) : null}
    </>
  );
}
