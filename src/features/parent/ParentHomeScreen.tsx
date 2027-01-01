import { router } from 'expo-router';
import { Award, CalendarDays, ChevronDown, Megaphone } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { SubjectBadge } from '@/components/SubjectArt';
import { Button, Icon, StatusLabel, Text } from '@/components/ui';
import { attendanceYearStart, summarise } from '@/features/attendance/MyAttendanceScreen';
import { useStudentAttendance } from '@/features/attendance/queries';
import { useSession } from '@/features/auth/SessionProvider';
import { useExamResults } from '@/features/exams/queries';
import { useStudentFees } from '@/features/fees/queries';
import { useAcademicYears } from '@/features/shell/queries';
import {
  formatDayLong,
  formatDayShort,
  formatDayShortYear,
  formatIstTime,
  todayIst,
} from '@/lib/dates';
import { formatRupees } from '@/lib/money';
import { firstName } from '@/lib/names';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { Child, ChildLecture, ChildUpdate } from '@/services/parentApi';

import { childLine } from './ChildSwitchSheet';
import { examScore, lectureStatus, nextDue, publishedExams, subjectPercent } from './logic';
import { ParentFrame } from './ParentFrame';
import { Body, Eyebrow, IconTile, InitialsAvatar, Panel, Row, Section, StatTile } from './parts';
import { useChildLeave, useChildLectures, useChildUpdates } from './queries';
import { updateFrom } from './updates';

/**
 * The parent's Home (canvas P-Home, W-P-Home): the child shown, their
 * attendance and fees due, today's classes, the latest result, updates
 * and Apply for leave.
 */
export function ParentHomeScreen() {
  const { t } = useTranslation();
  const { state } = useSession();
  const wide = useBreakpoint() !== 'phone';
  const name = state.status === 'signedIn' ? firstName(state.user.profile.fullName) : '';
  const today = todayIst();
  return (
    <ParentFrame
      big
      title={t('parent.home.hello', { name })}
      caption={formatDayShort(today)}
      sub={() => undefined}
      wideSub={() => formatDayLong(today)}
    >
      {(child, open) => <HomeBody child={child} wide={wide} onSwitch={open} />}
    </ParentFrame>
  );
}

