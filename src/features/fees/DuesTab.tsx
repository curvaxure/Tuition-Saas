import type { TFunction } from 'i18next';
import { BellRing, Check, IndianRupee, Info } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { FilterButton } from '@/components/filterButton';
import { useSaveError } from '@/components/formFields';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  Icon,
  ListItem,
  StatusLabel,
  Text,
  useToast,
} from '@/components/ui';
import { DataTable, Eyebrow, LinkButton, type TableColumn } from '@/features/office';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/dates';
import { formatRupees } from '@/lib/money';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { DueRow } from '@/services/feesApi';

import { useDues, useReminderPreview, useSendReminders } from './queries';

export type DuesFilter = 'all' | 'overdue';

/** Which dues to list: an icon button beside the Fees tabs. */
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

/** The dues the tab lists: due now, overdue only when asked, highest first. */
export function dueRows(rows: readonly DueRow[], filter: DuesFilter): DueRow[] {
  return rows
    .filter((row) => row.dueNowPaise > 0)
    .filter((row) => filter === 'all' || row.overdueDays !== null);
}

/**
 * Students with fees due now, highest first (canvas A-Fees, W-A-Fees):
 * rows on phones (photo, name, batch and when due, amount and status),
 * a table on wide screens; a row's Record payment opens the payment
 * form. "Send fee reminder" opens the reminder in place.
 */
export function DuesTab({
  branchId,
  filter,
  reminding,
  onRemindDone,
  onRemind,
  onRecord,
}: {
  branchId: string | null;
  filter: DuesFilter;
  /** The reminder is open (canvas A-FeeReminder). */
  reminding: boolean;
  onRemindDone: () => void;
  /** Opens the reminder; absent without the Fees switch. */
  onRemind?: () => void;
  /** Absent without the Fees switch (read-only). */
  onRecord?: (student: { id: string; fullName: string; planId: string }) => void;
}) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const dues = useDues(branchId);
  const rows = useMemo(() => dueRows(dues.data ?? [], filter), [dues.data, filter]);
  const record = (row: DueRow) =>
    onRecord?.({ id: row.studentId, fullName: row.fullName, planId: row.planId });

  return (
    <QueryView pending={dues.isPending} error={dues.isError} onRetry={() => void dues.refetch()}>
      {reminding ? (
        <ReminderComposer rows={rows} onClose={onRemindDone} />
      ) : rows.length === 0 ? (
        <EmptyState icon={IndianRupee} message={t('fees.dues.none')} />
      ) : (
        <View className="gap-3">
          <Text variant="small" tone="muted" accessibilityLiveRegion="polite">
            {t('fees.dues.total', {
              amount: formatRupees(rows.reduce((sum, row) => sum + row.dueNowPaise, 0)),
            })}
          </Text>
          {wide ? (
            <DuesTable rows={rows} onRecord={onRecord ? record : undefined} />
          ) : (
            <Card padded={false}>
              {rows.map((row, index) => (
                <ListItem
                  key={row.planId}
                  left={<Avatar name={row.fullName} size="sm" tone="soft" />}
                  title={row.fullName}
                  subtitle={`${row.batchName} · ${dueWhen(row, t)}`}
                  accessibilityLabel={
                    onRecord ? t('fees.dues.recordFor', { name: row.fullName }) : undefined
                  }
                  divider={index > 0}
                  onPress={onRecord ? () => record(row) : undefined}
                  right={
                    <View className="items-end gap-0.5">
                      <Text variant="bodyStrong" numeric>
                        {formatRupees(row.dueNowPaise)}
                      </Text>
                      <DueStatus row={row} />
                    </View>
                  }
                />
              ))}
            </Card>
          )}
          {!wide && onRemind ? (
            <View className="items-center">
              <LinkButton label={t('fees.remind.open')} onPress={onRemind} />
            </View>
          ) : null}
        </View>
      )}
    </QueryView>
  );
}

function dueWhen(row: DueRow, t: TFunction): string {
  return row.overdueDays !== null
    ? t('fees.dues.overdueDays', { count: row.overdueDays })
    : t('fees.dues.installments', { count: row.installmentsDue });
}

