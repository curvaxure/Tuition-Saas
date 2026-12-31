import { router } from 'expo-router';
import {
  CalendarOff,
  CalendarPlus,
  ClipboardCheck,
  Download,
  FileCheck2,
  IndianRupee,
  Mail,
  MapPin,
  Megaphone,
  Settings,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react-native';
import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { PersonAvatar } from '@/components/files/PersonAvatar';
import { Button, Card, EmptyState, IconTile, ListItem, Text } from '@/components/ui';
import { useAnnouncements } from '@/features/announcements/queries';
import { summarise, attendanceYearStart } from '@/features/attendance/MyAttendanceScreen';
import { useStudentAttendance } from '@/features/attendance/queries';
import { useSession } from '@/features/auth/SessionProvider';
import { formatMarks } from '@/features/assignments/schema';
import { useExamResults } from '@/features/exams/queries';
import { examTotal } from '@/features/exams/schema';
import { useStudentFees } from '@/features/fees/queries';
import { InstallmentStatusLabel } from '@/features/fees/status';
import { leaveDays } from '@/features/leave/MyLeaveScreen';
import { useMyLeave } from '@/features/leave/queries';
import { LeaveStatusLabel } from '@/features/leave/status';
import { useMyDetails } from '@/features/profile/queries';
import { useAcademicYears } from '@/features/shell/queries';
import { cn } from '@/lib/cn';
import { formatDate, todayIst } from '@/lib/dates';
import { formatRupees } from '@/lib/money';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useSelfAbsence } from '@/features/policies/useSelfAbsence';
import type { MyDetails } from '@/services/profileApi';

import {
  CardHead,
  SimpleTable,
  StudentBody,
  SubjectTile,
  TableCell,
  TableHead,
  TextLink,
} from './parts';
import { postFrom, postIcon } from './updates';

type Tab = 'attendance' | 'exams' | 'leave' | 'fees' | 'updates' | 'profile' | 'data';

/** This year's attendance of the signed-in student (Me rows and panel). */
function useYearAttendance() {
  const { state } = useSession();
  const studentId = state.status === 'signedIn' ? state.user.userId : '';
  const years = useAcademicYears();
  const today = todayIst();
  const marks = useStudentAttendance(
    studentId,
    attendanceYearStart(years.data ?? [], today),
    today,
  );
  return { marks, total: summarise(marks.data ?? []) };
}

/** The latest exam with marks: "Unit test 2 · 84%". */
function useLastExam() {
  const exams = useExamResults(null);
  const last = [...(exams.data ?? [])]
    .reverse()
    .map((exam) => ({ exam, total: examTotal(exam) }))
    .find((row) => row.total !== null);
  return { exams, last };
}

/**
 * Student "Me" (canvas S-Me, W-S-Me). Phones: the identity card, then the
 * student's own pages as rows with a line each (attendance this year, the
 * last exam), then My profile, My data and Settings. Wide screens: the
 * identity card and a list of sections on the left, the picked section on
 * the right (attendance tiles and the subject table, exams, leave, fees,
 * updates, profile, my data).
 */
export function StudentMeScreen() {
  const wide = useBreakpoint() !== 'phone';
  return wide ? <WideMe /> : <PhoneMe />;
}

/** Canvas S-Me / W-S-Me identity card: the photo, the name, batch and admission number. */
function Identity({ me, wide }: { me: MyDetails | undefined; wide: boolean }) {
  const { t } = useTranslation();
  const { state } = useSession();
  const name = me?.fullName ?? (state.status === 'signedIn' ? state.user.profile.fullName : '');
  const student = me?.student;
  return (
    <Card className={cn('items-center', !wide && 'px-4 py-5.5')}>
      <PersonAvatar name={name} fileId={me?.avatarFileId ?? null} size="lg" />
      <Text accessibilityRole="header" variant={wide ? 'heading' : 'title'} className="text-center">
        {name}
      </Text>
      {student ? (
        wide ? (
          <Text variant="small" tone="muted" className="text-center">
            {[student.admissionNo, student.batch].filter(Boolean).join(' · ')}
          </Text>
        ) : (
          <>
            <Text variant="small" tone="muted" className="text-center">
              {[student.batch, me?.branches.join(', ')].filter(Boolean).join(' · ')}
            </Text>
            <Text tone="secondary" className="text-center font-mono">
              {student.admissionNo}
            </Text>
          </>
        )
      ) : (
        <Text variant="small" tone="muted">
          {t('profile.roles.student')}
        </Text>
      )}
    </Card>
  );
}

