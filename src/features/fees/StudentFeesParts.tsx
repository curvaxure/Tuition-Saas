// The pieces of a student's fees (canvas A-StudentFees, W-A-StudentFees):
// the balance tile, installments, payments with their receipts, the plan's
// lines, and discounts, fines, refunds and reminders.
import type { TFunction } from 'i18next';
import { FileCheck, RotateCcw, Send, Wallet } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useSaveError } from '@/components/formFields';
import { Button, Card, ListItem, Text, TextField, useToast } from '@/components/ui';
import { Eyebrow, LinkButton } from '@/features/office';
import { formatDate, formatMoment } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { formatRupees } from '@/lib/money';
import type { Adjustment, StudentFees } from '@/services/feesApi';
import { openFile } from '@/services/openFile';

import { useWaiveFine } from './queries';
import { InstallmentStatusLabel } from './status';

/** Canvas balance tile: yellow tint, "Balance", the amount (bold, 32/38) and the year's fee. */
export function BalanceTile({ fees }: { fees: StudentFees }) {
  const { t } = useTranslation();
  const x = fees.totals;
  return (
    <Card tone="accentSoft" padded={false} className="gap-0.5 p-4">
      <Text variant="caption" tone="muted">
        {t('fees.card.balance')}
      </Text>
      <Text numeric className="font-bold text-price">
        {formatRupees(x.outstandingPaise)}
      </Text>
      <Text variant="caption" tone="muted">
        {x.dueNowPaise > 0
          ? t('fees.card.balanceDue', { amount: formatRupees(x.dueNowPaise) })
          : t('fees.card.balanceOf', { amount: formatRupees(x.installmentsPaise) })}
      </Text>
    </Card>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Text tone="secondary" className="flex-1">
        {label}
      </Text>
      <Text variant={strong ? 'bodyStrong' : 'body'} numeric>
        {value}
      </Text>
    </View>
  );
}

/** The plan's carries made by a branch move (R4-6), oldest first. */
export function movesOf(fees: StudentFees): (Adjustment & { movedTo: string })[] {
  return fees.adjustments.filter(
    (a): a is Adjustment & { movedTo: string } =>
      a.kind === 'carried_forward' && a.movedTo !== null,
  );
}

/** The label and amount of an adjustment as the list shows it. */
export function adjustmentTitle(a: Adjustment, t: TFunction): string {
  if (a.kind === 'carried_forward' && a.movedTo !== null) {
    const left = a.amountPaise - a.undonePaise;
    if (left <= 0) return t('fees.moved.back', { branch: a.movedTo });
    return `${t('fees.moved.to', { branch: a.movedTo })}: − ${formatRupees(left)}`;
  }
  const label = a.lateFee ? t('fees.lateFee.label') : t(`fees.kind.${a.kind}`);
  const sign = a.kind === 'fine' ? '' : '− ';
  return `${label}: ${sign}${formatRupees(a.amountPaise)}`;
}

/** The plan's lines: year's fee, opening balance, reductions, fines, paid, due, left. */
export function PlanLines({ fees }: { fees: StudentFees }) {
  const { t } = useTranslation();
  const x = fees.totals;
  const reductions = x.discountsPaise + x.scholarshipsPaise + x.waiversPaise;
  // Branch moves are named by branch; only the rest was carried to next year.
  const moves = movesOf(fees);
  const yearEnd = x.carriedPaise - moves.reduce((sum, a) => sum + a.amountPaise - a.undonePaise, 0);
  return (
    <Card className="gap-1.5">
      <Text accessibilityRole="header" variant="heading">
        {t('fees.card.plan')}
      </Text>
      <Text variant="small" tone="muted">
        {fees.batchName}
      </Text>
      <Line label={t('fees.card.yearFee')} value={formatRupees(x.installmentsPaise)} />
      {x.openingPaise > 0 ? (
        <Line label={t('fees.opening')} value={formatRupees(x.openingPaise)} />
      ) : null}
      {reductions > 0 ? (
        <Line label={t('fees.card.reductions')} value={`− ${formatRupees(reductions)}`} />
      ) : null}
      {x.finesPaise > 0 ? (
        <Line label={t('fees.card.fines')} value={formatRupees(x.finesPaise)} />
      ) : null}
      {yearEnd > 0 ? (
        <Line label={t('fees.card.carried')} value={`− ${formatRupees(yearEnd)}`} />
      ) : null}
      {moves.map((a) =>
        a.amountPaise - a.undonePaise > 0 ? (
          <Line
            key={a.id}
            label={t('fees.moved.to', { branch: a.movedTo })}
            value={`− ${formatRupees(a.amountPaise - a.undonePaise)}`}
          />
        ) : (
          <Text key={a.id} variant="small" tone="muted">
            {a.backOn
              ? t('fees.moved.backOn', { branch: a.movedTo, date: formatDate(a.backOn) })
              : t('fees.moved.back', { branch: a.movedTo })}
          </Text>
        ),
      )}
      <Line label={t('fees.card.paid')} value={formatRupees(x.paidPaise - x.refundedPaise)} />
      <Line label={t('fees.card.dueNow')} value={formatRupees(Math.max(x.dueNowPaise, 0))} strong />
      <Line label={t('fees.card.left')} value={formatRupees(x.outstandingPaise)} />
    </Card>
  );
}

/** Canvas installment rows: a wallet tile, "Installment 1", amount and due date, status. */
export function InstallmentsCard({ fees }: { fees: StudentFees }) {
  const { t } = useTranslation();
  return (
    <Card padded={false}>
      {fees.installments.map((i, index) => (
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
          right={<InstallmentStatusLabel status={i.status} />}
        />
      ))}
      {fees.adjustments
        .filter((a) => a.kind === 'fine')
        .map((a) => (
          <View key={a.id} className="border-t border-default px-4 py-3">
            <AdjustmentRow adjustment={a} />
          </View>
        ))}
    </Card>
  );
}