function DueStatus({ row }: { row: DueRow }) {
  const { t } = useTranslation();
  return row.overdueDays !== null ? (
    <StatusLabel status="late" label={t('fees.status.overdue')} />
  ) : (
    <StatusLabel status="pending" label={t('fees.status.due')} />
  );
}

/** W-A-Fees table: student, batch, due, amount, status and Record payment. */
function DuesTable({ rows, onRecord }: { rows: DueRow[]; onRecord?: (row: DueRow) => void }) {
  const { t } = useTranslation();
  const columns: TableColumn[] = [
    { key: 'student', label: t('fees.dues.col.student'), grow: 1.6 },
    { key: 'batch', label: t('fees.dues.col.batch') },
    { key: 'due', label: t('fees.dues.col.due'), grow: 1.2 },
    { key: 'amount', label: t('fees.dues.col.amount'), align: 'right' },
    { key: 'status', label: t('common.status') },
    ...(onRecord ? [{ key: 'action', label: '', grow: 1.2, align: 'right' as const }] : []),
  ];
  return (
    <Card padded={false}>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.planId}
        rowLabel={(row) => row.fullName}
        renderCell={(row, column) => {
          switch (column.key) {
            case 'student':
              return (
                <View className="flex-row items-center gap-2">
                  <Avatar name={row.fullName} size="sm" tone="soft" />
                  <Text variant="bodyStrong" numberOfLines={1} className="flex-1">
                    {row.fullName}
                  </Text>
                </View>
              );
            case 'batch':
              return row.batchName;
            case 'due':
              return dueWhen(row, t);
            case 'amount':
              return (
                <Text variant="bodyStrong" numeric>
                  {formatRupees(row.dueNowPaise)}
                </Text>
              );
            case 'status':
              return <DueStatus row={row} />;
            default:
              return onRecord ? (
                <Button
                  label={t('fees.recordPayment')}
                  accessibilityLabel={t('fees.dues.recordFor', { name: row.fullName })}
                  variant="secondary"
                  size="sm"
                  onPress={() => onRecord(row)}
                />
              ) : null;
          }
        }}
      />
    </Card>
  );
}

/** Canvas .row with a .check box: tick a parent to remind. */
function CheckRow({
  title,
  subtitle,
  checked,
  onChange,
  divider,
}: {
  title: string;
  subtitle: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  divider: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={title}
      aria-checked={checked}
      onPress={() => onChange(!checked)}
      className={cn(
        'min-h-14 flex-row items-center gap-3 px-4 py-3 hover:bg-subtle active:bg-subtle',
        divider && 'border-t border-default',
      )}
    >
      <View
        className={cn(
          'h-6 w-6 items-center justify-center rounded-check border-2',
          checked ? 'border-ink bg-accent' : 'border-strong bg-surface',
        )}
      >
        {checked ? <Icon icon={Check} size={16} tone="onAccent" /> : null}
      </View>
      <View className="min-w-0 flex-1">
        <Text variant="bodyStrong" numberOfLines={1}>
          {title}
        </Text>
        <Text variant="small" tone="muted" numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
    </Pressable>
  );
}

/**
 * Send fee reminder (canvas A-FeeReminder, W-A-FeeReminder): the note
 * that reminders go only when sent; the parents to remind, ticked one by
 * one; the message each parent gets; then Send. Wide: parents on the
 * left, the message and Send in the 380 column.
 */
