import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, FileText, IndianRupee, ReceiptIndianRupee } from 'lucide-react-native';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { QueryView } from '@/components/editor';
import { FormDateField, FormSelect, FormTextField, useSaveError } from '@/components/formFields';
import { Button, Card, EmptyState, Icon, StatusLabel, Text, useToast } from '@/components/ui';
import { addDays, formatDate, todayIst } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { formatRupees, RUPEES_PATTERN, rupeesToPaise } from '@/lib/money';
import { newRequestKey } from '@/lib/requestKey';
import type { RecordedPayment, StudentFees } from '@/services/feesApi';
import { openFile } from '@/services/openFile';

import { previewCover } from './coverage';
import { usePlanYear, useRecordPayment, useRemakeReceipt, useStudentFees } from './queries';
import { paymentSchema, type PaymentForm as PaymentValues } from './schema';

/**
 * Record a payment for one student: amount, mode, reference, date, and a
 * preview of what it pays (oldest first). After saving it shows the
 * receipt number, whether the parent was emailed, and the PDF.
 */
export function PaymentForm({
  studentId,
  fullName,
  planId,
  onDone,
}: {
  studentId: string;
  fullName: string;
  /** Pay into this plan (from a Dues row); default: the current year's. */
  planId?: string;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const planYear = usePlanYear(planId);
  const fees = useStudentFees(studentId, planYear.data, planId === undefined || planYear.isSuccess);
  const [recorded, setRecorded] = useState<RecordedPayment | null>(null);

  return (
    <Card className="w-full max-w-reading gap-4">
      <View className="gap-1">
        <Text variant="heading">{t('fees.form.title')}</Text>
        <Text tone="secondary">{fullName}</Text>
      </View>
      <QueryView
        pending={fees.isPending}
        error={fees.isError || planYear.isError}
        onRetry={() => void (planYear.isError ? planYear.refetch() : fees.refetch())}
      >
        {recorded ? (
          <Recorded
            result={recorded}
            fees={fees.data ?? null}
            fullName={fullName}
            onDone={onDone}
          />
        ) : fees.data ? (
          <Fields fees={fees.data} onRecorded={setRecorded} onCancel={onDone} />
        ) : (
          <View className="gap-3">
            <EmptyState icon={IndianRupee} message={t('fees.form.noPlan')} />
            <Button label={t('fees.form.close')} variant="ghost" onPress={onDone} />
          </View>
        )}
      </QueryView>
    </Card>
  );
}

function Fields({
  fees,
  onRecorded,
  onCancel,
}: {
  fees: StudentFees;
  onRecorded: (result: RecordedPayment) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const record = useRecordPayment();
  // One key while this form is open: retries after a lost answer reuse it.
  const [requestKey] = useState(newRequestKey);
  const saveError = useSaveError(record.error);
  const { control, handleSubmit } = useForm<PaymentValues, unknown, z.output<typeof paymentSchema>>(
    {
      resolver: zodResolver(paymentSchema),
      defaultValues: { amount: '', mode: 'cash', reference: '', paidOn: todayIst() },
    },
  );
  const [amount, mode] = useWatch({ control, name: ['amount', 'mode'] });
  const amountPaise = RUPEES_PATTERN.test(amount.trim()) ? rupeesToPaise(amount) : 0;
  const preview = amountPaise > 0 ? previewCover(fees, amountPaise) : null;
  const { dueNowPaise, outstandingPaise } = fees.totals;

  const onSave = handleSubmit((values) =>
    record.mutate(
      {
        planId: fees.planId,
        amountPaise: rupeesToPaise(values.amount),
        mode: values.mode,
        reference: values.reference || undefined,
        paidOn: values.paidOn,
        requestKey,
      },
      { onSuccess: onRecorded },
    ),
  );

  return (
    <View className="gap-4">
      <View className="flex-row flex-wrap gap-x-6 gap-y-1">
        <Text tone="secondary">
          {t('fees.form.dueNow', { amount: formatRupees(Math.max(dueNowPaise, 0)) })}
        </Text>
        <Text tone="secondary">
          {t('fees.form.leftForYear', { amount: formatRupees(outstandingPaise) })}
        </Text>
      </View>
      <FormTextField
        control={control}
        name="amount"
        label={t('fees.form.amount')}
        hint={t('fees.form.amountHint')}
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
        label={t('fees.form.paidOn')}
        min={addDays(todayIst(), -365)}
        max={todayIst()}
      />
      {preview ? (
        <View className="gap-1" accessibilityLiveRegion="polite">
          <Text variant="small" tone="secondary" className="font-semibold">
            {t('fees.form.pays')}
          </Text>
          {preview.lines.map((line) => (
            <Text key={line.seq}>
              {t(line.clears ? 'fees.form.clears' : 'fees.form.partOf', {
                item:
                  line.seq === 0 ? t('fees.opening') : t('fees.installment', { number: line.seq }),
                amount: formatRupees(line.paysPaise),
              })}
            </Text>
          ))}
          {preview.restPaise > 0 ? (
            <Text>{t('fees.form.rest', { amount: formatRupees(preview.restPaise) })}</Text>
          ) : null}
        </View>
      ) : null}
      {saveError ? (
        <Text tone="error" accessibilityRole="alert">
          {saveError}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <Button
          label={
            amountPaise > 0
              ? t('fees.form.recordAmount', { amount: formatRupees(amountPaise) })
              : t('fees.form.record')
          }
          loading={record.isPending}
          onPress={() => void onSave()}
        />
        <Button
          label={t('fees.form.cancel')}
          variant="ghost"
          disabled={record.isPending}
          onPress={onCancel}
        />
      </View>
    </View>
  );
}

/** Canvas receipt row: a caption on the left, the value on the right. */
function ReceiptLine({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <Text mono={mono} variant={mono ? 'bodyStrong' : 'body'} className="flex-1 text-right">
        {value}
      </Text>
    </View>
  );
}

/**
 * The receipt after saving (canvas A-Receipt): a dashed card with the
 * receipt number, date, student, mode, who received it and the amount;
 * whether the parent was emailed; the PDF and Done.
 */
function Recorded({
  result,
  fees,
  fullName,
  onDone,
}: {
  result: RecordedPayment;
  fees: StudentFees | null;
  fullName: string;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const remake = useRemakeReceipt();
  // The ledger is fetched again after saving; the payment and PDF come from it.
  const payment = fees?.payments.find((p) => p.receiptId === result.receiptId);
  const fileId = payment?.receiptFileId;
  const pdfReady = result.pdf || remake.data === true;

  return (
    <View className="gap-3" accessibilityLiveRegion="polite">
      <View className="flex-row items-center gap-2">
        <Icon icon={CheckCircle2} tone="success" />
        <Text variant="bodyStrong">{t('fees.form.saved')}</Text>
      </View>
      <Card className="gap-3 border-1.5 border-dashed border-strong">
        <View className="flex-row items-center gap-3">
          <View className="h-10 w-10 items-center justify-center rounded-lg bg-ink">
            <Icon icon={ReceiptIndianRupee} size={20} tone="accent" />
          </View>
          <View className="min-w-0 flex-1">
            <Text variant="bodyStrong">{t('fees.receipt.title')}</Text>
            {fees ? (
              <Text variant="caption" tone="muted">
                {fees.batchName}
              </Text>
            ) : null}
          </View>
        </View>
        <ReceiptLine label={t('fees.receiptNumber')} value={result.receiptNumber} mono />
        {payment ? (
          <ReceiptLine label={t('fees.receipt.date')} value={formatDate(payment.paidOn)} />
        ) : null}
        <ReceiptLine label={t('fees.receipt.student')} value={fullName} />
        {payment ? (
          <ReceiptLine
            label={t('fees.receipt.mode')}
            value={[t(`fees.mode.${payment.mode}`), payment.reference].filter(Boolean).join(' · ')}
          />
        ) : null}
        {payment?.receivedBy ? (
          <ReceiptLine label={t('fees.receipt.receivedBy')} value={payment.receivedBy} />
        ) : null}
        {payment ? (
          <>
            <View className="h-px bg-line" />
            <View className="flex-row items-center justify-between gap-3">
              <Text variant="bodyStrong">{t('fees.receipt.amount')}</Text>
              <Text numeric className="font-bold text-stat-sm">
                {formatRupees(payment.amountPaise)}
              </Text>
            </View>
          </>
        ) : null}
      </Card>
      <StatusLabel
        status={result.emailed ? 'paid' : 'notYet'}
        label={result.emailed ? t('fees.form.emailed') : t('fees.form.notEmailed')}
      />
      <View className="flex-row gap-2.5">
        {pdfReady ? (
          <Button
            label={t('fees.viewPdf')}
            icon={FileText}
            variant="outline"
            className="flex-1"
            disabled={!fileId}
            onPress={() =>
              fileId &&
              openFile(fileId).catch((error: unknown) =>
                toast.show(t(toAppError(error).messageKey), 'error'),
              )
            }
          />
        ) : (
          <Button
            label={t('fees.makePdf')}
            icon={FileText}
            variant="outline"
            className="flex-1"
            loading={remake.isPending}
            onPress={() =>
              remake.mutate(result.receiptId, {
                onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
              })
            }
          />
        )}
        <Button label={t('fees.form.done')} className="flex-1" onPress={onDone} />
      </View>
      {!pdfReady ? (
        <Text variant="small" tone="secondary">
          {t('fees.form.pdfLater')}
        </Text>
      ) : null}
    </View>
  );
}
