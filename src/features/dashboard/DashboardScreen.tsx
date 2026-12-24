import { router } from 'expo-router';
import {
  CalendarDays,
  CalendarOff,
  CircleCheck,
  ClipboardCheck,
  GraduationCap,
  IndianRupee,
  Megaphone,
  PhoneCall,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { type StatChange } from '@/components/charts/StatCard';
import { ChoiceChips, PageBody, QueryView } from '@/components/editor';
import {
  Button,
  Card,
  EmptyState,
  Heading,
  Icon,
  ListItem,
  StatusLabel,
  Text,
  type IconTone,
} from '@/components/ui';
import { TrialBanner } from '@/features/billing/PlanStates';
import { cn } from '@/lib/cn';
import { useBoard } from '@/features/attendance/queries';
import { useCanHandleEnquiries, useFollowUpsDue } from '@/features/enquiries/queries';
import { useWorkingBranch } from '@/features/setup/parts';
import { formatIstTime, todayIst } from '@/lib/dates';
import { formatRupees } from '@/lib/money';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { BranchToday, Period } from '@/services/dashboardApi';
import { useScope } from '@/stores/scope';

import { useOverview, useTrend } from './queries';
import { changeOf, periodSeries, totalToday, type PeriodPoint } from './stats';

/** Compact rupees for cards and chart ("₹3.4L", "₹1.2Cr"); full amounts below ₹1 lakh. */
export function compactRupees(paise: number): string {
  const rupees = paise / 100;
  if (Math.abs(rupees) >= 1_00_00_000) return `₹${(rupees / 1_00_00_000).toFixed(1)}Cr`;
  if (Math.abs(rupees) >= 1_00_000) return `₹${(rupees / 1_00_000).toFixed(1)}L`;
  return formatRupees(Math.round(rupees) * 100);
}

const pct = (value: number | null) => (value === null ? '–' : `${value}%`);

/**
 * Admin Dashboard (their branch) and the SuperAdmin's dashboard (all
 * branches, or the branch picked in the top bar): coloured cards that open
 * their page, compared with last month or year; Needs action, today's
 * lectures, and for all branches a branch comparison. No charts (owner,
 * 2026-12-15).
 */
export function DashboardScreen() {
  const { t } = useTranslation();
  const { branchId, isSuperAdmin, loading } = useWorkingBranch();
  const [period, setPeriod] = useState<Period>('month');
  const overview = useOverview(branchId, !loading);
  const trend = useTrend(branchId, period, !loading);
  const rows = overview.data ?? [];
  const today = totalToday(rows);
  const series = periodSeries(trend.data ?? []);
  const previous = series.length > 1 ? series[series.length - 2] : undefined;
  const current = series.length > 0 ? series[series.length - 1] : undefined;
  const month = period === 'month';
  const hasFees = today.duesPaise !== null;
  const allBranches = isSuperAdmin && branchId === null;

  return (
    <PageBody>
      <TrialBanner centreHead={isSuperAdmin} />
      <View className="flex-row flex-wrap items-center justify-between gap-3">
        <Heading variant="title">{t('dashboard.title')}</Heading>
        <ChoiceChips
          label={t('dashboard.period')}
          oneLine
          options={[
            { value: 'month' as const, label: t('dashboard.month') },
            { value: 'year' as const, label: t('dashboard.year') },
          ]}
          value={period}
          onChange={setPeriod}
        />
      </View>
      <QueryView
        pending={loading || overview.isPending}
        error={overview.isError}
        onRetry={() => void overview.refetch()}
      >
        <Cards
          month={month}
          current={current}
          previous={previous}
          today={today}
          hasFees={hasFees}
        />
        <NeedsAction today={today} />
        {allBranches && rows.length > 1 ? <BranchTable rows={rows} /> : null}
        <TodayLectures branchId={branchId} />
      </QueryView>
    </PageBody>
  );
}

type Tint = 'accent' | 'accent2' | 'accent3' | 'success' | 'warning' | 'error' | 'muted';

const TINT_BG: Record<Tint, string> = {
  accent: 'bg-accent-soft',
  accent2: 'bg-accent2-soft',
  accent3: 'bg-accent3-soft',
  success: 'bg-success-soft',
  warning: 'bg-warning-soft',
  error: 'bg-error-soft',
  muted: 'bg-subtle',
};

const TINT_TONE: Record<Tint, IconTone> = {
  accent: 'accent',
  accent2: 'accent2',
  accent3: 'accent3',
  success: 'success',
  warning: 'warning',
  error: 'error',
  muted: 'secondary',
};

interface TileProps {
  icon: LucideIcon;
  tint: Tint;
  label: string;
  value: string;
  sub?: string;
  change?: StatChange | null;
  to: string;
}

/** A dashboard card: coloured icon, the number, what it is; opens its page. */
function Tile({ icon, tint, label, value, sub, change, to }: TileProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[label, value, sub, change?.text].filter(Boolean).join(', ')}
      onPress={() => router.push(to as never)}
      className="min-w-0 flex-1 gap-2 rounded-2xl border border-default bg-surface p-4 hover:bg-subtle active:bg-subtle"
    >
      <View className={cn('h-10 w-10 items-center justify-center rounded-full', TINT_BG[tint])}>
        <Icon icon={icon} tone={TINT_TONE[tint]} />
      </View>
      <Text variant="display" numeric numberOfLines={1}>
        {value}
      </Text>
      <Text variant="small" tone="secondary" numberOfLines={2}>
        {label}
      </Text>
      {sub ? (
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {sub}
        </Text>
      ) : null}
      {change ? (
        <Text
          variant="caption"
          tone={change.good === null ? 'muted' : change.good ? 'success' : 'error'}
          numberOfLines={1}
        >
          {change.text}
        </Text>
      ) : null}
    </Pressable>
  );
}

