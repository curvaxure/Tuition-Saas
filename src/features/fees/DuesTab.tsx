import { BellRing, IndianRupee } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { FilterButton } from '@/components/filterButton';
import { useSaveError } from '@/components/formFields';
import { Button, Card, Checkbox, EmptyState, SearchField, Text, useToast } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { formatRupees } from '@/lib/money';
import type { DueRow } from '@/services/feesApi';

import { useDues, useReminderPreview, useSendReminders } from './queries';

export type DuesFilter = 'all' | 'overdue';

/** Which dues to list: a button beside the Fees tabs, icon only on phones. */
export function DuesFilterButton({
  value,
  onChange,
}: {
  value: DuesFilter;
  onChange: (value: DuesFilter) => void;
}) {
  const { t } = useTranslation();
  return (
    <FilterButton
      title={t('fees.dues.show')}
      options={[
        { value: 'all' as const, label: t('fees.dues.all') },
        { value: 'overdue' as const, label: t('fees.dues.overdue') },
      ]}
      value={value}
      onChange={onChange}
    />
  );
}

/**
 * Students with fees due now, highest first. Tick students to send a fee
 * reminder (preview first); "Record payment" opens the payment form.
 */
export function DuesTab({
  branchId,
  filter,
  onRecord,
}: {
  branchId: string | null;
  filter: DuesFilter;
  /** Absent without the Fees switch (read-only). */
  onRecord?: (student: { id: string; fullName: string; planId: string }) => void;
}) {
  const { t } = useTranslation();
  const dues = useDues(branchId);
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [previewing, setPreviewing] = useState(false);

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (dues.data ?? [])
      .filter((row) => row.dueNowPaise > 0)
      .filter((row) => filter === 'all' || row.overdueDays !== null)
      .filter(
        (row) =>
          !needle ||
          row.fullName.toLowerCase().includes(needle) ||
          row.admissionNo.toLowerCase().includes(needle),
      );
  }, [dues.data, filter, search]);
  const allPicked = rows.length > 0 && rows.every((row) => picked.includes(row.planId));
  const totalDue = rows.reduce((sum, row) => sum + row.dueNowPaise, 0);

  if (previewing)
    return (
      <ReminderPreview
        planIds={picked}
        onClose={(sent) => {
          setPreviewing(false);
          if (sent) setPicked([]);
        }}
      />
    );

  return (
    <View className="w-full gap-3">
      <SearchField
        label={t('fees.dues.search')}
        value={search}
        onChangeText={setSearch}
        clearLabel={t('fees.dues.clearSearch')}
      />
      <QueryView pending={dues.isPending} error={dues.isError} onRetry={() => void dues.refetch()}>
        {rows.length === 0 ? (
          <EmptyState icon={IndianRupee} message={t('fees.dues.none')} />
        ) : (
          <View className="gap-3">
            {/* The checkbox label is flex-1: it needs a sized parent, not a wrapping row (Android). */}
            <View className="flex-row items-center gap-2">
              <View className="min-w-0 flex-1">
                <Checkbox
                  label={t('fees.dues.pickAll', { count: rows.length })}
                  checked={allPicked}
                  onChange={(checked) => setPicked(checked ? rows.map((row) => row.planId) : [])}
                />
              </View>
              <Text tone="secondary">
                {t('fees.dues.total', { amount: formatRupees(totalDue) })}
              </Text>
            </View>
            {picked.length > 0 ? (
              <Button
                label={t('fees.dues.remind', { count: picked.length })}
                icon={BellRing}
                align="start"
                onPress={() => setPreviewing(true)}
              />
            ) : null}
            <Card padded={false} className="gap-0">
              {rows.map((row, index) => (
                <DueItem
                  key={row.planId}
                  row={row}
                  last={index === rows.length - 1}
                  picked={picked.includes(row.planId)}
                  onPick={(on) =>
                    setPicked((list) =>
                      on ? [...list, row.planId] : list.filter((id) => id !== row.planId),
                    )
                  }
                  onRecord={
                    onRecord
                      ? () =>
                          onRecord({
                            id: row.studentId,
                            fullName: row.fullName,
                            planId: row.planId,
                          })
                      : undefined
                  }
                />
              ))}
            </Card>
          </View>
        )}
      </QueryView>
    </View>
  );
}

