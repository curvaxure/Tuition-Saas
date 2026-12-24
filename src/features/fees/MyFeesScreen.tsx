import { router } from 'expo-router';
import { ArrowLeft, FileText, IndianRupee } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PageBody, QueryView } from '@/components/editor';
import { Button, Card, EmptyState, Heading, Text, useToast } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { formatDate, formatMoment } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { formatRupees } from '@/lib/money';
import type { StudentFees } from '@/services/feesApi';
import { openFile } from '@/services/openFile';

import { useStudentFees } from './queries';
import { InstallmentStatusLabel } from './status';

/**
 * Me → My fees: the student's own fees for the year. Calm and neutral
 * (ui-context.md "Student: Fees"): no red, no "overdue", nothing on Home.
 */
export function MyFeesScreen() {
  const { t } = useTranslation();
  const { state } = useSession();
  const studentId = state.status === 'signedIn' ? state.user.userId : null;
  const fees = useStudentFees(studentId);

  return (
    <PageBody>
      <View className="flex-row">
        <Button
          label={t('nav.me')}
          icon={ArrowLeft}
          variant="ghost"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/student/me'))}
        />
      </View>
      <Heading variant="title">{t('myFees.title')}</Heading>
      <QueryView pending={fees.isPending} error={fees.isError} onRetry={() => void fees.refetch()}>
        {fees.data ? (
          <View className="w-full max-w-reading gap-4">
            <FeeSummaryCard fees={fees.data} />
            <Installments fees={fees.data} />
            <Receipts fees={fees.data} />
            <Refunds fees={fees.data} />
            <Reminders fees={fees.data} />
          </View>
        ) : (
          <EmptyState icon={IndianRupee} message={t('myFees.none')} />
        )}
      </QueryView>
    </PageBody>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Text tone="secondary" className="flex-1">
        {label}
      </Text>
      <Text variant="bodyStrong" numeric>
        {value}
      </Text>
    </View>
  );
}

/** Year's fee, paid this year, balance, next due date. */
export function FeeSummaryCard({ fees }: { fees: StudentFees }) {
  const { t } = useTranslation();
  const x = fees.totals;
  const yearFee =
    x.installmentsPaise +
    x.openingPaise +
    x.finesPaise -
    x.discountsPaise -
    x.scholarshipsPaise -
    x.waiversPaise;
  const next = fees.installments.find((i) => i.status !== 'paid');
  return (
    <Card className="gap-2">
      <Text tone="secondary">
        {t('myFees.year', { year: fees.yearLabel, batch: fees.batchName })}
      </Text>
      <Line label={t('myFees.yearFee')} value={formatRupees(yearFee)} />
      <Line label={t('myFees.paid')} value={formatRupees(x.paidPaise - x.refundedPaise)} />
      {x.carriedPaise > 0 ? (
        <Line label={t('myFees.carried')} value={formatRupees(x.carriedPaise)} />
      ) : null}
      <Line label={t('myFees.balance')} value={formatRupees(Math.max(x.outstandingPaise, 0))} />
      <Text tone="secondary">
        {next
          ? t('myFees.next', {
              amount: formatRupees(next.amountPaise - next.coveredPaise),
              date: formatDate(next.dueOn),
            })
          : t('myFees.allPaid')}
      </Text>
    </Card>
  );
}

function Installments({ fees }: { fees: StudentFees }) {
  const { t } = useTranslation();
  return (
    <Card className="gap-3">
      <Text variant="bodyStrong">{t('myFees.installments')}</Text>
      {fees.installments.map((i) => (
        <View key={i.id} className="flex-row flex-wrap items-center justify-between gap-2">
          <View className="min-w-0 flex-1">
            <Text>{t('fees.installment', { number: i.seq })}</Text>
            <Text variant="small" tone="secondary">
              {t('fees.card.installmentLine', {
                amount: formatRupees(i.amountPaise),
                date: formatDate(i.dueOn),
              })}
            </Text>
          </View>
          <InstallmentStatusLabel status={i.status} forStudent />
        </View>
      ))}
    </Card>
  );
}

function Receipts({ fees }: { fees: StudentFees }) {
  const { t } = useTranslation();
  const toast = useToast();
  const receipts = fees.payments.filter((p) => p.amountPaise > 0);
  return (
    <Card className="gap-3">
      <Text variant="bodyStrong">{t('myFees.receipts')}</Text>
      {receipts.length === 0 ? (
        <Text tone="secondary">{t('myFees.noReceipts')}</Text>
      ) : (
        receipts.map((p) => (
          <View key={p.id} className="flex-row flex-wrap items-center justify-between gap-2">
            <View className="min-w-0 flex-1">
              <Text numeric>{formatRupees(p.amountPaise)}</Text>
              <Text variant="small" tone="secondary">
                {[formatDate(p.paidOn), p.receiptNumber, p.reversed ? t('myFees.cancelled') : null]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
            {p.receiptFileId && !p.reversed ? (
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
        ))
      )}
    </Card>
  );
}

function Refunds({ fees }: { fees: StudentFees }) {
  const { t } = useTranslation();
  if (fees.refunds.length === 0) return null;
  return (
    <Card className="gap-3">
      <Text variant="bodyStrong">{t('myFees.refunds')}</Text>
      {fees.refunds.map((r) => (
        <View key={r.id} className="gap-1">
          <Text numeric>{formatRupees(r.amountPaise)}</Text>
          <Text variant="small" tone="secondary">
            {[formatDate(r.refundedOn), t(`fees.mode.${r.mode}`), r.reason].join(' · ')}
          </Text>
        </View>
      ))}
    </Card>
  );
}

function Reminders({ fees }: { fees: StudentFees }) {
  const { t } = useTranslation();
  if (fees.reminders.length === 0) return null;
  return (
    <Card className="gap-3">
      <Text variant="bodyStrong">{t('myFees.messages')}</Text>
      {fees.reminders.map((r) => (
        <View key={r.id} className="gap-1">
          <Text>{r.message}</Text>
          <Text variant="small" tone="secondary">
            {formatMoment(r.sentAt)}
          </Text>
        </View>
      ))}
    </Card>
  );
}
