import { router } from 'expo-router';
import { Info, ReceiptText, RotateCcw, Wallet } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { EmptyState, FitText, Icon, StatusLabel, Text } from '@/components/ui';
import { useStudentFees } from '@/features/fees/queries';
import { InstallmentStatusLabel } from '@/features/fees/status';
import { cn } from '@/lib/cn';
import { formatDate, formatDayShortYear, todayIst } from '@/lib/dates';
import { formatRupees } from '@/lib/money';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { StudentFees } from '@/services/feesApi';
import type { Child } from '@/services/parentApi';

import { nextDue, yearFeePaise } from './logic';
import { ParentFrame } from './ParentFrame';
import { Bar, Body, Eyebrow, IconTile, Panel, Row } from './parts';

/**
 * Fees (canvas P-Fees, W-P-Fees): the year's fee, what is paid, the
 * installments and the receipts. Paid at the centre's front desk in v1
 * (saas-plan decision 5).
 */
export function ParentFeesScreen() {
  const { t } = useTranslation();
  return (
    <ParentFrame title={t('nav.fees')} wideSub={(child) => child?.fullName}>
      {(child) => <FeesBody child={child} />}
    </ParentFrame>
  );
}

export function FeesBody({ child }: { child: Child }) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const fees = useStudentFees(child.studentId);
  return (
    <QueryView pending={fees.isPending} error={fees.isError} onRetry={() => void fees.refetch()}>
      {fees.data ? (
        wide ? (
          <WideFees fees={fees.data} />
        ) : (
          <Body>
            <Summary fees={fees.data} />
            <Eyebrow>{t('parent.fees.installments')}</Eyebrow>
            <Installments fees={fees.data} />
            <Eyebrow>{t('parent.fees.receipts')}</Eyebrow>
            <Receipts fees={fees.data} />
            {fees.data.refunds.length ? (
              <>
                <Eyebrow>{t('parent.fees.refunds')}</Eyebrow>
                <Refunds fees={fees.data} />
              </>
            ) : null}
            <Panel tone="soft" className="flex-row items-center gap-3">
              <Icon icon={Info} size={20} tone="accent" />
              <Text tone="secondary" className="flex-1 text-label">
                {t('parent.fees.payAtDesk')}
              </Text>
            </Panel>
          </Body>
        )
      ) : (
        <Body>
          <EmptyState icon={Wallet} message={t('parent.fees.none')} />
        </Body>
      )}
    </QueryView>
  );
}

function Summary({ fees }: { fees: StudentFees }) {
  const { t } = useTranslation();
  const due = nextDue(fees);
  const total = yearFeePaise(fees);
  const paidShare = total > 0 ? (fees.totals.paidPaise - fees.totals.refundedPaise) / total : 1;
  return (
    <Panel className="gap-3.5">
      <Text variant="caption" tone="muted">{`${fees.yearLabel} · ${fees.batchName}`}</Text>
      <View className="flex-row gap-3">
        <Money label={t('parent.fees.yearFee')} paise={total} />
        <Money
          label={t('parent.fees.paid')}
          paise={fees.totals.paidPaise - fees.totals.refundedPaise}
        />
        <Money label={t('parent.fees.balance')} paise={Math.max(fees.totals.outstandingPaise, 0)} />
      </View>
      <PaidNet fees={fees} />
      <Bar value={paidShare} label={t('parent.fees.paid')} tone="yellow" />
      <Text variant="small" tone="muted">
        {due
          ? t(due.dueOn < todayIst() ? 'parent.fees.nextOverdue' : 'parent.fees.next', {
              amount: formatRupees(due.amountPaise),
              date: formatDayShortYear(due.dueOn),
            })
          : t('parent.fees.allPaid')}
      </Text>
    </Panel>
  );
}

function Money({ label, paise }: { label: string; paise: number }) {
  return (
    <View className="min-w-0 flex-1">
      <Text variant="caption" tone="muted" numberOfLines={1}>
        {label}
      </Text>
      <FitText className="font-extrabold text-heading" numeric maxSize={17}>
        {formatRupees(paise)}
      </FitText>
    </View>
  );
}

function Installments({ fees }: { fees: StudentFees }) {
  const { t } = useTranslation();
  return (
    <Panel flat>
      {fees.installments.map((inst, index) => (
        <Row
          key={inst.id}
          first={index === 0}
          left={<IconTile icon={Wallet} tone="n" />}
          title={t('fees.installment', { number: inst.seq })}
          sub={t('parent.fees.instLine', {
            amount: formatRupees(inst.amountPaise),
            date: formatDate(inst.dueOn),
          })}
          right={<InstallmentStatusLabel status={inst.status} />}
        />
      ))}
    </Panel>
  );
}

/**
 * "₹500 paid − ₹201.01 refunded" when money went back, so "Paid so far"
 * adds up to the receipts and refunds listed (R3L-10).
 */
function PaidNet({ fees }: { fees: StudentFees }) {
  const { t } = useTranslation();
  if (fees.totals.refundedPaise <= 0) return null;
  return (
    <Text variant="small" tone="muted">
      {t('parent.fees.paidNet', {
        paid: formatRupees(fees.totals.paidPaise),
        refunded: formatRupees(fees.totals.refundedPaise),
      })}
    </Text>
  );
}

