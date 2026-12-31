import { Building2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Card, IconTile, ListItem, StatusLabel, Text } from '@/components/ui';
import { DataTable, Eyebrow, PanelCard, type TableColumn } from '@/features/office';
import { cn } from '@/lib/cn';
import { formatRupees } from '@/lib/money';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { BranchToday } from '@/services/dashboardApi';
import { useScope } from '@/stores/scope';

import { shownCollected } from './stats';

/** Below this share present today, a branch is flagged (canvas "Low attendance"). */
const LOW_ATTENDANCE = 80;
/** From this share present today the bar is green, below it amber. */
const GOOD_ATTENDANCE = 85;

const SHORT_MONTH = new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'Asia/Kolkata' });

const money = (paise: number | null) => (paise === null ? '–' : formatRupees(paise));

/** An excess refund, under the branch's ₹0 collected. */
function RefundedOverCell({ amount }: { amount: number }) {
  const { t } = useTranslation();
  return (
    <View className="items-end">
      <Text numeric>{formatRupees(0)}</Text>
      <Text variant="caption" tone="muted" numeric>
        {t('dashboard.refundedOver', { amount: formatRupees(amount) })}
      </Text>
    </View>
  );
}

/**
 * What the branch needs: leave requests and teacher posts to decide, low
 * attendance, or all clear.
 */
function BranchNeeds({ row }: { row: BranchToday }) {
  const { t } = useTranslation();
  const toDecide = row.openLeave + (row.postsWaiting ?? 0);
  if (toDecide > 0) {
    return <StatusLabel status="pending" label={t('dashboard.toDecide', { count: toDecide })} />;
  }
  if (row.attendanceToday !== null && row.attendanceToday < LOW_ATTENDANCE) {
    return <StatusLabel status="absent" label={t('dashboard.lowAttendance')} />;
  }
  return <StatusLabel status="approved" label={t('dashboard.allClear')} />;
}

/** Canvas .bar beside the share present: green when good, amber when not. */
function AttendanceBar({ value }: { value: number | null }) {
  const { t } = useTranslation();
  if (value === null) return <Text tone="muted">–</Text>;
  return (
    <View className="flex-row items-center gap-2">
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={t('dashboard.col.attendance')}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(value) }}
        className="h-2 w-24 overflow-hidden rounded-full bg-subtle"
      >
        <View
          className={cn(
            'h-full rounded-full',
            value >= GOOD_ATTENDANCE ? 'bg-success' : 'bg-warning',
          )}
          style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        />
      </View>
      <Text numeric>{`${value}%`}</Text>
    </View>
  );
}

/**
 * Centre head, all branches (canvas W-SA-Dashboard): one row per branch;
 * pressing it filters the whole app to that branch.
 */
export function BranchTable({ rows }: { rows: BranchToday[] }) {
  const { t } = useTranslation();
  const setBranch = useScope((scope) => scope.setBranch);
  const wide = useBreakpoint() !== 'phone';

  if (!wide) {
    return (
      <>
        <Eyebrow>{t('dashboard.branches')}</Eyebrow>
        <Card padded={false}>
          {rows.map((row, index) => (
            <ListItem
              key={row.branchId}
              left={<IconTile icon={Building2} tone="y" />}
              title={row.branchName}
              subtitle={t('dashboard.branchLine', {
                students: row.students,
                attendance: row.attendanceToday === null ? '–' : `${row.attendanceToday}%`,
                dues: money(row.duesPaise),
                leave: row.openLeave,
              })}
              subtitleLines={2}
              divider={index > 0}
              accessibilityHint={t('dashboard.openBranch')}
              onPress={() => setBranch(row.branchId)}
            />
          ))}
        </Card>
      </>
    );
  }

  const columns: TableColumn[] = [
    { key: 'branch', label: t('dashboard.col.branch'), grow: 1.4 },
    { key: 'students', label: t('dashboard.col.students'), align: 'right', grow: 0.8 },
    { key: 'attendance', label: t('dashboard.col.attendance'), grow: 1.3 },
    {
      key: 'collected',
      label: t('dashboard.col.collectedIn', { month: SHORT_MONTH.format(new Date()) }),
      align: 'right',
    },
    { key: 'dues', label: t('dashboard.col.dues'), align: 'right' },
    { key: 'needs', label: t('dashboard.col.needs'), grow: 1.2 },
  ];
  return (
    <PanelCard title={t('dashboard.branches')} right={t('dashboard.branchesNote')}>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.branchId}
        rowLabel={(row) => row.branchName}
        onRowPress={(row) => setBranch(row.branchId)}
        renderCell={(row, column) => {
          switch (column.key) {
            case 'branch':
              return (
                <View className="flex-row items-center gap-2">
                  <IconTile icon={Building2} tone="y" />
                  <Text variant="bodyStrong" numberOfLines={1} className="flex-1">
                    {row.branchName}
                  </Text>
                </View>
              );
            case 'students':
              return String(row.students);
            case 'attendance':
              return <AttendanceBar value={row.attendanceToday} />;
            case 'collected': {
              // Net of refunds, never shown below zero.
              const { collected, refundedOver } = shownCollected(row.collectedMonthPaise);
              return refundedOver > 0 ? (
                <RefundedOverCell amount={refundedOver} />
              ) : (
                money(collected)
              );
            }
            case 'dues':
              return money(row.duesPaise);
            default:
              return <BranchNeeds row={row} />;
          }
        }}
      />
    </PanelCard>
  );
}
