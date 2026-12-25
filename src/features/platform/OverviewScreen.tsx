// Console overview (canvas board W-P-Dashboard).
import { router } from 'expo-router';
import { Building2, ChevronRight, CircleAlert, Clock, Users } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Avatar, Button, Heading, Icon, Text } from '@/components/ui';
import { formatMomentDate, Row, Tile } from '@/features/billing/parts';
import { formatMoment } from '@/lib/dates';
import type { Overview } from '@/services/platformApi';

import { compactRupees } from './format';
import { ConsolePage, MainAndSide, StatCard, StatRow } from './parts';
import { useOverview } from './queries';

const openCentre = (id: string) => router.push(`/platform/institutes/${id}`);

function ByMonth({ overview }: { overview: Overview }) {
  const { t } = useTranslation();
  const max = Math.max(1, ...overview.paying_by_month);
  const thisMonth = new Date().getMonth();
  return (
    <Tile gap={3.5}>
      <View className="flex-row items-center justify-between">
        <Heading variant="heading">{t('platform.overview.byMonth')}</Heading>
        <Text variant="small" tone="muted">
          {String(overview.year)}
        </Text>
      </View>
      <View
        className="h-[180px] flex-row items-end gap-2"
        accessibilityRole="image"
        accessibilityLabel={t('platform.overview.byMonth')}
      >
        {overview.paying_by_month.map((count, month) => (
          <View key={month} className="flex-1 items-center gap-1.5">
            <View
              className={
                month === thisMonth
                  ? 'w-full rounded-t-md bg-accent'
                  : 'w-full rounded-t-md bg-subtle'
              }
              style={{ height: Math.max(4, Math.round((count / max) * 150)) }}
            />
            <Text variant="caption" tone="muted">
              {new Date(overview.year, month, 1).toLocaleString('en-IN', { month: 'short' })}
            </Text>
          </View>
        ))}
      </View>
    </Tile>
  );
}

function NeedsYou({ overview }: { overview: Overview }) {
  const { t } = useTranslation();
  const items = [
    overview.failed.count > 0 && (
      <Row
        key="failed"
        first
        icon={CircleAlert}
        title={t('platform.overview.failed', { count: overview.failed.count })}
        subtitle={overview.failed.names.join(', ')}
        right={<Icon icon={ChevronRight} size={20} tone="muted" />}
        onPress={() => router.push('/platform/revenue')}
      />
    ),
    overview.tickets_over_day > 0 && (
      <Row
        key="tickets"
        icon={Clock}
        title={t('platform.overview.oldTickets', { count: overview.tickets_over_day })}
        subtitle={
          overview.oldest_ticket_centre
            ? t('platform.overview.oldestFrom', { name: overview.oldest_ticket_centre })
            : undefined
        }
        right={<Icon icon={ChevronRight} size={20} tone="muted" />}
        onPress={() => router.push('/platform/tickets')}
      />
    ),
    overview.near_limit > 0 && (
      <Row
        key="limit"
        icon={Users}
        title={t('platform.overview.nearLimit', { count: overview.near_limit })}
        subtitle={t('platform.overview.nearLimitHelp')}
        right={<Icon icon={ChevronRight} size={20} tone="muted" />}
        onPress={() => router.push('/platform/institutes')}
      />
    ),
  ].filter(Boolean);
  return (
    <Tile gap={0} className="overflow-hidden">
      <View className="px-4 pb-1 pt-4">
        <Heading variant="heading">{t('platform.overview.needsYou')}</Heading>
      </View>
      {items.length > 0 ? (
        items
      ) : (
        <Text variant="small" tone="muted" className="px-4 pb-4">
          {t('platform.overview.nothingNeedsYou')}
        </Text>
      )}
    </Tile>
  );
}

