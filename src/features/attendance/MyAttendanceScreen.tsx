import { router } from 'expo-router';
import { ArrowLeft, ClipboardCheck } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ChoiceChips, PageBody, QueryView } from '@/components/editor';
import { Button, Card, EmptyState, Heading, ListItem, StatusLabel, Text } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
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

/** A student's own attendance (Me → My attendance): summary, per subject, every lecture. */
export function MyAttendanceScreen() {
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
    <PageBody>
      <View className="flex-row">
        <Button
          label={t('nav.me')}
          icon={ArrowLeft}
          variant="ghost"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/student/me'))}
        />
      </View>
      <Heading variant="title">{t('myAttendance.title')}</Heading>
      <ChoiceChips
        label={t('myAttendance.period')}
        oneLine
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
          <View className="w-full max-w-reading gap-4">
            <Card className="gap-1">
              <Text variant="title">
                {total.percent === null
                  ? t('myAttendance.noneMarked')
                  : t('myAttendance.percent', { percent: total.percent })}
              </Text>
              <Text tone="secondary">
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
            </Card>
            <View className="gap-2">
              <Heading variant="heading">{t('myAttendance.bySubject')}</Heading>
              <Card padded={false} className="gap-0">
                {subjects.map((subject, index) => {
                  const part = summarise(all.filter((mark) => mark.subjectName === subject));
                  return (
                    <ListItem
                      key={subject}
                      title={subject}
                      right={
                        <Text tone="secondary">
                          {part.percent === null
                            ? t('myAttendance.notMarked')
                            : t('myAttendance.subjectLine', {
                                attended: part.attended,
                                count: part.marked,
                                percent: part.percent,
                              })}
                        </Text>
                      }
                      className={
                        index < subjects.length - 1 ? 'border-b border-default' : undefined
                      }
                    />
                  );
                })}
              </Card>
            </View>
            <View className="gap-2">
              <Heading variant="heading">{t('myAttendance.lectures')}</Heading>
              <Card padded={false} className="gap-0">
                {all.map((mark, index) => (
                  <ListItem
                    key={mark.lectureId}
                    title={mark.subjectName}
                    subtitle={`${formatDayShort(istDate(mark.startsAt))} · ${formatIstTime(mark.startsAt)}`}
                    right={
                      mark.status ? (
                        <StatusLabel status={markStyle(mark.status)} />
                      ) : (
                        <StatusLabel status="notYet" label={t('myAttendance.notMarked')} />
                      )
                    }
                    className={index < all.length - 1 ? 'border-b border-default' : undefined}
                  />
                ))}
              </Card>
            </View>
          </View>
        )}
      </QueryView>
    </PageBody>
  );
}