function PhoneMe() {
  const { t } = useTranslation();
  const selfAbsence = useSelfAbsence() === true;
  const details = useMyDetails();
  const { total } = useYearAttendance();
  const { last } = useLastExam();
  return (
    <StudentBody reading>
      <Identity me={details.data} wide={false} />
      <Card padded={false}>
        <ListItem
          title={t('myAttendance.title')}
          subtitle={
            total.percent === null
              ? t('studentMe.attendanceHint')
              : t('studentMe.attendanceYear', { percent: total.percent })
          }
          icon={ClipboardCheck}
          iconTone="g"
          onPress={() => router.push('/student/me/attendance')}
        />
        <ListItem
          title={t('myExams.title')}
          subtitle={
            last?.total
              ? `${last.exam.name} · ${formatMarks(last.total.percent)}%`
              : t('studentMe.examsHint')
          }
          icon={FileCheck2}
          iconTone="p"
          divider
          onPress={() => router.push('/student/me/exams')}
        />
        {selfAbsence ? (
          <ListItem
            title={t('myLeave.title')}
            subtitle={t('myLeave.menuHint')}
            icon={CalendarOff}
            iconTone="b"
            divider
            onPress={() => router.push('/student/me/leave')}
          />
        ) : null}
        <ListItem
          title={t('myFees.title')}
          subtitle={t('studentMe.feesHint')}
          icon={IndianRupee}
          iconTone="y"
          divider
          onPress={() => router.push('/student/me/fees')}
        />
        <ListItem
          title={t('nav.updates')}
          subtitle={t('studentMe.updatesHint')}
          icon={Megaphone}
          iconTone="y"
          divider
          onPress={() => router.push('/student/announcements' as never)}
        />
      </Card>
      <Card padded={false}>
        <ListItem
          title={t('profile.title')}
          subtitle={t('profile.menuHint')}
          icon={UserRound}
          iconTone="n"
          onPress={() => router.push('/student/profile' as never)}
        />
        <ListItem
          title={t('myData.title')}
          subtitle={t('myData.menuHint')}
          icon={ShieldCheck}
          iconTone="n"
          divider
          onPress={() => router.push('/student/me/data')}
        />
        <ListItem
          title={t('shell.settings')}
          icon={Settings}
          iconTone="n"
          divider
          onPress={() => router.push('/settings' as never)}
        />
      </Card>
    </StudentBody>
  );
}

function WideMe() {
  const { t } = useTranslation();
  const selfAbsence = useSelfAbsence() === true;
  const details = useMyDetails();
  const [tab, setTab] = useState<Tab>('attendance');
  const tabs: { key: Tab; label: string }[] = [
    { key: 'attendance', label: t('myAttendance.title') },
    { key: 'exams', label: t('myExams.title') },
    ...(selfAbsence ? [{ key: 'leave' as const, label: t('myLeave.title') }] : []),
    { key: 'fees', label: t('myFees.title') },
    { key: 'updates', label: t('nav.updates') },
    { key: 'profile', label: t('studentMe.profileTab') },
    { key: 'data', label: t('myData.title') },
  ];
  return (
    <StudentBody>
      <View className="flex-row items-start gap-4.5">
        <View className="w-console-list gap-4.5">
          <Identity me={details.data} wide />
          <Card padded={false}>
            <View accessibilityRole="tablist">
              {tabs.map((entry, index) => (
                <ListItem
                  key={entry.key}
                  title={entry.label}
                  divider={index > 0}
                  accessibilityLabel={entry.label}
                  onPress={() => setTab(entry.key)}
                  className={tab === entry.key ? 'bg-accent-soft' : undefined}
                />
              ))}
            </View>
          </Card>
        </View>
        <View className="min-w-0 flex-1 gap-3.5">
          {tab === 'attendance' ? <AttendancePanel /> : null}
          {tab === 'exams' ? <ExamsPanel /> : null}
          {tab === 'leave' ? <LeavePanel /> : null}
          {tab === 'fees' ? <FeesPanel /> : null}
          {tab === 'updates' ? <UpdatesPanel /> : null}
          {tab === 'profile' ? <ProfilePanel me={details.data} /> : null}
          {tab === 'data' ? <DataPanel /> : null}
        </View>
      </View>
    </StudentBody>
  );
}

/** Canvas W-S-Me stat tile: a caption, the 28 px figure and a caption under it. */
function Figure({
  label,
  value,
  sub,
  yellow = false,
}: {
  label: string;
  value: string;
  sub: string;
  yellow?: boolean;
}) {
  return (
    <Card tone={yellow ? 'accent' : 'default'} className="min-w-0 flex-1 gap-0.5">
      <Text variant="caption" tone={yellow ? 'onAccent' : 'muted'}>
        {label}
      </Text>
      <Text numeric tone={yellow ? 'onAccent' : 'primary'} className="font-bold text-display">
        {value}
      </Text>
      <Text variant="caption" tone={yellow ? 'onAccent' : 'muted'}>
        {sub}
      </Text>
    </Card>
  );
}

