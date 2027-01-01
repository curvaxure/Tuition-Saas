import { router } from 'expo-router';
import { CalendarCheck, CalendarOff, ChevronRight, FileText } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Card, Icon, ListItem, StatusLabel, Text } from '@/components/ui';
import { useAnnouncements } from '@/features/announcements/queries';
import { dueWhen } from '@/features/assignments/AssignmentsTab';
import { useDueWork } from '@/features/assignments/queries';
import { formatMarks } from '@/features/assignments/schema';
import { attendanceYearStart, summarise } from '@/features/attendance/MyAttendanceScreen';
import { useStudentAttendance } from '@/features/attendance/queries';
import { useSession } from '@/features/auth/SessionProvider';
import { useExamResults } from '@/features/exams/queries';
import { examTotal } from '@/features/exams/schema';
import { useAcademicYears } from '@/features/shell/queries';
import {
  CardHead,
  Eyebrow,
  SectionHead,
  StatTile,
  StudentBody,
  SubjectTile,
} from '@/features/student/parts';
import { LectureCard, LectureRow, useNow } from '@/features/student/lectures';
import { postFrom, postIcon } from '@/features/student/updates';
import { useLectures } from '@/features/timetable/queries';
import { cn } from '@/lib/cn';
import { formatDayLong, formatDayShort, todayIst } from '@/lib/dates';
import { firstName } from '@/lib/names';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useSelfAbsence } from '@/features/policies/useSelfAbsence';
import type { Announcement } from '@/services/announcementsApi';
import type { DueWork } from '@/services/assignmentsApi';
import type { Lecture } from '@/services/timetableApi';

import { AbsentSheet } from './AbsentSheet';

/** Rows shown per list on Home; the rest are one tap away. */
const SHOWN = 3;

const openLecture = (lecture: Lecture) =>
  router.push({ pathname: '/student/timetable/lecture/[id]', params: { id: lecture.id } });
const openAssignment = (row: DueWork) =>
  router.push({ pathname: '/student/classroom/assignment/[id]', params: { id: row.id } } as never);
const openUpdates = () => router.push('/student/announcements' as never);

/**
 * The student's Home (canvas S-Home, W-S-Home): the greeting, attendance
 * and work to turn in (and the last test on wide screens), today's
 * lectures, work due soon, the latest updates and "I will be absent". No
 * fee information here, ever (ui-context.md).
 */
