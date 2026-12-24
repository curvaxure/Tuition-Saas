import { Redirect } from 'expo-router';
import { ArrowLeft, Wallet } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PageBody, QueryView } from '@/components/editor';
import { Button, Card, EmptyState, Heading, ListItem, Text } from '@/components/ui';
import { formatMonth } from '@/lib/dates';
import { formatRupees } from '@/lib/money';
import { useFeature } from '@/lib/useFeature';
import type { MyPayLine } from '@/services/teacherPayApi';

import { PayLectures, PayoutList, PayStatusLabel, PayTotals, payBasis } from './parts';
import { useMyPay } from './queries';

/**
 * Teacher: their pay per month and branch, read only. A month still open
 * is "not final yet"; opening one shows the lectures counted and payouts.
 */
export function MyPayScreen() {
  const { t } = useTranslation();
  const enabled = useFeature('teacherPay');
  const pay = useMyPay();
  const [selected, setSelected] = useState<string | null>(null);
  const rows = pay.data ?? [];
  const line = rows.find((row) => row.id === selected) ?? null;

  if (!enabled) return <Redirect href="/teacher/me" />;

  return (
    <PageBody>
      <View className="w-full max-w-reading gap-4">
        <Heading variant="title">{t('teacherPay.myTitle')}</Heading>
        {line ? (
          <MyPayDetail line={line} onBack={() => setSelected(null)} />
        ) : (
          <>
            <Text tone="secondary">{t('teacherPay.myIntro')}</Text>
            <QueryView
              pending={pay.isPending}
              error={pay.isError}
              onRetry={() => void pay.refetch()}
            >
              {rows.length === 0 ? (
                <EmptyState icon={Wallet} message={t('teacherPay.myNone')} />
              ) : (
                <Card padded={false} className="gap-0">
                  {rows.map((row, index) => (
                    <ListItem
                      key={row.id}
                      title={`${formatMonth(row.month)} · ${row.branchName}`}
                      subtitle={[
                        formatRupees(row.totalPaise),
                        row.status === 'open'
                          ? t('teacherPay.notFinal')
                          : row.totalPaise - row.paidPaise > 0
                            ? t('teacherPay.leftAmount', {
                                amount: formatRupees(row.totalPaise - row.paidPaise),
                              })
                            : t('teacherPay.allPaid'),
                      ].join(' · ')}
                      right={<PayStatusLabel status={row.status} />}
                      onPress={() => setSelected(row.id)}
                      className={index < rows.length - 1 ? 'border-b border-default' : undefined}
                    />
                  ))}
                </Card>
              )}
            </QueryView>
          </>
        )}
      </View>
    </PageBody>
  );
}

function MyPayDetail({ line, onBack }: { line: MyPayLine; onBack: () => void }) {
  const { t } = useTranslation();
  return (
    <View className="gap-4">
      <View className="flex-row">
        <Button
          label={t('teacherPay.backToMyPay')}
          icon={ArrowLeft}
          variant="ghost"
          onPress={onBack}
        />
      </View>
      <Card className="gap-3">
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Heading variant="heading">{`${formatMonth(line.month)} · ${line.branchName}`}</Heading>
          <PayStatusLabel status={line.status} />
        </View>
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
