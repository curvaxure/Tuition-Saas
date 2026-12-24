import type { TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import { Button, Card, StatusLabel, Text, TextField, useToast } from '@/components/ui';
import { formatDate, formatDayShort, formatIstTime, istDate } from '@/lib/dates';
import { formatRupees } from '@/lib/money';
import type { PayModel, PayStatus, Payout } from '@/services/teacherPayApi';

import { useCancelPayout, usePayLectures, usePayouts } from './queries';

/** "15 h 30 min", "45 min", "2 h". */
export function formatDuration(t: TFunction, minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return t('teacherPay.minutes', { count: rest });
  return rest
    ? t('teacherPay.hoursMinutes', { hours, minutes: rest })
    : t('teacherPay.hours', { count: hours });
}

/** How the amount was worked out, in one line. */
export function payBasis(
  t: TFunction,
  line: { payModel: PayModel; ratePaise: number; lectures: number; minutes: number },
  basePaise?: number,
): string {
  const rate = formatRupees(line.ratePaise);
  switch (line.payModel) {
    case 'per_lecture':
      return t('teacherPay.basis.perLecture', { count: line.lectures, rate });
    case 'per_hour':
      return t('teacherPay.basis.perHour', { time: formatDuration(t, line.minutes), rate });
    case 'fixed_monthly':
      return basePaise === 0
        ? t('teacherPay.basis.fixedElsewhere', { count: line.lectures })
        : t('teacherPay.basis.fixed', { rate });
  }
}

export function PayStatusLabel({ status }: { status: PayStatus }) {
  const { t } = useTranslation();
  return status === 'open' ? (
    <StatusLabel status="pending" label={t('teacherPay.status.open')} />
  ) : (
    <StatusLabel status="marked" label={t('teacherPay.status.closed')} />
  );
}

/** Total, paid and what is left (or paid too much), one per row. */
export function PayTotals({ totalPaise, paidPaise }: { totalPaise: number; paidPaise: number }) {
  const { t } = useTranslation();
  const balance = totalPaise - paidPaise;
  return (
    <View className="gap-1">
      <Row label={t('teacherPay.total')} value={formatRupees(totalPaise)} strong />
      <Row label={t('teacherPay.paid')} value={formatRupees(paidPaise)} />
      <Row
        label={balance < 0 ? t('teacherPay.overpaid') : t('teacherPay.balance')}
        value={formatRupees(Math.abs(balance))}
        tone={balance < 0 ? 'error' : undefined}
      />
    </View>
  );
}

function Row({
  label,
  value,
  strong,
  tone,
}: {
  label: string;
  value: string;
  strong?: boolean;
  tone?: 'error';
}) {
  return (
    <View className="flex-row items-center justify-between gap-4">
      <Text tone={tone ?? 'secondary'}>{label}</Text>
      <Text variant={strong ? 'bodyStrong' : 'body'} tone={tone}>
        {value}
      </Text>
    </View>
  );
}

/** The lectures a line counts, with "not marked" and "as substitute". */
export function PayLectures({ lineId }: { lineId: string }) {
  const { t } = useTranslation();
  const lectures = usePayLectures(lineId);
  const rows = lectures.data ?? [];
  return (
    <View className="gap-2">
      <Text variant="bodyStrong">{t('teacherPay.lecturesCounted')}</Text>
      <QueryView
        pending={lectures.isPending}
        error={lectures.isError}
        onRetry={() => void lectures.refetch()}
      >
        {rows.length === 0 ? (
          <Text tone="secondary">{t('teacherPay.noLectures')}</Text>
        ) : (
          <Card padded={false} className="gap-0">
            {rows.map((row, index) => (
              <View
                key={row.lectureId}
                className={[
                  'gap-0.5 px-4 py-3',
                  index < rows.length - 1 ? 'border-b border-default' : '',
                ].join(' ')}
              >
                <Text>
                  {[
                    formatDayShort(istDate(row.startsAt)),
                    formatIstTime(row.startsAt),
                    row.subjectName,
                  ].join(' · ')}
                </Text>
                <Text variant="small" tone="secondary">
                  {[
                    row.batchName,
                    formatDuration(t, row.minutes),
                    row.substitute ? t('teacherPay.asSubstitute') : null,
                    row.marked ? null : t('teacherPay.notMarked'),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
            ))}
          </Card>
        )}
      </QueryView>
    </View>
  );
}

/** Payouts of a line; Admins may cancel one with a reason. */
export function PayoutList({ lineId, canCancel }: { lineId: string; canCancel: boolean }) {
  const { t } = useTranslation();
  const payouts = usePayouts(lineId);
  const rows = payouts.data ?? [];
  return (
    <View className="gap-2">
      <Text variant="bodyStrong">{t('teacherPay.payouts')}</Text>
      <QueryView
        pending={payouts.isPending}
        error={payouts.isError}
        onRetry={() => void payouts.refetch()}
      >
        {rows.length === 0 ? (
          <Text tone="secondary">{t('teacherPay.noPayouts')}</Text>
        ) : (
          <View className="gap-2">
            {rows.map((row) => (
              <PayoutCard key={row.id} payout={row} canCancel={canCancel} />
            ))}
          </View>
        )}
      </QueryView>
    </View>
  );
}

function PayoutCard({ payout, canCancel }: { payout: Payout; canCancel: boolean }) {
  const { t } = useTranslation();
  const toast = useToast();
  const cancel = useCancelPayout();
  const error = useSaveError(cancel.error);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const cancelled = payout.cancelledAt !== null;

  return (
    <Card className="gap-1">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Text variant="bodyStrong" className={cancelled ? 'line-through' : undefined}>
          {formatRupees(payout.amountPaise)}
        </Text>
        {cancelled ? <StatusLabel status="cancelled" /> : null}
      </View>
      <Text tone="secondary">
        {[formatDate(payout.paidOn), t(`fees.mode.${payout.mode}`), payout.reference]
          .filter(Boolean)
          .join(' · ')}
      </Text>
      {payout.note ? <Text tone="secondary">{payout.note}</Text> : null}
      {payout.paidByName ? (
        <Text variant="small" tone="secondary">
          {t('teacherPay.paidBy', { name: payout.paidByName })}
        </Text>
      ) : null}
      {cancelled && payout.cancelReason ? (
        <Text variant="small" tone="secondary">
          {t('teacherPay.cancelledBecause', { reason: payout.cancelReason })}
        </Text>
      ) : null}
      {canCancel && !cancelled ? (
        cancelling ? (
          <View className="gap-2 pt-2">
            <TextField
              label={t('teacherPay.cancelReason')}
              value={reason}
              onChangeText={setReason}
              maxLength={300}
              error={reasonError ?? undefined}
            />
            {error ? (
              <Text tone="error" accessibilityRole="alert">
                {error}
              </Text>
            ) : null}
            <View className="flex-row flex-wrap gap-2">
              <Button
                label={t('teacherPay.cancelPayout')}
                variant="danger"
                loading={cancel.isPending}
                onPress={() => {
                  if (reason.trim().length < 3) {
                    setReasonError(t('teacherPay.errors.reason'));
                    return;
                  }
                  setReasonError(null);
                  cancel.mutate(
                    { id: payout.id, reason: reason.trim() },
                    { onSuccess: () => toast.show(t('teacherPay.payoutCancelled'), 'success') },
                  );
                }}
              />
              <Button
                label={t('teacherPay.keep')}
                variant="ghost"
                disabled={cancel.isPending}
                onPress={() => setCancelling(false)}
              />
            </View>
          </View>
        ) : (
          <View className="flex-row pt-1">
            <Button
              label={t('teacherPay.cancelPayout')}
              variant="ghost"
              onPress={() => setCancelling(true)}
            />
          </View>
        )
      ) : null}
    </Card>
  );
}