/** Canvas payment rows: receipt number, amount, mode and date, and "Receipt". */
export function PaymentsList({ fees }: { fees: StudentFees }) {
  const { t } = useTranslation();
  const toast = useToast();
  if (fees.payments.length === 0) return null;
  return (
    <>
      <Eyebrow>{t('fees.card.payments')}</Eyebrow>
      <Card padded={false}>
        {fees.payments.map((p, index) => {
          const amount =
            p.amountPaise < 0
              ? t('fees.card.cancelled', { amount: formatRupees(-p.amountPaise) })
              : formatRupees(p.amountPaise);
          const line = [amount, t(`fees.mode.${p.mode}`), formatDate(p.paidOn), p.reason]
            .filter(Boolean)
            .join(' · ');
          return (
            <ListItem
              key={p.id}
              icon={p.amountPaise < 0 ? RotateCcw : FileCheck}
              iconTone={p.amountPaise < 0 ? 'n' : 'g'}
              title={p.receiptNumber ?? amount}
              subtitle={line}
              subtitleLines={2}
              divider={index > 0}
              right={
                p.receiptFileId ? (
                  <LinkButton
                    label={t('fees.card.receipt')}
                    accessibilityLabel={t('fees.viewPdf')}
                    onPress={() =>
                      void openFile(p.receiptFileId ?? '').catch((error: unknown) =>
                        toast.show(t(toAppError(error).messageKey), 'error'),
                      )
                    }
                  />
                ) : undefined
              }
            />
          );
        })}
      </Card>
    </>
  );
}

/** Discounts and scholarships, refunds and the reminders sent. */
export function OtherHistory({ fees }: { fees: StudentFees }) {
  const { t } = useTranslation();
  const reductions = fees.adjustments.filter((a) => a.kind !== 'fine');
  return (
    <>
      {reductions.length ? (
        <>
          <Eyebrow>{t('fees.card.adjustments')}</Eyebrow>
          <Card padded={false}>
            {reductions.map((a, index) => (
              <View
                key={a.id}
                className={index > 0 ? 'border-t border-default px-4 py-3' : 'px-4 py-3'}
              >
                <AdjustmentRow adjustment={a} />
              </View>
            ))}
          </Card>
        </>
      ) : null}
      {fees.refunds.length ? (
        <>
          <Eyebrow>{t('fees.refund.title')}</Eyebrow>
          <Card padded={false}>
            {fees.refunds.map((r, index) => (
              <ListItem
                key={r.id}
                icon={RotateCcw}
                iconTone="n"
                title={`− ${formatRupees(r.amountPaise)}`}
                subtitle={[
                  formatDate(r.refundedOn),
                  t(`fees.mode.${r.mode}`),
                  r.reference,
                  r.reason,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                subtitleLines={2}
                divider={index > 0}
              />
            ))}
          </Card>
        </>
      ) : null}
      {fees.reminders.length ? (
        <>
          <Eyebrow>{t('fees.card.reminders')}</Eyebrow>
          <Card padded={false}>
            {fees.reminders.map((r, index) => (
              <ListItem
                key={r.id}
                icon={Send}
                iconTone="y"
                title={r.message}
                subtitle={[
                  formatMoment(r.sentAt),
                  r.sentBy,
                  r.channel === 'app_email' ? t('fees.card.alsoEmailed') : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                divider={index > 0}
              />
            ))}
          </Card>
        </>
      ) : null}
    </>
  );
}

function AdjustmentRow({ adjustment: a }: { adjustment: Adjustment }) {
  const { t } = useTranslation();
  const toast = useToast();
  const waive = useWaiveFine();
  const error = useSaveError(waive.error);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const undone = a.kind === 'carried_forward' && a.movedTo !== null && a.undonePaise > 0;
  const canWaive = a.kind === 'fine' && !a.waived;
  const tooShort = reason.trim().length < 3;

  return (
    <View className="gap-2">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <View className="min-w-0 flex-1">
          <Text numeric>{adjustmentTitle(a, t)}</Text>
          <Text variant="small" tone="secondary">
            {[
              undone ? t('fees.moved.cameBack', { amount: formatRupees(a.undonePaise) }) : a.reason,
              formatDate(a.createdAt.slice(0, 10)),
              undone && a.backOn ? formatDate(a.backOn) : null,
              a.waived ? t('fees.lateFee.waived') : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
        {canWaive && !open ? (
          <Button label={t('fees.lateFee.waive')} variant="ghost" onPress={() => setOpen(true)} />
        ) : null}
      </View>
      {open ? (
        <View className="gap-3 rounded-md border border-default p-3">
          <TextField
            label={t('fees.lateFee.waiveReason')}
            value={reason}
            onChangeText={setReason}
            maxLength={300}
          />
          {error ? (
            <Text tone="error" accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          <View className="flex-row flex-wrap gap-2">
            <Button
              label={t('fees.lateFee.waiveConfirm', { amount: formatRupees(a.amountPaise) })}
              disabled={tooShort}
              loading={waive.isPending}
              onPress={() =>
                waive.mutate(
                  { fineId: a.id, reason: reason.trim() },
                  {
                    onSuccess: () => {
                      toast.show(t('fees.lateFee.waivedToast'), 'success');
                      setOpen(false);
                      setReason('');
                    },
                  },
                )
              }
            />
            <Button
              label={t('fees.form.cancel')}
              variant="ghost"
              disabled={waive.isPending}
              onPress={() => setOpen(false)}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}
