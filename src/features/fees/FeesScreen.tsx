import { useLocalSearchParams } from 'expo-router';
import {
  AlarmClock,
  BellRing,
  Building2,
  CalendarClock,
  IndianRupee,
  Undo2,
  Users,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Button, Card, EmptyState, ListItem, SearchField, Segmented, Text } from '@/components/ui';
import { useStudents } from '@/features/accounts/queries';
import { Fab, OfficePage, TileGrid, type StatTileProps } from '@/features/office';
import { useWorkingBranch } from '@/features/setup/parts';
import { useActiveYear } from '@/features/shell/useActiveYear';
import { firstOfMonth, todayIst } from '@/lib/dates';
import { formatRupees } from '@/lib/money';
import { useBreakpoint } from '@/lib/useBreakpoint';

import { BatchFeesTab } from './BatchFeesTab';
import { dueRows, DuesFilterButton, DuesTab, type DuesFilter } from './DuesTab';
import { LateFeesTab } from './LateFeesTab';
import { PaymentForm } from './PaymentForm';
import { PaymentsTab } from './PaymentsTab';
import { useCanHandleFees, useDues, usePayments, useRefunds } from './queries';

type Tab = 'dues' | 'payments' | 'batchFees' | 'lateFees';
const TABS: readonly Tab[] = ['dues', 'payments', 'batchFees', 'lateFees'];
/** planId: pay into that plan (a Dues row), not the current year's. */
type Student = { id: string; fullName: string; planId?: string };

/**
 * Office Fees (Fees switch, or Centre head; canvas A-Fees, W-A-Fees): the
 * month's tiles, then Dues with reminders, Payments with receipts,
 * reversals and refunds, Batch fees, and the Late fees rule. "Record
 * payment" asks for a student (or takes a Dues row), then opens the
 * payment form in place; "Send fee reminder" opens the reminder in place.
 */
export function FeesScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ tab?: string }>();
  const { branchId, loading } = useWorkingBranch();
  const canHandle = useCanHandleFees();
  const wide = useBreakpoint() !== 'phone';
  const [tab, setTab] = useState<Tab>(
    TABS.includes(params.tab as Tab) ? (params.tab as Tab) : 'dues',
  );
  const [duesFilter, setDuesFilter] = useState<DuesFilter>('all');
  const [paying, setPaying] = useState<Student | 'pick' | null>(null);
  const [reminding, setReminding] = useState(false);
  const record = canHandle && branchId ? () => setPaying('pick') : undefined;

  if (paying !== null) {
    return (
      <OfficePage narrow>
        {paying === 'pick' && branchId ? (
          <StudentPicker branchId={branchId} onPick={setPaying} onCancel={() => setPaying(null)} />
        ) : paying !== 'pick' ? (
          <PaymentForm
            key={paying.id}
            studentId={paying.id}
            fullName={paying.fullName}
            planId={paying.planId}
            onDone={() => setPaying(null)}
          />
        ) : null}
      </OfficePage>
    );
  }

  const remind = canHandle ? () => setReminding(true) : undefined;

  return (
    <View className="flex-1">
      <OfficePage fabSpace={!wide && Boolean(record) && !reminding}>
        {reminding ? null : <FeeTiles branchId={loading ? null : branchId} />}
        {reminding ? null : (
          <View className="flex-row flex-wrap items-center gap-2.5">
            <Segmented<Tab>
              label={t('fees.show')}
              className={wide ? 'w-seg' : 'min-w-0 flex-1'}
              options={TABS.map((value) => ({ value, label: t(`fees.tabs.${value}`) }))}
              value={tab}
              onChange={setTab}
            />
            {tab === 'dues' ? (
              <DuesFilterButton value={duesFilter} onChange={setDuesFilter} />
            ) : null}
            {wide ? <View className="flex-1" /> : null}
            {wide && tab === 'dues' && remind ? (
              <Button
                label={t('fees.remind.open')}
                icon={BellRing}
                variant="outline"
                onPress={remind}
              />
            ) : null}
            {wide && record ? (
              <Button label={t('fees.recordPayment')} icon={IndianRupee} onPress={record} />
            ) : null}
          </View>
        )}
        {loading ? null : tab === 'dues' ? (
          <DuesTab
            branchId={branchId}
            filter={duesFilter}
            reminding={reminding}
            onRemind={remind}
            onRemindDone={() => setReminding(false)}
            onRecord={canHandle ? setPaying : undefined}
          />
        ) : branchId ? (
          tab === 'payments' ? (
            <PaymentsTab branchId={branchId} />
          ) : tab === 'lateFees' ? (
            <LateFeesTab branchId={branchId} />
          ) : (
            <BatchFeesTab branchId={branchId} />
          )
        ) : (
          <EmptyState icon={Building2} message={t('fees.pickBranch')} />
        )}
      </OfficePage>
      {!wide && record && !reminding ? (
        <Fab label={t('fees.recordPayment')} icon={IndianRupee} onPress={record} />
      ) : null}
    </View>
  );
}

