import { Redirect } from 'expo-router';
import { Wallet } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Card, EmptyState, ListItem, StatusLabel, Text } from '@/components/ui';
import {
  BackRow,
  Eyebrow,
  PanelCard,
  TeacherPage,
  TwoColumns,
  useWide,
} from '@/features/teacher/parts';
import { formatMonth } from '@/lib/dates';
import { formatRupees } from '@/lib/money';
import { useFeature } from '@/lib/useFeature';
import type { MyPayLine } from '@/services/teacherPayApi';

import { formatDuration, PayLectures, PayoutList, PayTotals, payBasis } from './parts';
import { useMyPay } from './queries';

/**
 * Teacher: their pay (canvas T-Pay, W-T-Pay), read only. The month in
 * progress on a yellow card (amount so far, lectures and time, the rate),
 * then every month with its lectures, time, amount and state; how pay is
 * worked out sits under it (web: in the side column). Opening a month
 * shows the lectures counted and the payouts.
 */
export function MyPayScreen() {
  const { t } = useTranslation();
  const wide = useWide();
  const enabled = useFeature('teacherPay');
  const pay = useMyPay();
  const [selected, setSelected] = useState<string | null>(null);
  const rows = pay.data ?? [];
  const line = rows.find((row) => row.id === selected) ?? null;
  const branches = new Set(rows.map((row) => row.branchName)).size;
  const latest = rows.reduce<string | null>(
    (max, row) => (row.status === 'open' && (max === null || row.month > max) ? row.month : max),
    null,
  );
  const current = rows.filter((row) => row.status === 'open' && row.month === latest);

  if (!enabled) return <Redirect href="/teacher/me" />;

  if (line) {
    return (
      <TeacherPage narrow>
        <MyPayDetail line={line} many={branches > 1} onBack={() => setSelected(null)} />
      </TeacherPage>
    );
  }

  const soFar = current.length > 0 ? <SoFarCard lines={current} /> : null;
  const how = (
    <Text variant="small" tone="muted">
      {t('teacherPay.intro')}
    </Text>
  );
  const months = (
    <QueryView pending={pay.isPending} error={pay.isError} onRetry={() => void pay.refetch()}>
      {rows.length === 0 ? (
        <EmptyState icon={Wallet} message={t('teacherPay.myNone')} />
      ) : (
        <PanelCard title={wide ? t('teacherPay.months') : undefined}>
          {rows.map((row, index) => (
            <ListItem
              key={row.id}
              divider={wide || index > 0}
              icon={Wallet}
              iconTone="g"
              // Canvas T-Pay: the month alone on the first line; with several
              // branches the branch leads the second line (browser check).
              title={formatMonth(row.month)}
              subtitle={[
                ...(branches > 1 ? [row.branchName] : []),
                t('teacherPay.lectureCount', { count: row.lectures }),
                formatDuration(t, row.minutes),
                formatRupees(row.totalPaise),
              ].join(' · ')}
              right={<MonthStatus line={row} />}
              onPress={() => setSelected(row.id)}
            />
          ))}
        </PanelCard>
      )}
    </QueryView>
  );

  if (wide) {
    return (
      <TeacherPage>
        <TwoColumns
          main={
            <>
              {soFar}
              {months}
            </>
          }
          side={
            <Card className="gap-2.5">
              <Text variant="heading">{t('teacherPay.howTitle')}</Text>
              <Text variant="label" tone="muted" className="font-sans">
                {t('teacherPay.intro')}
              </Text>
            </Card>
          }
        />
      </TeacherPage>
    );
  }
  return (
    <TeacherPage>
      {soFar}
      {rows.length > 0 ? <Eyebrow title={t('teacherPay.months')} /> : null}
      {months}
      {how}
    </TeacherPage>
  );
}

/** Canvas yellow card: "December so far", the amount 34 extra bold, the basis. */
function SoFarCard({ lines }: { lines: MyPayLine[] }) {
  const { t } = useTranslation();
  const first = lines[0];
  if (!first) return null;
  const total = lines.reduce((sum, row) => sum + row.totalPaise, 0);
  const lectures = lines.reduce((sum, row) => sum + row.lectures, 0);
  const minutes = lines.reduce((sum, row) => sum + row.minutes, 0);
  const basis = [
    t('teacherPay.lectureCount', { count: lectures }),
    formatDuration(t, minutes),
    lines.length === 1 && first.payModel !== 'fixed_monthly'
      ? t(first.payModel === 'per_hour' ? 'teacherPay.rateHour' : 'teacherPay.rateLecture', {
          rate: formatRupees(first.ratePaise),
        })
      : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Card
      tone="accent"
      accessible
      accessibilityLabel={`${t('teacherPay.soFar', { month: monthName(first.month) })}: ${formatRupees(total)}`}
      className="gap-1"
    >
      <Text variant="small" tone="onAccent" className="font-bold">
        {t('teacherPay.soFar', { month: monthName(first.month) })}
      </Text>
      <Text
        variant="display"
        tone="onAccent"
        numeric
        className="font-extrabold text-stat tablet:text-site-panel"
      >
        {formatRupees(total)}
      </Text>
      <Text variant="small" tone="onAccent" className="font-medium">
        {basis}
      </Text>
    </Card>
  );
}

/** "December" from "2026-12-01". */
const monthName = (month: string) => formatMonth(month).split(' ')[0] ?? month;

/** Paid (green), what is left, or not final while the month is open. */
function MonthStatus({ line }: { line: MyPayLine }) {
  const { t } = useTranslation();
  if (line.status === 'open')
    return <StatusLabel status="pending" label={t('teacherPay.notFinalShort')} />;
  const left = line.totalPaise - line.paidPaise;
  return left > 0 ? (
    <StatusLabel
      status="notYet"
      label={t('teacherPay.leftAmount', { amount: formatRupees(left) })}
    />
  ) : (
    <StatusLabel status="approved" label={t('teacherPay.paid')} />
  );
}

function MyPayDetail({
  line,
  many,
  onBack,
}: {
  line: MyPayLine;
  many: boolean;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  return (
    <View className="gap-3 tablet:gap-4">
      <BackRow
        title={formatMonth(line.month)}
        sub={many ? line.branchName : undefined}
        onBack={onBack}
        right={<MonthStatus line={line} />}
      />
      <Card className="gap-3">
        <Text tone="secondary">{payBasis(t, line, line.totalPaise - line.adjustmentPaise)}</Text>
        {line.adjustmentPaise !== 0 ? (
          <Text tone="secondary">
            {t(line.adjustmentPaise > 0 ? 'teacherPay.bonusNote' : 'teacherPay.deductionNote', {
              note: line.adjustmentNote ?? '',
            })}
            {` ${line.adjustmentPaise > 0 ? '+' : '−'}${formatRupees(Math.abs(line.adjustmentPaise))}`}
          </Text>
        ) : null}
        <PayTotals totalPaise={line.totalPaise} paidPaise={line.paidPaise} />
        {line.status === 'open' ? (
          <Text variant="small" tone="secondary">
            {t('teacherPay.notFinalHint')}
          </Text>
        ) : null}
      </Card>
      <PayoutList lineId={line.id} canCancel={false} />
      <PayLectures lineId={line.id} />
    </View>
  );
}