function DueItem({
  row,
  last,
  picked,
  onPick,
  onRecord,
}: {
  row: DueRow;
  last: boolean;
  picked: boolean;
  onPick: (on: boolean) => void;
  onRecord?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <View className={`gap-2 px-4 py-3 ${last ? '' : 'border-b border-default'}`}>
      <View className="flex-row flex-wrap items-start justify-between gap-2">
        <View className="min-w-0 flex-1">
          <Checkbox label={row.fullName} checked={picked} onChange={onPick} />
          <Text variant="small" tone="secondary">
            {`${row.admissionNo} · ${row.batchName}`}
          </Text>
        </View>
        <View className="items-end">
          <Text variant="bodyStrong" numeric>
            {formatRupees(row.dueNowPaise)}
          </Text>
          <Text variant="small" tone={row.overdueDays !== null ? 'warning' : 'secondary'}>
            {row.overdueDays !== null
              ? t('fees.dues.overdueDays', { count: row.overdueDays })
              : t('fees.dues.installments', { count: row.installmentsDue })}
          </Text>
        </View>
      </View>
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Text variant="small" tone="secondary">
          {row.lastPaidOn
            ? t('fees.dues.lastPaid', { date: formatDate(row.lastPaidOn) })
            : t('fees.dues.neverPaid')}
        </Text>
        {onRecord ? (
          <Button label={t('fees.recordPayment')} variant="secondary" onPress={onRecord} />
        ) : null}
      </View>
    </View>
  );
}

function ReminderPreview({
  planIds,
  onClose,
}: {
  planIds: string[];
  onClose: (sent: boolean) => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const preview = useReminderPreview(planIds);
  const send = useSendReminders();
  const error = useSaveError(send.error);
  const rows = preview.data ?? [];
  const toSend = rows.filter((row) => !row.sentToday);

  return (
    <Card className="w-full max-w-reading gap-4">
      <Text variant="heading">{t('fees.remind.title')}</Text>
      <Text tone="secondary">{t('fees.remind.how')}</Text>
      <QueryView
        pending={preview.isPending}
        error={preview.isError}
        onRetry={() => void preview.refetch()}
      >
        <View className="gap-3">
          {rows.map((row) => (
            <View key={row.planId} className="gap-1 rounded-md border border-default p-3">
              <Text variant="bodyStrong">{row.fullName}</Text>
              <Text tone={row.sentToday ? 'muted' : 'primary'}>{row.message}</Text>
              {row.sentToday ? (
                <Text variant="small" tone="secondary">
                  {t('fees.remind.sentToday')}
                </Text>
              ) : null}
            </View>
          ))}
          {planIds.length > rows.length ? (
            <Text tone="secondary">
              {t('fees.remind.nothingDue', { count: planIds.length - rows.length })}
            </Text>
          ) : null}
        </View>
      </QueryView>
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <Button
          label={t('fees.remind.send', { count: toSend.length })}
          icon={BellRing}
          disabled={toSend.length === 0 || preview.isPending}
          loading={send.isPending}
          onPress={() =>
            send.mutate(
              toSend.map((row) => row.planId),
              {
                onSuccess: (result) => {
                  toast.show(t('fees.remind.sent', { count: result.sent }), 'success');
                  onClose(true);
                },
              },
            )
          }
        />
        <Button
          label={t('fees.form.cancel')}
          variant="ghost"
          disabled={send.isPending}
          onPress={() => onClose(false)}
        />
      </View>
    </Card>
  );
}