function ReminderComposer({ rows, onClose }: { rows: DueRow[]; onClose: () => void }) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const toast = useToast();
  const [picked, setPicked] = useState<string[]>([]);
  const preview = useReminderPreview(picked);
  const send = useSendReminders();
  const error = useSaveError(send.error);
  const messages = picked.length ? (preview.data ?? []) : [];
  const toSend = messages.filter((row) => !row.sentToday);
  const allPicked = rows.length > 0 && rows.every((row) => picked.includes(row.planId));

  const note = (
    <Card tone="accentSoft" className="flex-row items-center gap-2.5">
      <Icon icon={Info} size={20} tone="accent" />
      <Text variant="small" tone="secondary" className="flex-1">
        {t('fees.remind.note')}
      </Text>
    </Card>
  );

  const parents = (
    <View className="gap-3">
      <View className="flex-row items-center justify-between gap-2">
        {wide ? (
          <Text accessibilityRole="header" variant="heading">
            {t('fees.remind.who', { count: picked.length })}
          </Text>
        ) : (
          <Eyebrow flush>{t('fees.remind.who', { count: picked.length })}</Eyebrow>
        )}
        {rows.length > 1 ? (
          <LinkButton
            label={allPicked ? t('fees.remind.none') : t('fees.remind.all')}
            onPress={() => setPicked(allPicked ? [] : rows.map((row) => row.planId))}
          />
        ) : null}
      </View>
      {rows.length === 0 ? (
        <Text tone="secondary">{t('fees.dues.none')}</Text>
      ) : (
        <Card padded={false}>
          {rows.map((row, index) => (
            <CheckRow
              key={row.planId}
              title={row.fullName}
              subtitle={[
                formatRupees(row.dueNowPaise),
                dueWhen(row, t),
                row.lastPaidOn
                  ? t('fees.dues.lastPaid', { date: formatDate(row.lastPaidOn) })
                  : t('fees.dues.neverPaid'),
              ].join(' · ')}
              checked={picked.includes(row.planId)}
              divider={index > 0}
              onChange={(on) =>
                setPicked((list) =>
                  on ? [...list, row.planId] : list.filter((id) => id !== row.planId),
                )
              }
            />
          ))}
        </Card>
      )}
    </View>
  );

  const message = (
    <View className="gap-3">
      {wide ? (
        <Text accessibilityRole="header" variant="heading">
          {t('fees.remind.message')}
        </Text>
      ) : (
        <Eyebrow flush>{t('fees.remind.message')}</Eyebrow>
      )}
      {picked.length === 0 ? (
        <Card tone="subtle">
          <Text variant="small" tone="muted">
            {t('fees.remind.pickFirst')}
          </Text>
        </Card>
      ) : (
        <QueryView
          pending={preview.isPending}
          error={preview.isError}
          onRetry={() => void preview.refetch()}
        >
          <View className="gap-2">
            {messages.map((row) => (
              <Card key={row.planId} tone="subtle" className="gap-1">
                <Text variant="caption" tone="muted">
                  {row.fullName}
                </Text>
                <Text tone={row.sentToday ? 'muted' : 'primary'}>{row.message}</Text>
                {row.sentToday ? (
                  <Text variant="small" tone="secondary">
                    {t('fees.remind.sentToday')}
                  </Text>
                ) : null}
              </Card>
            ))}
            {picked.length > messages.length ? (
              <Text variant="small" tone="secondary">
                {t('fees.remind.nothingDue', { count: picked.length - messages.length })}
              </Text>
            ) : null}
          </View>
        </QueryView>
      )}
      <Text variant="small" tone="muted">
        {t('fees.remind.how')}
      </Text>
    </View>
  );

  const actions = (
    <View className="gap-3">
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <View className="flex-row gap-2.5">
        <Button
          label={t('fees.form.cancel')}
          variant="outline"
          disabled={send.isPending}
          onPress={onClose}
        />
        <Button
          label={t('fees.remind.send', { count: toSend.length })}
          icon={BellRing}
          size="lg"
          className="flex-1"
          disabled={toSend.length === 0 || preview.isPending}
          loading={send.isPending}
          onPress={() =>
            send.mutate(
              toSend.map((row) => row.planId),
              {
                onSuccess: (result) => {
                  toast.show(t('fees.remind.sent', { count: result.sent }), 'success');
                  onClose();
                },
              },
            )
          }
        />
      </View>
    </View>
  );

  if (wide) {
    return (
      <View className="flex-row items-start gap-4.5">
        <View className="min-w-0 flex-1 gap-4">
          {note}
          <Card className="gap-3.5">{parents}</Card>
        </View>
        <View className="w-aside gap-4">
          <Card className="gap-3.5">{message}</Card>
          {actions}
        </View>
      </View>
    );
  }
  return (
    <View className="gap-3">
      {note}
      {parents}
      {message}
      {actions}
    </View>
  );
}