/**
 * Canvas fee tiles: collected this month and overdue on phones; wide
 * screens add due now and refunds this year (W-A-Fees .g4).
 */
function FeeTiles({ branchId }: { branchId: string | null }) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const { year } = useActiveYear();
  const today = todayIst();
  const dues = useDues(branchId, branchId !== null);
  const payments = usePayments(branchId, firstOfMonth(today), today);
  const refunds = useRefunds(branchId, year?.startsOn ?? today, today);
  const due = dueRows(dues.data ?? [], 'all');
  const overdue = due.filter((row) => row.overdueDays !== null);
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  const paid = (payments.data ?? []).filter((row) => !row.reversesPaymentId);

  const tiles: (StatTileProps & { key: string })[] = [
    {
      key: 'collected',
      icon: IndianRupee,
      tint: 'tertiary',
      label: t('fees.tiles.collected'),
      value: formatRupees(sum((payments.data ?? []).map((row) => row.amountPaise))),
      sub: wide ? t('fees.tiles.payments', { count: paid.length }) : undefined,
    },
    {
      key: 'overdue',
      icon: AlarmClock,
      tint: 'warning',
      label: t('fees.tiles.overdue'),
      value: formatRupees(sum(overdue.map((row) => row.dueNowPaise))),
      sub: wide ? t('fees.tiles.students', { count: overdue.length }) : undefined,
    },
  ];
  if (wide) {
    tiles.push(
      {
        key: 'due',
        icon: CalendarClock,
        tint: 'info',
        label: t('fees.tiles.dueNow'),
        value: formatRupees(sum(due.map((row) => row.dueNowPaise))),
        sub: t('fees.tiles.students', { count: due.length }),
      },
      {
        key: 'refunds',
        icon: Undo2,
        tint: 'muted',
        label: t('fees.tiles.refunds'),
        value: formatRupees(sum((refunds.data ?? []).map((row) => row.amountPaise))),
        sub: t('fees.tiles.refundCount', { count: refunds.data?.length ?? 0 }),
      },
    );
  }
  if (branchId === null) return null;
  return <TileGrid tiles={tiles} columns={wide ? 4 : 2} />;
}

function StudentPicker({
  branchId,
  onPick,
  onCancel,
}: {
  branchId: string;
  onPick: (student: Student) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const students = useStudents(branchId);
  const [search, setSearch] = useState('');
  const matches = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return [];
    return (students.data ?? [])
      .filter((s) => s.status === 'active')
      .filter(
        (s) =>
          s.fullName.toLowerCase().includes(needle) || s.admissionNo.toLowerCase().includes(needle),
      )
      .slice(0, 20);
  }, [students.data, search]);

  return (
    <Card className="w-full max-w-reading gap-3">
      <Text variant="heading">{t('fees.pick.title')}</Text>
      <SearchField
        label={t('fees.pick.search')}
        value={search}
        onChangeText={setSearch}
        clearLabel={t('fees.dues.clearSearch')}
        autoFocus
      />
      <QueryView
        pending={students.isPending}
        error={students.isError}
        onRetry={() => void students.refetch()}
      >
        {search.trim() && matches.length === 0 ? (
          <EmptyState icon={Users} message={t('fees.pick.none')} />
        ) : (
          <View>
            {matches.map((s) => (
              <ListItem
                key={s.id}
                title={s.fullName}
                subtitle={[s.admissionNo, s.batch?.name].filter(Boolean).join(' · ')}
                onPress={() => onPick({ id: s.id, fullName: s.fullName })}
              />
            ))}
          </View>
        )}
      </QueryView>
      <Button label={t('fees.form.cancel')} variant="ghost" align="start" onPress={onCancel} />
    </Card>
  );
}