/** Money given back to the family (the student screen's refunds list). */
function Refunds({ fees }: { fees: StudentFees }) {
  const { t } = useTranslation();
  return (
    <Panel flat>
      {fees.refunds.map((r, index) => (
        <Row
          key={r.id}
          first={index === 0}
          left={<IconTile icon={RotateCcw} tone="n" />}
          title={`− ${formatRupees(r.amountPaise)}`}
          sub={[formatDate(r.refundedOn), t(`fees.mode.${r.mode}`), r.reason]
            .filter(Boolean)
            .join(' · ')}
        />
      ))}
    </Panel>
  );
}

function Receipts({ fees, viewLabel }: { fees: StudentFees; viewLabel?: string }) {
  const { t } = useTranslation();
  // Cancelled receipts stay in the list, marked, like on the student screen.
  const shown = fees.payments.filter((p) => p.receiptId && !p.reversesPaymentId);
  if (shown.length === 0) {
    return (
      <Panel flat>
        <Row first title={t('parent.fees.noReceipts')} />
      </Panel>
    );
  }
  return (
    <Panel flat>
      {shown.map((p, index) =>
        p.reversed ? (
          <Row
            key={p.id}
            first={index === 0}
            left={<IconTile icon={ReceiptText} tone="n" />}
            title={p.receiptNumber ?? ''}
            strike
            sub={[
              formatDate(p.paidOn),
              t(`fees.mode.${p.mode}`),
              formatRupees(p.amountPaise),
              fees.payments.find((x) => x.reversesPaymentId === p.id)?.reason,
            ]
              .filter(Boolean)
              .join(' · ')}
            right={<StatusLabel status="cancelled" />}
          />
        ) : (
          <Row
            key={p.id}
            first={index === 0}
            left={<IconTile icon={ReceiptText} tone="y" />}
            title={p.receiptNumber ?? ''}
            sub={`${formatDate(p.paidOn)} · ${t(`fees.mode.${p.mode}`)} · ${formatRupees(p.amountPaise)}`}
            label={t('parent.fees.openReceipt', { number: p.receiptNumber ?? '' })}
            onPress={() => router.push(`/parent/fees/receipt/${p.receiptId ?? ''}`)}
            right={
              <Text variant="small" tone="accent" className="font-semibold">
                {viewLabel ?? t('fees.viewPdf')}
              </Text>
            }
          />
        ),
      )}
    </Panel>
  );
}

function WideFees({ fees }: { fees: StudentFees }) {
  const { t } = useTranslation();
  const due = nextDue(fees);
  const total = yearFeePaise(fees);
  return (
    <Body wide>
      <View className="mt-2 flex-row gap-4">
        <WideTile
          label={t('parent.fees.yearFeeFor', { year: fees.yearLabel })}
          value={formatRupees(total)}
        />
        <WideTile
          label={t('parent.fees.paid')}
          value={formatRupees(fees.totals.paidPaise - fees.totals.refundedPaise)}
          sub={
            fees.totals.refundedPaise > 0
              ? t('parent.fees.paidNet', {
                  paid: formatRupees(fees.totals.paidPaise),
                  refunded: formatRupees(fees.totals.refundedPaise),
                })
              : undefined
          }
        />
        <WideTile
          yellow
          label={t('parent.fees.balance')}
          value={formatRupees(Math.max(fees.totals.outstandingPaise, 0))}
          sub={
            due
              ? t(due.dueOn < todayIst() ? 'parent.fees.overdueSince' : 'parent.fees.dueOn', {
                  date: formatDayShortYear(due.dueOn),
                })
              : undefined
          }
        />
      </View>
      <View className="flex-row items-start gap-4">
        <View className="min-w-0 flex-1 gap-0">
          <Text className="px-1 pb-2 font-semibold text-heading">
            {t('parent.fees.installments')}
          </Text>
          <Installments fees={fees} />
        </View>
        <View className="min-w-0 flex-1">
          <Text className="px-1 pb-2 font-semibold text-heading">{t('parent.fees.receipts')}</Text>
          <Receipts fees={fees} viewLabel={t('parent.fees.view')} />
          {fees.refunds.length ? (
            <>
              <Text className="px-1 pb-2 pt-4 font-semibold text-heading">
                {t('parent.fees.refunds')}
              </Text>
              <Refunds fees={fees} />
            </>
          ) : null}
        </View>
      </View>
      <Text variant="small" tone="muted">
        {t('parent.fees.payAtDeskWeb')}
      </Text>
    </Body>
  );
}

function WideTile({
  label,
  value,
  sub,
  yellow = false,
}: {
  label: string;
  value: string;
  sub?: string;
  yellow?: boolean;
}) {
  return (
    <Panel tone={yellow ? 'yellow' : 'plain'} className="min-w-0 flex-1 gap-1">
      <Text variant="caption" className={yellow ? 'text-on-accent' : 'text-muted'}>
        {label}
      </Text>
      <FitText
        className={cn('font-extrabold text-stat', yellow ? 'text-on-accent' : 'text-primary')}
        numeric
        maxSize={34}
      >
        {value}
      </FitText>
      {sub ? (
        <Text variant="caption" className={yellow ? 'text-on-accent' : 'text-muted'}>
          {sub}
        </Text>
      ) : null}
    </Panel>
  );
}
