// Every institute (canvas board W-P-Institutes): filters, search, table.
import { router } from 'expo-router';
import { Download, ExternalLink, KeyRound, Plus } from 'lucide-react-native';
import type { TFunction } from 'i18next';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Button, IconButton, Text, useToast } from '@/components/ui';
import { formatMomentDate, PlanStateLabel, Row, Tile } from '@/features/billing/parts';
import { getClientConfig } from '@/lib/clientConfig';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { CentreState } from '@/services/billingApi';
import type { CentreRow } from '@/services/platformApi';

import { downloadCsv } from './csv';
import { ConsolePage, FilterChip, SearchPill, Table } from './parts';
import { usePlatformRole } from './RequirePlatformRole';
import { useCentres } from './queries';

const FILTERS = ['all', 'active', 'trial', 'past_due', 'paused'] as const;
type Filter = (typeof FILTERS)[number];

export function stateText(state: CentreState, t: TFunction): string {
  return t(`platform.states.${state}`);
}

/** The "Next" column: what happens next to this centre. */
export function nextText(
  row: Pick<
    CentreRow,
    | 'state'
    | 'trial_ends_at'
    | 'current_period_end'
    | 'paused_at'
    | 'cancel_at'
    | 'retry_requested_at'
  >,
  t: TFunction,
): string {
  const date = (value: string | null) => (value ? formatMomentDate(value) : '');
  switch (row.state) {
    case 'trial':
      return t('platform.institutes.trialEnds', { date: date(row.trial_ends_at) });
    case 'past_due':
      return row.retry_requested_at
        ? t('platform.institutes.retry', { date: date(row.retry_requested_at) })
        : t('platform.institutes.renews', { date: date(row.current_period_end) });
    case 'cancelled':
      return t('platform.institutes.endsOn', { date: date(row.cancel_at) });
    case 'paused':
      return t('platform.institutes.pausedOn', {
        date: date(row.paused_at ?? row.cancel_at ?? row.trial_ends_at),
      });
    case 'closed':
      return '';
    default:
      return row.current_period_end
        ? t('platform.institutes.renews', { date: date(row.current_period_end) })
        : '';
  }
}

export function InstitutesScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const phone = useBreakpoint() === 'phone';
  const role = usePlatformRole();
  const centres = useCentres();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const domain = getClientConfig().appDomain;
  const canSupport = role === 'owner' || role === 'support';

  const all = useMemo(() => centres.data ?? [], [centres.data]);
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter(
      (row) =>
        (filter === 'all' || row.state === filter) &&
        (!q || `${row.name} ${row.code}`.toLowerCase().includes(q)),
    );
  }, [all, filter, query]);

  const kind = (k: string) => t(`platform.kinds.${k === 'solo' ? 'solo' : 'institute'}`);
  const open = (row: CentreRow) => router.push(`/platform/institutes/${row.id}`);
  const support = (row: CentreRow) => router.push(`/platform/support?centre=${row.id}`);
  const exportCsv = () =>
    void downloadCsv('institutes.csv', [
      ['Institute', 'Web address', 'Type', 'Plan', 'Students', 'Status', 'Next'],
      ...rows.map((row) => [
        row.name,
        `${row.code}.${domain}`,
        kind(row.kind),
        row.plan_name,
        String(row.students),
        stateText(row.state, t),
        nextText(row, t),
      ]),
    ]).then((message) => message && toast.show(message));

  const filters = (
    <View className="flex-row flex-wrap items-center gap-2">
      {FILTERS.map((value) => (
        <FilterChip
          key={value}
          label={t(`platform.institutes.filters.${value}`)}
          count={value === 'all' ? all.length : all.filter((row) => row.state === value).length}
          on={filter === value}
          onPress={() => setFilter(value)}
        />
      ))}
      <View className="flex-1" />
      <View className={phone ? 'w-full' : 'w-[280px]'}>
        <SearchPill
          value={query}
          onChangeText={setQuery}
          label={t('platform.institutes.search')}
          placeholder={t('platform.institutes.searchPlaceholder')}
        />
      </View>
    </View>
  );

  const body = phone ? (
    <Tile gap={0} className="overflow-hidden">
      {rows.map((row, index) => (
        <Row
          key={row.id}
          first={index === 0}
          title={row.name}
          subtitle={`${row.plan_name} · ${row.students.toLocaleString('en-IN')} · ${nextText(row, t)}`}
          right={<PlanStateLabel state={row.state} label={stateText(row.state, t)} />}
          onPress={() => open(row)}
        />
      ))}
    </Tile>
  ) : (
    <Tile gap={0} className="overflow-hidden">
      <Table
        columns={[
          { label: t('platform.institutes.colInstitute'), width: 260 },
          { label: t('platform.institutes.colType') },
          { label: t('platform.institutes.colPlan'), width: 110 },
          { label: t('platform.institutes.colStudents'), width: 100 },
          { label: t('platform.institutes.colStatus'), width: 150 },
          { label: t('platform.institutes.colNext') },
          { label: t('platform.institutes.colActions'), width: 100, align: 'right' },
        ]}
        rows={rows.map((row) => [
          <View key="name">
            <Text accessibilityRole="link" onPress={() => open(row)} className="font-semibold">
              {row.name}
            </Text>
            <Text variant="small" tone="muted" mono>
              {`${row.code}.${domain}`}
            </Text>
          </View>,
          kind(row.kind),
          row.plan_name,
          <Text key="students" numeric>
            {row.students.toLocaleString('en-IN')}
          </Text>,
          <PlanStateLabel key="state" state={row.state} label={stateText(row.state, t)} />,
          <Text key="next" variant="small" tone="muted">
            {nextText(row, t)}
          </Text>,
          <View key="actions" className="flex-row">
            <IconButton
              icon={ExternalLink}
              tone="secondary"
              accessibilityLabel={t('platform.institutes.openOne', { name: row.name })}
              onPress={() => open(row)}
            />
            {canSupport ? (
              <IconButton
                icon={KeyRound}
                tone="secondary"
                accessibilityLabel={t('platform.institutes.signInAs', { name: row.name })}
                onPress={() => support(row)}
              />
            ) : null}
          </View>,
        ])}
      />
    </Tile>
  );

  return (
    <ConsolePage
      title={t('platform.institutes.title')}
      subtitle={t('platform.institutes.subtitle')}
      actions={
        <View className="flex-row gap-2">
          <Button
            label={t('platform.institutes.export')}
            icon={Download}
            variant="outline"
            onPress={exportCsv}
          />
          <Button
            label={t('platform.institutes.add')}
            icon={Plus}
            onPress={() => void Linking.openURL(`https://${domain}`)}
          />
        </View>
      }
    >
      {filters}
      {centres.data ? (
        rows.length === 0 ? (
          <Tile>
            <Text variant="small" tone="muted" className="text-center">
              {t('platform.institutes.none')}
            </Text>
          </Tile>
        ) : (
          body
        )
      ) : (
        <QueryView
          pending={centres.isPending}
          error={centres.isError}
          onRetry={() => void centres.refetch()}
        >
          {null}
        </QueryView>
      )}
    </ConsolePage>
  );
}