function HomeBody({
  child,
  wide,
  onSwitch,
}: {
  child: Child;
  wide: boolean;
  onSwitch: () => void;
}) {
  const { t } = useTranslation();
  const today = todayIst();
  const years = useAcademicYears();
  const marks = useStudentAttendance(
    child.studentId,
    attendanceYearStart(years.data ?? [], today),
    today,
  );
  const fees = useStudentFees(child.studentId);
  const results = useExamResults(child.studentId);
  const lectures = useChildLectures(child.studentId, today, today);
  const updates = useChildUpdates(child.studentId);
  const leave = useChildLeave(child.studentId);

  const attendance = summarise(marks.data ?? []);
  const due = nextDue(fees.data ?? null);
  const latest = publishedExams(results.data ?? []).at(-1) ?? null;
  const score = latest ? examScore(latest) : null;
  const waiting = (leave.data ?? []).filter((l) => l.status === 'pending').length;

  const attendanceTile = (
    <StatTile
      yellow
      label={t('parent.home.attendance')}
      value={attendance.percent === null ? '–' : `${attendance.percent}%`}
      sub={t('parent.home.lectures', { attended: attendance.attended, count: attendance.marked })}
      onPress={() => router.push('/parent/progress')}
    />
  );
  const feesTile = (
    <StatTile
      label={t('parent.home.feesDue')}
      value={formatRupees(due?.amountPaise ?? 0)}
      sub={
        due
          ? t(due.dueOn < todayIst() ? 'parent.home.overdueSince' : 'parent.home.dueBy', {
              date: formatDayShortYear(due.dueOn),
            })
          : t('parent.home.allPaid')
      }
      onPress={() => router.push('/parent/fees')}
    />
  );
  const applyButton = (
    <Button
      label={t('parent.leave.apply')}
      icon={CalendarDays}
      variant="secondary"
      fullWidth
      onPress={() => router.push('/parent/me/leave-new')}
    />
  );

  if (wide) {
    return (
      <Body wide>
        <View className="mt-2 flex-row gap-3.5">
          {attendanceTile}
          <StatTile
            label={t('parent.home.lastResult')}
            value={score ? `${score.percent}%` : '–'}
            sub={latest?.name ?? t('parent.home.noResult')}
            onPress={() => router.push('/parent/progress?tab=results')}
          />
          {feesTile}
          <StatTile
            label={t('parent.home.leave')}
            value={String(waiting)}
            sub={t('parent.home.leaveWaiting')}
            onPress={() => router.push('/parent/me/leave')}
          />
        </View>
        <View className="flex-row items-start gap-4">
          <View className="min-w-0 flex-1 gap-4">
            <Panel flat>
              <View className="px-4 pb-2 pt-4">
                <Text className="font-semibold text-heading">
                  {t('parent.home.childToday', {
                    name: firstName(child.fullName),
                    date: formatDayShort(today),
                  })}
                </Text>
              </View>
              <LectureRows lectures={lectures.data ?? []} pending={lectures.isPending} timeColumn />
            </Panel>
            {latest && score ? (
              <Panel flat>
                <View className="flex-row items-center justify-between px-4 pb-2 pt-4">
                  <Text className="font-semibold text-heading">
                    {t('parent.home.examLine', { name: latest.name, percent: score.percent })}
                  </Text>
                  <Pressable
                    accessibilityRole="link"
                    onPress={() => router.push('/parent/progress?tab=results')}
                    className="min-h-12 justify-center"
                  >
                    <Text variant="small" tone="accent" className="font-semibold">
                      {t('parent.home.allResults')}
                    </Text>
                  </Pressable>
                </View>
                {latest.subjects.map((s) => (
                  <Row
                    key={s.subjectName}
                    left={<SubjectBadge name={s.subjectName} />}
                    title={s.subjectName}
                    sub={
                      s.entered
                        ? `${s.absent ? 0 : (s.marks ?? 0)} / ${s.maxMarks}`
                        : t('parent.progress.notEntered')
                    }
                    right={
                      <Text className="font-bold">
                        {subjectPercent(s) === null ? '–' : `${subjectPercent(s)}%`}
                      </Text>
                    }
                  />
                ))}
              </Panel>
            ) : null}
          </View>
          <View className="w-aside gap-4">
            <Panel flat>
              <View className="px-4 pb-2 pt-4">
                <Text className="font-semibold text-heading">{t('parent.home.updates')}</Text>
              </View>
              <UpdateRows updates={updates.data ?? []} pending={updates.isPending} />
            </Panel>
            {applyButton}
          </View>
        </View>
      </Body>
    );
  }

  return (
    <Body>
      <Panel flat onPress={onSwitch} label={t('parent.home.switchA11y', { name: child.fullName })}>
        <View className="flex-row items-center gap-3 px-3.5 py-3">
          <InitialsAvatar name={child.fullName} />
          <View className="min-w-0 flex-1">
            <Text className="font-bold text-body text-primary" numberOfLines={1}>
              {child.fullName}
            </Text>
            <Text variant="small" tone="muted" numberOfLines={1}>
              {childLine(child)}
            </Text>
          </View>
          <Text variant="caption" tone="secondary" className="font-bold">
            {t('parent.home.switch')}
          </Text>
          <Icon icon={ChevronDown} size={20} />
        </View>
      </Panel>
      <View className="flex-row gap-3">
        {attendanceTile}
        {feesTile}
      </View>
      <Eyebrow>{t('parent.home.today')}</Eyebrow>
      <Panel flat>
        <LectureRows lectures={lectures.data ?? []} pending={lectures.isPending} />
      </Panel>
      {latest && score ? (
        <>
          <Section
            title={t('parent.home.latestResult')}
            link={t('common.all')}
            onLink={() => router.push('/parent/progress?tab=results')}
          />
          <Panel flat>
            <Row
              first
              left={<IconTile icon={Award} tone="p" />}
              title={latest.name}
              sub={t('parent.home.outOf', { marks: score.marks, max: score.max })}
              right={<Text className="font-extrabold">{`${score.percent}%`}</Text>}
              onPress={() => router.push('/parent/progress?tab=results')}
            />
          </Panel>
        </>
      ) : null}
      <Eyebrow>{t('parent.home.updates')}</Eyebrow>
      <Panel flat>
        <UpdateRows updates={updates.data ?? []} pending={updates.isPending} limit={3} />
      </Panel>
      {applyButton}
    </Body>
  );
}

function LectureRows({
  lectures,
  pending,
  timeColumn = false,
}: {
  lectures: ChildLecture[];
  pending: boolean;
  timeColumn?: boolean;
}) {
  const { t } = useTranslation();
  if (pending) return <Row first title={t('common.loading')} />;
  if (lectures.length === 0) return <Row first title={t('parent.home.noClasses')} />;
  return (
    <>
      {lectures.map((lecture, index) => {
        const status = lectureStatus(lecture);
        const where = lecture.isOnline ? t('parent.online') : lecture.roomName;
        const sub = timeColumn
          ? [lecture.teacherName, where].filter(Boolean).join(' · ')
          : [
              formatIstTime(lecture.startsAt),
              lecture.isOnline ? t('parent.online') : lecture.teacherName,
            ]
              .filter(Boolean)
              .join(' · ');
        return (
          <Row
            key={lecture.lectureId}
            first={index === 0}
            left={
              <View className="flex-row items-center gap-3">
                {timeColumn ? (
                  <Text className="w-18 font-bold" numeric>
                    {formatIstTime(lecture.startsAt)}
                  </Text>
                ) : null}
                <SubjectBadge name={lecture.subjectName} />
              </View>
            }
            title={lecture.subjectName}
            strike={timeColumn && status === 'cancelled'}
            sub={sub}
            right={<StatusLabel status={status} />}
          />
        );
      })}
    </>
  );
}

function UpdateRows({
  updates,
  pending,
  limit,
}: {
  updates: ChildUpdate[];
  pending: boolean;
  limit?: number;
}) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  if (pending) return <Row first title={t('common.loading')} />;
  const shown = limit ? updates.slice(0, limit) : updates;
  if (shown.length === 0) return <Row first title={t('parent.home.noUpdates')} />;
  return (
    <>
      {shown.map((update, index) => (
        <Row
          key={update.id}
          first={index === 0}
          left={
            <IconTile
              icon={index % 2 === 0 ? Megaphone : CalendarDays}
              tone={index % 2 === 0 ? 'y' : 'b'}
            />
          }
          title={update.title}
          sub={updateFrom(t, update, { wide })}
        />
      ))}
    </>
  );
}