function OverviewBody({ overview }: { overview: Overview }) {
  const { t } = useTranslation();
  const kind = (k: string) => t(`platform.kinds.${k === 'solo' ? 'solo' : 'institute'}`);
  return (
    <>
      <StatRow>
        <StatCard
          caption={t('platform.overview.paying')}
          value={overview.paying.toLocaleString('en-IN')}
          note={t('platform.overview.payingNew', { count: overview.paying_new_this_month })}
        />
        <StatCard
          caption={t('platform.overview.trials')}
          value={overview.trials.toLocaleString('en-IN')}
          note={t('platform.overview.trialsWeek', { count: overview.trials_ending_week })}
        />
        <StatCard
          caption={t('platform.overview.revenue')}
          value={
            overview.prices_set
              ? compactRupees(overview.monthly_revenue_paise ?? 0)
              : t('platform.notSet')
          }
          note={
            overview.prices_set
              ? t('platform.overview.revenueNote')
              : t('platform.overview.revenueNoPrices')
          }
        />
        <StatCard
          caption={t('platform.overview.tickets')}
          value={String(overview.open_tickets)}
          note={t('platform.overview.ticketsOld', { count: overview.tickets_over_day })}
        />
      </StatRow>
      <MainAndSide
        main={<ByMonth overview={overview} />}
        side={
          <Tile gap={0} className="overflow-hidden">
            <View className="flex-row items-center justify-between px-4 pb-1 pt-4">
              <Heading variant="heading">{t('platform.overview.trialsEnding')}</Heading>
              <Text
                accessibilityRole="link"
                tone="accent"
                className="font-semibold text-[14px]"
                onPress={() => router.push('/platform/institutes')}
              >
                {t('platform.overview.all')}
              </Text>
            </View>
            {overview.trials_ending.length === 0 ? (
              <Text variant="small" tone="muted" className="px-4 pb-4">
                {t('platform.overview.noTrials')}
              </Text>
            ) : (
              overview.trials_ending.map((centre, index) => (
                <View key={centre.id} className={index > 0 ? 'border-t border-default' : undefined}>
                  <View className="min-h-14 flex-row items-center gap-3 px-4 py-3">
                    <Avatar name={centre.name} />
                    <View className="min-w-0 flex-1">
                      <Text numberOfLines={1} className="font-semibold">
                        {centre.name}
                      </Text>
                      <Text variant="small" tone="muted">
                        {t('platform.overview.trialLine', {
                          kind: kind(centre.kind),
                          students: centre.students,
                          date: centre.trial_ends_at ? formatMomentDate(centre.trial_ends_at) : '',
                        })}
                      </Text>
                    </View>
                    <Button
                      label={t('platform.overview.open')}
                      variant="outline"
                      size="sm"
                      onPress={() => openCentre(centre.id)}
                    />
                  </View>
                </View>
              ))
            )}
          </Tile>
        }
      />
      <View className="flex-row flex-wrap gap-4">
        <View className="min-w-72 flex-1">
          <Tile gap={0} className="overflow-hidden">
            <View className="px-4 pb-1 pt-4">
              <Heading variant="heading">{t('platform.overview.signups')}</Heading>
            </View>
            {overview.signups.length === 0 ? (
              <Text variant="small" tone="muted" className="px-4 pb-4">
                {t('platform.overview.noSignups')}
              </Text>
            ) : (
              overview.signups.map((centre, index) => (
                <Row
                  key={centre.id}
                  first={index === 0}
                  icon={Building2}
                  title={centre.name}
                  subtitle={[kind(centre.kind), centre.city].filter(Boolean).join(' · ')}
                  right={
                    <Text variant="small" tone="muted">
                      {formatMoment(centre.created_at)}
                    </Text>
                  }
                  onPress={() => openCentre(centre.id)}
                />
              ))
            )}
          </Tile>
        </View>
        <View className="min-w-72 flex-1">
          <NeedsYou overview={overview} />
        </View>
      </View>
    </>
  );
}

export function OverviewScreen() {
  const { t } = useTranslation();
  const overview = useOverview();
  return (
    <ConsolePage
      title={t('platform.overview.title')}
      subtitle={t('platform.overview.subtitle', { brand: t('saas.brandName') })}
      actions={
        <Button
          label={t('platform.overview.find')}
          variant="outline"
          onPress={() => router.push('/platform/institutes')}
        />
      }
    >
      {overview.data ? (
        <OverviewBody overview={overview.data} />
      ) : (
        <QueryView
          pending={overview.isPending}
          error={overview.isError}
          onRetry={() => void overview.refetch()}
        >
          {null}
        </QueryView>
      )}
    </ConsolePage>
  );
}
