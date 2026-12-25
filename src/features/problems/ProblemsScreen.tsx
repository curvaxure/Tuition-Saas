import { CircleCheck, RotateCcw } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { ListSearch } from '@/components/listSearch';
import { Button, Card, EmptyState, Segmented, StatusLabel, Text, useToast } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { toAppError } from '@/lib/errors';
import { formatMoment } from '@/lib/dates';
import { matchesText } from '@/lib/search';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { Problem, ProblemStatus } from '@/services/problemsApi';

import { TableCard } from '@/features/setup/tableCard';

import { useProblems, useResolveProblem } from './queries';

/**
 * Centre head: problems people reported, open or fixed (canvas A-Problems,
 * W-A-Problems). Phones: a card per report; wide: one table.
 */
export function ProblemsScreen() {
  const { t } = useTranslation();
  const { state } = useSession();
  const wide = useBreakpoint() !== 'phone';
  const isOwner = state.status === 'signedIn' && state.user.profile.role === 'super_admin';
  const [status, setStatus] = useState<ProblemStatus>('open');
  const list = useProblems(status, isOwner);
  const openList = useProblems('open', isOwner);
  const [query, setQuery] = useState('');
  const all = isOwner ? (list.data ?? []) : [];
  const rows = all.filter((row) =>
    matchesText(query, [
      row.message,
      row.reporterName,
      row.reporterUsername,
      row.branchName,
      row.screen,
      row.platform,
    ]),
  );
  const openCount = openList.data?.length;

  return (
    <ScrollView contentContainerClassName="w-full max-w-content self-center gap-3 px-4 pb-7 pt-2 tablet:gap-4.5 tablet:px-8 tablet:pb-10">
      {!isOwner ? (
        <Text tone="secondary">{t('problems.ownerOnly')}</Text>
      ) : (
        <>
          <View className="gap-3 tablet:flex-row tablet:items-center tablet:justify-between">
            <Segmented
              label={t('problems.show')}
              className="tablet:w-64"
              options={[
                {
                  value: 'open' as const,
                  label:
                    openCount === undefined
                      ? t('problems.open')
                      : t('problems.openCount', { count: openCount }),
                },
                { value: 'resolved' as const, label: t('problems.resolved') },
              ]}
              value={status}
              onChange={setStatus}
            />
            <View className="tablet:w-72">
              <ListSearch value={query} onChangeText={setQuery} hint={t('problems.searchHint')} />
            </View>
          </View>
          <QueryView
            pending={list.isPending}
            error={list.isError}
            onRetry={() => void list.refetch()}
          >
            {rows.length === 0 ? (
              <EmptyState
                icon={CircleCheck}
                message={
                  all.length
                    ? t('common.noMatch')
                    : status === 'open'
                      ? t('problems.noneOpen')
                      : t('problems.noneResolved')
                }
              />
            ) : wide ? (
              <ProblemsTable rows={rows} />
            ) : (
              <View className="gap-3">
                {rows.map((row) => (
                  <ProblemCard key={row.id} row={row} />
                ))}
              </View>
            )}
          </QueryView>
        </>
      )}
    </ScrollView>
  );
}

const who = (row: Problem) => `${row.reporterName} (${row.reporterUsername})`;
const device = (row: Problem) =>
  [row.screen, row.platform, row.appVersion].filter(Boolean).join(' · ');

function StatusOf({ row }: { row: Problem }) {
  const { t } = useTranslation();
  return row.status === 'open' ? (
    <StatusLabel status="pending" label={t('problems.open')} />
  ) : (
    <StatusLabel status="approved" label={t('problems.resolved')} />
  );
}

/** Mark fixed, or open a fixed report again. */
function ResolveButton({ row }: { row: Problem }) {
  const { t } = useTranslation();
  const toast = useToast();
  const resolve = useResolveProblem();
  const open = row.status === 'open';
  return (
    <Button
      label={open ? t('problems.markResolved') : t('problems.reopen')}
      icon={open ? CircleCheck : RotateCcw}
      variant={open ? 'secondary' : 'ghost'}
      size="sm"
      loading={resolve.isPending}
      onPress={() =>
        resolve.mutate(
          { id: row.id, resolved: open },
          {
            onSuccess: () =>
              toast.show(open ? t('problems.resolvedToast') : t('problems.reopenedToast')),
            onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
          },
        )
      }
    />
  );
}

/** Canvas A-Problems card: the problem in bold with its status, who and where, the action. */
function ProblemCard({ row }: { row: Problem }) {
  const { t } = useTranslation();
  const where = device(row);
  return (
    <Card>
      <View className="flex-row items-start justify-between gap-2">
        <Text variant="bodyStrong" className="min-w-0 flex-1">
          {row.message}
        </Text>
        <StatusOf row={row} />
      </View>
      <Text variant="small" tone="muted">
        {[
          who(row),
          t(`problems.role.${row.role as 'student'}`),
          row.branchName,
          formatMoment(row.createdAt),
        ]
          .filter(Boolean)
          .join(' · ')}
      </Text>
      {where ? (
        <Text variant="small" tone="muted">
          {t('problems.where', { where })}
        </Text>
      ) : null}
      <View className="flex-row gap-2">
        <ResolveButton row={row} />
      </View>
    </Card>
  );
}

/** Canvas W-A-Problems: "Reports from the app" table. */
function ProblemsTable({ rows }: { rows: readonly Problem[] }) {
  const { t } = useTranslation();
  return (
    <TableCard
      title={t('problems.tableTitle')}
      columns={[
        { key: 'problem', label: t('problems.col.problem'), width: 'min-w-48 flex-2' },
        { key: 'from', label: t('problems.col.from') },
        { key: 'device', label: t('problems.col.device') },
        { key: 'when', label: t('problems.col.when'), width: 'w-36' },
        { key: 'status', label: t('problems.col.status'), width: 'w-28' },
        { key: 'action', label: '', width: 'w-36', align: 'right' },
      ]}
      rows={rows.map((row) => ({
        key: row.id,
        cells: {
          problem: (
            <Text variant="bodyStrong" numberOfLines={2}>
              {row.message}
            </Text>
          ),
          from: who(row),
          device: device(row),
          when: formatMoment(row.createdAt),
          status: <StatusOf row={row} />,
          action: <ResolveButton row={row} />,
        },
      }))}
    />
  );
}
