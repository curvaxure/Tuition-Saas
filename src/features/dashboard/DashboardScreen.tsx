import { router } from 'expo-router';
import {
  CalendarCheck,
  CalendarOff,
  ClipboardCheck,
  GraduationCap,
  IndianRupee,
  Wallet,
} from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Heading, Segmented, Text } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { useCanViewStaff } from '@/features/auth/useStaffRights';
import { TrialBanner } from '@/features/billing/PlanStates';
import { OfficePage, TileGrid, type StatTileProps } from '@/features/office';
import { useWorkingBranch } from '@/features/setup/parts';
import { istClock } from '@/lib/dates';
import { formatRupees } from '@/lib/money';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { Period } from '@/services/dashboardApi';

import { BranchTable } from './BranchTable';
import { NeedsAction } from './NeedsAction';
import { useOverview, useTrend } from './queries';
import {
  changeOf,
  percentChange,
  periodSeries,
  shownCollected,
  totalToday,
  type PeriodPoint,
} from './stats';
import { TodayLectures } from './TodayLectures';

/** Compact rupees for cards and chart ("₹3.4L", "₹1.2Cr"); full amounts below ₹1 lakh. */
export function compactRupees(paise: number): string {
  const rupees = paise / 100;
  if (Math.abs(rupees) >= 1_00_00_000) return `₹${(rupees / 1_00_00_000).toFixed(1)}Cr`;
  if (Math.abs(rupees) >= 1_00_000) return `₹${(rupees / 1_00_000).toFixed(1)}L`;
  return formatRupees(Math.round(rupees) * 100);
}

/** A change in rupees as the canvas tiles show it ("₹12k", "₹1.2L"). */
export function changeRupees(paise: number): string {
  const rupees = Math.abs(paise) / 100;
  if (rupees >= 1_00_000) return compactRupees(paise);
  if (rupees >= 1_000) return `₹${Math.round(rupees / 1_000)}k`;
  return formatRupees(Math.round(rupees) * 100);
}

const pct = (value: number | null) => (value === null ? '–' : `${value}%`);

/**
 * Office staff Dashboard (canvas A-Dashboard, W-A-Dashboard) and the Centre
 * head's dashboard (W-SA-Dashboard when all branches are picked, else the
 * branch's own): Compare with Month / Year, coloured tiles that open their
 * page, then Needs action and today's lectures (side by side on wide
 * screens), or for all branches the branch table. No charts (owner,
 * 2026-12-15).
 */
export function DashboardScreen() {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const { branchId, isSuperAdmin, loading } = useWorkingBranch();
  const [period, setPeriod] = useState<Period>('month');
  const overview = useOverview(branchId, !loading);
  const trend = useTrend(branchId, period, !loading);
  const rows = overview.data ?? [];
  const today = totalToday(rows);
  const series = periodSeries(trend.data ?? []);
  const previous = series.length > 1 ? series[series.length - 2] : undefined;
  const current = series.length > 0 ? series[series.length - 1] : undefined;
  const allBranches = isSuperAdmin && branchId === null && rows.length > 1;
  const canView = useCanViewStaff();
  // Today's lectures lead to attendance; only for levels that can open it.
  const lecturesPanel =
    canView('attendance') || canView('timetable') ? <TodayLectures branchId={branchId} /> : null;

  return (
    <OfficePage>
      <TrialBanner centreHead={isSuperAdmin} />
      {allBranches ? <Greeting /> : null}
      {allBranches ? null : (
        <View className="flex-row items-center gap-2">
          <Text
            variant={wide ? 'caption' : 'small'}
            tone="muted"
            className="flex-1 tablet:flex-none"
          >
            {t('dashboard.period')}
          </Text>
          <Segmented
            label={t('dashboard.period')}
            options={[
              { value: 'month' as const, label: t('dashboard.month') },
              { value: 'year' as const, label: t('dashboard.year') },
            ]}
            value={period}
            onChange={setPeriod}
            className="w-compare"
          />
        </View>
      )}
      <QueryView
        pending={loading || overview.isPending}
        error={overview.isError}
        onRetry={() => void overview.refetch()}
      >
        <Tiles
          month={period === 'month'}
          current={current}
          previous={previous}
          today={today}
          allBranches={allBranches}
        />
        {allBranches ? (
          <BranchTable rows={rows} />
        ) : wide ? (
          <View className="flex-row items-start gap-4.5">
            {lecturesPanel ? <View className="min-w-0 flex-1">{lecturesPanel}</View> : null}
            <View className={lecturesPanel ? 'w-aside' : 'min-w-0 flex-1'}>
              <NeedsAction today={today} />
            </View>
          </View>
        ) : (
          <>
            <NeedsAction today={today} />
            {lecturesPanel}
          </>
        )}
      </QueryView>
    </OfficePage>
  );
}

/** W-SA-Dashboard heading: "All branches" and "Good morning, Sanjay" (IST time of day). */
function Greeting() {
  const { t } = useTranslation();
  const { state } = useSession();
  const name = state.status === 'signedIn' ? (state.user.profile.fullName ?? '') : '';
  const hour = Number(istClock(new Date()).slice(0, 2));
  const part = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  return (
    <View>
      <Heading variant="heading">{t('dashboard.allBranches')}</Heading>
      <Text variant="small" tone="muted">
        {t(`dashboard.greeting.${part}`, { name: name.split(' ')[0] ?? name })}
      </Text>
    </View>
  );
}

