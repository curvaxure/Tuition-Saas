import { Download, Printer, ReceiptText, Share2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Button, EmptyState, Icon, Text, useToast } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { RECEIPT_ACTION, receiptAction } from '@/features/parent/receiptAction';
import { PageHeader, StudentBody } from '@/features/student/parts';
import { formatDate } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { formatRupees } from '@/lib/money';
import type { Payment } from '@/services/feesApi';
import { openFile } from '@/services/openFile';
import { useCentre } from '@/stores/centre';

import { useStudentFees } from './queries';

/** Canvas `.between`: a caption on the left, the value on the right. */
function Line({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <Text
        className={mono ? 'shrink text-right font-bold font-mono' : 'shrink text-right'}
        numberOfLines={2}
      >
        {value}
      </Text>
    </View>
  );
}

/**
 * Me → My fees → a receipt (canvas S-Receipt, W-S-Receipt): the dashed
 * slip with the centre, receipt number, date, student, mode and amount,
 * then Save PDF and Share (phones) or Print (web). Built from the
 * student's own fees, so it needs no extra read.
 */
export function StudentReceiptScreen({ id }: { id: string }) {
  const { t } = useTranslation();
  const { state } = useSession();
  const studentId = state.status === 'signedIn' ? state.user.userId : null;
  const studentName = state.status === 'signedIn' ? state.user.profile.fullName : '';
  const fees = useStudentFees(studentId);
  const payment = fees.data?.payments.find((p) => p.id === id && !p.reversed);
  return (
    <StudentBody reading>
      <PageHeader title={t('myFees.receipt.title')} fallback="/student/me/fees" />
      <QueryView pending={fees.isPending} error={fees.isError} onRetry={() => void fees.refetch()}>
        {payment && fees.data ? (
          <Slip payment={payment} yearLabel={fees.data.yearLabel} studentName={studentName} />
        ) : (
          <EmptyState icon={ReceiptText} message={t('myFees.receipt.notFound')} />
        )}
      </QueryView>
    </StudentBody>
  );
}

function Slip({
  payment,
  yearLabel,
  studentName,
}: {
  payment: Payment;
  yearLabel: string;
  studentName: string;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const centreName = useCentre((s) => s.centre?.name) ?? t('saas.brandName');
  const number = payment.receiptNumber ?? '';
  const mode = t(`fees.mode.${payment.mode}` as never) as string;
  const modeLine = payment.reference
    ? t('myFees.receipt.modeRef', { mode, ref: payment.reference })
    : mode;
  const summary = t('myFees.receipt.share', {
    centre: centreName,
    number,
    amount: formatRupees(payment.amountPaise),
    name: studentName,
    date: formatDate(payment.paidOn),
  });
  const fileId = payment.receiptFileId;
  return (
    <>
      <View className="gap-3 rounded-card border-1.5 border-dashed border-strong bg-surface p-4">
        <View className="flex-row items-center gap-2">
          <View aria-hidden className="h-10 w-10 items-center justify-center rounded-lg bg-ink">
            <Icon icon={ReceiptText} size={20} tone="accent" />
          </View>
          <Text className="min-w-0 flex-1 font-bold" numberOfLines={1}>
            {centreName}
          </Text>
        </View>
        <Line label={t('myFees.receipt.number')} value={number} mono />
        <Line label={t('myFees.receipt.date')} value={formatDate(payment.paidOn)} />
        {studentName ? <Line label={t('myFees.receipt.student')} value={studentName} /> : null}
        <Line
          label={t('myFees.receipt.for')}
          value={t('myFees.receipt.forYear', { year: yearLabel })}
        />
        <Line label={t('myFees.receipt.mode')} value={modeLine} />
        {payment.receivedBy ? (
          <Line label={t('myFees.receipt.receivedBy')} value={payment.receivedBy} />
        ) : null}
        <View className="h-px bg-line" />
        <View className="flex-row items-center justify-between gap-3">
          <Text className="font-bold">{t('myFees.receipt.amount')}</Text>
          <Text numeric className="font-bold text-stat-sm">
            {formatRupees(payment.amountPaise)}
          </Text>
        </View>
      </View>
      <View className="flex-row gap-3 tablet:justify-center">
        <View className="flex-1 tablet:flex-none">
          <Button
            label={t('myFees.receipt.savePdf')}
            icon={Download}
            fullWidth
            disabled={!fileId}
            onPress={() =>
              void openFile(fileId ?? '').catch((error: unknown) =>
                toast.show(t(toAppError(error).messageKey), 'error'),
              )
            }
          />
        </View>
        <View className="flex-1 tablet:flex-none">
          <Button
            label={t(
              RECEIPT_ACTION === 'print' ? 'myFees.receipt.print' : 'myFees.receipt.shareButton',
            )}
            icon={RECEIPT_ACTION === 'print' ? Printer : Share2}
            variant="outline"
            fullWidth
            onPress={() => void receiptAction(summary).catch(() => undefined)}
          />
        </View>
      </View>
    </>
  );
}