export function StudentHomeScreen() {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const { state } = useSession();
  const studentId = state.status === 'signedIn' ? state.user.userId : '';
  const name = state.status === 'signedIn' ? firstName(state.user.profile.fullName) : '';
  const selfAbsence = useSelfAbsence() === true;
  const [absent, setAbsent] = useState(false);
  const today = todayIst();
  const years = useAcademicYears();
  const lectures = useLectures(today, today, {});
  const marks = useStudentAttendance(
    studentId,
    attendanceYearStart(years.data ?? [], today),
    today,
  );
  const due = useDueWork();
  const updates = useAnnouncements('published', null);
  const exams = useExamResults(null, undefined, wide);
  const attendance = summarise(marks.data ?? []);
  const dueList = due.data ?? [];
  const todays = lectures.data ?? [];
  const posts = (updates.data ?? []).slice(0, SHOWN);
  const lastExam = [...(exams.data ?? [])]
    .reverse()
    .map((exam) => ({ exam, total: examTotal(exam) }))
    .find((row) => row.total !== null);
  const now = useNow();

  const stats = (
    <View className="flex-row gap-3 tablet:gap-3.5">
      <StatTile
        yellow
        label={t('home.attendanceShort')}
        value={attendance.percent === null ? '–' : `${attendance.percent}%`}
        sub={t('home.attendanceSub', { attended: attendance.attended, count: attendance.marked })}
        icon={<Icon icon={CalendarCheck} size={20} tone="onAccent" />}
        onPress={() => router.push('/student/me/attendance')}
      />
      <StatTile
        label={t('home.due')}
        value={due.data ? String(dueList.length) : '–'}
        sub={t('home.dueSub')}
        icon={<Icon icon={FileText} size={20} tone="accent2" />}
        onPress={() => router.push('/student/classroom' as never)}
      />
      {wide && lastExam?.total ? (
        <StatTile
          label={t('home.lastTest')}
          value={formatMarks(lastExam.total.marks)}
          unit={`/${lastExam.total.max}`}
          sub={lastExam.exam.name}
          onPress={() => router.push('/student/me/exams')}
        />
      ) : null}
    </View>
  );

  const greeting = (
    <View>
      <Text variant="caption" tone="muted">
        {wide ? formatDayLong(today) : formatDayShort(today)}
      </Text>
      <Text accessibilityRole="header" variant="page">
        {t('home.hello', { name })}
      </Text>
    </View>
  );

  const absentButton = selfAbsence ? (
    <Pressable
      accessibilityRole="button"
      onPress={() => setAbsent(true)}
      className="min-h-12 w-full flex-row items-center justify-center gap-2 rounded-xl bg-accent2-soft px-5 hover:opacity-90 active:opacity-80"
    >
      <Icon icon={CalendarOff} size={20} tone="accent2" />
      <Text tone="accent2" className="font-bold">
        {t('home.absent')}
      </Text>
    </Pressable>
  ) : null;

  const lectureList = (
    <QueryView
      pending={lectures.isPending}
      error={lectures.isError}
      onRetry={() => void lectures.refetch()}
    >
      {todays.length === 0 ? (
        <Text tone="muted" variant="small" className={wide ? 'px-4 pb-4' : undefined}>
          {t('home.noLectures')}
        </Text>
      ) : wide ? (
        todays.map((lecture, index) => (
          <LectureRow
            key={lecture.id}
            lecture={lecture}
            divider={index > 0}
            now={now}
            onPress={() => openLecture(lecture)}
          />
        ))
      ) : (
        todays.map((lecture) => (
          <LectureCard
            key={lecture.id}
            lecture={lecture}
            withStatus
            now={now}
            onPress={() => openLecture(lecture)}
          />
        ))
      )}
    </QueryView>
  );

  const dueRows = (
    <QueryView pending={due.isPending} error={due.isError} onRetry={() => void due.refetch()}>
      {dueList.length === 0 ? (
        <Text tone="muted" variant="small" className={wide ? 'px-4 pb-4' : 'px-4 py-3'}>
          {t('home.nothingDue')}
        </Text>
      ) : (
        dueList
          .slice(0, SHOWN)
          .map((row, index) => (
            <ListItem
              key={row.id}
              left={<SubjectTile name={row.subjectName} size={40} />}
              title={row.title}
              subtitle={t('assignments.due', { when: dueWhen(row.dueAt) })}
              right={<StatusLabel status="notSubmitted" />}
              divider={index > 0}
              onPress={() => openAssignment(row)}
            />
          ))
      )}
    </QueryView>
  );

  const sheet = <AbsentSheet visible={absent} onClose={() => setAbsent(false)} />;

  if (wide) {
    return (
      <StudentBody>
        {greeting}
        {stats}
        <View className="flex-row items-start gap-4.5">
          <View className="min-w-0 flex-1 gap-4">
            <Card padded={false}>
              <CardHead
                title={`${t('home.today')} · ${formatDayShort(today)}`}
                link={t('home.week')}
                onLink={() => router.push('/student/timetable')}
              />
              {lectureList}
            </Card>
            <Card padded={false}>
              <CardHead title={t('home.dueSoon')} />
              {dueRows}
            </Card>
          </View>
          <View className="w-aside gap-4">
            <Card padded={false}>
              <CardHead title={t('home.updates')} link={t('home.seeAll')} onLink={openUpdates} />
              <UpdateList
                rows={posts}
                pending={updates.isPending}
                error={updates.isError}
                onRetry={() => void updates.refetch()}
                wide
              />
            </Card>
            {absentButton}
          </View>
        </View>
        {sheet}
      </StudentBody>
    );
  }

  return (
    <StudentBody>
      {greeting}
      {stats}
      <SectionHead
        title={t('home.today')}
        link={t('home.week')}
        onLink={() => router.push('/student/timetable')}
      />
      {lectureList}
      <Eyebrow>{t('home.dueSoon')}</Eyebrow>
      <Card padded={false}>{dueRows}</Card>
      <SectionHead
        title={t('home.updatesRecent', { count: SHOWN })}
        link={t('home.all')}
        onLink={openUpdates}
      />
      <Card padded={false}>
        <UpdateList
          rows={posts}
          pending={updates.isPending}
          error={updates.isError}
          onRetry={() => void updates.refetch()}
        />
        {posts.length > 0 ? (
          <Pressable
            accessibilityRole="link"
            onPress={openUpdates}
            className="min-h-11 flex-row items-center justify-center gap-1.5 bg-accent-soft p-2.5 hover:opacity-90 active:opacity-80"
          >
            <Text variant="label" className="font-bold">
              {t('home.seeAllUpdates')}
            </Text>
            <Icon icon={ChevronRight} size={16} />
          </Pressable>
        ) : null}
      </Card>
      {absentButton}
      {sheet}
    </StudentBody>
  );
}

/** The latest posts: tile, title and "Office · Today" (canvas S-Home, W-S-Home). */
function UpdateList({
  rows,
  pending,
  error,
  onRetry,
  wide = false,
}: {
  rows: Announcement[];
  pending: boolean;
  error: boolean;
  onRetry: () => void;
  wide?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <QueryView pending={pending} error={error} onRetry={onRetry}>
      {rows.length === 0 ? (
        <Text tone="muted" variant="small" className={cn('px-4', wide ? 'pb-4' : 'py-3')}>
          {t('home.noUpdates')}
        </Text>
      ) : (
        rows.map((post, index) => {
          const { icon, tone } = postIcon(post);
          return wide ? (
            <ListItem
              key={post.id}
              icon={icon}
              iconTone={tone}
              title={post.title}
              subtitle={postFrom(t, post, true)}
              divider={index > 0}
              onPress={openUpdates}
            />
          ) : (
            <ListItem
              key={post.id}
              icon={icon}
              iconTone={tone}
              title={post.title}
              subtitle={postFrom(t, post)}
              divider={index > 0}
              right={<View />}
              onPress={openUpdates}
            />
          );
        })
      )}
    </QueryView>
  );
}
