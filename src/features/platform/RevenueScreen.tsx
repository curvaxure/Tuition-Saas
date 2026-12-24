// Revenue and renewals (canvas board W-P-Revenue): four numbers, renewals
// coming up, failed payments with Retry, paying institutes by plan.
import { CircleAlert, Download, RotateCw } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Button, Text, useToast } from '@/components/ui';
import { formatMomentDate, PlanStateLabel, Row, Tile, UsageBar } from '@/features/billing/parts';
import { toAppError } from '@/lib/errors';
import * as api from '@/services/platformApi';
import type { Revenue } from '@/services/platformApi';

import { downloadCsv } from './csv';
import { compactRupees } from './format';
import { ConsolePage, MainAndSide, StatCard, StatRow, Table } from './parts';
import { usePlatformMutation, useRevenue } from './queries';

export function RevenueScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const revenue = useRevenue();
  const exportCsv = (data: Revenue) =>
    void downloadCsv('renewals.csv', [
      ['Institute', 'Plan', 'Period', 'Renews', 'Pays by'],
      ...data.renewals.map((row) => [
        row.name,
        row.plan_name ?? '',
        row.cycle ?? '',
        row.renews_at ?? '',
        row.pays_by ?? '',
      ]),
    ]).then((message) => message && toast.show(message));

  return (
    <ConsolePage
      title={t('platform.revenue.title')}
      subtitle={t('platform.revenue.subtitle')}
      actions={
        revenue.data ? (
          <Button
            variant="outline"
            icon={Download}
            label={t('platform.revenue.export')}
            onPress={() => revenue.data && exportCsv(revenue.data)}
          />
        ) : undefined
      }
    >
      <QueryView
        pending={revenue.isPending}
        error={revenue.isError}
        onRetry={() => void revenue.refetch()}
      >
        {revenue.data ? <RevenueBody data={revenue.data} /> : null}
      </QueryView>
    </ConsolePage>
  );
}

function RevenueBody({ data }: { data: Revenue }) {
  const { t } = useTranslation();
  const money = (paise: number | null) =>
    data.prices_set && paise !== null ? compactRupees(paise) : '–';
  const noPrices = data.prices_set ? undefined : t('platform.revenue.pricesNotSet');
  const share =
    data.paying > 0 ? ((100 * data.cancelled_this_month) / data.paying).toFixed(1) : '0';
  const most = Math.max(1, ...data.by_plan.map((plan) => plan.centres));

  return (
    <>
      <StatRow>
        <StatCard
          caption={t('platform.revenue.monthly')}
          value={money(data.monthly_revenue_paise)}
          note={noPrices}
        />
        <StatCard
          caption={t('platform.revenue.runRate')}
          value={money(
            data.monthly_revenue_paise === null ? null : data.monthly_revenue_paise * 12,
          )}
          note={noPrices}
        />
        <StatCard
          caption={t('platform.revenue.renewals30')}
          value={data.renewals_30d.toLocaleString('en-IN')}
          note={money(data.renewals_30d_paise)}
        />
        <StatCard
          caption={t('platform.revenue.cancelled')}
          value={String(data.cancelled_this_month)}
          note={t('platform.revenue.cancelledShare', { pct: share })}
        />
      </StatRow>
      <MainAndSide
        main={
          <Tile gap={0} className="overflow-hidden">
            <View className="px-4 pb-1 pt-4">
              <Text accessibilityRole="header" className="font-bold text-[18px] leading-[24px]">
                {t('platform.revenue.renewalsTitle')}
              </Text>
            </View>
            {data.renewals.length === 0 ? (
              <Text variant="small" tone="muted" className="px-4 pb-4">
                {t('platform.revenue.noRenewals')}
              </Text>
            ) : (
              <Table
                columns={[
                  { label: t('platform.revenue.colInstitute') },
                  { label: t('platform.revenue.colPlan') },
                  { label: t('platform.revenue.colRenews'), width: 110 },
                  { label: t('platform.revenue.colPaysBy'), width: 140 },
                ]}
                rows={data.renewals.map((row) => [
                  row.name,
                  row.plan_name && row.cycle
                    ? t('platform.institute.planLine', {
                        plan: row.plan_name,
                        cycle: t(`billing.${row.cycle as 'monthly'}`).toLowerCase(),
                      })
                    : (row.plan_name ?? ''),
                  row.renews_at ? formatMomentDate(row.renews_at) : '',
                  row.pays_by ?? t('platform.notSet'),
                ])}
              />
            )}
          </Tile>
        }
        side={
          <>
            <Tile gap={0} className="overflow-hidden">
              <View className="px-4 pb-1 pt-4">
                <Text accessibilityRole="header" className="font-bold text-[18px] leading-[24px]">
                  {t('platform.revenue.failedTitle')}
                </Text>
              </View>
              {data.failed.length === 0 ? (
                <Text variant="small" tone="muted" className="px-4 pb-2">
                  {t('platform.revenue.noFailed')}
                </Text>
              ) : (
                data.failed.map((row) => <FailedRow key={row.id} row={row} />)
              )}
              <Text variant="small" tone="muted" className="px-4 pb-4 pt-2">
                {t('platform.revenue.retryNote')}
              </Text>
            </Tile>
            <Tile gap={3}>
              <Text accessibilityRole="header" className="font-bold text-[18px] leading-[24px]">
                {t('platform.revenue.byPlan')}
              </Text>
              {data.by_plan.map((plan) => (
                <UsageBar
                  key={plan.code}
                  label={plan.name}
                  used={plan.centres}
                  limit={most}
                  text={t('platform.revenue.count', { count: plan.centres })}
                />
              ))}
            </Tile>
          </>
        }
      />
    </>
  );
}

function FailedRow({ row }: { row: Revenue['failed'][number] }) {
  const { t } = useTranslation();
  const toast = useToast();
  const retry = usePlatformMutation(() => api.retryPayment(row.id));
  const subtitle = [row.plan_name, row.reason ?? (row.since ? formatMomentDate(row.since) : null)]
    .filter(Boolean)
    .join(' · ');
  return (
    <Row
      icon={CircleAlert}
      iconTone="red"
      title={row.name}
      subtitle={subtitle}
      right={
        row.retry_requested_at ? (
          <PlanStateLabel state="trial" label={t('platform.revenue.retrying')} />
        ) : (
          <Button
            size="sm"
            variant="outline"
            icon={RotateCw}
            label={t('platform.revenue.retry')}
            loading={retry.isPending}
            onPress={() =>
              retry.mutate(undefined, {
                onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
              })
            }
          />
        )
      }
    />
  );
}