function Cards({
  month,
  current,
  previous,
  today,
  hasFees,
}: {
  month: boolean;
  current: PeriodPoint | undefined;
  previous: PeriodPoint | undefined;
  today: ReturnType<typeof totalToday>;
  hasFees: boolean;
}) {
  const { t } = useTranslation();
  const columns = useBreakpoint() === 'phone' ? 2 : 3;
  const vs = previous ? previous.label : '';

  /** "▲ 12 vs Nov 2026", coloured by whether up is good. */
  const changeText = (
    now: number | null,
    before: number | null,
    upIsGood: boolean,
    show: (amount: number) => string,
  ): StatChange | null => {
    const change = changeOf(now, before);
    if (!change || !previous) return null;
    if (change.direction === 'same') {
      return { text: t('dashboard.same', { period: vs }), good: null };
    }
    const up = change.direction === 'up';
    return {
      text: `${up ? '▲' : '▼'} ${show(change.amount)} ${t('dashboard.vs', { period: vs })}`,
      good: up === upIsGood,
    };
  };

  // Students and dues are known now; attendance and money of a year come
  // from the snapshots (last night).
  const collectedNow = month ? today.collectedMonthPaise : (current?.collectedPaise ?? null);
  const attendanceNow = current?.attendancePct ?? null;

  const tiles: (TileProps & { key: string })[] = [
    {
      key: 'students',
      icon: GraduationCap,
      tint: 'accent3',
      label: t('dashboard.students'),
      value: String(today.students),
      change: changeText(today.students, previous?.students ?? null, true, String),
      to: '/staff/students',
    },
    {
      key: 'attendance',
      icon: ClipboardCheck,
      tint: 'success',
      label: month ? t('dashboard.attendanceMonth') : t('dashboard.attendanceYear'),
      value: pct(attendanceNow),
      sub: t('dashboard.today', { value: pct(today.attendanceToday) }),
      change: changeText(attendanceNow, previous?.attendancePct ?? null, true, (amount) =>
        t('dashboard.points', { count: amount }),
      ),
      to: '/staff/attendance',
    },
    {
      key: 'lectures',
      icon: CalendarDays,
      tint: 'accent2',
      label: t('dashboard.lecturesMarked'),
      value: `${today.lecturesMarked}/${today.lecturesToday}`,
      sub:
        today.lecturesUnmarked > 0
          ? t('dashboard.lecturesLeft', { count: today.lecturesUnmarked })
          : undefined,
      to: '/staff/attendance',
    },
    ...(hasFees
      ? [
          {
            key: 'collected',
            icon: Wallet,
            tint: 'accent' as const,
            label: month ? t('dashboard.collectedMonth') : t('dashboard.collectedYear'),
            value: collectedNow === null ? '–' : compactRupees(collectedNow),
            change: changeText(collectedNow, previous?.collectedPaise ?? null, true, compactRupees),
            to: '/staff/fees?tab=payments',
          },
          {
            key: 'dues',
            icon: IndianRupee,
            tint: 'warning' as const,
            label: t('dashboard.dues'),
            value: today.duesPaise === null ? '–' : compactRupees(today.duesPaise),
            sub: t('dashboard.overdue', { count: today.overdueStudents ?? 0 }),
            change: changeText(
              today.duesPaise,
              previous?.pendingPaise ?? null,
              false,
              compactRupees,
            ),
            to: '/staff/fees',
          },
        ]
      : []),
    {
      key: 'leave',
      icon: CalendarOff,
      tint: today.openLeave > 0 ? 'error' : 'muted',
      label: t('dashboard.leaveOpen'),
      value: String(today.openLeave),
      to: '/staff/leave-requests',
    },
  ];

  const rows: (typeof tiles)[] = [];
  for (let i = 0; i < tiles.length; i += columns) rows.push(tiles.slice(i, i + columns));
  return (
    <View className="gap-3">
      {rows.map((row, index) => (
        <View key={index} className="flex-row gap-3">
          {row.map(({ key, ...tile }) => (
            <Tile key={key} {...tile} />
          ))}
          {Array.from({ length: columns - row.length }, (_, i) => (
            <View key={`gap${i}`} className="flex-1" />
          ))}
        </View>
      ))}
    </View>
  );
}

