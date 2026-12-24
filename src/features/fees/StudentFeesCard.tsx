import { zodResolver } from '@hookform/resolvers/zod';
import { FileText, IndianRupee, Plus, Undo2 } from 'lucide-react-native';
import { useState } from 'react';
import { useForm, useWatch, type Control, type FieldValues, type Path } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { QueryView } from '@/components/editor';
import { FormDateField, FormSelect, FormTextField, useSaveError } from '@/components/formFields';
import { Button, Card, Text, TextField, useToast } from '@/components/ui';
import { addDays, formatDate, formatMoment, todayIst } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { formatRupees, rupeesToPaise } from '@/lib/money';
import type { Adjustment, StudentFees } from '@/services/feesApi';
import { openFile } from '@/services/openFile';

import { PaymentForm } from './PaymentForm';
import {
  useAddAdjustment,
  useCanHandleFees,
  useCreateFeePlan,
  useRecordRefund,
  useStudentFees,
  useWaiveFine,
} from './queries';
import {
  adjustmentSchema,
  planSchema,
  refundSchema,
  toPaise,
  type AdjustmentForm,
  type PlanForm,
  type RefundForm,
} from './schema';
import { InstallmentStatusLabel } from './status';

type Panel = 'pay' | 'adjust' | 'refund' | null;

/**
 * The student's fees on their profile (Fees switch, or SuperAdmin): set
 * up the year's plan from the batch fee, then installments, payments
 * with receipts, discounts and fines (late fees can be waived), refunds,
 * and the reminders sent.
 */
