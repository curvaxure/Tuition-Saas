import { zodResolver } from '@hookform/resolvers/zod';
import { FileText, ReceiptIndianRupee, Undo2 } from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { FilterButton } from '@/components/filterButton';
import { FormTextField, useSaveError } from '@/components/formFields';
import { ListSearch } from '@/components/listSearch';
import { Button, Card, DateField, EmptyState, Text, useToast } from '@/components/ui';
import { addDays, formatDate, todayIst } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { formatRupees } from '@/lib/money';
import { matchesText } from '@/lib/search';
import type { PaymentMode, PaymentRow, RefundRow } from '@/services/feesApi';
import { openFile } from '@/services/openFile';

import {
  useCanHandleFees,
  usePayments,
  useRefunds,
  useRemakeReceipt,
  useReversePayment,
} from './queries';
import { reverseSchema, type ReverseForm as ReverseValues } from './schema';

/** First day of this month, "YYYY-MM-01". */
const monthStart = () => `${todayIst().slice(0, 8)}01`;

const MODES: readonly PaymentMode[] = ['cash', 'upi', 'bank', 'cheque'];

/** Payments and reversals of the branch between two dates, newest first; refunds below. */
export function PaymentsTab({ branchId }: { branchId: string }) {
  const { t } = useTranslation();
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(todayIst);
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<PaymentMode | 'all'>('all');
  const payments = usePayments(branchId, from, to);
  const all = payments.data ?? [];
  const rows = all.filter(
    (row) =>
      (mode === 'all' || row.mode === mode) &&
      matchesText(query, [row.fullName, row.admissionNo, row.receiptNumber, row.reference]),
  );
  const total = rows.reduce((sum, row) => sum + row.amountPaise, 0);
  const refunds = useRefunds(branchId, from, to);
  const refundRows = (refunds.data ?? []).filter(
    (row) =>
      (mode === 'all' || row.mode === mode) &&
      matchesText(query, [row.fullName, row.admissionNo, row.reference]),
  );

  return (
    <View className="w-full gap-3">
      <View className="gap-3 tablet:flex-row">
        <DateField
          label={t('fees.payments.from')}
          value={from}
          onChange={setFrom}
          max={to}
          min={addDays(to, -366)}
          className="flex-1"
        />
        <DateField
          label={t('fees.payments.to')}
          value={to}
          onChange={setTo}
          min={from}
          max={todayIst()}
          className="flex-1"
        />
      </View>
      <ListSearch
        value={query}
        onChangeText={setQuery}
        hint={t('fees.payments.searchHint')}
        filter={
          <FilterButton<PaymentMode | 'all'>
            title={t('fees.payments.mode')}
            value={mode}
            onChange={setMode}
            options={[
              { value: 'all', label: t('fees.payments.allModes') },
              ...MODES.map((value) => ({ value, label: t(`fees.mode.${value}`) })),
            ]}
          />
        }
      />
      <QueryView
        pending={payments.isPending}
        error={payments.isError}
        onRetry={() => void payments.refetch()}
      >
        {rows.length === 0 ? (
          <EmptyState
            icon={ReceiptIndianRupee}
            message={t(all.length ? 'common.noMatch' : 'fees.payments.none')}
          />
        ) : (
          <View className="gap-3">
            <Text tone="secondary">
              {t('fees.payments.total', { count: rows.length, amount: formatRupees(total) })}
            </Text>
            <Card padded={false} className="gap-0">
              {rows.map((row, index) => (
                <PaymentItem key={row.id} row={row} last={index === rows.length - 1} />
              ))}
            </Card>
          </View>
        )}
      </QueryView>
      {refundRows.length ? <RefundList rows={refundRows} /> : null}
    </View>
  );
}