function NeedsAction({ today }: { today: ReturnType<typeof totalToday> }) {
  const { t } = useTranslation();
  const { branchId } = useWorkingBranch();
  const canEnquiries = useCanHandleEnquiries();
  const followUps = useFollowUpsDue(branchId, canEnquiries).data ?? 0;
  const items = [
    {
      key: 'leave',
      count: today.openLeave,
      text: t('dashboard.needs.leave', { count: today.openLeave }),
      icon: CalendarOff,
      to: '/staff/leave-requests',
    },
    {
      key: 'fees',
      count: today.overdueStudents ?? 0,
      text: t('dashboard.needs.fees', { count: today.overdueStudents ?? 0 }),
      icon: IndianRupee,
      to: '/staff/fees',
    },
    {
      key: 'attendance',
      count: today.lecturesUnmarked,
      text: t('dashboard.needs.attendance', { count: today.lecturesUnmarked }),
      icon: ClipboardCheck,
      to: '/staff/attendance',
    },
    {
      key: 'posts',
      count: today.postsWaiting ?? 0,
      text: t('dashboard.needs.posts', { count: today.postsWaiting ?? 0 }),
      icon: Megaphone,
      to: '/staff/announcements?tab=approvals',
    },
    {
      key: 'enquiries',
      count: followUps,
      text: t('dashboard.needs.enquiries', { count: followUps }),
      icon: PhoneCall,
      to: '/staff/enquiries',
    },
  ].filter((item) => item.count > 0);

  return (
    <View className="gap-2">
      <Text variant="heading">{t('dashboard.needsTitle')}</Text>
      {items.length === 0 ? (
        <Card className="flex-row items-center gap-3">
          <StatusLabel status="approved" label={t('dashboard.needsNone')} />
        </Card>
      ) : (
        <Card padded={false} className="gap-0">
          {items.map((item, index) => (
            <ListItem
              key={item.key}
              icon={item.icon}
              title={item.text}
              onPress={() => router.push(item.to as never)}
              className={index < items.length - 1 ? 'border-b border-default' : undefined}
            />
          ))}
        </Card>
      )}
    </View>
  );
}

