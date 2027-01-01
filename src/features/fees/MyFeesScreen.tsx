import { router } from 'expo-router';
import { Building2, FileText, IndianRupee, Wallet } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Card, EmptyState, FitText, Icon, ListItem, ProgressBar, Text } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { Eyebrow, PageHeader, StudentBody } from '@/features/student/parts';
import { formatDate, formatDayShortYear, formatMoment, todayIst } from '@/lib/dates';
import { formatRupees } from '@/lib/money';
import type { StudentFees } from '@/services/feesApi';

import { useStudentFees } from './queries';
import { InstallmentStatusLabel } from './status';

/**
 * Me → My fees (canvas S-Fees): the year's summary card with a yellow
 * bar, the installments, the receipts (each opens its receipt page) and
 * how to pay. Calm and neutral (ui-context.md "Student: Fees"): no red,
 * no "overdue", nothing on Home. One reading column on wide screens.
 */
export function MyFeesScreen() {
  const { t } = useTranslation();
  const { state } = useSession();
  const studentId = state.status === 'signedIn' ? state.user.userId : null;
  const fees = useStudentFees(studentId);

  return (
    <StudentBody reading>
      <PageHeader title={t('myFees.title')} fallback="/student/me" />
      <QueryView pending={fees.isPending} error={fees.isError} onRetry={() => void fees.refetch()}>
        {fees.data ? (
          <>
            <FeeSummaryCard fees={fees.data} />
            <Installments fees={fees.data} />
            <Receipts fees={fees.data} />
            <Refunds fees={fees.data} />
            <Reminders fees={fees.data} />
            <Card tone="accentSoft" className="flex-row items-center gap-3">
              <Icon icon={Building2} size={22} tone="secondary" />
              <Text tone="secondary" className="flex-1 text-label">
                {t('myFees.payAtDesk')}
              </Text>
            </Card>
          </>
        ) : (
          <EmptyState icon={IndianRupee} message={t('myFees.none')} />
        )}
      </QueryView>
    </StudentBody>
  );
}

/** Canvas `.grid3` cell: a caption over a 17 px extra-bold amount. */
function Figure({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-w-0 flex-1">
      <Text variant="caption" tone="muted" numberOfLines={1}>
        {label}
      </Text>
      <FitText numeric className="font-extrabold text-heading" maxSize={17}>
        {value}
      </FitText>
    </View>
  );
}

/** Year's fee, paid this year, balance (canvas `.grid3`), the paid bar and the next due date. */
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
  const paid = x.paidPaise - x.refundedPaise;
  const next = fees.installments.find((i) => i.status !== 'paid');
  return (
    <Card className="gap-3.5">
      <Text variant="caption" tone="muted">
        {t('myFees.year', { year: fees.yearLabel, batch: fees.batchName })}
      </Text>
      <View className="flex-row gap-3">
        <Figure label={t('myFees.yearFee')} value={formatRupees(yearFee)} />
        <Figure label={t('myFees.paid')} value={formatRupees(paid)} />
        <Figure label={t('myFees.balance')} value={formatRupees(Math.max(x.outstandingPaise, 0))} />
      </View>
      <ProgressBar
        tone="accent"
        value={yearFee > 0 ? Math.min(1, Math.max(0, paid / yearFee)) : 0}
        label={t('myFees.paidBar')}
      />
      {x.carriedPaise > 0 ? (
        <Text variant="small" tone="secondary">
          {`${t('myFees.carried')}: ${formatRupees(x.carriedPaise)}`}
        </Text>
      ) : null}
      <Text variant="small" tone="secondary">
        {next
          ? t(next.dueOn < todayIst() ? 'myFees.nextOverdue' : 'myFees.next', {
              amount: formatRupees(next.amountPaise - next.coveredPaise),
              date: formatDayShortYear(next.dueOn),
            })
          : t('myFees.allPaid')}
      </Text>
    </Card>
  );
}

function Installments({ fees }: { fees: StudentFees }) {
  const { t } = useTranslation();
  if (fees.installments.length === 0) return null;
  return (
    <>
      <Eyebrow>{t('myFees.installments')}</Eyebrow>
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
            right={<InstallmentStatusLabel status={i.status} forStudent />}
          />
        ))}
      </Card>
    </>
  );
}

function Receipts({ fees }: { fees: StudentFees }) {
  const { t } = useTranslation();
  const receipts = fees.payments.filter((p) => p.amountPaise > 0);
  return (
    <>
      <Eyebrow>{t('myFees.receipts')}</Eyebrow>
      <Card padded={false}>
        {receipts.length === 0 ? (
          <View className="p-4">
            <Text tone="secondary">{t('myFees.noReceipts')}</Text>
          </View>
        ) : (
          receipts.map((p, index) => {
            const line = [
              formatDate(p.paidOn),
              t(`fees.mode.${p.mode}` as never) as string,
              formatRupees(p.amountPaise),
              p.reversed ? t('myFees.cancelled') : null,
            ]
              .filter(Boolean)
              .join(' · ');
            const open = p.receiptId && !p.reversed;
            return (
              <ListItem
                key={p.id}
                icon={FileText}
                iconTone="y"
                title={p.receiptNumber ?? formatRupees(p.amountPaise)}
                subtitle={line}
                divider={index > 0}
                accessibilityLabel={t('myFees.openReceipt', {
                  number: p.receiptNumber ?? '',
                  line,
                })}
                onPress={open ? () => router.push(`/student/me/receipt/${p.id}`) : undefined}
                right={
                  open ? (
                    <Text variant="label" tone="accent">
                      {t('fees.viewPdf')}
                    </Text>
                  ) : (
                    <View />
                  )
                }
              />
            );
          })
        )}
      </Card>
    </>
  );
}

function Refunds({ fees }: { fees: StudentFees }) {
  const { t } = useTranslation();
  if (fees.refunds.length === 0) return null;
  return (
    <>
      <Eyebrow>{t('myFees.refunds')}</Eyebrow>
      <Card padded={false}>
        {fees.refunds.map((r, index) => (
          <ListItem
            key={r.id}
            icon={IndianRupee}
            iconTone="g"
            title={formatRupees(r.amountPaise)}
            subtitle={[formatDate(r.refundedOn), t(`fees.mode.${r.mode}`), r.reason].join(' · ')}
            subtitleLines={2}
            divider={index > 0}
          />
        ))}
      </Card>
    </>
  );
}

function Reminders({ fees }: { fees: StudentFees }) {
  const { t } = useTranslation();
  if (fees.reminders.length === 0) return null;
  return (
    <>
      <Eyebrow>{t('myFees.messages')}</Eyebrow>
      <Card padded={false}>
        {fees.reminders.map((r, index) => (
          <View
            key={r.id}
            className={index > 0 ? 'gap-1 border-t border-default p-4' : 'gap-1 p-4'}
          >
            <Text>{r.message}</Text>
            <Text variant="small" tone="muted">
              {formatMoment(r.sentAt)}
            </Text>
          </View>
        ))}
      </Card>
    </>
  );
}