function RefundList({ rows }: { rows: RefundRow[] }) {
  const { t } = useTranslation();
  const total = rows.reduce((sum, row) => sum + row.amountPaise, 0);
  return (
    <View className="gap-3">
      <Text variant="heading">{t('fees.refund.title')}</Text>
      <Text tone="secondary">
        {t('fees.refund.total', { count: rows.length, amount: formatRupees(total) })}
      </Text>
      <Card padded={false} className="gap-0">
        {rows.map((row, index) => (
          <View
            key={row.id}
            className={`gap-1 px-4 py-3 ${index === rows.length - 1 ? '' : 'border-b border-default'}`}
          >
            <View className="flex-row flex-wrap items-start justify-between gap-2">
              <View className="min-w-0 flex-1">
                <Text variant="bodyStrong">{row.fullName}</Text>
                <Text variant="small" tone="secondary">
                  {[
                    formatDate(row.refundedOn),
                    t(`fees.mode.${row.mode}`),
                    row.reference,
                    row.refundedBy ? t('fees.payments.by', { name: row.refundedBy }) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
              <Text variant="bodyStrong" numeric tone="secondary">
                {`− ${formatRupees(row.amountPaise)}`}
              </Text>
            </View>
            <Text variant="small" tone="secondary">
              {t('fees.payments.reason', { reason: row.reason })}
            </Text>
          </View>
        ))}
      </Card>
    </View>
  );
}

function PaymentItem({ row, last }: { row: PaymentRow; last: boolean }) {
  const { t } = useTranslation();
  const toast = useToast();
  const canHandle = useCanHandleFees();
  const remake = useRemakeReceipt();
  const [reversing, setReversing] = useState(false);
  const isReversal = row.amountPaise < 0;

  return (
    <View className={`gap-2 px-4 py-3 ${last ? '' : 'border-b border-default'}`}>
      <View className="flex-row flex-wrap items-start justify-between gap-2">
        <View className="min-w-0 flex-1">
          <Text variant="bodyStrong">{row.fullName}</Text>
          <Text variant="small" tone="secondary">
            {[
              formatDate(row.paidOn),
              t(`fees.mode.${row.mode}`),
              row.reference,
              row.receivedBy ? t('fees.payments.by', { name: row.receivedBy }) : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          {row.receiptNumber ? (
            <Text variant="small" mono>
              {row.receiptNumber}
            </Text>
          ) : null}
        </View>
        <View className="items-end">
          <Text variant="bodyStrong" numeric tone={isReversal ? 'secondary' : 'primary'}>
            {isReversal ? `− ${formatRupees(-row.amountPaise)}` : formatRupees(row.amountPaise)}
          </Text>
          {isReversal ? (
            <Text variant="small" tone="secondary">
              {t('fees.payments.reversal')}
            </Text>
          ) : row.reversed ? (
            <Text variant="small" tone="secondary">
              {t('fees.payments.reversed')}
            </Text>
          ) : null}
        </View>
      </View>
      {isReversal && row.reason ? (
        <Text variant="small" tone="secondary">
          {t('fees.payments.reason', { reason: row.reason })}
        </Text>
      ) : null}
      {!isReversal ? (
        <View className="flex-row flex-wrap gap-2">
          {row.receiptFileId ? (
            <Button
              label={t('fees.viewPdf')}
              icon={FileText}
              variant="ghost"
              onPress={() =>
                openFile(row.receiptFileId ?? '').catch((error: unknown) =>
                  toast.show(t(toAppError(error).messageKey), 'error'),
                )
              }
            />
          ) : row.receiptId && canHandle ? (
            <Button
              label={t('fees.makePdf')}
              icon={FileText}
              variant="ghost"
              loading={remake.isPending}
              onPress={() => remake.mutate(row.receiptId ?? '')}
            />
          ) : null}
          {canHandle && !row.reversed && !reversing ? (
            <Button
              label={t('fees.payments.reverse')}
              icon={Undo2}
              variant="ghost"
              onPress={() => setReversing(true)}
            />
          ) : null}
        </View>
      ) : null}
      {reversing ? <ReversePanel row={row} onClose={() => setReversing(false)} /> : null}
    </View>
  );
}

function ReversePanel({ row, onClose }: { row: PaymentRow; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const reverse = useReversePayment();
  const error = useSaveError(reverse.error);
  const [confirming, setConfirming] = useState(false);
  const { control, handleSubmit } = useForm<ReverseValues>({
    resolver: zodResolver(reverseSchema),
    defaultValues: { reason: '' },
  });

  const onConfirm = handleSubmit((values) =>
    reverse.mutate(
      { paymentId: row.id, reason: values.reason },
      {
        onSuccess: () => {
          toast.show(t('fees.payments.reversedToast'), 'success');
          onClose();
        },
      },
    ),
  );

  return (
    <View className="gap-3 rounded-md border border-default p-3">
      <FormTextField
        control={control}
        name="reason"
        label={t('fees.payments.reverseReason')}
        hint={t('fees.payments.reverseHint')}
        multiline
        maxLength={300}
      />
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      {confirming ? (
        <Text>
          {t('fees.payments.reverseConfirm', {
            amount: formatRupees(row.amountPaise),
            name: row.fullName,
          })}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        {confirming ? (
          <Button
            label={t('fees.payments.reverseYes')}
            variant="danger"
            loading={reverse.isPending}
            onPress={() => void onConfirm()}
          />
        ) : (
          <Button
            label={t('fees.payments.reverse')}
            variant="danger"
            onPress={() => void handleSubmit(() => setConfirming(true))()}
          />
        )}
        <Button
          label={t('fees.form.cancel')}
          variant="ghost"
          disabled={reverse.isPending}
          onPress={onClose}
        />
      </View>
    </View>
  );
}