/** SuperAdmin, all branches: one row per branch; press to filter the app to it. */
function BranchTable({ rows }: { rows: BranchToday[] }) {
  const { t } = useTranslation();
  const setBranch = useScope((scope) => scope.setBranch);
  const wide = useBreakpoint() === 'desktop';
  const cell = 'min-w-0 flex-1 text-right';
  return (
    <View className="gap-2">
      <Text variant="heading">{t('dashboard.branches')}</Text>
      <Card padded={false} className="gap-0">
        {wide ? (
          <View className="flex-row gap-2 border-b border-default px-4 py-2">
            <Text variant="caption" tone="secondary" className="min-w-0 flex-[2]">
              {t('dashboard.col.branch')}
            </Text>
            {(['students', 'attendance', 'collected', 'dues', 'overdue', 'leave'] as const).map(
              (key) => (
                <Text key={key} variant="caption" tone="secondary" className={cell}>
                  {t(`dashboard.col.${key}`)}
                </Text>
              ),
            )}
          </View>
        ) : null}
        {rows.map((row, index) => (
          <Pressable
            key={row.branchId}
            accessibilityRole="button"
            accessibilityHint={t('dashboard.openBranch')}
            onPress={() => setBranch(row.branchId)}
            className={[
              'min-h-14 justify-center px-4 py-2 active:bg-subtle',
              index < rows.length - 1 ? 'border-b border-default' : '',
            ].join(' ')}
          >
            {wide ? (
              <View className="flex-row items-center gap-2">
                <Text variant="bodyStrong" className="min-w-0 flex-[2]">
                  {row.branchName}
                </Text>
                <Text className={cell}>{String(row.students)}</Text>
                <Text className={cell}>{pct(row.attendanceToday)}</Text>
                <Text className={cell}>
                  {row.collectedMonthPaise === null ? '–' : compactRupees(row.collectedMonthPaise)}
                </Text>
                <Text className={cell}>
                  {row.duesPaise === null ? '–' : compactRupees(row.duesPaise)}
                </Text>
                <Text className={cell}>{String(row.overdueStudents ?? '–')}</Text>
                <Text className={cell}>{String(row.openLeave)}</Text>
              </View>
            ) : (
              <View className="gap-1">
                <Text variant="bodyStrong">{row.branchName}</Text>
                <Text variant="small" tone="secondary">
                  {t('dashboard.branchLine', {
                    students: row.students,
                    attendance: pct(row.attendanceToday),
                    dues: row.duesPaise === null ? '–' : compactRupees(row.duesPaise),
                    leave: row.openLeave,
                  })}
                </Text>
              </View>
            )}
          </Pressable>
        ))}
      </Card>
    </View>
  );
}

const SHOWN = 8;

/** Today's lectures with whether attendance is in. */
function TodayLectures({ branchId }: { branchId: string | null }) {
  const { t } = useTranslation();
  const board = useBoard(todayIst(), { branchId: branchId ?? undefined });
  const rows = (board.data ?? []).filter((row) => row.status === 'scheduled' && !row.onHoliday);
  // When the board was fetched (it refreshes every minute).
  const now = board.dataUpdatedAt;
  return (
    <View className="gap-2">
      <Text variant="heading">{t('dashboard.lecturesTitle')}</Text>
      <QueryView
        pending={board.isPending}
        error={board.isError}
        onRetry={() => void board.refetch()}
      >
        {rows.length === 0 ? (
          <EmptyState icon={CircleCheck} message={t('dashboard.noLectures')} />
        ) : (
          <Card padded={false} className="gap-0">
            {rows.slice(0, SHOWN).map((row, index) => {
              const ended = new Date(row.endsAt).getTime() < now;
              return (
                <ListItem
                  key={row.lectureId}
                  title={`${formatIstTime(row.startsAt)} · ${row.batchName} · ${row.subjectName}`}
                  subtitle={[row.teacherName, row.roomName].filter(Boolean).join(' · ')}
                  right={
                    row.marked ? (
                      <StatusLabel
                        status="marked"
                        label={t('dashboard.present', {
                          present: row.present + row.late,
                          total: row.students,
                        })}
                      />
                    ) : ended ? (
                      <StatusLabel status="notYet" label={t('dashboard.notMarked')} />
                    ) : (
                      <StatusLabel status="upcoming" label={t('dashboard.upcoming')} />
                    )
                  }
                  className={
                    index < Math.min(rows.length, SHOWN) - 1 ? 'border-b border-default' : undefined
                  }
                />
              );
            })}
          </Card>
        )}
      </QueryView>
      {rows.length > SHOWN ? (
        <View className="flex-row">
          <Button
            label={t('dashboard.allLectures', { count: rows.length })}
            variant="ghost"
            onPress={() => router.push('/staff/attendance' as never)}
          />
        </View>
      ) : null}
    </View>
  );
}
