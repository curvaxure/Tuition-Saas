import { router } from 'expo-router';
import { CalendarOff, ClipboardList, Megaphone } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { StatCard } from '@/components/charts/StatCard';
import { PageBody, QueryView } from '@/components/editor';
import { Button, Card, Heading, ListItem, Text } from '@/components/ui';
import { useAnnouncements } from '@/features/announcements/queries';
import { dueWhen } from '@/features/assignments/AssignmentsTab';
import { useDueWork } from '@/features/assignments/queries';
import { attendanceYearStart, summarise } from '@/features/attendance/MyAttendanceScreen';
import { useStudentAttendance } from '@/features/attendance/queries';
import { useSession } from '@/features/auth/SessionProvider';
import { useMyDetails } from '@/features/profile/queries';
import { useAcademicYears } from '@/features/shell/queries';
import { LectureCard } from '@/features/timetable/LectureCard';
import { useLectures } from '@/features/timetable/queries';
import { formatDate, istDate, todayIst } from '@/lib/dates';
import { firstName } from '@/lib/names';
import { useFeature } from '@/lib/useFeature';

/** Rows shown per list on Home; the rest are one tap away. */
const SHOWN = 3;

/**
 * The student's Home: today's lectures, attendance this year, work due
 * and the latest updates. No fee information here, ever (ui-context.md).
 */
export function StudentHomeScreen() {
  const { t } = useTranslation();
  const { state } = useSession();
  const studentId = state.status === 'signedIn' ? state.user.userId : '';
  const name = state.status === 'signedIn' ? firstName(state.user.profile.fullName) : '';
  const selfAbsence = useFeature('selfAbsence');
  const today = todayIst();
  const details = useMyDetails();
  const years = useAcademicYears();
  const lectures = useLectures(today, today, {});
  const marks = useStudentAttendance(
    studentId,
    attendanceYearStart(years.data ?? [], today),
    today,
  );
  const due = useDueWork();
  const updates = useAnnouncements('published', null);
  const attendance = summarise(marks.data ?? []);
  const dueList = due.data ?? [];

  return (
    <PageBody>
      <View className="gap-1">
        <Heading variant="title">{t('home.hello', { name })}</Heading>
        {details.data?.student?.batch ? (
          <Text tone="secondary">{details.data.student.batch}</Text>
        ) : null}
      </View>

      <View className="max-w-reading flex-row gap-3">
        <StatCard
          label={t('home.attendance')}
          value={attendance.percent === null ? '–' : `${attendance.percent}%`}
          sub={t('home.attendanceSub', {
            attended: attendance.attended,
            count: attendance.marked,
          })}
        />
        <StatCard
          label={t('home.due')}
          value={due.data ? String(dueList.length) : '–'}
          sub={t('home.dueSub')}
        />
      </View>

      <View className="max-w-reading gap-3">
        <Heading variant="heading">{t('home.today')}</Heading>
        <QueryView
          pending={lectures.isPending}
          error={lectures.isError}
          onRetry={() => void lectures.refetch()}
        >
          {(lectures.data ?? []).length === 0 ? (
            <Text tone="muted" variant="small">
              {t('home.noLectures')}
            </Text>
          ) : (
            (lectures.data ?? []).map((lecture) => (
              <LectureCard
                key={lecture.id}
                lecture={lecture}
                onPress={() =>
                  router.push({
                    pathname: '/student/timetable/lecture/[id]',
                    params: { id: lecture.id },
                  })
                }
              />
            ))
          )}
        </QueryView>
      </View>

      <View className="max-w-reading gap-3">
        <Heading variant="heading">{t('home.dueSoon')}</Heading>
        <QueryView pending={due.isPending} error={due.isError} onRetry={() => void due.refetch()}>
          {dueList.length === 0 ? (
            <Text tone="muted" variant="small">
              {t('home.nothingDue')}
            </Text>
          ) : (
            <Card padded={false} className="gap-0">
              {dueList.slice(0, SHOWN).map((row, index) => (
                <ListItem
                  key={row.id}
                  icon={ClipboardList}
                  title={row.title}
                  subtitle={`${row.subjectName} · ${t('assignments.due', { when: dueWhen(row.dueAt) })}`}
                  onPress={() =>
                    router.push({
                      pathname: '/student/classroom/assignment/[id]',
                      params: { id: row.id },
                    } as never)
                  }
                  className={index > 0 ? 'border-t border-default' : undefined}
                />
              ))}
            </Card>
          )}
        </QueryView>
      </View>

      <View className="max-w-reading gap-3">
        <Heading variant="heading">{t('home.updates')}</Heading>
        <QueryView
          pending={updates.isPending}
          error={updates.isError}
          onRetry={() => void updates.refetch()}
        >
          {(updates.data ?? []).length === 0 ? (
            <Text tone="muted" variant="small">
              {t('home.noUpdates')}
            </Text>
          ) : (
            <Card padded={false} className="gap-0">
              {(updates.data ?? []).slice(0, SHOWN).map((post, index) => (
                <ListItem
                  key={post.id}
                  icon={Megaphone}
                  title={post.title}
                  subtitle={formatDate(istDate(post.publishedAt ?? post.createdAt))}
                  onPress={() => router.push('/student/announcements' as never)}
                  className={index > 0 ? 'border-t border-default' : undefined}
                />
              ))}
            </Card>
          )}
        </QueryView>
      </View>

      {selfAbsence ? (
        <View className="flex-row">
          <Button
            label={t('home.absent')}
            icon={CalendarOff}
            variant="secondary"
            onPress={() => router.push('/student/me/leave-new' as never)}
          />
        </View>
      ) : null}
    </PageBody>
  );
}