function AttendancePanel() {
  const { t } = useTranslation();
  const { marks, total } = useYearAttendance();
  const all = marks.data ?? [];
  const subjects = [...new Set(all.map((mark) => mark.subjectName))].sort();
  return (
    <QueryView pending={marks.isPending} error={marks.isError} onRetry={() => void marks.refetch()}>
      {all.length === 0 ? (
        <EmptyState icon={ClipboardCheck} message={t('myAttendance.none')} />
      ) : (
        <>
          <View className="flex-row gap-3.5">
            <Figure
              yellow
              label={t('studentMe.thisYear')}
              value={total.percent === null ? '–' : `${total.percent}%`}
              sub={t('studentMe.ofLectures', { attended: total.attended, count: total.marked })}
            />
            <Figure
              label={t('studentMe.absent')}
              value={String(total.absent)}
              sub={t('studentMe.onLeave', { count: total.onLeave })}
            />
            <Figure
              label={t('studentMe.late')}
              value={String(total.late)}
              sub={t('studentMe.thisYearLower')}
            />
          </View>
          <Card padded={false}>
            <CardHead title={t('myAttendance.bySubject')} />
            <SimpleTable
              head={
                <>
                  <TableHead label={t('studentMe.subject')} wide />
                  <TableHead label={t('studentMe.present')} right />
                  <TableHead label={t('studentMe.percent')} right />
                </>
              }
              rows={subjects.map((subject) => {
                const part = summarise(all.filter((mark) => mark.subjectName === subject));
                return (
                  <Fragment key={subject}>
                    <TableCell wide>
                      <View className="flex-row items-center gap-2">
                        <SubjectTile name={subject} size={28} />
                        <Text numberOfLines={1}>{subject}</Text>
                      </View>
                    </TableCell>
                    <TableCell right>
                      <Text numeric>
                        {t('studentMe.presentOf', { attended: part.attended, count: part.marked })}
                      </Text>
                    </TableCell>
                    <TableCell right>
                      <Text numeric>{part.percent === null ? '–' : `${part.percent}%`}</Text>
                    </TableCell>
                  </Fragment>
                );
              })}
            />
          </Card>
          <View className="flex-row">
            <TextLink
              label={t('studentMe.openAttendance')}
              onPress={() => router.push('/student/me/attendance')}
            />
          </View>
        </>
      )}
    </QueryView>
  );
}

function ExamsPanel() {
  const { t } = useTranslation();
  const { exams } = useLastExam();
  const list = [...(exams.data ?? [])].reverse();
  return (
    <QueryView pending={exams.isPending} error={exams.isError} onRetry={() => void exams.refetch()}>
      <Card padded={false}>
        <CardHead
          title={t('myExams.title')}
          link={t('studentMe.openAll')}
          onLink={() => router.push('/student/me/exams')}
        />
        {list.length === 0 ? (
          <View className="px-4 pb-4">
            <Text tone="muted">{t('myExams.none')}</Text>
          </View>
        ) : (
          list.map((exam) => {
            const total = examTotal(exam);
            return (
              <ListItem
                key={exam.examId}
                icon={FileCheck2}
                iconTone="p"
                title={exam.name}
                subtitle={total ? `${formatMarks(total.marks)} / ${total.max}` : undefined}
                divider
                onPress={() => router.push('/student/me/exams')}
                right={
                  total ? (
                    <Text numeric className="font-bold">
                      {`${formatMarks(total.percent)}%`}
                    </Text>
                  ) : undefined
                }
              />
            );
          })
        )}
      </Card>
    </QueryView>
  );
}

function LeavePanel() {
  const { t } = useTranslation();
  const leave = useMyLeave();
  const list = (leave.data ?? []).slice(0, 6);
  return (
    <>
      <Card className="flex-row items-center justify-between gap-3">
        <Text accessibilityRole="header" variant="heading">
          {t('myLeave.title')}
        </Text>
        <Button
          label={t('myLeave.ask')}
          icon={CalendarPlus}
          size="sm"
          onPress={() => router.push('/student/me/leave-new')}
        />
      </Card>
      <QueryView
        pending={leave.isPending}
        error={leave.isError}
        onRetry={() => void leave.refetch()}
      >
        {list.length === 0 ? (
          <EmptyState icon={CalendarOff} message={t('myLeave.none')} />
        ) : (
          <Card padded={false}>
            {list.map((request, index) => (
              <ListItem
                key={request.id}
                icon={CalendarOff}
                iconTone="n"
                title={leaveDays(request.fromDate, request.toDate, (from, to) =>
                  t('myLeave.range', { from, to }),
                )}
                subtitle={request.reason}
                divider={index > 0}
                onPress={() => router.push('/student/me/leave')}
                right={<LeaveStatusLabel status={request.status} />}
              />
            ))}
          </Card>
        )}
      </QueryView>
    </>
  );
}

