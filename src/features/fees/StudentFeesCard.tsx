import { zodResolver } from '@hookform/resolvers/zod';
import { IndianRupee, Plus, RefreshCw } from 'lucide-react-native';
import { useState } from 'react';
import { useForm, useWatch, type Control, type FieldValues, type Path } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { QueryView } from '@/components/editor';
import { FormDateField, FormSelect, FormTextField, useSaveError } from '@/components/formFields';
import { Button, Card, Text, useToast } from '@/components/ui';
import { addDays, todayIst } from '@/lib/dates';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { formatRupees, rupeesToPaise } from '@/lib/money';
import type { StudentFees } from '@/services/feesApi';

import { PaymentForm } from './PaymentForm';
import {
  useAddAdjustment,
  useCanHandleFees,
  useCreateFeePlan,
  useRecordRefund,
  useStudentFees,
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
import {
  BalanceTile,
  InstallmentsCard,
  OtherHistory,
  PaymentsList,
  PlanLines,
} from './StudentFeesParts';

type Panel = 'pay' | 'adjust' | 'refund' | null;

/**
 * The student's fees on their profile (Fees switch, or Centre head; canvas
 * A-StudentFees, W-A-StudentFees): set up the year's plan from the batch
 * fee, then the balance, installments, payments with receipts, discounts
 * and fines (late fees can be waived), refunds and the reminders sent.
 * Phones stack them; wide screens put the balance, plan and actions in a
 * side column.
 */
export function StudentFeesCard({ studentId, fullName }: { studentId: string; fullName: string }) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const canHandle = useCanHandleFees();
  const fees = useStudentFees(canHandle ? studentId : null);
  const [panel, setPanel] = useState<Panel>(null);

  if (!canHandle) return null;
  if (panel === 'pay')
    return <PaymentForm studentId={studentId} fullName={fullName} onDone={() => setPanel(null)} />;

  const data = fees.data;
  const actions = data ? (
    panel === 'adjust' ? (
      <AdjustmentEditor planId={data.planId} onDone={() => setPanel(null)} />
    ) : panel === 'refund' ? (
      <RefundEditor fees={data} onDone={() => setPanel(null)} />
    ) : (
      <View className="gap-2.5">
        <View className="flex-row gap-3">
          <Button
            label={t('fees.recordPayment')}
            icon={Plus}
            className="flex-1"
            onPress={() => setPanel('pay')}
          />
          {data.totals.paidPaise - data.totals.refundedPaise > 0 ? (
            <Button
              label={t('fees.refund.action')}
              icon={RefreshCw}
              variant="outline"
              className="flex-1"
              onPress={() => setPanel('refund')}
            />
          ) : null}
        </View>
        <Button
          label={t('fees.card.adjust')}
          icon={IndianRupee}
          variant="secondary"
          fullWidth
          onPress={() => setPanel('adjust')}
        />
      </View>
    )
  ) : null;

  return (
    <View className="gap-3">
      <Text accessibilityRole="header" variant="heading">
        {data ? t('fees.card.titleYear', { year: data.yearLabel }) : t('fees.title')}
      </Text>
      <QueryView pending={fees.isPending} error={fees.isError} onRetry={() => void fees.refetch()}>
        {data ? (
          wide ? (
            <View className="flex-row items-start gap-4.5">
              <View className="min-w-0 flex-1 gap-3">
                <InstallmentsCard fees={data} />
                <PaymentsList fees={data} />
                <OtherHistory fees={data} />
              </View>
              <View className="w-aside gap-4">
                <BalanceTile fees={data} />
                {actions}
                <PlanLines fees={data} />
              </View>
            </View>
          ) : (
            <>
              <BalanceTile fees={data} />
              <InstallmentsCard fees={data} />
              <PaymentsList fees={data} />
              {actions}
              <PlanLines fees={data} />
              <OtherHistory fees={data} />
            </>
          )
        ) : (
          <Card>
            <PlanSetup studentId={studentId} />
          </Card>
        )}
      </QueryView>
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