export function StudentFeesCard({ studentId, fullName }: { studentId: string; fullName: string }) {
  const { t } = useTranslation();
  const canHandle = useCanHandleFees();
  const fees = useStudentFees(canHandle ? studentId : null);
  const [panel, setPanel] = useState<Panel>(null);

  if (!canHandle) return null;
  if (panel === 'pay')
    return <PaymentForm studentId={studentId} fullName={fullName} onDone={() => setPanel(null)} />;

  return (
    <Card className="gap-4">
      <Text variant="heading">
        {fees.data ? t('fees.card.titleYear', { year: fees.data.yearLabel }) : t('fees.title')}
      </Text>
      <QueryView pending={fees.isPending} error={fees.isError} onRetry={() => void fees.refetch()}>
        {fees.data ? (
          <View className="gap-4">
            <Summary fees={fees.data} />
            {panel === 'adjust' ? (
              <AdjustmentEditor planId={fees.data.planId} onDone={() => setPanel(null)} />
            ) : panel === 'refund' ? (
              <RefundEditor fees={fees.data} onDone={() => setPanel(null)} />
            ) : (
              <View className="flex-row flex-wrap gap-2">
                <Button
                  label={t('fees.recordPayment')}
                  icon={IndianRupee}
                  onPress={() => setPanel('pay')}
                />
                <Button
                  label={t('fees.card.adjust')}
                  icon={Plus}
                  variant="secondary"
                  onPress={() => setPanel('adjust')}
                />
                {fees.data.totals.paidPaise - fees.data.totals.refundedPaise > 0 ? (
                  <Button
                    label={t('fees.refund.action')}
                    icon={Undo2}
                    variant="secondary"
                    onPress={() => setPanel('refund')}
                  />
                ) : null}
              </View>
            )}
            <History fees={fees.data} />
          </View>
        ) : (
          <PlanSetup studentId={studentId} />
        )}
      </QueryView>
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

function Summary({ fees }: { fees: StudentFees }) {
  const { t } = useTranslation();
  const x = fees.totals;
  const reductions = x.discountsPaise + x.scholarshipsPaise + x.waiversPaise;
  return (
    <View className="w-full max-w-reading gap-4">
      <View className="gap-1">
        <Text tone="secondary">{fees.batchName}</Text>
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
        {x.carriedPaise > 0 ? (
          <Line label={t('fees.card.carried')} value={`− ${formatRupees(x.carriedPaise)}`} />
        ) : null}
        <Line label={t('fees.card.paid')} value={formatRupees(x.paidPaise - x.refundedPaise)} />
        <Line
          label={t('fees.card.dueNow')}
          value={formatRupees(Math.max(x.dueNowPaise, 0))}
          strong
        />
        <Line label={t('fees.card.left')} value={formatRupees(x.outstandingPaise)} />
      </View>
      <View className="gap-2">
        {fees.installments.map((i) => (
          <View
            key={i.id}
            className="flex-row flex-wrap items-center justify-between gap-2 rounded-md border border-default p-3"
          >
            <View className="min-w-0 flex-1">
              <Text variant="bodyStrong">{t('fees.installment', { number: i.seq })}</Text>
              <Text variant="small" tone="secondary">
                {t('fees.card.installmentLine', {
                  amount: formatRupees(i.amountPaise),
                  date: formatDate(i.dueOn),
                })}
              </Text>
            </View>
            <InstallmentStatusLabel status={i.status} />
          </View>
        ))}
      </View>
    </View>
  );
}

function History({ fees }: { fees: StudentFees }) {
  const { t } = useTranslation();
  const toast = useToast();
  return (
    <View className="gap-4">
      {fees.payments.length ? (
        <View className="gap-2">
          <Text variant="small" tone="secondary" className="font-semibold">
            {t('fees.card.payments')}
          </Text>
          {fees.payments.map((p) => (
            <View key={p.id} className="flex-row flex-wrap items-center justify-between gap-2">
              <View className="min-w-0 flex-1">
                <Text numeric>
                  {p.amountPaise < 0
                    ? t('fees.card.cancelled', { amount: formatRupees(-p.amountPaise) })
                    : formatRupees(p.amountPaise)}
                </Text>
                <Text variant="small" tone="secondary">
                  {[formatDate(p.paidOn), t(`fees.mode.${p.mode}`), p.receiptNumber, p.reason]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
              {p.receiptFileId ? (
                <Button
                  label={t('fees.viewPdf')}
                  icon={FileText}
                  variant="ghost"
                  onPress={() =>
                    openFile(p.receiptFileId ?? '').catch((error: unknown) =>
                      toast.show(t(toAppError(error).messageKey), 'error'),
                    )
                  }
                />
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
      {fees.adjustments.length ? (
        <View className="gap-2">
          <Text variant="small" tone="secondary" className="font-semibold">
            {t('fees.card.adjustments')}
          </Text>
          {fees.adjustments.map((a) => (
            <AdjustmentRow key={a.id} adjustment={a} />
          ))}
        </View>
      ) : null}
      {fees.refunds.length ? (
        <View className="gap-2">
          <Text variant="small" tone="secondary" className="font-semibold">
            {t('fees.refund.title')}
          </Text>
          {fees.refunds.map((r) => (
            <View key={r.id}>
              <Text numeric>{`− ${formatRupees(r.amountPaise)}`}</Text>
              <Text variant="small" tone="secondary">
                {[formatDate(r.refundedOn), t(`fees.mode.${r.mode}`), r.reference, r.reason]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      {fees.reminders.length ? (
        <View className="gap-2">
          <Text variant="small" tone="secondary" className="font-semibold">
            {t('fees.card.reminders')}
          </Text>
          {fees.reminders.map((r) => (
            <View key={r.id}>
              <Text>{r.message}</Text>
              <Text variant="small" tone="secondary">
                {[
                  formatMoment(r.sentAt),
                  r.sentBy,
                  r.channel === 'app_email' ? t('fees.card.alsoEmailed') : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function PlanSetup({ studentId }: { studentId: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const create = useCreateFeePlan();
  const error = useSaveError(create.error);
  const { control, handleSubmit } = useForm<PlanForm, unknown, z.output<typeof planSchema>>({
    resolver: zodResolver(planSchema),
    defaultValues: { discount: '', scholarship: '', opening: '', note: '' },
  });
  const onSave = handleSubmit((values) =>
    create.mutate(
      {
        studentId,
        discountPaise: toPaise(values.discount),
        scholarshipPaise: toPaise(values.scholarship),
        openingDuePaise: toPaise(values.opening),
        note: values.note || undefined,
      },
      { onSuccess: () => toast.show(t('fees.card.planSaved'), 'success') },
    ),
  );

  return (
    <View className="gap-4">
      <Text tone="secondary">{t('fees.card.noPlan')}</Text>
      <PlanFields
        control={control}
        names={{
          discount: 'discount',
          scholarship: 'scholarship',
          note: 'note',
          opening: 'opening',
        }}
      />
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <Button
        label={t('fees.card.setUp')}
        align="start"
        loading={create.isPending}
        onPress={() => void onSave()}
      />
    </View>
  );
}

/** Discount, scholarship and their reason (and last year's balance on the profile). */
export function PlanFields<T extends FieldValues>({
  control,
  names,
}: {
  control: Control<T, unknown, FieldValues>;
  /** The form's field names (the admission form uses its own). */
  names: { discount: Path<T>; scholarship: Path<T>; note: Path<T>; opening?: Path<T> };
}) {
  const { t } = useTranslation();
  return (
    <View className="gap-4">
      <View className="gap-4 tablet:flex-row">
        <View className="flex-1">
          <FormTextField
            control={control}
            name={names.discount}
            label={t('fees.card.discount')}
            keyboardType="decimal-pad"
            maxLength={12}
          />
        </View>
        <View className="flex-1">
          <FormTextField
            control={control}
            name={names.scholarship}
            label={t('fees.card.scholarship')}
            keyboardType="decimal-pad"
            maxLength={12}
          />
        </View>
      </View>
      <FormTextField
        control={control}
        name={names.note}
        label={t('fees.card.note')}
        hint={t('fees.card.noteHint')}
        maxLength={200}
      />
      {names.opening ? (
        <FormTextField
          control={control}
          name={names.opening}
          label={t('fees.card.opening')}
          hint={t('fees.card.openingHint')}
          keyboardType="decimal-pad"
          maxLength={12}
        />
      ) : null}
    </View>
  );
}

function AdjustmentEditor({ planId, onDone }: { planId: string; onDone: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const add = useAddAdjustment();
  const error = useSaveError(add.error);
  const { control, handleSubmit } = useForm<
    AdjustmentForm,
    unknown,
    z.output<typeof adjustmentSchema>
  >({
    resolver: zodResolver(adjustmentSchema),
    defaultValues: { kind: 'discount', amount: '', reason: '' },
  });
  const onSave = handleSubmit((values) =>
    add.mutate(
      {
        planId,
        kind: values.kind,
        amountPaise: rupeesToPaise(values.amount),
        reason: values.reason,
      },
      {
        onSuccess: () => {
          toast.show(t('fees.card.adjustSaved'), 'success');
          onDone();
        },
      },
    ),
  );

  return (
    <View className="gap-4 rounded-md border border-default p-3">
      <Text variant="bodyStrong">{t('fees.card.adjust')}</Text>
      <FormSelect
        control={control}
        name="kind"
        label={t('fees.card.kind')}
        options={(['discount', 'scholarship', 'waiver', 'fine'] as const).map((value) => ({
          value,
          label: t(`fees.kind.${value}`),
        }))}
      />
      <FormTextField
        control={control}
        name="amount"
        label={t('fees.form.amount')}
        keyboardType="decimal-pad"
        maxLength={12}
      />
      <FormTextField
        control={control}
        name="reason"
        label={t('fees.card.reason')}
        multiline
        maxLength={300}
      />
      <Text variant="small" tone="secondary">
        {t('fees.card.adjustHint')}
      </Text>
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <Button label={t('setup.save')} loading={add.isPending} onPress={() => void onSave()} />
        <Button
          label={t('fees.form.cancel')}
          variant="ghost"
          disabled={add.isPending}
          onPress={onDone}
        />
      </View>
    </View>
  );
}

/** One discount, fine or waiver; an unwaived fine can be waived with a reason. */
function AdjustmentRow({ adjustment: a }: { adjustment: Adjustment }) {
  const { t } = useTranslation();
  const toast = useToast();
  const waive = useWaiveFine();
  const error = useSaveError(waive.error);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const label = a.lateFee ? t('fees.lateFee.label') : t(`fees.kind.${a.kind}`);
  const sign = a.kind === 'fine' ? '' : '− ';
  const canWaive = a.kind === 'fine' && !a.waived;
  const tooShort = reason.trim().length < 3;

  return (
    <View className="gap-2">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <View className="min-w-0 flex-1">
          <Text numeric>{`${label}: ${sign}${formatRupees(a.amountPaise)}`}</Text>
          <Text variant="small" tone="secondary">
            {[
              a.reason,
              formatDate(a.createdAt.slice(0, 10)),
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

/** Money given back to the family; at most what they have paid (less earlier refunds). */
function RefundEditor({ fees, onDone }: { fees: StudentFees; onDone: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const refund = useRecordRefund();
  const error = useSaveError(refund.error);
  const refundable = fees.totals.paidPaise - fees.totals.refundedPaise;
  const { control, handleSubmit } = useForm<RefundForm, unknown, z.output<typeof refundSchema>>({
    resolver: zodResolver(refundSchema),
    defaultValues: { amount: '', mode: 'bank', reference: '', paidOn: todayIst(), reason: '' },
  });
  const mode = useWatch({ control, name: 'mode' });
  const onSave = handleSubmit((values) =>
    refund.mutate(
      {
        planId: fees.planId,
        amountPaise: rupeesToPaise(values.amount),
        mode: values.mode,
        reason: values.reason,
        reference: values.reference || undefined,
        refundedOn: values.paidOn,
      },
      {
        onSuccess: () => {
          toast.show(t('fees.refund.saved'), 'success');
          onDone();
        },
      },
    ),
  );

  return (
    <View className="gap-4 rounded-md border border-default p-3">
      <Text variant="bodyStrong">{t('fees.refund.action')}</Text>
      <Text tone="secondary">{t('fees.refund.upTo', { amount: formatRupees(refundable) })}</Text>
      <FormTextField
        control={control}
        name="amount"
        label={t('fees.form.amount')}
        keyboardType="decimal-pad"
        maxLength={12}
      />
      <FormSelect
        control={control}
        name="mode"
        label={t('fees.form.mode')}
        options={(['cash', 'upi', 'bank', 'cheque'] as const).map((value) => ({
          value,
          label: t(`fees.mode.${value}`),
        }))}
      />
      <FormTextField
        control={control}
        name="reference"
        label={mode === 'cheque' ? t('fees.form.chequeNumber') : t('fees.form.reference')}
        hint={mode === 'cheque' ? undefined : t('fees.form.referenceHint')}
        maxLength={60}
      />
      <FormDateField
        control={control}
        name="paidOn"
        label={t('fees.refund.date')}
        min={addDays(todayIst(), -365)}
        max={todayIst()}
      />
      <FormTextField
        control={control}
        name="reason"
        label={t('fees.card.reason')}
        multiline
        maxLength={300}
      />
      <Text variant="small" tone="secondary">
        {t('fees.refund.hint')}
      </Text>
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <Button
          label={t('fees.refund.save')}
          loading={refund.isPending}
          onPress={() => void onSave()}
        />
        <Button
          label={t('fees.form.cancel')}
          variant="ghost"
          disabled={refund.isPending}
          onPress={onDone}
        />
      </View>
    </View>
  );
}
