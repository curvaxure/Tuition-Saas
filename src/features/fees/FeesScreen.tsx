import { useLocalSearchParams } from 'expo-router';
import { Building2, IndianRupee, Users } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ChoiceChips, PageBody, QueryView } from '@/components/editor';
import { Button, Card, EmptyState, Heading, ListItem, SearchField, Text } from '@/components/ui';
import { useStudents } from '@/features/accounts/queries';
import { useWorkingBranch } from '@/features/setup/parts';

import { BatchFeesTab } from './BatchFeesTab';
import { DuesFilterButton, DuesTab, type DuesFilter } from './DuesTab';
import { LateFeesTab } from './LateFeesTab';
import { PaymentForm } from './PaymentForm';
import { PaymentsTab } from './PaymentsTab';
import { useCanHandleFees } from './queries';

type Tab = 'dues' | 'payments' | 'batchFees' | 'lateFees';
/** planId: pay into that plan (a Dues row), not the current year's. */
type Student = { id: string; fullName: string; planId?: string };

/**
 * Admin Fees (Fees switch, or SuperAdmin): Dues with reminders, Payments
 * with receipts, reversals and refunds, Batch fees, and the Late fees rule. "Record payment" asks for
 * a student, then opens the payment form in place.
 */
export function FeesScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ tab?: string }>();
  const { branchId, loading } = useWorkingBranch();
  const canHandle = useCanHandleFees();
  const [tab, setTab] = useState<Tab>(
    params.tab === 'payments' || params.tab === 'batchFees' || params.tab === 'lateFees'
      ? params.tab
      : 'dues',
  );
  const [duesFilter, setDuesFilter] = useState<DuesFilter>('all');
  const [paying, setPaying] = useState<Student | 'pick' | null>(null);

  return (
    <PageBody>
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Heading variant="title">{t('fees.title')}</Heading>
        {canHandle && branchId && paying === null ? (
          <Button
            label={t('fees.recordPayment')}
            icon={IndianRupee}
            onPress={() => setPaying('pick')}
          />
        ) : null}
      </View>
      {paying === 'pick' && branchId ? (
        <StudentPicker branchId={branchId} onPick={setPaying} onCancel={() => setPaying(null)} />
      ) : paying && paying !== 'pick' ? (
        <PaymentForm
          key={paying.id}
          studentId={paying.id}
          fullName={paying.fullName}
          planId={paying.planId}
          onDone={() => setPaying(null)}
        />
      ) : (
        <>
          <View className="flex-row items-center gap-2">
            <ChoiceChips
              label={t('fees.show')}
              options={[
                { value: 'dues' as const, label: t('fees.tabs.dues') },
                { value: 'payments' as const, label: t('fees.tabs.payments') },
                { value: 'batchFees' as const, label: t('fees.tabs.batchFees') },
                { value: 'lateFees' as const, label: t('fees.tabs.lateFees') },
              ]}
              value={tab}
              onChange={setTab}
              oneLine
            />
            {tab === 'dues' ? (
              <DuesFilterButton value={duesFilter} onChange={setDuesFilter} />
            ) : null}
          </View>
          {loading ? null : tab === 'dues' ? (
            <DuesTab
              branchId={branchId}
              filter={duesFilter}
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
        </>
      )}
    </PageBody>
  );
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