function Tiles({
  month,
  current,
  previous,
  today,
  allBranches,
}: {
  month: boolean;
  current: PeriodPoint | undefined;
  previous: PeriodPoint | undefined;
  today: ReturnType<typeof totalToday>;
  allBranches: boolean;
}) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const canView = useCanViewStaff();
  const vs = previous ? previous.label : '';
  const hasFees = today.duesPaise !== null;

  /** "▲ 12", coloured by whether up is good. */
  const changeText = (
    now: number | null,
    before: number | null,
    upIsGood: boolean,
    show: (amount: number) => string,
  ): StatTileProps['change'] => {
    const change = changeOf(now, before);
    if (!change || !previous) return null;
    if (change.direction === 'same')
      return { text: t('dashboard.same', { period: vs }), good: null };
    const up = change.direction === 'up';
    return { text: `${up ? '▲' : '▼'} ${show(change.amount)}`, good: up === upIsGood };
  };
  const versus = (value: string | null) =>
    value === null || !previous ? undefined : t('dashboard.vsValue', { value, period: vs });

  // Students and dues are known now; attendance and money of a year come
  // from the snapshots (last night).
  // Net of refunds, but never shown below zero (an excess refund gets its own line).
  const collectedShown = shownCollected(
    month ? today.collectedMonthPaise : (current?.collectedPaise ?? null),
  );
  const collectedNow = collectedShown.collected;
  const collectedBefore = shownCollected(previous?.collectedPaise ?? null).collected;
  const refundNote =
    collectedShown.refundedOver > 0
      ? t('dashboard.refundedOver', { amount: formatRupees(collectedShown.refundedOver) })
      : null;
  const attendanceNow = current?.attendancePct ?? null;

  const students: StatTileProps & { key: string } = {
    key: 'students',
    icon: GraduationCap,
    tint: 'accent',
    label: t('dashboard.students'),
    value: String(today.students),
    change: changeText(today.students, previous?.students ?? null, true, String),
    sub: versus(previous ? String(previous.students) : null),
    onPress: () => router.push('/staff/students' as never),
  };
  const attendance: StatTileProps & { key: string } = {
    key: 'attendance',
    icon: CalendarCheck,
    tint: 'success',
    label: month ? t('dashboard.attendanceMonth') : t('dashboard.attendanceYear'),
    value: pct(attendanceNow),
    sub: t('dashboard.today', { value: pct(today.attendanceToday) }),
    change: changeText(attendanceNow, previous?.attendancePct ?? null, true, (amount) =>
      t('dashboard.points', { count: amount }),
    ),
    onPress: () => router.push('/staff/attendance' as never),
  };
  const lectures: StatTileProps & { key: string } = {
    key: 'lectures',
    icon: ClipboardCheck,
    tint: 'info',
    label: t('dashboard.lecturesMarked'),
    value: t('dashboard.ofTotal', { done: today.lecturesMarked, total: today.lecturesToday }),
    sub:
      today.lecturesUnmarked > 0
        ? t('dashboard.lecturesLeft', { count: today.lecturesUnmarked })
        : undefined,
    onPress: () => router.push('/staff/attendance' as never),
  };
  const money: (StatTileProps & { key: string })[] = hasFees
    ? [
        {
          key: 'collected',
          icon: IndianRupee,
          tint: 'tertiary',
          label: month ? t('dashboard.collectedMonth') : t('dashboard.collectedYear'),
          value: collectedNow === null ? '–' : formatRupees(collectedNow),
          change: changeText(collectedNow, collectedBefore, true, (amount) => {
            const share = percentChange(amount, collectedBefore);
            return share === null ? changeRupees(amount) : `${share}%`;
          }),
          sub:
            refundNote ?? versus(collectedBefore === null ? null : formatRupees(collectedBefore)),
          onPress: () => router.push('/staff/fees?tab=payments' as never),
        },
        {
          key: 'dues',
          icon: Wallet,
          tint: 'warning',
          label: t('dashboard.dues'),
          value: today.duesPaise === null ? '–' : formatRupees(today.duesPaise),
          sub: t('dashboard.overdue', { count: today.overdueStudents ?? 0 }),
          change: changeText(today.duesPaise, previous?.pendingPaise ?? null, false, changeRupees),
          onPress: () => router.push('/staff/fees' as never),
        },
      ]
    : [];
  const leave: StatTileProps & { key: string } = {
    key: 'leave',
    icon: CalendarOff,
    tint: today.openLeave > 0 ? 'error' : 'muted',
    label: t('dashboard.leaveOpen'),
    value: String(today.openLeave),
    onPress: () => router.push('/staff/leave-requests' as never),
  };

  // W-SA-Dashboard: four tiles in a row, each with its change as a plain
  // caption ("▲ 21 this month", "▲ 9% vs Nov"); the branch's own: two or three.
  const plain = (
    tile: StatTileProps & { key: string },
    caption: (change: string) => string,
  ): StatTileProps & { key: string } =>
    tile.change ? { ...tile, change: null, sub: caption(tile.change.text) } : tile;
  const tiles = allBranches
    ? [
        plain(students, (change) => t('dashboard.changeThisMonth', { change })),
        plain(attendance, (change) => t('dashboard.changeVs', { change, period: vs })),
        ...money.map((tile) =>
          tile.key === 'collected'
            ? plain(tile, (change) =>
                [t('dashboard.changeVs', { change, period: vs }), refundNote]
                  .filter(Boolean)
                  .join(' · '),
              )
            : { ...tile, change: null },
        ),
      ]
    : [
        ...(canView('students') ? [students] : []),
        ...(canView('attendance') ? [attendance, lectures] : []),
        ...(canView('fees_record') ? money : []),
        ...(canView('leave') ? [leave] : []),
      ];
  return <TileGrid tiles={tiles} columns={wide ? (allBranches ? 4 : 3) : 2} />;
}