function FeesPanel() {
  const { t } = useTranslation();
  const { state } = useSession();
  const studentId = state.status === 'signedIn' ? state.user.userId : null;
  const fees = useStudentFees(studentId);
  const data = fees.data;
  const x = data?.totals;
  const yearFee = x
    ? x.installmentsPaise +
      x.openingPaise +
      x.finesPaise -
      x.discountsPaise -
      x.scholarshipsPaise -
      x.waiversPaise
    : 0;
  return (
    <QueryView pending={fees.isPending} error={fees.isError} onRetry={() => void fees.refetch()}>
      {data && x ? (
        <>
          <Card tone="subtle" className="gap-0.5">
            <Text variant="caption" tone="muted">
              {t('myFees.paid')}
            </Text>
            <Text numeric className="font-bold text-display">
              {formatRupees(x.paidPaise - x.refundedPaise)}
            </Text>
            <Text variant="caption" tone="muted">
              {t('studentMe.ofYear', { amount: formatRupees(yearFee), year: data.yearLabel })}
            </Text>
          </Card>
          {data.installments.length > 0 ? (
            <Card padded={false}>
              {data.installments.map((i, index) => (
                <ListItem
                  key={i.id}
                  icon={Wallet}
                  iconTone="n"
                  title={t('fees.installment', { number: i.seq })}
                  subtitle={t('fees.card.installmentLine', {
                    amount: formatRupees(i.amountPaise),
                    date: formatDate(i.dueOn),
                  })}
                  divider={index > 0}
                  right={<InstallmentStatusLabel status={i.status} forStudent />}
                />
              ))}
            </Card>
          ) : null}
          <Text variant="small" tone="muted">
            {t('studentMe.feesNote')}
          </Text>
          <View className="flex-row">
            <TextLink
              label={t('studentMe.openFees')}
              onPress={() => router.push('/student/me/fees')}
            />
          </View>
        </>
      ) : (
        <EmptyState icon={IndianRupee} message={t('myFees.none')} />
      )}
    </QueryView>
  );
}

function UpdatesPanel() {
  const { t } = useTranslation();
  const updates = useAnnouncements('published', null);
  const posts = (updates.data ?? []).slice(0, 5);
  const open = () => router.push('/student/announcements' as never);
  return (
    <QueryView
      pending={updates.isPending}
      error={updates.isError}
      onRetry={() => void updates.refetch()}
    >
      <Card padded={false}>
        <CardHead title={t('nav.updates')} link={t('studentMe.openAll')} onLink={open} />
        {posts.length === 0 ? (
          <View className="px-4 pb-4">
            <Text tone="muted">{t('studentMe.noUpdates')}</Text>
          </View>
        ) : (
          posts.map((post) => {
            const look = postIcon(post);
            return (
              <ListItem
                key={post.id}
                icon={look.icon}
                iconTone={look.tone}
                title={post.title}
                subtitle={postFrom(t, post, true)}
                divider
                onPress={open}
              />
            );
          })
        )}
      </Card>
    </QueryView>
  );
}

function ProfilePanel({ me }: { me: MyDetails | undefined }) {
  const { t } = useTranslation();
  const student = me?.student;
  const parent = [student?.parentName, student?.parentPhone].filter(Boolean).join(' · ');
  return (
    <>
      <Card padded={false}>
        <ListItem
          icon={Users}
          iconTone="n"
          title={t('studentMe.parent')}
          subtitle={parent || t('profile.notGiven')}
        />
        <ListItem
          icon={Mail}
          iconTone="n"
          title={t('profile.fields.email')}
          subtitle={student?.parentEmail ?? t('profile.notGiven')}
          divider
        />
        <ListItem
          icon={MapPin}
          iconTone="n"
          title={t('profile.fields.branch')}
          subtitle={me?.branches.join(', ') || t('profile.notGiven')}
          divider
        />
      </Card>
      <View className="flex-row">
        <TextLink
          label={t('studentMe.openProfile')}
          onPress={() => router.push('/student/profile' as never)}
        />
      </View>
    </>
  );
}

function DataPanel() {
  const { t } = useTranslation();
  const open = () => router.push('/student/me/data');
  return (
    <Card padded={false}>
      <ListItem
        left={<IconTile icon={Download} tone="n" />}
        title={t('myData.asks.export')}
        subtitle={t('studentMe.exportHint')}
        onPress={open}
      />
      <ListItem
        left={<IconTile icon={ShieldOff} tone="n" />}
        title={t('myData.asks.withdraw_consent')}
        subtitle={t('studentMe.withdrawHint')}
        divider
        onPress={open}
      />
      <ListItem
        left={<IconTile icon={Trash2} tone="r" />}
        title={t('myData.asks.delete')}
        subtitle={t('studentMe.deleteHint')}
        divider
        onPress={open}
      />
    </Card>
  );
}
