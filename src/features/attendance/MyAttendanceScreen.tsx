import { ClipboardCheck } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Card, EmptyState, ListItem, Segmented, StatusLabel, Text } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import {
  Eyebrow,
  PageHeader,
  Ring,
  StudentBody,
  SubjectBar,
  SubjectTile,
} from '@/features/student/parts';
import { useAcademicYears } from '@/features/shell/queries';
import { addDays, formatDayShort, formatIstTime, istDate, todayIst } from '@/lib/dates';
import type { AcademicYear } from '@/services/api';
import type { StudentMark } from '@/services/attendanceApi';

import { useStudentAttendance } from './queries';
import { markStyle } from './status';

type Period = 'month' | 'year';

/** 1 June of the academic year that contains `day` (the fallback when no year is set up). */
export function yearStart(day: string): string {
  const year = Number(day.slice(0, 4));
  const month = Number(day.slice(5, 7));
  return `${month >= 6 ? year : year - 1}-06-01`;
}

/**
 * Start of the academic year set up for `today` (the one whose dates
 * contain it, else the current one); 1 June when none is known.
 */
export function attendanceYearStart(
  years: readonly Pick<AcademicYear, 'startsOn' | 'endsOn' | 'isCurrent'>[],
  today: string,
): string {
  const year =
    years.find((entry) => entry.startsOn <= today && today <= entry.endsOn) ??
    years.find((entry) => entry.isCurrent);
  return year && year.startsOn <= today ? year.startsOn : yearStart(today);
}

/**
 * Attended = present + late, out of the lectures already marked. Lectures
 * on approved leave count neither way (Unit 17).
 */
export function summarise(marks: readonly StudentMark[]) {
  const marked = marks.filter((mark) => mark.status !== null && mark.status !== 'on_leave');
  const attended = marked.filter((mark) => mark.status !== 'absent').length;
  return {
    marked: marked.length,
    attended,
    late: marked.filter((mark) => mark.status === 'late').length,
    absent: marked.filter((mark) => mark.status === 'absent').length,
    onLeave: marks.filter((mark) => mark.status === 'on_leave').length,
    percent: marked.length > 0 ? Math.round((attended / marked.length) * 100) : null,
  };
}

/** A student's own attendance (canvas S-Attendance): Me → My attendance. */
export function MyAttendanceScreen() {
  return (
    <StudentBody reading>
      <MyAttendanceHeader />
      <MyAttendanceContent />
    </StudentBody>
  );
}

function MyAttendanceHeader() {
  const { t } = useTranslation();
  return <PageHeader title={t('myAttendance.title')} fallback="/student/me" />;
}

/**
 * The period switch, the yellow summary card with its ring, each subject
 * with a bar in its colour, and every lecture with its mark. Also the
 * Attendance panel of the wide Me page (W-S-Me).
 */
export function MyAttendanceContent() {
  const { t } = useTranslation();
  const { state } = useSession();
  const studentId = state.status === 'signedIn' ? state.user.userId : '';
  const [period, setPeriod] = useState<Period>('month');
  const years = useAcademicYears();
  const today = todayIst();
  const from =
    period === 'month' ? addDays(today, -29) : attendanceYearStart(years.data ?? [], today);
  const marks = useStudentAttendance(studentId, from, today);

  const all = marks.data ?? [];
  const total = summarise(all);
  const subjects = [...new Set(all.map((mark) => mark.subjectName))].sort();

  return (
    <>
      <Segmented
        label={t('myAttendance.period')}
        options={[
          { value: 'month' as const, label: t('myAttendance.month') },
          { value: 'year' as const, label: t('myAttendance.year') },
        ]}
        value={period}
        onChange={setPeriod}
      />
      <QueryView
        pending={marks.isPending}
        error={marks.isError}
        onRetry={() => void marks.refetch()}
      >
        {all.length === 0 ? (
          <EmptyState icon={ClipboardCheck} message={t('myAttendance.none')} />
        ) : (
          <>
            <Card tone="accent" className="flex-row items-center gap-4.5">
              <Ring percent={total.percent ?? 0} />
              <View className="min-w-0 flex-1">
                <Text tone="onAccent" className="font-extrabold text-title">
                  {total.percent === null
                    ? t('myAttendance.noneMarked')
                    : t('myAttendance.percent', { percent: total.percent })}
                </Text>
                <Text tone="onAccent" className="font-medium text-label">
                  {t('myAttendance.summary', {
                    attended: total.attended,
                    count: total.marked,
                    late: total.late,
                    absent: total.absent,
                  })}
                  {total.onLeave > 0
                    ? ` · ${t('attendance.onLeaveCount', { count: total.onLeave })}`
                    : ''}
                </Text>
              </View>
            </Card>
            <Eyebrow>{t('myAttendance.bySubject')}</Eyebrow>
            <Card className="gap-3.5">
              {subjects.map((subject) => {
                const part = summarise(all.filter((mark) => mark.subjectName === subject));
                return (
                  <View key={subject} className="gap-1.5">
                    <View className="flex-row items-center justify-between gap-2">
                      <View className="min-w-0 flex-1 flex-row items-center gap-2">
                        <SubjectTile name={subject} size={28} />
                        <Text className="font-semibold" numberOfLines={1}>
                          {subject}
                        </Text>
                      </View>
                      <Text variant="small" tone="muted" numeric>
                        {part.percent === null
                          ? t('myAttendance.notMarked')
                          : t('myAttendance.subjectLine', {
                              attended: part.attended,
                              count: part.marked,
                              percent: part.percent,
                            })}
                      </Text>
                    </View>
                    <SubjectBar name={subject} percent={part.percent ?? 0} />
                  </View>
                );
              })}
            </Card>
            <Eyebrow>{t('myAttendance.lectures')}</Eyebrow>
            <Card padded={false}>
              {all.map((mark, index) => (
                <ListItem
                  key={mark.lectureId}
                  left={<SubjectTile name={mark.subjectName} size={36} />}
                  title={`${mark.subjectName} · ${formatDayShort(istDate(mark.startsAt))}`}
                  subtitle={formatIstTime(mark.startsAt).toUpperCase()}
                  divider={index > 0}
                  right={
                    mark.status ? (
                      <StatusLabel status={markStyle(mark.status)} />
                    ) : (
                      <StatusLabel status="notYet" label={t('myAttendance.notMarked')} />
                    )
                  }
                />
              ))}
            </Card>
          </>
        )}
      </QueryView>
    </>
  );
}
